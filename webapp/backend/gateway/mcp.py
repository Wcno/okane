"""`/mcp`: lets an assistant such as Claude record an Expense (ADR 0007, docs/contratos.md).

A stateless Model Context Protocol server over Streamable HTTP. Every message
is one POST answered with JSON: there are no sessions and no event stream. It
takes the personal tokens of `/api/v1`, with the same permissions and limits,
and api-service applies the same rules as for any other Expense.
"""

import json
import uuid

import httpx
from django.conf import settings
from django.http import HttpResponse, JsonResponse
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt

from config.incoming import read_json
from gateway.public_api import FINANCE_READ, MOVEMENTS_CREATE, admit
from gateway.upstream import api_service, service_headers

# Newest first: the one offered to a client that asks for a version not listed here.
PROTOCOL_VERSIONS = ("2025-11-25", "2025-06-18")
# Assistants call from their own servers, usually with no Origin at all.
ASSISTANT_ORIGINS = ("https://claude.ai", "https://claude.com")

PARSE_ERROR = -32700
INVALID_REQUEST = -32600
METHOD_NOT_FOUND = -32601
INVALID_PARAMS = -32602

INSTRUCTIONS = (
    "Okane lleva las finanzas personales del Usuario, en USD. Para registrar un Gasto, llama a "
    "prepare_expense y luego a create_expense. Elige la Categoría que mejor corresponda. Si hay varias "
    "Cuentas y el Usuario no dijo cuál usó, pregúntale. Al terminar, confirma el monto, la Cuenta, la "
    "Categoría y la fecha. Los Gastos se corrigen o eliminan en la aplicación, no aquí."
)

TOOLS = [
    {
        "name": "prepare_expense",
        "title": "Preparar un Gasto",
        "description": (
            "Devuelve las Cuentas y Categorías que admiten un Gasto, la fecha de hoy en Panamá y un "
            "operation_id nuevo. Llámala una vez por cada Gasto, antes de create_expense."
        ),
        "inputSchema": {"type": "object", "properties": {}, "additionalProperties": False},
        "annotations": {"readOnlyHint": True, "destructiveHint": False, "openWorldHint": False},
    },
    {
        "name": "create_expense",
        "title": "Registrar un Gasto",
        "description": (
            "Registra un Gasto del Usuario. Usa los identificadores y el operation_id que devolvió "
            "prepare_expense. Si no llega respuesta, repite la llamada idéntica, con el mismo "
            "operation_id: el Gasto no se duplica."
        ),
        "inputSchema": {
            "type": "object",
            "properties": {
                "operation_id": {
                    "type": "string",
                    "format": "uuid",
                    "description": "El que devolvió prepare_expense para este Gasto.",
                },
                "amount": {
                    "type": "string",
                    "pattern": r"^\d+(\.\d{1,2})?$",
                    "description": "Monto en USD como texto, mayor que cero. Ejemplo: 4.50",
                },
                "account_id": {"type": "integer", "description": "Cuenta de la que salió el dinero."},
                "category_id": {"type": "integer", "description": "Categoría del Gasto."},
                "date": {
                    "type": "string",
                    "format": "date",
                    "description": "Día del Gasto, AAAA-MM-DD. Si se omite, hoy. No puede ser futuro.",
                },
                "description": {
                    "type": "string",
                    "maxLength": 140,
                    "description": "En qué se gastó. Ejemplo: Café",
                },
            },
            "required": ["operation_id", "amount", "account_id", "category_id"],
            "additionalProperties": False,
        },
        "annotations": {
            "readOnlyHint": False,
            "destructiveHint": False,
            "idempotentHint": True,
            "openWorldHint": False,
        },
    },
]
EXPENSE_FIELDS = frozenset(TOOLS[1]["inputSchema"]["properties"]) - {"operation_id"}

