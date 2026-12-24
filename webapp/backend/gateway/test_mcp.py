import json
import uuid

from django.test import override_settings

from gateway.mcp import PROTOCOL_VERSIONS
from gateway.test_public_api import READ, WRITE, PublicApiTestCase
from users import tokens
from users.models import TokenRequest

ACCOUNTS = "/api/v1/accounts?page_size=200"
CATEGORIES = "/api/v1/categories"
OPERATION = "0b9f3c0e-6c1d-4b53-9d0e-2f6f3f1f7a11"
RECORDED = {
    "id": 9, "type": "expense", "amount": "4.50", "account_id": 3, "category_id": 2,
    "date": "2026-12-23", "description": "Café", "historical": False,
    "recurring_payment_occurrence_id": None,
}


class McpTestCase(PublicApiTestCase):
    def send(self, secret, message, headers=None):
        body = message if isinstance(message, str) else json.dumps(message)
        return self.client.post(
            "/mcp",
            data=body,
            content_type="application/json",
            headers={
                **({"Authorization": f"Bearer {secret}"} if secret else {}),
                "Accept": "application/json, text/event-stream",
                **(headers or {}),
            },
        )

    def rpc(self, secret, method, params=None, **options):
        message = {"jsonrpc": "2.0", "id": 1, "method": method, "params": params or {}}
        return self.send(secret, message, **options)

    def tool(self, secret, name, **arguments):
        response = self.rpc(secret, "tools/call", {"name": name, "arguments": arguments})
        self.assertEqual(response.status_code, 200)
        return response.json()["result"]

    def expense(self, secret, **changes):
        arguments = {
            "operation_id": OPERATION, "amount": "4.50", "account_id": 3, "category_id": 2,
            "description": "Café", **changes,
        }
        return self.tool(secret, "create_expense", **arguments)


class AccessTests(McpTestCase):
    def test_a_missing_invalid_or_revoked_token_is_401_and_never_reaches_api_service(self):
        revoked, revoked_secret = self.token()
        tokens.revoke(revoked)
        for secret in (None, "okt_00000000_wrong", revoked_secret):
            with self.subTest(secret=secret):
                response = self.rpc(secret, "tools/list")

                self.assertEqual(response.status_code, 401)
                self.assertEqual(response.headers["WWW-Authenticate"], "Bearer")
        self.assertEqual(self.api_service.received, [])

    def test_a_session_does_not_replace_the_token(self):
        self.client.force_login(self.ana)

        self.assertEqual(self.rpc(None, "tools/list").status_code, 401)

    def test_a_foreign_origin_is_403_and_the_known_ones_are_served(self):
        _, secret = self.token()
        with override_settings(PUBLIC_ORIGIN="https://okane.example"):
            for origin, status in (
                ("https://evil.example", 403), ("null", 403),
                ("https://okane.example", 200), ("https://claude.ai", 200),
            ):
                with self.subTest(origin=origin):
                    response = self.rpc(secret, "ping", headers={"Origin": origin})

                    self.assertEqual(response.status_code, status)

    def test_messages_count_towards_the_limit_of_the_token(self):
        token, secret = self.token()

        self.rpc(secret, "ping")

        self.assertEqual(TokenRequest.objects.filter(token=token).count(), 1)

    def test_each_tool_needs_its_own_permission(self):
        _, read_only = self.token(READ)
        _, write_only = self.token(WRITE)

        for result, scope in (
            (self.expense(read_only), "Crear Movimientos"),
            (self.tool(write_only, "prepare_expense"), "Leer datos financieros"),
        ):
            with self.subTest(scope=scope):
                self.assertTrue(result["isError"])
                self.assertIn(scope, result["content"][0]["text"])
        self.assertEqual(self.api_service.received, [])


class ProtocolTests(McpTestCase):
    def setUp(self):
        super().setUp()
        _, self.secret = self.token()

    def test_initialize_agrees_on_a_supported_version(self):
        for asked, agreed in (("2025-06-18", "2025-06-18"), ("2099-01-01", PROTOCOL_VERSIONS[0])):
            with self.subTest(asked=asked):
                response = self.rpc(self.secret, "initialize", {"protocolVersion": asked})

                result = response.json()["result"]
                self.assertEqual(result["protocolVersion"], agreed)
                self.assertEqual(result["capabilities"], {"tools": {}})

    def test_a_notification_is_accepted_without_a_body(self):
        response = self.send(self.secret, {"jsonrpc": "2.0", "method": "notifications/initialized"})

        self.assertEqual((response.status_code, response.content), (202, b""))

    def test_the_tools_describe_what_they_change(self):
        listed = self.rpc(self.secret, "tools/list").json()["result"]["tools"]

        read_only = {tool["name"]: tool["annotations"]["readOnlyHint"] for tool in listed}
        self.assertEqual(read_only, {"prepare_expense": True, "create_expense": False})
        self.assertFalse(any(tool["annotations"]["destructiveHint"] for tool in listed))

    def test_malformed_messages_are_refused(self):
        for message in ("{", [], [{"jsonrpc": "2.0", "id": 1, "method": "ping"}], {"id": 1, "method": "ping"},
                        {"jsonrpc": "2.0", "id": 1}, {"jsonrpc": "2.0", "id": None, "method": "ping"},
                        {"jsonrpc": "2.0", "id": 1, "method": "ping", "params": []}):
            with self.subTest(message=message):
                self.assertEqual(self.send(self.secret, message).status_code, 400)

    def test_json_nested_without_end_is_a_parse_error(self):
        response = self.send(self.secret, "[" * 200_000)

        self.assertEqual((response.status_code, response.json()["error"]["code"]), (400, -32700))

    def test_an_unknown_method_tool_or_version_is_an_error(self):
        unknown_method = self.rpc(self.secret, "resources/list").json()
        unknown_tool = self.rpc(self.secret, "tools/call", {"name": "delete_expense"}).json()
        future = self.rpc(self.secret, "tools/list", headers={"MCP-Protocol-Version": "2099-01-01"})

        self.assertEqual(unknown_method["error"]["code"], -32601)
        self.assertEqual(unknown_tool["error"]["code"], -32602)
        self.assertEqual(future.status_code, 400)

    def test_there_is_no_event_stream(self):
        response = self.get("/mcp", self.secret)

        self.assertEqual((response.status_code, response.headers["Allow"]), (405, "POST"))


