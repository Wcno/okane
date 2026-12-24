# Verificación de los casos de uso

Este documento relaciona cada uno de los 63 casos de uso de
[matrices.md](matrices.md) con las pruebas de navegador de
[e2e/tests](../e2e/tests) que lo recorren. Sirve para revisar qué comprueba
cada prueba, encontrar la spec que hay que tocar cuando cambia un caso y
registrar el resultado de cada verificación completa.

Los nombres de los casos y su orden son los de la matriz de interfaces y
navegación. Las pruebas unitarias del frontend y las pruebas HTTP de `webapp`
y `api-service` complementan este mapa, pero aquí solo se citan cuando cubren
algo que las pruebas de navegador dejan fuera a propósito.

## Cómo leer el mapa

Cada fila nombra la spec con un enlace y cita los títulos de sus pruebas tal
como aparecen en el código, para que se puedan buscar o lanzar con `-g`. Los
títulos que el código genera para ambos temas terminan en `in light` o
`in dark`, y aquí se citan sin ese sufijo. Todas las pruebas corren en los
proyectos `desktop` (1440 px) y `mobile` (390 px), salvo las pocas que se
omiten en uno de ellos.

La columna Vía indica cómo ocurre la acción principal del caso.

| Vía | Significado |
|---|---|
| Navegador | El Usuario completa el caso en la pantalla y la prueba comprueba lo que ve. Casi todas las pruebas crean el Usuario y los registros previos por HTTP con los ayudantes de [support/ledger.ts](../e2e/tests/support/ledger.ts) y [support/session.ts](../e2e/tests/support/session.ts) para ir directo al caso. |
| API pública | La prueba llama a `/api/v1` con un token personal y sin cookie, como lo haría un script del Usuario. |
| Simulada | Además del recorrido real, la prueba intercepta una respuesta en el navegador para provocar un fallo de red, un servicio caído o un proveedor de cotizaciones que el stack de pruebas no tiene. |

## Cómo lanzar la verificación