# The names the token form shows.
SCOPE_NAMES = {FINANCE_READ: "Leer datos financieros", MOVEMENTS_CREATE: "Crear Movimientos"}
SCOPE_MISSING = (
    "El token de este conector no tiene el permiso «{scope}». Crea otro en "
    "Configuración > Integraciones y vuelve a agregar el conector."
)
OPERATION_ID_INVALID = "Usa el operation_id que devuelve prepare_expense."
OPERATION_ID_REUSED = (
    "Ya hay un Gasto registrado con ese operation_id y otros datos. No se guardó nada nuevo. Si querías "
    "repetir ese mismo Gasto, ya está hecho. Si es otro, pide un operation_id nuevo con prepare_expense."
)
EXPENSE_UNREADABLE = "Los datos del Gasto no se pueden leer. Envía cada campo como lo describe create_expense."
UNKNOWN_FIELDS = "Estos campos no existen: {names}."
ACCOUNT_NOT_FOUND = "No existe esa Cuenta. Usa un account_id de prepare_expense."
READ_FAILED = "Okane no respondió. Vuelve a intentarlo en unos segundos."
WRITE_UNCERTAIN = (
    "Okane no confirmó el Gasto y pudo haberse guardado. Repite la llamada idéntica, con el mismo "
    "operation_id."
)
RECORDED = "Gasto registrado."
ALREADY_RECORDED = (
    "Este Gasto ya estaba registrado con ese operation_id y no se creó otro. Si es un Gasto distinto, "
    "pide un operation_id nuevo con prepare_expense."
)


class ToolError(Exception):
    """What the assistant should read when a tool could not do its work."""


def _ask_api_service(token, method, path, failure, **options):
    headers = service_headers({"Accept": "application/json", **options.pop("headers", {})}, token.user_id)
    try:
        response = api_service.request(method, settings.API_SERVICE_URL + path, headers=headers, **options)
    except httpx.TransportError:
        raise ToolError(failure) from None
    if response.status_code >= 500:
        raise ToolError(failure)
    return response


def _require(token, scope):
    if scope not in token.scopes:
        raise ToolError(SCOPE_MISSING.format(scope=SCOPE_NAMES[scope]))


def _read(token, path):
    response = _ask_api_service(token, "GET", path, READ_FAILED)
    if response.status_code != 200:
        raise ToolError(READ_FAILED)
    return response.json()["results"]


def prepare_expense(token, arguments):
    _require(token, FINANCE_READ)
    if arguments:
        raise ToolError(UNKNOWN_FIELDS.format(names=", ".join(sorted(arguments))))
    accounts = _read(token, "/api/v1/accounts?page_size=200")
    categories = _read(token, "/api/v1/categories")
    return {
        "operation_id": str(uuid.uuid4()),
        "today": timezone.localdate().isoformat(),
        "accounts": [
            {"id": account["id"], "name": account["name"], "type": account["type"]}
            for account in accounts
            if account["archived_at"] is None and account["type"] != "investment"
        ],
        "categories": [
            {"id": category["id"], "name": category["name"]}
            for category in categories
            if category["archived_at"] is None
        ],
    }


def _operation_id(value):
    try:
        return str(uuid.UUID(value))
    except (AttributeError, TypeError, ValueError):
        raise ToolError(OPERATION_ID_INVALID) from None


def _refusal(response):
    if response.status_code == 409:
        return OPERATION_ID_REUSED
    if response.status_code == 404:
        return ACCOUNT_NOT_FOUND
    errors = response.json().get("errors", {})
    return "\n".join(f"{field}: {' '.join(found)}" for field, found in errors.items()) or READ_FAILED


def create_expense(token, arguments):
    _require(token, MOVEMENTS_CREATE)
    operation_id = _operation_id(arguments.get("operation_id"))
    expense = {name: value for name, value in arguments.items() if name != "operation_id"}
    unknown = expense.keys() - EXPENSE_FIELDS
    if unknown:
        raise ToolError(UNKNOWN_FIELDS.format(names=", ".join(sorted(unknown))))

    try:
        # Escaped to ASCII, so api-service is the one that judges characters it cannot store.
        content = json.dumps({"type": "expense", **expense})
    except RecursionError:
        raise ToolError(EXPENSE_UNREADABLE) from None
    response = _ask_api_service(
        token,
        "POST",
        "/api/v1/movements",
        WRITE_UNCERTAIN,
        headers={"Idempotency-Key": operation_id, "Content-Type": "application/json"},
        content=content,
    )
    if response.status_code not in (200, 201):
        raise ToolError(_refusal(response))
    recorded = response.json()
    created = response.status_code == 201
    return {
        "message": RECORDED if created else ALREADY_RECORDED,
        "created": created,
        "expense": {
            name: recorded[name]
            for name in ("id", "amount", "account_id", "category_id", "date", "description")
        },
    }