class ExpenseToolTests(McpTestCase):
    def setUp(self):
        super().setUp()
        _, self.secret = self.token(user=self.bruno)

    def test_preparing_offers_only_what_admits_an_expense_and_a_new_operation_each_time(self):
        self.api_service.bodies = {
            ACCOUNTS: json.dumps({"results": [
                {"id": 3, "name": "Banco General", "type": "spending", "balance": "80.00", "archived_at": None},
                {"id": 4, "name": "Vieja", "type": "savings", "balance": "0.00", "archived_at": "2026-12-01T00:00:00Z"},
                {"id": 5, "name": "Bróker", "type": "investment", "balance": "9.00", "archived_at": None},
            ]}).encode(),
            CATEGORIES: json.dumps({"results": [
                {"id": 2, "name": "Alimentación", "archived_at": None},
                {"id": 6, "name": "Antes", "archived_at": "2026-12-01T00:00:00Z"},
            ]}).encode(),
        }

        first = self.tool(self.secret, "prepare_expense")
        second = self.tool(self.secret, "prepare_expense")

        prepared = first["structuredContent"]
        self.assertEqual(prepared["accounts"], [{"id": 3, "name": "Banco General", "type": "spending"}])
        self.assertEqual(prepared["categories"], [{"id": 2, "name": "Alimentación"}])
        self.assertEqual(json.loads(first["content"][0]["text"]), prepared)
        uuid.UUID(prepared["operation_id"])
        self.assertNotEqual(prepared["operation_id"], second["structuredContent"]["operation_id"])
        self.assertEqual(self.api_service.received[0].headers["x-okane-user-id"], str(self.bruno.pk))

    def test_recording_sends_the_expense_as_the_user_of_the_token_with_its_operation_as_the_key(self):
        self.api_service.status = 201
        self.api_service.body = json.dumps(RECORDED).encode()

        result = self.expense(self.secret)

        self.assertFalse(result["isError"])
        self.assertTrue(result["structuredContent"]["created"])
        self.assertEqual(result["structuredContent"]["expense"]["id"], 9)
        forwarded = self.api_service.received[0]
        self.assertEqual((forwarded.method, forwarded.path), ("POST", "/api/v1/movements"))
        self.assertEqual(forwarded.headers["idempotency-key"], OPERATION)
        self.assertEqual(forwarded.headers["x-okane-user-id"], str(self.bruno.pk))
        self.assertNotIn("authorization", forwarded.headers)
        self.assertEqual(
            json.loads(forwarded.body),
            {"type": "expense", "amount": "4.50", "account_id": 3, "category_id": 2, "description": "Café"},
        )

    def test_a_retry_says_the_expense_was_already_recorded(self):
        self.api_service.body = json.dumps(RECORDED).encode()

        found = self.expense(self.secret)["structuredContent"]

        self.assertFalse(found["created"])
        self.assertIn("ya estaba registrado", found["message"])

    def test_refusals_reach_the_assistant_as_readable_errors(self):
        for status, body, expected in (
            (400, {"errors": {"date": ["La fecha no puede ser futura."]}}, "date: La fecha no puede ser futura."),
            (404, {"detail": "not_found"}, "No existe esa Cuenta"),
            (409, {"errors": {"idempotency_key": ["x"]}}, "No se guardó nada nuevo"),
        ):
            with self.subTest(status=status):
                self.api_service.status = status
                self.api_service.body = json.dumps(body).encode()

                result = self.expense(self.secret)

                self.assertTrue(result["isError"])
                self.assertIn(expected, result["content"][0]["text"])

    def test_text_that_cannot_be_stored_reaches_the_assistant_as_the_refusal_of_api_service(self):
        self.api_service.status = 400
        self.api_service.body = json.dumps({"errors": {"description": ["No se puede guardar."]}}).encode()

        result = self.expense(self.secret, description="Caf\ud800")

        self.assertTrue(result["isError"])
        self.assertIn("No se puede guardar.", result["content"][0]["text"])
        self.assertEqual(json.loads(self.api_service.received[0].body)["description"], "Caf\ud800")

    def test_an_unconfirmed_write_asks_for_the_same_operation(self):
        self.api_service.status = 500
        failed = self.expense(self.secret)
        self.api_service.stop()
        unreachable = self.expense(self.secret)

        for result in (failed, unreachable):
            self.assertTrue(result["isError"])
            self.assertIn("mismo operation_id", result["content"][0]["text"])

    def test_a_bad_operation_or_an_unknown_field_never_reaches_api_service(self):
        for changes in ({"operation_id": "cafe-1"}, {"operation_id": None}, {"type": "income"}, {"user_id": 1}):
            with self.subTest(changes=changes):
                self.assertTrue(self.expense(self.secret, **changes)["isError"])
        self.assertEqual(self.api_service.received, [])