La verificación sigue el [README](../README.md#comprobaciones-de-desarrollo) y el job `compose` del
CI. Corre contra un stack en marcha con `price-refresher` apagado y una base
de datos que nunca haya guardado un precio cotizado. Si no existe `.env`, se
copia de `.env.example` como hace el CI.

```shell
docker compose up --build --detach --wait --scale price-refresher=0
bash scripts/smoke-test.sh
cd e2e
npm ci
npx playwright install chromium
npm run typecheck
npm test
```

Para repetir solo un caso o una spec se usa el título o el archivo.

```shell
npx playwright test use-cases.spec.ts
npx playwright test -g "accounts lifecycle" --project=desktop
```

`E2E_BASE_URL` apunta las pruebas a un stack en otro puerto. Las pruebas de
recuperación de contraseña leen el enlace en el registro del contenedor
`webapp` con `docker compose logs`, desde la raíz del repositorio, así que ese
stack debe ser el proyecto de Compose del mismo checkout o worktree. El stack
usa `QUOTES_PROVIDER=auto` sin clave o `QUOTES_PROVIDER=sample`. Así, las
búsquedas usan el catálogo de ejemplo y no se guardan cierres ficticios.

## Resultados

Verificación local en dos proyectos aislados de Docker Compose con PostgreSQL.
El segundo se usó únicamente para contrastar cierres reales.

| Dato | Valor |
|---|---|
| Fecha | 16 de diciembre de 2026 |
| Base y cambios verificados | `caae933` con los cambios locales de [#99](https://github.com/Wcno/okane/issues/99) en `fix/financial-integrity` |
| Entorno de la suite | `okane-integrity` en LabDocker, aplicación compilada en el puerto 8196, sin credenciales de mercado |

| Comprobación | Comando | Resultado |
|---|---|---|
| Servicios y conexión | `bash scripts/smoke-test.sh` | 10 comprobaciones correctas |
| API financiera | `python manage.py test --noinput` en `api-service` | 676 aprobadas |
| Aplicación web | `python manage.py test --noinput` en `webapp` | 148 aprobadas |
| Tipos de las pruebas | `npm run typecheck` en `e2e` | Correctos |
| Frontend | `npm run typecheck`, `npm run lint`, `npm test` y `npm run build` en `webapp/frontend` | Correctos, 414 aprobadas |
| Suite completa en escritorio y móvil | `npm test` | 445 aprobadas y 3 omitidas a propósito por dispositivo, sin fallos (18.3 min) |
| Specs añadidas para esta verificación | `npx playwright test use-cases.spec.ts filter-integrity.spec.ts session-isolation.spec.ts` | 40 aprobadas dentro de la suite completa |

## Autenticación y usuarios

| # | Caso de uso | Qué se prueba | Vía | Pruebas |
|---|---|---|---|---|
| 1 | Registrar usuario | Registro desde el login con regreso a la pantalla pedida, correo ya usado y contraseña corta antes de enviar | Navegador | [auth](../e2e/tests/auth.spec.ts) `a visitor is sent to login and comes back after registering`, `registering with an email already in use says what happened`, `a short password is explained before it is sent`. [journey](../e2e/tests/journey.spec.ts) |
| 2 | Iniciar sesión | Login solo con teclado, contraseña incorrecta sin revelar si el correo existe y Usuario con sesión enviado al Panel. Tras caducar la sesión, el mismo Usuario vuelve a su pantalla y otro Usuario de la pestaña entra al Panel | Navegador | [auth](../e2e/tests/auth.spec.ts) `login works with the keyboard alone`, `a wrong password does not reveal whether the email exists`, `a signed-in User who opens login goes to the Panel`. [session-isolation](../e2e/tests/session-isolation.spec.ts) `Back after a sign-out cannot replay a financial confirmation from the previous User`, `Forward after session expiry keeps old confirmation text out of the new session`, `the same User signing in again after an expiry goes back to the screen they had open` |
| 3 | Solicitar recuperación de contraseña | Envío del enlace, correo mal formado y regreso al destino pedido tras recuperar | Navegador | [password](../e2e/tests/password.spec.ts) `a User who forgot the password gets a link, sets a new one and signs in`, `a malformed email is explained before asking for a link`. [auth](../e2e/tests/auth.spec.ts) `returning from recovery keeps the intended destination` |
| 4 | Restablecer contraseña | Nueva contraseña con el enlace, segundo uso rechazado, enlace nunca emitido, contraseña corta, cierre de la sesión previa y revocación de dos tokens comprobada en Integraciones | Navegador | [password](../e2e/tests/password.spec.ts) `a User who forgot the password gets a link, sets a new one and signs in`, `a link that was never issued is explained when the password is sent`, `a short new password is explained before it is sent`, `resetting the password revokes every personal token in the list of integrations` |
| 5 | Cambiar contraseña | Pide la contraseña actual, conserva la sesión abierta y revoca todos los tokens personales, comprobado en Integraciones y en la API de sesión | Navegador | [password](../e2e/tests/password.spec.ts) `changing the password asks for the current one and keeps this session`, `the change password screen needs a session`. [use-cases](../e2e/tests/use-cases.spec.ts) `changing the password revokes every personal token` |
| 6 | Cerrar sesión | Salida con un clic y con teclado, la pantalla `/logout` solo pregunta, y el siguiente Usuario de la misma pestaña no recibe avisos, formularios ni catálogos de la sesión anterior, incluso si una consulta llega tarde | Navegador | [auth](../e2e/tests/auth.spec.ts) `one click on the in-app control signs out at once`, `the in-app sign-out control works with the keyboard alone`, `opening the logout screen only asks; the session stays open`, `signing out works with the keyboard alone`. [session-isolation](../e2e/tests/session-isolation.spec.ts) |
| 7 | Eliminar usuario | Borra el Usuario, sus datos y preferencias, cierra la sesión y libera el correo. Si `api-service` no responde no se borra nada y se puede reintentar | Navegador y Simulada | [user-delete](../e2e/tests/user-delete.spec.ts) `removes the User and the data, ends the session and frees the email`, `says that nothing was deleted when the financial service does not respond, and lets the User retry`. [settings](../e2e/tests/settings.spec.ts) `deleting the User erases the preferences with them`. [journey](../e2e/tests/journey.spec.ts) |

## Gestión de cuentas

| # | Caso de uso | Qué se prueba | Vía | Pruebas |
|---|---|---|---|---|
| 8 | Consultar cuentas | Grupos por tipo, Saldo total, grupo de archivadas incluido en los totales | Navegador | [accounts](../e2e/tests/accounts.spec.ts) `accounts lifecycle`. [use-cases](../e2e/tests/use-cases.spec.ts) `an Account with movements is archived from its delete screen and keeps its Balance in the totals`. [journey](../e2e/tests/journey.spec.ts) |
| 9 | Crear cuenta | Cuentas de gasto y deuda, ahorro con tasa anual, inversión cuyo Saldo inicial cuenta como primer Aporte, errores por campo y Saldo inicial de más de doce dígitos | Navegador | [accounts](../e2e/tests/accounts.spec.ts) `accounts lifecycle`, `an Account form clears a field's error as soon as that field changes`, `an opening balance past twelve digits says it is too large`. [use-cases](../e2e/tests/use-cases.spec.ts) `a savings Account keeps its interest rate and an investment one counts its opening balance as the first Aporte` |
| 10 | Editar cuenta | Cambio de nombre sin campo de Saldo inicial y tasa conservada al editar | Navegador | [accounts](../e2e/tests/accounts.spec.ts) `accounts lifecycle`. [use-cases](../e2e/tests/use-cases.spec.ts) `a savings Account keeps its interest rate and an investment one counts its opening balance as the first Aporte` |
| 11 | Eliminar cuenta | Sin movimientos se elimina, con movimientos se archiva y su Saldo sigue en los totales, con reglas o reservas pendientes se rechaza | Navegador | [accounts](../e2e/tests/accounts.spec.ts) `accounts lifecycle`. [use-cases](../e2e/tests/use-cases.spec.ts) `an Account with movements is archived from its delete screen and keeps its Balance in the totals`. [recurring-payments](../e2e/tests/recurring-payments.spec.ts) `an Account with rules or pending reservations cannot be archived and says why` |
| 12 | Consultar estado de cuenta | Estado de una Cuenta de inversión y de una de gasto con sus movimientos y enlaces de edición, y Cuenta ajena no encontrada | Navegador | [account-statement](../e2e/tests/account-statement.spec.ts) `account statement of an investment account`, `account statement of a spending account`, `account statement of an account that is not the Users`. [journey](../e2e/tests/journey.spec.ts) |

## Gestión de categorías

| # | Caso de uso | Qué se prueba | Vía | Pruebas |
|---|---|---|---|---|
| 13 | Consultar categorías | Lista con las Categorías iniciales y las creadas | Navegador | [categories](../e2e/tests/categories.spec.ts) `categories lifecycle` |
| 14 | Crear categoría | Creación con icono y su oferta al crear Presupuestos | Navegador | [categories](../e2e/tests/categories.spec.ts) `categories lifecycle` |
| 15 | Editar categoría | Cambio de nombre de una Categoría creada y de una inicial, y Categoría ajena no encontrada | Navegador | [categories](../e2e/tests/categories.spec.ts) `categories lifecycle`, `an initial Category can be renamed, and another User's Category is not here` |
| 16 | Archivar categoría | Archivo de una Categoría usada, borrado de una sin uso y rechazo mientras tiene Pagos recurrentes | Navegador | [categories](../e2e/tests/categories.spec.ts) `categories lifecycle`, `archiving is refused while the Category has recurring payments` |

## Gestión de presupuestos

| # | Caso de uso | Qué se prueba | Vía | Pruebas |
|---|---|---|---|---|
| 17 | Consultar presupuestos | Gastado y Restante del mes, meses pasados, copia al empezar un mes nuevo y totales que no se mezclan al cambiar de mes | Navegador | [budgets](../e2e/tests/budgets.spec.ts) `budgets lifecycle`, `a past month can be browsed and its Budget edited`, `a new month starts with the previous Budgets`. [filter-integrity](../e2e/tests/filter-integrity.spec.ts) `the totals of the month left leave while the next one loads` |
| 18 | Crear presupuesto | Creación, segundo Presupuesto de la misma Categoría y mes rechazado con el borrador intacto y campos faltantes | Navegador | [budgets](../e2e/tests/budgets.spec.ts) `budgets lifecycle`, `a second Budget for the same Category and month is refused and the draft stays`, `the form says what is missing before sending, and an unknown Budget is not here` |
| 19 | Editar presupuesto | Edición en el mes actual y en un mes pasado | Navegador | [budgets](../e2e/tests/budgets.spec.ts) `budgets lifecycle`, `a past month can be browsed and its Budget edited` |
| 20 | Eliminar presupuesto | Borrado sin que se repita la copia del mes anterior | Navegador | [budgets](../e2e/tests/budgets.spec.ts) `budgets lifecycle`, `a new month starts with the previous Budgets` |

## Gestión de gastos

| # | Caso de uso | Qué se prueba | Vía | Pruebas |
|---|---|---|---|---|
| 21 | Consultar gastos | Lista por días, páginas, carga con fallo y reintento, y Gasto ajeno o inexistente | Navegador y Simulada | [expenses](../e2e/tests/expenses.spec.ts) `expenses lifecycle`, `the list shows the next page on request and keeps day headings`, `the list shows loading, explains a failure and recovers on retry`, `an Expense that is not the User's, or does not exist, is not found` |
| 22 | Registrar gasto | Formulario completo y registro rápido desde cualquier pantalla y desde el Panel, Restante real, fecha futura, sin conexión, más de doce dígitos y coma decimal. El aviso del registro rápido no pasa al siguiente Usuario | Navegador y Simulada | [expenses](../e2e/tests/expenses.spec.ts) `expenses lifecycle`, `the quick form proposes the last Account used, saves for real and lowers its Balance`, `registering rejects a future date and keeps the typed values`, `a save that fails offline is explained and can be repeated`, `an amount past twelve digits says it is too large`, `a comma works as the decimal separator`. [budgets](../e2e/tests/budgets.spec.ts) `the quick form reads the real Restante and accepts an Expense that exceeds the Budget`. [dashboard](../e2e/tests/dashboard.spec.ts) `an Expense registered from the Panel updates Disponible and Restante without reloading`. [filter-integrity](../e2e/tests/filter-integrity.spec.ts) `the Restante hint names the month of an Expense dated in another month`. [session-isolation](../e2e/tests/session-isolation.spec.ts) |
| 23 | Editar gasto | Corrección de un Gasto, también en una Cuenta archivada después, y su efecto en el Panel | Navegador | [expenses](../e2e/tests/expenses.spec.ts) `expenses lifecycle`, `an Expense on an Account archived since can still be corrected and deleted`. [dashboard](../e2e/tests/dashboard.spec.ts) `the monthly breakdown survives a history outage and links to the exact records behind it` |
| 24 | Eliminar gasto | Borrado, también en una Cuenta archivada después, y su efecto en el Panel | Navegador | [expenses](../e2e/tests/expenses.spec.ts) `expenses lifecycle`, `an Expense on an Account archived since can still be corrected and deleted`. [dashboard](../e2e/tests/dashboard.spec.ts) `the monthly breakdown survives a history outage and links to the exact records behind it` |

## Gestión de ingresos

| # | Caso de uso | Qué se prueba | Vía | Pruebas |
|---|---|---|---|---|
| 25 | Consultar ingresos | Lista por días, páginas, carga con fallo y reintento, e Ingreso ajeno o inexistente | Navegador y Simulada | [incomes](../e2e/tests/incomes.spec.ts) `incomes lifecycle`, `the list pages on request, keeps day headings and the keyboard where it was`, `the list shows loading, explains a failure and recovers on retry`, `an Income that is not the User's, or does not exist, is not found` |
| 26 | Registrar ingreso | Registro con y sin Fuente de ingreso, errores por campo y fallo sin conexión | Navegador y Simulada | [incomes](../e2e/tests/incomes.spec.ts) `incomes lifecycle`, `registering shows what is wrong, clears each error on change and keeps what was typed`, `a save that fails offline is explained and can be repeated`. [income-sources](../e2e/tests/income-sources.spec.ts) `income sources lifecycle` |
| 27 | Editar ingreso | Corrección sin ofrecer Cuentas de inversión y con la Cuenta archivada solo para sus propios Ingresos | Navegador | [incomes](../e2e/tests/incomes.spec.ts) `incomes lifecycle`, `an investment Account is not offered and an archived one only to its own Incomes` |
| 28 | Eliminar ingreso | Borrado, también en una Cuenta archivada | Navegador | [incomes](../e2e/tests/incomes.spec.ts) `incomes lifecycle`, `an investment Account is not offered and an archived one only to its own Incomes` |

## Gestión de fuentes de ingreso

| # | Caso de uso | Qué se prueba | Vía | Pruebas |
|---|---|---|---|---|
| 29 | Consultar fuentes de ingreso | Totales del mes por Fuente, grupo Sin fuente, cambio de mes y acceso desde el menú | Navegador | [income-sources](../e2e/tests/income-sources.spec.ts) `income sources lifecycle`, `the menu reaches the income sources, which move from month to month` |
| 30 | Crear fuente de ingreso | Creación y uso en un Ingreso | Navegador | [income-sources](../e2e/tests/income-sources.spec.ts) `income sources lifecycle` |
| 31 | Editar fuente de ingreso | Nombre vacío, nombre repetido rechazado con el borrador intacto, y cambio de nombre que conserva los Ingresos y se ve en ellos | Navegador | [use-cases](../e2e/tests/use-cases.spec.ts) `renaming an Income Source keeps its Incomes and shows the new name on them` |
| 32 | Archivar fuente de ingreso | Archivo de una Fuente con Ingresos y borrado de una sin ellos | Navegador | [income-sources](../e2e/tests/income-sources.spec.ts) `income sources lifecycle` |

## Gestión de transferencias

| # | Caso de uso | Qué se prueba | Vía | Pruebas |
|---|---|---|---|---|
| 33 | Consultar transferencias | Lista por días, páginas, carga con fallo y reintento, y Transferencia ajena o inexistente | Navegador y Simulada | [transfers](../e2e/tests/transfers.spec.ts) `transfers lifecycle`, `the list shows the next page on request and keeps day headings`, `the list shows loading, explains a failure and recovers on retry`, `a Transfer that is not the User's, or does not exist, is not found` |
| 34 | Registrar transferencia | Registro, Aporte al entrar en una Cuenta de inversión, errores, fallo sin conexión y Cuenta archivada con el formulario abierto | Navegador y Simulada | [transfers](../e2e/tests/transfers.spec.ts) `transfers lifecycle`, `a Transfer into an investment Account is an Aporte`, `registering shows what is wrong, keeps the typed values and clears each error on change`, `a save that fails offline is explained and can be repeated`, `an Account archived while the form is open is refused by api-service and the draft stays` |
| 35 | Editar transferencia | Corrección, también con una Cuenta archivada después | Navegador | [transfers](../e2e/tests/transfers.spec.ts) `transfers lifecycle`, `a Transfer touching an Account archived since can still be corrected and deleted` |
| 36 | Eliminar transferencia | Borrado, también con una Cuenta archivada después | Navegador | [transfers](../e2e/tests/transfers.spec.ts) `transfers lifecycle`, `a Transfer touching an Account archived since can still be corrected and deleted` |

## Pagos recurrentes

| # | Caso de uso | Qué se prueba | Vía | Pruebas |
|---|---|---|---|---|
| 37 | Consultar pagos recurrentes | Reglas y reservas, reservas de meses anteriores pendientes en orden y carga con fallo y reintento | Navegador y Simulada | [recurring-payments](../e2e/tests/recurring-payments.spec.ts) `rules lifecycle`, `reservations from earlier months stay pending, oldest first`, `the list shows loading, explains a failure and recovers on retry` |
| 38 | Crear pago recurrente | Creación, errores sin perder lo escrito y rechazo de un inicio de hace más de 12 meses | Navegador | [recurring-payments](../e2e/tests/recurring-payments.spec.ts) `rules lifecycle`, `creating a rule shows what is wrong without losing what was typed`, `a start more than twelve months back is refused` |
| 39 | Editar pago recurrente | Edición de la regla | Navegador | [recurring-payments](../e2e/tests/recurring-payments.spec.ts) `rules lifecycle` |
| 40 | Eliminar pago recurrente | Borrado de la regla que conserva la reserva ya creada | Navegador | [recurring-payments](../e2e/tests/recurring-payments.spec.ts) `rules lifecycle` |
| 41 | Confirmar ocurrencia de pago | Confirmación que crea el Gasto con su origen, fecha inválida, reserva ya resuelta y confirmación desde el Panel sin descontar dos veces | Navegador | [recurring-payments](../e2e/tests/recurring-payments.spec.ts) `confirming and cancelling reservations`, `confirming rejects a bad date and keeps what was typed; a resolved reservation says so`. [dashboard](../e2e/tests/dashboard.spec.ts) `confirming an overdue payment from the Panel moves its money once` |
| 42 | Cancelar ocurrencia de pago | Cancelación sin Gasto, de una o de todas las pendientes de una regla, y reserva ya resuelta | Navegador | [recurring-payments](../e2e/tests/recurring-payments.spec.ts) `confirming and cancelling reservations`, `every reservation of a rule created by mistake is cancelled at once`, `confirming rejects a bad date and keeps what was typed; a resolved reservation says so` |

## Panel

| # | Caso de uso | Qué se prueba | Vía | Pruebas |
|---|---|---|---|---|
| 43 | Consultar panel | Disponible, Comprometido y Restante reales, Ingresos y Gastos del mes con Ahorro neto, Posiciones y efectivo del bróker por separado, enlaces a los registros exactos, desglose que sigue visible si falla la historia, evolución del Patrimonio y secciones según las preferencias | Navegador y Simulada | [dashboard](../e2e/tests/dashboard.spec.ts) `the first Account leads back to the Panel with real available funds`, `a new User lands on the Panel, sees what to do first and the figures stay theirs`, `the Panel shows the real figures of the month`, `the monthly breakdown survives a history outage and links to the exact records behind it`. [net-worth](../e2e/tests/net-worth.spec.ts) `the Panel splits the month's change and shows the evolution as a chart and a table`, `an Account that starts this month is shown apart and never called savings or return`. [settings](../e2e/tests/settings.spec.ts). [journey](../e2e/tests/journey.spec.ts) |

## Proyección

La interfaz retiró Proyección y sus exportaciones (#107). Los enlaces antiguos
llevan a Cuentas o Inversiones y el menú ya no la ofrece. La API conserva el
cálculo por compatibilidad y sus pruebas siguen vigentes.

| # | Caso de uso | Qué se prueba | Vía | Pruebas |
|---|---|---|---|---|
| 44 | Proyectar saldo de ahorro | Retirado de la interfaz: `/savings/projection` lleva a Cuentas y el menú no ofrece Proyección. La API conserva los límites del plazo y del importe, rechaza tasas negativas en ahorro y no cambia el Saldo | API y Navegador | [projection](../e2e/tests/projection.spec.ts) `the old /savings/projection link opens /accounts`, `the projection API compares up to three scenarios and checks each limit on its own` |
| 45 | Proyectar inversión y comparar escenarios | Retirado de la interfaz: `/investments/projection` lleva a Inversiones. La API acepta hasta tres escenarios y rechaza el cuarto | API y Navegador | [projection](../e2e/tests/projection.spec.ts) `the old /investments/projection link opens /investments/dashboard`, `the projection API compares up to three scenarios and checks each limit on its own` |

## Portafolio de inversión

| # | Caso de uso | Qué se prueba | Vía | Pruebas |
|---|---|---|---|---|
| 46 | Consultar dashboard de inversiones | Ganancia y pérdida, Aporte neto que cambia con Transferencias sin cambiar el Rendimiento y porcentaje sin Aporte neto positivo | Navegador | [investments-dashboard](../e2e/tests/investments-dashboard.spec.ts) `dashboard and performance show a gain, then a loss`, `a transfer in and a withdrawal change the Net Contribution, not the Return`, `the percent does not apply without a positive Net Contribution` |
| 47 | Registrar compra de activos | Compra desde Posiciones, efectivo insuficiente con aviso, unidades con ocho decimales, errores por campo, búsqueda por mercado con fallo y reintento, selector accesible y falta de Cuenta de inversión | Navegador y Simulada | [investments](../e2e/tests/investments.spec.ts) `buy and sell lifecycle`, `a purchase without enough cash warns first and is accepted anyway`, `fractional units with eight decimals are kept`, `an empty form names every field that needs a fix and each error clears as it is fixed`, `the search keeps markets apart, explains an empty result and never submits the operation`, `a search that cannot connect says so and works again on retry`, `without an investment Account a purchase asks for one first`. [a11y-polish](../e2e/tests/a11y-polish.spec.ts) `the Asset picker is a combobox: it searches while typing and walks its options with the keys` |
| 48 | Registrar venta de activos | Venta desde la Posición con Activo y Cuenta ya elegidos y venta de más unidades rechazada | Navegador | [investments](../e2e/tests/investments.spec.ts) `buy and sell lifecycle`, `selling more units than the Position holds is refused and keeps what was typed`. [a11y-polish](../e2e/tests/a11y-polish.spec.ts) `a Position is sold with its Asset and Account already chosen` |
| 49 | Registrar dividendo | Dividendo que suma efectivo, comisiones visibles y dividendo de un Activo no poseído rechazado | Navegador | [dividends-commissions](../e2e/tests/dividends-commissions.spec.ts) `dividends and commissions`, `a dividend of an Asset the User does not hold is refused next to the Asset` |
| 50 | Consultar posiciones de inversión | Un Activo en dos Cuentas como una Posición con promedio ponderado, peso de cada Posición, recuperación tras un fallo de carga, consulta al comprar, conservación del valor ante fallos y cierre en USD fechado junto a un precio fijado a mano | Navegador y Simulada | [investments](../e2e/tests/investments.spec.ts) `buy and sell lifecycle`, `the same Asset in two Accounts is one Position with a weighted average`, `each share is a portion of the portfolio value`, `Positions that fail to load can be retried`, `a tab with an unavailable investment bundle can recover without signing in again`, `a purchase confirms once before its quote arrives and keeps its value through provider failures`, `a price refresh shows the dated USD close next to a manual override and preserves it on failure` |
| 51 | Consultar transacciones de inversión | Lista por días, páginas, acceso desde Posiciones y transacción ajena | Navegador | [investment-transactions](../e2e/tests/investment-transactions.spec.ts) `investment transactions lifecycle`, `the positions screen leads to the transactions`, `the list shows the next page on request and keeps the day headings`, `a transaction that is not the User’s is not here` |
| 52 | Editar transacción de inversión | Corrección rechazada si deja una venta sin unidades, corrección válida y edición de un dividendo | Navegador | [investment-transactions](../e2e/tests/investment-transactions.spec.ts) `investment transactions lifecycle`. [dividends-commissions](../e2e/tests/dividends-commissions.spec.ts) `dividends and commissions` |
| 53 | Eliminar transacción de inversión | Borrado rechazado si deja una venta sin unidades, borrado de la venta que devuelve el efectivo y borrado de un dividendo | Navegador | [investment-transactions](../e2e/tests/investment-transactions.spec.ts) `investment transactions lifecycle`. [dividends-commissions](../e2e/tests/dividends-commissions.spec.ts) `dividends and commissions` |
| 54 | Consultar rendimiento del portafolio | Rendimiento acumulado con ganancia y pérdida y Rendimiento de un periodo como diferencia de dos acumulados | Navegador | [investments-dashboard](../e2e/tests/investments-dashboard.spec.ts) `dashboard and performance show a gain, then a loss`, `the Return of a period is the difference between two cumulative Returns`. [journey](../e2e/tests/journey.spec.ts) |
| 55 | Corregir precio de referencia | Corrección desde Posiciones, precio positivo con ocho decimales como máximo, Activo desconocido y precio fijado que se conserva al consultar el cierre | Navegador y Simulada | [investments-dashboard](../e2e/tests/investments-dashboard.spec.ts) `dashboard and performance show a gain, then a loss`, `a price must be positive with eight decimals at most`, `an unknown Asset is not found`. [investments](../e2e/tests/investments.spec.ts) `a price refresh shows the dated USD close next to a manual override and preserves it on failure` |
| 56 | Consultar criptomonedas | Solo criptomonedas con su valor, costo y ganancia, aparte de las acciones | Navegador | [crypto](../e2e/tests/crypto.spec.ts) `the crypto section shows only cryptocurrencies` |

## Movimientos, Configuración e integraciones

| # | Caso de uso | Qué se prueba | Vía | Pruebas |
|---|---|---|---|---|
| 57 | Consultar vista de Movimientos | Filtros por tipo, Cuenta, fechas y Fuente desde la dirección, signo de los montos, elección explícita que prevalece sobre los filtros guardados, filas y páginas de un filtro que no se mezclan con el siguiente y Cuenta ajena no encontrada | Navegador | [movements](../e2e/tests/movements.spec.ts) `movements view`, `financial amounts reflect their sign`, `the address filters the view and an Account of someone else is not found`. [filter-integrity](../e2e/tests/filter-integrity.spec.ts) `an explicit choice of every value prevails over the saved filters`, `a new filter never shows the records of the previous one`. [income-sources](../e2e/tests/income-sources.spec.ts) `income sources lifecycle`. [a11y-polish](../e2e/tests/a11y-polish.spec.ts) `clearing the filters moves the keyboard to the first filter` |
| 58 | Configurar preferencias visuales | Acceso desde el perfil, guardado y aplicación en Movimientos y el Panel en dos anchos y dos temas, mes relativo al día, Usuario sin registros del mes y preferencias por Usuario | Navegador | [settings](../e2e/tests/settings.spec.ts) `preferences are reached from the profile links, saved, kept and applied to Movements and the Panel`, `the current month is relative to the day the view is opened`, `a User with no records this month is told so and can still see older ones`, `preferences belong to each User and an Account of someone else is refused` |
| 59 | Consultar tokens personales | Lista de tokens sin volver a mostrar el secreto al recargar | Navegador | [integrations](../e2e/tests/integrations.spec.ts) `a User creates a token, sees its secret once, uses it from a script and revokes it` |
| 60 | Crear token personal | Creación con nombre y permisos, secreto visible una sola vez y foco del teclado tras guardarlo | Navegador | [integrations](../e2e/tests/integrations.spec.ts) `a User creates a token, sees its secret once, uses it from a script and revokes it`, `the form asks for a name and a permission before sending`. [a11y-polish](../e2e/tests/a11y-polish.spec.ts) `the keyboard continues at the list of tokens after saving the secret and after revoking` |
| 61 | Revocar token personal | Revocación desde Integraciones y revocación de todos los tokens al cambiar la contraseña | Navegador | [integrations](../e2e/tests/integrations.spec.ts) `a User creates a token, sees its secret once, uses it from a script and revokes it`. [use-cases](../e2e/tests/use-cases.spec.ts) `changing the password revokes every personal token`. [journey](../e2e/tests/journey.spec.ts) |
| 62 | Consultar datos mediante API pública | Cuentas, Movimientos con filtros por tipo, Cuenta y Fuente, Presupuestos del mes con Gastado y Restante, permisos 401 y 403, cookie de sesión rechazada, `page_size` fuera de rango y `openapi.json` | API pública | [integrations](../e2e/tests/integrations.spec.ts) `the public API checks permissions, validates, and answers a retry with the same record`. [use-cases](../e2e/tests/use-cases.spec.ts) `the public API reads Budgets and records every movement type under the rules of the app` |
| 63 | Crear registro mediante API pública | Gasto con reintento idempotente y conflicto 409, Ingreso, Transferencia, compra, venta y dividendo con las mismas reglas que las pantallas, clave rechazada que se reutiliza para la petición corregida, Saldos que coinciden con la app y el ejemplo de Google Apps Script | API pública | [integrations](../e2e/tests/integrations.spec.ts) `the public API checks permissions, validates, and answers a retry with the same record`, `the Google Apps Script example reuses its key when it retries and follows the HTTP contract`, `an assistant records an Expense through the connector and its retry does not repeat it`. [use-cases](../e2e/tests/use-cases.spec.ts) `the public API reads Budgets and records every movement type under the rules of the app` |

## Lo que las pruebas de navegador no cubren

Estas comprobaciones quedan fuera de `e2e/tests` y se verifican con las
pruebas HTTP de `webapp`.

| Caso | Comportamiento | Dónde se prueba |
|---|---|---|
| 4, 5 y 61 | Un token revocado recibe 401 en la siguiente petición. Las pruebas de navegador no lo llaman porque las peticiones con un token inválido cuentan para el bloqueo por dirección | [test_public_api.py](../webapp/backend/gateway/test_public_api.py) `test_a_missing_invalid_or_revoked_token_is_401_and_never_reaches_api_service`, `test_revoking_cuts_the_very_next_request` |
| 62 y 63 | La petición 121 de un minuto recibe 429 y no llega a `api-service` | [test_public_api.py](../webapp/backend/gateway/test_public_api.py) `test_the_121st_request_of_a_minute_is_429_and_is_not_forwarded` |

El stack de pruebas no tiene credenciales del proveedor de cotizaciones. Por
eso la prueba del cierre de mercado en Posiciones simula la respuesta del
proveedor en el navegador y la consulta real a Twelve Data queda fuera de la
suite. Las pruebas de `api-service` cubren su interpretación de las respuestas
del proveedor.

## Prueba opcional con el proveedor

El recorrido [closing-prices.market.ts](../e2e/tests/closing-prices.market.ts)
usa NVDA, GOOG, ETH/USD y BTC/USD. Requiere conexión y hasta ocho créditos
para cuatro búsquedas y cuatro solicitudes de precios. La clave demo tiene
cobertura limitada. Exporta TWELVE_DATA_API_KEY en la terminal mediante
tu gestor de secretos antes de ejecutar Compose. La clave personal
se configura solo en el servidor según el [README](../README.md#ver-el-valor-de-las-inversiones).
El catálogo de ejemplo no proporciona cierres.

En un terminal con Bash, desde la raíz, estos comandos crean un proyecto
local separado, sin usar la base de datos de la aplicación habitual.

```shell
WEBAPP_PORT=8197 QUOTES_PROVIDER=twelvedata \
  docker compose -p okane-market-trial --env-file .env.example \
  -f compose.yaml -f e2e/compose.qa.yaml up --build --detach --wait --scale price-refresher=0
cd e2e
npm run test:market
```

Si se usa otro puerto, indica la dirección local en `E2E_MARKET_BASE_URL`.
Para detener la prueba vuelve a la raíz y ejecuta
`docker compose -p okane-market-trial --env-file .env.example -f compose.yaml -f e2e/compose.qa.yaml stop`.
El proceso periódico se desactiva para observar la consulta que dispara la
compra. La prueba crea y elimina un Usuario propio. Exige búsquedas reales,
valida la identidad y la fecha de los cierres y comprueba con enteros los
importes de las Posiciones, el efectivo del bróker y el Patrimonio. Un cierre
ya verificado puede reutilizarse entre ejecuciones.

El 16 de diciembre de 2026, con la sesión estadounidense abierta, el proveedor
respondió con cierres del 15 de diciembre para AAPL en XNGS y BTC/USD en
Binance. Se comprobó la consulta tras comprar y, en otra ejecución, la
reutilización de ambos cierres. Con un Saldo inicial de $250.00 en la
Cuenta de gastos, $1,000.00 de Ingresos y $337.55 de Gastos, el Panel mostró
$662.45 de Ahorro neto y $912.45 de Disponible. La inversión se sumó aparte.

## Mantener este documento

Cuando cambia un caso en [spec.md](spec.md) o en [matrices.md](matrices.md),
se actualiza su fila con el mismo nombre. Cuando se renombra o se mueve una
prueba citada, se cambia aquí el título o el enlace en el mismo pull request.
Para comprobar que los títulos siguen existiendo basta con buscarlos en
`e2e/tests` o lanzarlos con `npx playwright test -g` y `--list`.