HANDLERS = {"prepare_expense": prepare_expense, "create_expense": create_expense}


def _result(request_id, result):
    return JsonResponse({"jsonrpc": "2.0", "id": request_id, "result": result})


def _error(request_id, code, message, status=200):
    body = {"jsonrpc": "2.0", "id": request_id, "error": {"code": code, "message": message}}
    return JsonResponse(body, status=status)


def _initialize(request_id, params):
    asked = params.get("protocolVersion")
    return _result(
        request_id,
        {
            "protocolVersion": asked if asked in PROTOCOL_VERSIONS else PROTOCOL_VERSIONS[0],
            "capabilities": {"tools": {}},
            "serverInfo": {"name": "okane", "title": "Okane", "version": "1.0.0"},
            "instructions": INSTRUCTIONS,
        },
    )


def _call_tool(request_id, params, token):
    name = params.get("name")
    handler = HANDLERS.get(name) if isinstance(name, str) else None
    if handler is None:
        return _error(request_id, INVALID_PARAMS, "Unknown tool")
    arguments = params.get("arguments")
    if arguments is None:
        arguments = {}
    if not isinstance(arguments, dict):
        return _error(request_id, INVALID_PARAMS, "arguments must be an object")
    try:
        found = handler(token, arguments)
    except ToolError as refusal:
        content = [{"type": "text", "text": str(refusal)}]
        return _result(request_id, {"content": content, "isError": True})
    content = [{"type": "text", "text": json.dumps(found, ensure_ascii=False)}]
    return _result(request_id, {"content": content, "structuredContent": found, "isError": False})


def _is_foreign(origin):
    return origin is not None and origin not in (settings.PUBLIC_ORIGIN, *ASSISTANT_ORIGINS)


@csrf_exempt
def mcp(request):
    if _is_foreign(request.headers.get("Origin")):
        return JsonResponse({"detail": "forbidden_origin"}, status=403)
    token, refusal = admit(request)
    if refusal is not None:
        return refusal
    if request.method != "POST":
        response = HttpResponse(status=405)
        response["Allow"] = "POST"
        return response

    try:
        message = read_json(request.body)
    except ValueError:
        return _error(None, PARSE_ERROR, "Parse error", status=400)
    # Batches left the protocol in 2025-06-18, so a list is not a valid message.
    if not isinstance(message, dict) or message.get("jsonrpc") != "2.0":
        return _error(None, INVALID_REQUEST, "Invalid request", status=400)
    method = message.get("method")
    params = message.get("params", {})
    if not isinstance(method, str) or not isinstance(params, dict):
        return _error(None, INVALID_REQUEST, "Invalid request", status=400)

    # A newer client reads this refusal as "speak an older version" and starts with initialize.
    version = request.headers.get("MCP-Protocol-Version")
    if method != "initialize" and version is not None and version not in PROTOCOL_VERSIONS:
        return _error(None, INVALID_REQUEST, "Unsupported protocol version", status=400)

    if "id" not in message:
        return HttpResponse(status=202)
    request_id = message["id"]
    if isinstance(request_id, bool) or not isinstance(request_id, (str, int)):
        return _error(None, INVALID_REQUEST, "Invalid request", status=400)

    if method == "initialize":
        return _initialize(request_id, params)
    if method == "ping":
        return _result(request_id, {})
    if method == "tools/list":
        return _result(request_id, {"tools": TOOLS})
    if method == "tools/call":
        return _call_tool(request_id, params, token)
    return _error(request_id, METHOD_NOT_FOUND, "Method not found")
