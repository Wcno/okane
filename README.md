# Okane

[![CI](https://github.com/Wcno/okane/actions/workflows/ci.yml/badge.svg)](https://github.com/Wcno/okane/actions/workflows/ci.yml)
[![Deploy](https://github.com/Wcno/okane/actions/workflows/deploy.yml/badge.svg)](https://github.com/Wcno/okane/actions/workflows/deploy.yml)

Okane es una aplicación web de finanzas personales para público hispanohablante.
Une el presupuesto mensual y una cartera de inversiones para responder:

1. ¿Cuánto puedo gastar hasta fin de mes?
2. ¿Qué explica el cambio de mi Patrimonio?

Proyecto final de Metodología para el Desarrollo de Sistemas, Universidad
Tecnológica de Panamá, grupo 1M321.

**En producción:** <https://okane-utp.northcentralus.cloudapp.azure.com>

## Estado actual

El equipo completó los 25 tickets del plan original (#4–#25 y #30–#32).
GitHub también registra como cerrados los tickets posteriores #72 y #75.
El [issue #3](https://github.com/Wcno/okane/issues/3), ya cerrado, conserva
la revisión y la aprobación de la especificación.

| Área | Estado |
|---|---|
| Producto, glosario, matrices de casos de uso y sistema de diseño | Documentados |
| Especificación, contratos y ADR 0001 a 0007 | Aprobados |
| Tickets de implementación | Todos cerrados |
| Pruebas | Unitarias del frontend, HTTP de ambos servicios, smoke test del stack y Playwright en escritorio y móvil |
| Producción | VM en Azure con despliegue automático desde `main` ([docs/deployment.md](docs/deployment.md)) |

La [guía de despliegue](docs/deployment.md) detalla la configuración de SMTP
para recuperar contraseñas por correo y de Twelve Data para obtener
cotizaciones del proveedor.

## Alcance

La [especificación](docs/spec.md) aprobada cubre 80 historias de usuario y 63
casos de uso, entre ellos los 28 casos originales del curso. También permite gestionar las siguientes operaciones.

- Ingresos, Transferencias y reservas de Pagos recurrentes que quedan
  comprometidas hasta que el Usuario las confirma o las cancela.
- Clasificación de Ingresos por Fuente y consulta de totales mensuales.
- Una Vista de Movimientos con filtros para los seis tipos de registro.
- Proyecciones de ahorro e inversión con hasta tres escenarios.
- Preferencias visuales por Usuario.
- Una sección de criptomonedas con su valor, costo y ganancia, aparte de las acciones.
- Una API pública autenticada para scripts personales, con OpenAPI y un ejemplo
  en Google Apps Script.

Los 28 casos del curso necesitan 13 de los 25 tickets del plan original, ver la
[ruta mínima](docs/plan-de-trabajo.md#ruta-mínima-para-los-28-casos-del-curso).

## Ejecutar el sistema completo

Requisitos: Git y Docker con Compose.

```shell
test -f .env || cp .env.example .env
docker compose up --build --wait
```

Abre <http://localhost:8000>. [.env.example](.env.example) documenta cada
variable que lee Compose. Sus valores son de ejemplo para uso local y el
sistema solo escucha en esta computadora; reemplaza los secretos antes de
definir `WEBAPP_BIND=0.0.0.0` para entrar desde otros dispositivos.

| Dirección | Respuesta |
|---|---|
| `/register`, `/login`, `/logout` | Crear usuario, iniciar y cerrar sesión; las demás pantallas exigen sesión |
| `/forgot-password`, `/reset-password/:token` | Pedir por correo un enlace de recuperación y elegir con él una contraseña nueva |
| `/profile/change-password` | Cambiar la contraseña con la actual; las otras sesiones terminan |
| `/dashboard` y las demás pantallas | El frontend, servido por `webapp` |
| `/api/health` | Disponibilidad de `api-service` y `api-db`, reenviada por `webapp` |
| `/health` | Disponibilidad de `webapp` y `webapp-db` |

Una sesión termina tras `SESSION_IDLE_DAYS` días sin uso, 14 por defecto;
`docker compose exec webapp python manage.py clearsessions` borra las vencidas.
Define `WEBAPP_HTTPS=true` cuando `webapp` se sirva por HTTPS. Esa opción supone
un proxy inverso que termina TLS, reenvía `Host` y define `X-Forwarded-Proto` y
`X-Forwarded-For`, descartando cualquier valor que haya enviado el cliente.
`webapp` confía entonces en esos encabezados para comprobar el origen en CSRF y
contar los intentos por cliente, y envía sus cookies solo por HTTPS. Tras cinco inicios de sesión fallidos seguidos para un correo,
o desde una misma dirección, en 15 minutos, `/auth/login` responde `429` con
`Retry-After` hasta que termina la ventana. `/auth/forgot-password` cuenta cada
solicitud de la misma forma, aparte de los inicios de sesión. `/auth/register`
admite `REGISTRATIONS_PER_ORIGIN` registros por dirección en esos 15 minutos, 40
por defecto.

Un enlace de recuperación de contraseña sirve una sola vez, durante
`PASSWORD_RESET_MINUTES` minutos, 60 por defecto. Se arma sobre
`WEBAPP_PUBLIC_ORIGIN`, que por defecto es `http://localhost:WEBAPP_PORT`;
defínelo cuando se entre a Okane con otro nombre. Mientras `EMAIL_HOST` no
indique un servidor SMTP, los mensajes se imprimen en vez de enviarse:
`docker compose logs webapp` muestra cada uno con su enlace.

El envío de recuperaciones corre en una cola acotada en segundo plano (dos
workers y hasta 32 solicitudes pendientes por proceso web), para que la
latencia del SMTP no revele qué correos están registrados. El envío es de mejor
esfuerzo: un reinicio del proceso o una cola llena pueden descartar mensajes
pendientes, y el Usuario puede pedir otro enlace. Los correos desconocidos
siguen el mismo camino.

Solo `webapp` publica un puerto. `docker compose ps` muestra qué contenedor no
está sano y `bash scripts/smoke-test.sh` comprueba el sistema en marcha.
Detenlo con `docker compose down`; agrega `--volumes` para borrar también las
bases de datos.

## Ver el valor de las inversiones

En **Panel → Patrimonio** se distinguen el valor de las posiciones y el
efectivo del bróker. En **Inversiones → Posiciones** se ven las unidades,
el costo, la ganancia o pérdida sobre las unidades abiertas y el origen y la
fecha de cada precio. El cierre diario puede ser de una sesión anterior.
Okane no ofrece precios intradía. Puedes [probar el flujo de mercado en un
entorno aislado](docs/use-case-verification.md#prueba-opcional-con-el-proveedor).

1. Para activar la consulta de mercado, guarda tu clave personal de
   [Twelve Data](https://twelvedata.com/) en `TWELVE_DATA_API_KEY` en el
   archivo local `.env` y usa `QUOTES_PROVIDER=auto`. Si antes elegiste
   `sample`, cambia ese valor. La clave se queda en el servidor.
2. Ejecuta `docker compose up --build --detach --wait`. Busca un símbolo,
   confirma el proveedor, la bolsa y la moneda en el resultado y registra
   una compra. Una vez confirmada, Okane pide el último cierre disponible
   en USD. También se puede usar **Actualizar cierre** cuando haga falta.
3. Si falla el proveedor, se conserva el último dato válido. Para ajustar el
   importe usa **Corregir precio**. El precio más reciente manda y, a igualdad
   de fecha, se prefiere tu corrección. El cierre sigue visible junto a ella.

Sin clave, `auto` ofrece 25 Activos de ejemplo. Estos permiten practicar
operaciones y fijar precios manuales. Las posiciones de ejemplo previas
conservan su identidad hasta una [reasignación explícita](docs/deployment.md#activación-del-catálogo-y-cierres-diarios).
Al actualizar desde una versión anterior, los precios de muestra y los
cierres sin verificación salen de los cálculos. Esto puede cambiar el
Patrimonio y el Rendimiento que se mostraban, incluso en meses anteriores.
Las operaciones, correcciones y cotizaciones antiguas se conservan.

Consulta los [criterios de validación y uso de datos](docs/adr/0006-asset-search-provider.md)
antes de ofrecer cotizaciones a terceros.

## Ejecutar solo el frontend

Requisitos: Git, **Node.js 26** y **npm 11**. El `.nvmrc` del frontend declara
la versión mayor de Node. Iniciar sesión necesita `webapp`, así que primero
levanta el sistema completo; el servidor de desarrollo le reenvía `/auth`,
`/api` y `/health`.

```shell
cd webapp/frontend
npm ci
npm run dev
```

Abre la URL local que imprime Vite. Define `OKANE_BACKEND_URL` cuando el stack
no esté en <http://localhost:8000>.

## Comprobaciones de desarrollo

Ejecuta estos comandos desde `webapp/frontend`:

| Comando | Para qué sirve |
|---|---|
| `npm run dev` | Iniciar el servidor de desarrollo del frontend |
| `npm run typecheck` | Comprobar los tipos de TypeScript |
| `npm run lint` | Revisar el código con oxlint |
| `npm test` | Correr las pruebas de Vitest |
| `npm run build` | Generar el build del frontend en `dist/` |
| `npm run preview` | Servir localmente el build de producción |
| `npm run check` | Correr tipos, lint, pruebas y build juntos |

Cada servicio Django tiene pruebas HTTP. Necesitan **Python 3.14** y un
PostgreSQL accesible; define `DATABASE_HOST`, `DATABASE_USER` y
`DATABASE_PASSWORD` si no coinciden con los valores por defecto de
`config/settings.py`. Córrelas desde `api-service` o desde `webapp/backend`:

```shell
pip install -r requirements.txt
export DJANGO_SECRET_KEY=local-only INTERNAL_SERVICE_KEY=local-only
python manage.py test
```

Sin PostgreSQL, `python manage.py test --exclude-tag database` corre las
pruebas que no tocan la base de datos.

Las pruebas de navegador usan Playwright contra un stack en marcha, en anchos
de escritorio y de teléfono. `e2e/tests/journey.spec.ts` recorre todo el
producto como un Usuario (registro, Cuentas, Ingreso y Gasto, Presupuesto, Pago
recurrente, inversión, Panel, Estado de cuenta, preferencias, token y
eliminación del Usuario) y comprueba que un segundo Usuario no ve nada de eso;
las demás specs profundizan en cada área. El [mapa de verificación](docs/use-case-verification.md)
identifica las pruebas de los 63 casos de uso. Usa un entorno de prueba
aislado con `QUOTES_PROVIDER=sample` o `auto` sin clave. Las fechas salen
del reloj del propio stack, en hora de Panamá. El CI las corre en cada pull
request después del smoke test, sobre una base de datos nueva, y guarda las
capturas y el reporte cuando una falla.

```shell
docker compose up --build --detach --wait --scale price-refresher=0
cd e2e
npm ci
npx playwright install chromium
npm test
```

Cada prueba registra sus propios Usuarios desde la misma dirección: antes de
levantar el stack, define `REGISTRATIONS_PER_ORIGIN=100000` en `.env`.

Define `E2E_BASE_URL` para probar un stack en otro puerto. El catálogo de
ejemplo no genera cotizaciones. Las pruebas simulan las respuestas del
proveedor y valoran las demás Posiciones por última operación o precio
manual. El CI desactiva `price-refresher` durante esos recorridos.

### Stacks en paralelo con worktrees

El checkout principal corre el stack con los nombres de contenedor que exige el
curso. Un git worktree puede correr su propio stack al lado:

```shell
bash scripts/worktree-stack.sh
docker compose up --build --detach --wait
```

El script escribe un `.env` ignorado por git, con un nombre de proyecto único y
un puerto libre, y un `compose.override.yaml` ignorado que quita los nombres
fijos de los contenedores.

## Documentación

| Documento | Para qué sirve |
|---|---|
| [PRODUCT.md](PRODUCT.md) | Público, objetivos del producto y restricciones |
| [GLOSSARY.md](GLOSSARY.md) | Vocabulario canónico del dominio en español |
| [docs/spec.md](docs/spec.md) | Especificación versionada con 80 historias de usuario |
| [docs/matrices.md](docs/matrices.md) | 63 casos de uso con rutas, endpoints, tablas y contenedores |
| [docs/contratos.md](docs/contratos.md) | Contratos verificables y ejemplos numéricos |
| [docs/adr/](docs/adr/) | Decisiones de arquitectura, ADR 0001 a 0007 |
| [docs/claude-connector.md](docs/claude-connector.md) | Cómo registrar Gastos desde Claude con un token personal |
| [docs/plan-de-trabajo.md](docs/plan-de-trabajo.md) | Los 25 tickets en un orden de dependencias válido |
| [docs/team-review.md](docs/team-review.md) | Decisiones aprobadas y las que siguen abiertas |
| [docs/deployment.md](docs/deployment.md) | VM de producción en Azure, su configuración y el despliegue continuo |
| [docs/code-language.md](docs/code-language.md) | Nombres en inglés del código para el vocabulario en español |
| [DESIGN.md](DESIGN.md) | Sistema visual de la interfaz pública |

El [issue #3](https://github.com/Wcno/okane/issues/3) es el índice de la
especificación y registra la decisión del equipo. Cada ticket tiene criterios
de aceptación y dependencias nativas de GitHub.

## Idioma

- Textos de la interfaz, etiquetas accesibles y datos de presentación
  localizados: **español**, con su traducción al inglés en
  `webapp/frontend/src/i18n`.
- Código fuente, identificadores, nombres de archivo, comentarios, descripciones
  de pruebas y mensajes de commit: **inglés**.

## Arquitectura

El curso fija cuatro contenedores; en producción y en Compose corre además
`price-refresher`, que comprueba qué cierres diarios faltan y espera 15
minutos entre rondas. Usa la imagen de `api-service` y no atiende solicitudes.

| Contenedor | Tecnología | Responsabilidad |
|---|---|---|
| `webapp` | React + Django 5.2 | Interfaz pública, autenticación y reenvío de `/api/*` |
| `webapp-db` | PostgreSQL 17 | Usuarios, credenciales y sesiones |
| `api-service` | Django REST | Cuentas, Movimientos, Presupuestos e inversiones |
| `api-db` | PostgreSQL 17 | Registros financieros |

El navegador se comunica con `webapp`, que valida la sesión y reenvía las
solicitudes financieras a `api-service` con una credencial interna y la
identidad del usuario. Los scripts acceden a la API pública en `/api/v1`
con un token personal en `Authorization: Bearer <token>`. El contrato se
puede consultar en `/api/v1/openapi.json`. Claude registra Gastos a través de
`/mcp` con el mismo tipo de token.
Véanse los [contratos de la API](docs/contratos.md) y el
[ADR sobre el punto de entrada](docs/adr/0001-webapp-como-unico-punto-de-entrada.md).

## Cómo contribuir

1. Toma un ticket con la etiqueta `ready-for-agent` cuyos bloqueos estén
   cerrados, y crea una rama desde el `main` actual con un nombre en inglés,
   por ejemplo `feat/accounts-derived-balance`.
2. Escribe commits pequeños con
   [Conventional Commits](https://www.conventionalcommits.org/):
   `feat(accounts): create spending accounts`.
3. Abre un pull request con la plantilla. Su título también sigue Conventional
   Commits, porque se convierte en el commit combinado (squash) en `main`.
4. Haz el merge cuando el CI pase y luego borra la rama. Cada merge a `main`
   que pase el CI se despliega a producción.
5. Un cambio de alcance va primero a la especificación y después a los tickets
   y sus dependencias.

## CI y entrega

Cada pull request y cada commit en `main` corre:

- **frontend:** instalación exacta desde el lockfile, tipos, lint, pruebas y build.
- **api-service** y **webapp:** comprobaciones de Django, verificación de
  migraciones y pruebas HTTP contra PostgreSQL.
- **compose:** construye y levanta los contenedores desde `.env.example`, corre
  `scripts/smoke-test.sh` contra el sistema en marcha y luego las pruebas de
  Playwright en escritorio y móvil.
- En los pull requests, **conventions** comprueba que el título y los mensajes
  de commit sigan Conventional Commits.

Las actions están fijadas por commit y el workflow tiene permisos de solo
lectura. Dependabot propone cada semana actualizaciones de npm, pip, imágenes
de Docker y actions.

El sistema completo corre en una VM de Azure
([docs/deployment.md](docs/deployment.md)). Cuando el CI pasa en `main`, el
workflow Deploy construye las imágenes, las publica en GitHub Container
Registry y reinicia el stack en la VM. Se activa con la variable
`DEPLOY_ENABLED=true`, `DEPLOY_HOST` y los secretos del environment
`production`.

La protección de la rama `main` todavía no está activa.

## Trabajo con asistentes

Codex lee [AGENTS.md](AGENTS.md); Claude Code lo importa a través de
[CLAUDE.md](CLAUDE.md). Ambos leen [HANDOFF.md](HANDOFF.md) para conocer el
último punto de control y lo verifican contra el repositorio. Un asistente
empieza un ticket solo cuando se le pide. Los commits quedan con la identidad
de Git de quien contribuye, sin trailers de coautoría de IA.

En Claude Code, `/ticket-loop [issues]` trabaja de forma autónoma los tickets
listos: un `ticket-worker` construye cada uno en su propio worktree y luego el
CI, una revisión `ui-qa` en Chrome y una revisión de código lo validan antes de
marcar su PR como listo. Los PR se apilan sobre los PR de sus bloqueos, para
que el trabajo siga mientras esperan revisión. Un stack se integra desde abajo
con "Create a merge commit"; el squash reescribe los commits que comparten los
PR de arriba. Los agentes están en [.claude/agents](.claude/agents) y el
procedimiento en
[.claude/skills/ticket-loop](.claude/skills/ticket-loop/SKILL.md).

## Licencia

Okane se distribuye bajo la
[GNU Affero General Public License v3.0](LICENSE). Puedes usarlo, modificarlo
y redistribuirlo. Si ofreces una versión modificada como servicio en red, debes
publicar su código fuente bajo la misma licencia.
