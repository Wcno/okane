# Contratos verificables de Okane

Estas precisiones completan la [spec #3](https://github.com/Wcno/okane/issues/3)
y sus tickets. Precisan los 58 casos de uso de [matrices.md](matrices.md).
Los términos se definen en [GLOSSARY.md](../GLOSSARY.md); la explicación de
los Saldos iniciales y el Rendimiento mensual está en el
[ADR 0004](adr/0004-separar-saldos-iniciales-y-rendimiento-mensual.md).

## Identidad y aislamiento

- `webapp` obtiene el Usuario de su sesión o del token personal validado en
  `/api/v1` o `/mcp`, elimina cualquier identidad de servicio enviada por el cliente y
  construye una nueva petición interna.
  `api-service` verifica la autenticidad de `webapp` mediante una credencial
  interna o firma; recibir un identificador de Usuario no basta.
- Cada lectura, escritura y referencia a otra entidad se limita al Usuario:
  Cuenta, Categoría, Presupuesto, Pago recurrente, Transferencia y Transacción
  de inversión. Usar el identificador de una entidad ajena devuelve `404` y
  no modifica nada. El mismo criterio rige para filtros y agregados.
- Las rutas financieras de sesión sin sesión devuelven `401`; `/api/v1` exige
  su token aunque exista una cookie. Una petición de sesión que
  cambia datos con CSRF inválido se rechaza en `webapp`. Los errores de
  validación devuelven `400` con campos y mensajes que la interfaz pueda usar.
- Las rutas públicas de autenticación y el estado mínimo `/api/health` son
  excepciones explícitas al requisito de sesión; health no devuelve datos del
  Usuario ni configuración. La lectura de health no permite escrituras.
- Una credencial de servicio falsa o ausente se rechaza incluso en la red
  interna. Las dos bases de datos y `api-service` no publican puertos externos.
- La credencial interna es una clave compartida, configurada por entorno en
  ambos servicios, que `webapp` envía en la cabecera `X-Okane-Service-Key`.
  `api-service` la compara en tiempo constante y responde `403` si falta, no
  coincide o no hay clave configurada. La única ruta de `api-service` que no
  la exige es `/api/health`, porque la comprobación de estado del contenedor
  la consulta sin credencial. Junto a la credencial, `webapp` envía el
  identificador del Usuario autenticado en `X-Okane-User-Id`, un entero positivo;
  `api-service` responde `403` si falta o está mal formado.
  `webapp` copia al reenvío solo `Accept` y `Content-Type`: ni
  cookies, ni tokens, ni cabeceras internas del cliente llegan a `api-service`.
- Si `api-service` no responde, `webapp` contesta `502` e indica qué servicio
  falló. `/health` informa el estado de `webapp` y `webapp-db`; `/api/health`,
  el de `api-service` y `api-db`. Ambos responden `503` si su base no está
  disponible.

## Acceso, sesiones y límites de uso

- El correo se normaliza a minúsculas y es único sin distinguir mayúsculas.
  La contraseña tiene al menos diez caracteres y pasa los validadores estándar
  de Django; se guarda solo su hash y nunca aparece en logs ni respuestas.
- Un inicio de sesión fallido responde igual exista o no el correo.
- Tras cinco intentos fallidos seguidos para un mismo correo o desde un mismo
  origen en quince minutos, `/auth/login` y `/auth/forgot-password` responden
  `429` con `Retry-After` hasta que termine la ventana. Un intento correcto
  posterior a la ventana reinicia la cuenta. El límite no bloquea al Usuario
  de forma permanente ni revela si el correo existe.
- El origen es la dirección del cliente. Con `WEBAPP_HTTPS=true` es la última de
  `X-Forwarded-For`, la que agrega el proxy; sin proxy se ignora esa cabecera y
  se usa la dirección de la conexión.
- `/auth/register` admite 40 registros completos desde un mismo origen en
  quince minutos, para que quepa un salón de clases, configurables con `REGISTRATIONS_PER_ORIGIN`; el siguiente
  responde `429` con `Retry-After` y no crea al Usuario. Cuenta también el que
  encuentra el correo ocupado; un formulario por corregir no cuenta.
- La sesión caduca tras catorce días sin uso. El enlace de restablecimiento
  caduca a la hora de emitirse. Ambos plazos se configuran y documentan.
- En `/auth/forgot-password` cuenta cada solicitud, porque ninguna puede
  distinguirse como fallida sin revelar si el correo existe; su cuenta es
  independiente de la de inicios de sesión, y restablecer la contraseña con un
  enlace reinicia ambas para ese correo y origen. El enlace sirve una sola vez, deja
  de servir al cambiar la contraseña o iniciar sesión, y se construye sobre el
  origen configurado de `webapp`, nunca sobre una cabecera de la petición.
- Restablecer la contraseña cierra todas las sesiones del Usuario. Cambiarla
  exige la contraseña actual, conserva la sesión que hace el cambio y cierra
  las demás.
- `/api/v1` admite hasta 120 peticiones por minuto por token; el exceso recibe
  `429` con `Retry-After` y no consume claves de idempotencia. Los tokens
  inválidos repetidos desde un mismo origen se limitan como los inicios de sesión;
  un token válido sigue funcionando aunque su origen haya agotado esos intentos.
- Estos límites se guardan en `webapp-db`; no requieren un quinto contenedor.
- Un cuerpo que no se puede leer responde `400`, nunca `500`: JSON mal formado o
  anidado en exceso, o texto que PostgreSQL no puede guardar (caracteres nulos y
  sustitutos sin pareja). En `/mcp` es un error `-32700` o un resultado con `isError`.
- Un error no controlado deja su traza en el log del contenedor, sin contraseñas,
  tokens ni el cuerpo de la petición.

## Listados y calidad de la interfaz

- Todo listado paginado devuelve 50 elementos por defecto y admite hasta 200;
  un tamaño o una página fuera de rango devuelve `400`. La respuesta indica
  el total y cómo pedir la página siguiente.
- Cada pantalla se opera completa con teclado, muestra el foco, y sus controles
  tienen nombre accesible en español. El texto cumple contraste 4.5:1 y ningún
  estado se comunica solo con color, según [DESIGN.md](../DESIGN.md).
- Cada pantalla se verifica a 390 y 1440 px, en tema claro y oscuro, sin
  desplazamiento horizontal.
- Un listado sin datos indica el primer paso para llenarlo. Una falla de red
  o de `api-service` se muestra con un mensaje que dice qué pasó y permite
  reintentar, sin perder lo que el Usuario había escrito.

## Fechas y cantidades

- Las fechas financieras son días de calendario en `America/Panama`. Hoy se
  obtiene de un reloj reemplazable; se admiten fechas pasadas y hoy, nunca
  futuras para Movimientos y Transacciones de inversión.
- Cada Cuenta tiene una fecha de inicio y un Saldo inicial inmutables después
  de crearla. Su tipo también es inmutable: cambiarlo alteraría las reglas de
  los movimientos ya registrados. El Usuario puede corregir el nombre y la
  tasa anual de una Cuenta de ahorro.
- Las Transferencias, operaciones de inversión y confirmaciones de reservas
  requieren Cuentas abiertas en esa fecha, incluso al editar el Gasto confirmado.
  Un Ingreso o Gasto ordinario anterior
  al inicio se guarda como histórico y no modifica el Saldo inicial. Un histórico
  no admite fechas anteriores al 1 de enero de 2000; uno guardado antes con una
  fecha menor se puede corregir sin cambiarla.
- Montos de Ingresos, Gastos y Transferencias son positivos; comisiones y tasa
  de ahorro admiten cero. Saldos y resultados derivados pueden ser negativos.
  Una compra requiere unidades y precio positivos; un Dividendo, monto positivo.
- Importes monetarios tienen dos decimales; unidades y precios unitarios
  admiten hasta ocho. La API usa cadenas decimales, nunca números binarios de
  punto flotante para efectuar los cálculos financieros.
- Productos y promedios conservan precisión decimal durante el cálculo. El
  efectivo se redondea a centavos con mitades alejadas de cero al registrar la
  operación; ese importe es el que utiliza el Saldo. Se rechaza una operación
  cuyo importe positivo resulte en cero centavos. El promedio no se redondea
  a centavos después de cada compra.
- Un precio manual tiene Usuario, Activo, valor y fecha. Afecta únicamente
  las valoraciones de ese Usuario; nunca modifica las de otra persona.

## Libro de movimientos y Cuentas archivadas

- Una Transferencia es una sola operación atómica: origen y destino son
  distintos, pertenecen al mismo Usuario y cambian por el mismo importe.
  Si algo falla, ninguno de los dos Saldos cambia.
- Editar o eliminar un Movimiento recalcula sus efectos desde su fecha,
  incluido el historial posterior. Las Transacciones de inversión se ordenan
  por fecha y un desempate estable; se muestra ese orden al corregir el pasado.
  Las ventas se validan dentro de la misma transacción que las registra, para
  que dos ventas concurrentes no consuman las mismas unidades.
- Archivar retira una Cuenta de los selectores para operaciones nuevas;
  conserva su Saldo, sus Posiciones y su contribución a los totales históricos
  y actuales. Archivar no crea una salida de dinero ni reduce el Patrimonio.
- Una Cuenta o Categoría con reglas vigentes requiere moverlas o eliminarlas
  antes de archivarla; también exige confirmar o cancelar sus reservas pendientes.
  Las ocurrencias históricas impiden el borrado físico de sus referencias.
  Una Cuenta de inversión no admite Ingresos, Gastos ni Pagos recurrentes.
- El Estado de cuenta empieza por el Saldo inicial con su fecha. Cada línea
  tiene un orden estable, importe con signo y Saldo resultante; su última
  línea coincide con el Saldo consultado por la API de Cuentas.
- `GET /api/accounts/{id}/statement` devuelve el Estado de cuenta paginado, del
  más antiguo al más reciente o, con `order=desc`, al revés; el Saldo de cada línea
  se calcula sobre todo el historial, nunca sobre la página. Cada línea trae `id`
  (su posición, única), `kind` (`opening`, `income`, `expense`, `transfer_in`,
  `transfer_out`, `buy`, `sell`, `dividend`), `record_id`, `date`, `description`,
  `amount` con signo y `balance`; según el tipo, `category_id`,
  `counterpart_account_id`, `asset`, `units` y `commission` (ya incluida en el
  `amount`). El empate de una misma fecha sigue el orden de registro. Una Cuenta
  ajena responde `404`.
- `GET /api/expenses/{id}` devuelve un Gasto del Usuario, para abrir sus
  pantallas de edición y eliminación desde un enlace. `GET /api/expenses`
  añade a la paginación `last_used_account_id`: la Cuenta del Gasto registrado
  más recientemente por el Usuario, según el orden de registro y no la fecha del
  Gasto, o `null` si no tiene Gastos. El registro rápido la propone al abrirse.
- `GET /api/transfers/{id}` devuelve una Transferencia del Usuario, con la misma
  forma que el listado, para abrir sus pantallas de edición y eliminación desde
  un enlace; la de otro Usuario responde `404`.
- `GET /api/accounts/{id}` devuelve una Cuenta del Usuario, archivada o no, con
  la forma del listado; la de otro Usuario o inexistente responde `404`. Lo usa
  `webapp` para confirmar la Cuenta de las preferencias.
- Cada Cuenta de `GET /api/accounts` incluye `net_contribution`: en una Cuenta de
  inversión, su Saldo inicial más las Transferencias que entran menos las que
  salen; en las demás, `null`. Una Transferencia entre dos Cuentas de inversión
  no cambia la suma de sus Aportes netos.
- Un Gasto lleva monto, Categoría, Cuenta y fecha. La descripción es opcional y
  admite hasta 140 caracteres. `PUT /api/expenses/{id}` reemplaza el Gasto
  completo y exige la fecha: no asume hoy como `POST`. Un monto de más de 12
  dígitos enteros se rechaza con un mensaje propio.
- Corregir o eliminar un Gasto o un Ingreso de una Cuenta archivada se permite
  mientras el registro siga en esa Cuenta. Mover un Gasto a una Cuenta archivada o
  de inversión se rechaza, igual que registrar uno nuevo en ella.
- Un identificador de Gasto, de Ingreso o de Cuenta que no es del Usuario responde
  `404`, y ese `404` prevalece sobre la validación del resto de los campos.
- `GET /api/incomes/{id}` devuelve un Ingreso del Usuario, para abrir sus
  pantallas de edición y eliminación desde un enlace; el identificador de otro
  Usuario responde `404`.

- `GET /api/investments/transactions` lista las Transacciones de inversión del
  Usuario, de la más reciente a la más antigua, cada una con su Activo.
  `GET /api/investments/transactions/{id}` devuelve una para abrir sus pantallas
  de edición y eliminación; un identificador ajeno responde `404`.
- `PUT /api/investments/transactions/{id}` reemplaza la operación completa y
  exige la fecha. Su tipo, compra o venta, no cambia: enviarlo es un dato
  desconocido y responde `400`; para cambiarlo se elimina y se registra de nuevo.
- Corregir o eliminar una Transacción de inversión revalida cronológicamente
  cada Posición que toca, por Cuenta y Activo, desde su primer día hasta el último.
  Si alguna venta quedara sin unidades en ese orden, se responde `400` con el
  motivo y no cambia nada. Al mover una operación de Cuenta o de Activo se revalidan
  las dos Posiciones.
- Un Dividendo exige unidades del Activo en esa Cuenta en su fecha: se rechaza el
  Dividendo sin ellas y también la compra eliminada o movida, o la venta, que
  dejaría sin unidades a un Dividendo. El cuerpo de un Dividendo es solo
  `account_id`, `asset_id`, `amount` y `date`; `units`, `unit_price` o
  `commission` responden `400`.

## Pagos recurrentes

- La regla guarda fecha de inicio, monto, Cuenta, Categoría y día mensual.
  El primer vencimiento es el primero igual o posterior al inicio; un día
  inexistente se ajusta al último del mes. No se rellenan meses previos al inicio.
- El inicio puede estar hasta 12 meses atrás, contados desde el primer día del
  mes: el 24 dic 2026 la fecha más antigua es el 1 dic 2025. Una anterior
  responde `400` en `start_date` y no crea la regla ni reservas. Una regla que ya
  tenía un inicio más antiguo se puede editar mientras no cambie esa fecha.
- Antes de responder cifras financieras se materializan las ocurrencias desde
  el inicio hasta el fin del mes actual, incluyendo meses sin uso. Una restricción
  única por regla y mes evita duplicados concurrentes. Se puede reutilizar este
  proceso desde un comando programado, sin agregar contenedores.
- Cada ocurrencia conserva una copia de monto, Cuenta, Categoría, vencimiento y
  fecha de entrada en la reserva. Entra al comienzo de su mes o al inicio de la
  regla si es posterior. Crear o vencer una reserva no crea Gastos ni cambia Saldo.
- Estados: `pending`, `confirmed`, `cancelled`. Solo se puede resolver una
  pendiente. Confirmar revisa monto positivo, Cuenta propia de gastos/ahorro y
  fecha real (hoy o pasada, nunca anterior a su entrada en la reserva ni al inicio
  de la Cuenta). Usa la Categoría conservada, crea un Gasto y libera la reserva
  en una transacción. La fecha propuesta es hoy, no el vencimiento.
- Cancelar libera sin Gasto, con fecha efectiva de hoy. Confirmaciones repetidas
  con idénticos datos devuelven el resultado original; datos distintos, confirmar
  una cancelada o cancelar una confirmada devuelven `409`. Cancelar de nuevo es
  idempotente. Concurrencia entre confirmar y cancelar solo permite un resultado.
- Las pendientes vencidas continúan comprometidas en meses siguientes. Cada
  mes suma las nuevas reservas y el arrastre; no vuelve a contar una ocurrencia
  dentro del mismo corte. Disponible resta solo las de Cuentas de gastos;
  Restante resta las de la Categoría, incluidas las de ahorro, y muestra el arrastre.
- Para el mes actual el corte es hoy; para meses pasados, el último día del mes.
  Se suma una reserva si entró a más tardar al corte, vence a más tardar al cierre de
  ese mes y su resolución efectiva aún no ocurrió al corte. Se guardan tanto la
  fecha efectiva como la fecha de registro de la resolución. Consultar el pasado
  no utiliza la versión actual de una regla ni crea nuevas reglas históricas.
- El Gasto confirmado afecta el mes de su fecha real. Pagar en diciembre una
  reserva de noviembre conserva la reserva en el corte de noviembre y registra
  el Gasto en diciembre. Una confirmación retroactiva recalcula desde su fecha
  efectiva: es una corrección explícita del Usuario, nunca un cambio automático.
- Editar una regla afecta solo ocurrencias no materializadas; eliminarla detiene
  las futuras y conserva todas las existentes, incluidas las pendientes. Antes de
  editar/eliminar se materializa el estado debido, sin omitir meses sin uso.
- Editar o borrar el Gasto confirmado aplica las reglas de Gastos sin reabrir la
  reserva ni borrar su resolución original. La interfaz advierte este efecto y
  conserva el vínculo de auditoría incluso tras el borrado del Gasto.
- Cada Gasto del API de Gastos (lista, lectura y respuestas de escritura) lleva
  `recurring_payment_occurrence_id`: la ocurrencia confirmada de la que nació,
  o `null` si se registró a mano. Es de solo lectura y se ignora al enviarlo.
  Las pantallas de editar y eliminar ese Gasto muestran el aviso: "Este gasto
  viene de un pago recurrente confirmado. Cambiarlo (o Eliminarlo) no reabre la
  reserva ni cambia su resolución."
- `GET /api/recurring-payments` pagina las reglas y las devuelve con
  `id`, `description`, `amount`, `account_id`, `category_id`, `day_of_month`,
  `start_date`, `status` (`active`, o `deleted` si una regla eliminada aún tiene
  pendientes) y `occurrences`: las ocurrencias pendientes o vencidas de la regla
  y las de este mes, la más reciente primero. Una ocurrencia lleva `id`,
  `recurring_payment_id`, `due_date`, `status` (`pending`, `overdue` si es una
  pendiente vencida, `confirmed`, `cancelled`), `amount`, `account_id`,
  `category_id`, `description`, `reserved_from`, `entered_on` (fecha del Gasto;
  `null` hasta confirmar), `resolved_on`, `resolved_at` y `expense_id`.
  `GET /api/recurring-payments/{id}` y
  `GET /api/recurring-payments/occurrences/{id}` devuelven una regla o una
  ocurrencia del Usuario para abrir sus pantallas desde un enlace. Confirmar
  acepta `amount`, `account_id` y `date`, todos opcionales; cancelar no lleva cuerpo.
  Ambas responden con la ocurrencia.
- `POST /api/recurring-payments/{id}/cancel-pending` cancela de una vez todas las
  ocurrencias pendientes de la regla, vencidas o no, para deshacer una regla
  creada por error. No lleva cuerpo, acepta una regla ya eliminada, no materializa
  meses nuevos y responde `{"cancelled": n}`; repetirlo responde `0`. No elimina la
  regla ni crea Gastos. Una regla ajena o inexistente responde `404`.
- Saldo o Disponible negativos se informan, sin bloquear un Gasto válido. No
  existe una opción de Configuración para activar cobros automáticos o bloqueos.

## Categorías

- Cada Usuario tiene sus propias Categorías; sus ids son suyos y no se comparten.
  Parte de una copia del catálogo inicial (Vivienda, Alimentación, Transporte,
  Servicios, Salud, Entretenimiento, Educación, Otros, Compras, Ropa, Mascotas,
  Viajes, Belleza, Suscripciones, Regalos y Seguros) que api-service crea la
  primera vez que necesita sus Categorías, porque no tiene un evento de registro.
  Una marca por Usuario evita que el catálogo reaparezca si las elimina todas.
  La migración que introdujo el modelo copió el catálogo para cada Usuario con
  registros y reasignó sus Gastos, Presupuestos, reglas y ocurrencias a su copia.
  Las ocho últimas se agregaron después: una migración se las dio a cada Usuario
  que ya tenía su copia, salvo cuando ya tenía una activa con el mismo nombre.
- `GET /api/categories` devuelve `{results}` sin paginar, archivadas incluidas:
  `id`, `name`, `key`, `icon`, `has_records` y `archived_at`. `key` nombra la
  inicial de la que es copia (`housing`, `food`, `transport`, `utilities`,
  `health`, `entertainment`, `education`, `other`, `shopping`, `clothing`,
  `pets`, `travel`, `beauty`, `subscriptions`, `gifts`, `insurance`; fija su
  tono) y es `null` en las creadas por el Usuario. `icon` es uno de los iconos
  de `api-service/categories/icons.py`. `GET /api/categories/{id}` devuelve
  una; la de otro Usuario es `404`.
- `POST /api/categories` y `PUT /api/categories/{id}` reciben `name` (hasta 40
  caracteres, único entre las Categorías activas del Usuario sin distinguir
  mayúsculas) y, opcionalmente, `icon` (uno de la lista; otro valor es `400`).
  Sin `icon`, una Categoría nueva lleva `tag` y una editada conserva el suyo.
  Cualquiera puede renombrarse o cambiar de icono, las iniciales incluidas.
- `DELETE /api/categories/{id}` responde `204` y borra una Categoría sin Gastos,
  Presupuestos, reglas ni ocurrencias; con registros la archiva y responde `200`
  con la Categoría, igual que las Cuentas. `POST /api/categories/{id}/archive`
  archiva sin borrar y es idempotente.
- Archivar devuelve `409` mientras la Categoría tenga Pagos recurrentes vigentes
  o reservas pendientes. Las Categorías archivadas se rechazan en Gastos,
  Presupuestos y Pagos recurrentes nuevos, pero se conservan en los registros
  que ya las usan, que pueden corregirse sin cambiar de Categoría.
- `GET /api/budgets` incluye una fila por Categoría activa y por cada archivada
  que tenga Presupuesto, Gastos o reservas en el mes.

## Fuentes de ingreso

Ampliación aprobada por el equipo el 2026-12-15 ([#88](https://github.com/Wcno/okane/issues/88)).

- Cada Usuario tiene sus propias Fuentes de ingreso; sus ids son suyos y no se
  comparten. Parte de una copia del catálogo inicial (Salario, Trabajo
  independiente, Intereses y Otros ingresos) que api-service crea la primera vez
  que necesita sus Fuentes. Una marca por Usuario evita que el catálogo reaparezca
  si las elimina todas. La migración crea la tabla y deja sin Fuente los Ingresos
  existentes; no los reasigna.
- `GET /api/income-sources?month=YYYY-MM` devuelve `{month, results, unassigned_total,
  total}` sin paginar, archivadas incluidas. Cada fila trae `id`, `name`, `key`,
  `has_records`, `archived_at` y `month_total`: la suma de los Ingresos de esa
  Fuente con fecha en el mes. `key` nombra la inicial de la que es copia
  (`salary`, `freelance`, `interest`, `other`; fija su icono) y es `null` en las
  creadas por el Usuario. `unassigned_total` suma los Ingresos sin Fuente del mes
  y `total` todos los Ingresos del mes, igual al `income` del Panel. Sin `month`
  se usa el mes actual de Panamá; un mes mal formado responde `400`. Los montos
  son cadenas decimales exactas. `GET /api/income-sources/{id}` devuelve una; la
  de otro Usuario responde `404`.
- `POST /api/income-sources` y `PUT /api/income-sources/{id}` reciben `name`
  (hasta 40 caracteres, único entre las Fuentes activas del Usuario sin distinguir
  mayúsculas); cualquiera puede renombrarse.
- `DELETE /api/income-sources/{id}` responde `204` y borra una Fuente sin
  Ingresos; con Ingresos la archiva y responde `200` con la Fuente, igual que las
  Categorías. `POST /api/income-sources/{id}/archive` archiva sin borrar y es
  idempotente.
- Un Ingreso acepta `income_source_id` opcional (entero o `null`). Una Fuente
  ajena o inexistente responde `404`; una archivada se rechaza con `400` en
  Ingresos nuevos y al cambiar a ella, pero un Ingreso que ya la usa puede
  corregirse sin cambiar de Fuente. `GET /api/incomes` y `GET /api/incomes/{id}`
  devuelven `income_source_id`.
- La Fuente no participa en Saldos, Disponible, Restante, Ahorro neto,
  Patrimonio ni Estado de cuenta. Eliminar al Usuario borra sus Fuentes y su
  marca de catálogo junto con el resto de sus datos financieros.

## Presupuestos y Proyección

- La unicidad del Presupuesto es por Usuario, Categoría y mes. Las Categorías
  ajenas o archivadas no se admiten en un Presupuesto nuevo.
- `GET /api/budgets?month=YYYY-MM` (por omisión, el mes actual) devuelve
  `{month, results}` con una fila por Categoría del catálogo, tenga o no
  Presupuesto, sin paginar: `id` (`null` sin Presupuesto), `category_id`, `month`,
  `amount` (`null` sin Presupuesto), `spent` (Gastos del mes), `committed`
  (reservas al corte del mes), `carried_over` (la parte de `committed` que viene
  de meses anteriores), `remaining` (`null` sin Presupuesto, nunca `"0.00"`) y
  `exceeded` (Restante negativo). `GET /api/budgets/{id}` devuelve la misma fila
  de un Presupuesto del Usuario. `POST /api/budgets` y `PUT /api/budgets/{id}`
  reciben `amount` (mayor que cero), `category_id` y `month`; `PUT` reemplaza
  el Presupuesto completo. Un segundo Presupuesto para la misma Categoría y mes
  devuelve `409`. El registro rápido de Gastos lee el Restante de la Categoría
  en la fila del mes de la fecha del Gasto y calcula la consecuencia
  (`remaining` menos el monto); sin Presupuesto en esa fila, no hay Restante.
- La copia mensual se ejecuta una vez por Usuario y mes actual, en una
  transacción, y solo copia desde el mes calendario inmediatamente anterior
  si el mes actual aún no tiene Presupuestos. Un mes ya personalizado se marca
  como inicializado sin sobrescribir sus datos. Los meses históricos consultados
  no se rellenan automáticamente.
- La inicialización se registra incluso si no hay nada para copiar. Eliminar
  todos los Presupuestos de un mes no vuelve a disparar la copia. Reintentos y
  consultas simultáneas no duplican filas; archivar Categorías las excluye.
  No hay endpoint propio ni cambia la forma de `GET /api/budgets`: la copia
  ocurre al listar el mes actual (`month` omitido o igual al mes en America/Panama)
  o al crear en él un Presupuesto, que lo marca sin copiar. Listar, leer, editar
  o eliminar otros meses no la dispara. Se copian los montos exactos de las
  Categorías no archivadas, como filas independientes.
- La Proyección usa una tasa anual nominal: tasa mensual = anual / 12.
  El aporte hipotético se incorpora al final de cada mes, después del interés.
  Los meses son enteros positivos y el aporte es no negativo. Se redondean solo
  las salidas; se devuelve la convención junto con el resultado.
- Un mes histórico descuenta los Gastos de ese mes y las reservas pendientes
  al corte, incluido su arrastre, según las fechas de resolución conservadas.
- La Proyección admite Cuenta de ahorro, Cuenta de inversión o portafolio.
  Capital inicial editable no negativo, aporte no negativo, plazo entero positivo,
  de uno a tres escenarios. Una valoración inicial negativa se muestra y exige
  introducir un capital hipotético válido; un precio desconocido no vale cero.
  Predeterminados: capital de la selección, aporte cero, doce meses, tasa cero.
  Ahorro admite tasa no negativa; inversión admite tasa nominal anual mayor que
  −1200% (factor mensual positivo), incluyendo pérdidas. La interfaz expresa
  la tasa en porcentaje y la API como razón decimal (12% = `"0.12"`).
- Cada mes aplica `capital * (1 + annual_rate / 12) + monthly_contribution`.
  Capital aportado = capital inicial + aportes; resultado = capital final menos
  capital aportado. Se conserva precisión interna y se redondean solo salidas,
  incluida cada fila mensual sin realimentar el redondeo al siguiente cálculo.
  Las simulaciones no modifican Cuentas, tasas guardadas ni registros reales.
- `POST /api/investments/projection` recibe `selection` (`{"kind": "portfolio"}`
  o `{"kind": "account", "account_id": n}`, de una Cuenta de ahorro o de inversión
  propia; otra ajena o inexistente devuelve `404`) y `scenarios`, de uno a tres,
  cada uno con `initial_capital` (cadena decimal o `null` para el valor de la
  selección), `monthly_contribution`, `months` (entero) y `annual_rate` (razón
  decimal). Devuelve `convention`, `source` (`kind`, `account`, `value`, `as_of`,
  `basis`: `balance` o `valuation`, `estimated` y `saved_annual_rate` de una
  Cuenta de ahorro, que solo se ofrece) y `scenarios`, cada uno con los datos
  aplicados más `contributed`, `final_capital`, `result` y `series` mensual
  (`month`, `capital`, `contributed`). Los errores usan la clave
  `scenarios.<posición>.<campo>`. Un precio de referencia ausente se sustituye por
  el de la última transacción del Activo y se marca `estimated`.
- `GET /api/savings/projection?account_id=` es la Proyección original de una
  Cuenta de ahorro propia: un escenario con `initial_capital`,
  `monthly_contribution`, `months` y `annual_rate` opcionales en la consulta.
  Omitidos, parte del Saldo, con aporte cero, doce meses y la tasa guardada en la
  Cuenta (cero sin ella). Responde con la misma forma que el `POST` y sus errores
  usan el nombre del campo. Una Cuenta de otro tipo devuelve `400`.
- Validación de entrada: el plazo admite hasta 600 meses y un capital proyectado
  mayor que $999,999,999,999.99 se rechaza.
- El importe diario del Disponible divide entre los días desde hoy hasta el
  último del mes, incluido hoy. El último día divide entre uno; un Disponible
  negativo permanece negativo y nunca causa una división entre cero.

## Panel

- `GET /api/dashboard` devuelve, para el mes actual en America/Panama y solo
  del Usuario de la sesión, las cifras que muestra el Panel. Las cantidades son
  cadenas decimales. Al consultarlo se materializan las reservas debidas sin
  crear Gastos ni cambiar Saldos.
- `available`: Saldo de las Cuentas de gastos menos `committed`. Puede ser
  negativo. `spending_balance` es esa suma de Saldos.
- `committed`: suma de las reservas pendientes de Cuentas de gastos, las
  vencidas y arrastradas incluidas; las de Cuentas de ahorro no cuentan.
  `committed_count` es cuántas son.
- `days_left`: días desde hoy hasta el último del mes, incluido hoy.
  `per_day`: `available` entre `days_left`, truncado a centavos hacia cero; el
  último día divide entre uno y un `available` negativo da un importe negativo.
- `net_worth`: el Patrimonio al cierre de hoy, el de la serie de
  `GET /api/net-worth/history`: Saldos de las Cuentas que no son de inversión
  más el valor de las de inversión, archivadas incluidas; puede apoyarse en
  un precio estimado.
- `investments` es nulo sin Cuentas de inversión. De haberlas, indica el
  efectivo (`cash`), el valor de las Posiciones (`positions_value`) y si se
  usó algún precio de última operación (`estimated`). El Patrimonio incluye
  ambos importes una vez. El Saldo de una Cuenta de inversión es solo efectivo.
- `income`, `expenses` y `net_savings`: Ingresos y Gastos con fecha del mes y su
  diferencia (Ingresos − Gastos). El Panel presenta estos tres importes juntos
  con enlaces a los movimientos de ese tipo desde el primer día del mes hasta
  `today`. Una falla de la serie histórica no oculta el desglose. Las reservas
  no cuentan como Gastos hasta confirmar el pago.
- `budgets`: una fila por Presupuesto del mes, con la forma de `GET /api/budgets`
  (mismo Restante); las Categorías sin Presupuesto no aparecen.
- `overdue` y `upcoming`: las reservas pendientes de cualquier Cuenta, con la
  forma de una ocurrencia de pago recurrente, ordenadas por vencimiento.
  `overdue` son las de vencimiento anterior a hoy; `upcoming`, las demás.
- `accounts`: `id`, `name`, `type`, `balance` y `archived` de cada Cuenta. Una
  Cuenta archivada se lista solo si su Saldo no es cero.
- No incluye Rendimiento ni evolución del Patrimonio; `GET /api/net-worth/history`
  las ofrece.

## Vista de Movimientos y preferencias

- `GET /api/movements` agrega `income`, `expense`, `transfer`, `buy`,
  `sell`, `dividend` sin fusionar sus modelos. Cada elemento tiene identidad
  compuesta por tipo e ID, fecha, monto, Cuentas y detalle específico.
- Filtra por tipo, Cuenta y rango de fechas inclusivo. Una Transferencia coincide
  por cualquiera de sus Cuentas y aparece una vez aun cuando ambas coincidan.
  Orden: fecha descendente y desempate estable por tipo e ID; la paginación
  mantiene ese orden. Filtros con referencias ajenas devuelven `404`.
- Parámetros: `type` (repetible; omitido son los seis), `account_id`, `from` y
  `to` (`YYYY-MM-DD`, ambos inclusivos), `page` y `page_size` como las demás
  listas. Un parámetro mal formado responde `400` con `{"errors": {campo: [...]}}`;
  una Cuenta ajena o inexistente, `404`. Las Cuentas archivadas filtran.
  `income_source_id` (un id o `none` para los Ingresos sin Fuente) solo se acepta
  si `type` es exactamente `income`; con otros tipos responde `400`, y una Fuente
  ajena o inexistente, `404`. Las Fuentes archivadas filtran.
- Respuesta: `{results, total, page, page_size, next_page}`. Cada elemento tiene
  siempre `type`, `id`, `date`, `amount` (cadena decimal exacta; el efectivo de
  una compra, venta o Dividendo, antes de la comisión), `account_id` (en una
  Transferencia, la Cuenta de origen), `destination_account_id`, `category_id`
  (solo Gasto), `income_source_id` (solo Ingreso), `description`, `asset`, `units`, `unit_price` y `commission`
  (solo operaciones de inversión); lo que un tipo no tiene es `null` y la
  descripción vacía es `""`. El desempate de un mismo día es el tipo en orden
  alfabético y luego el ID descendente. Cada tipo sale de su fuente del libro,
  sin tabla común.
- Las rutas de consulta previas son alias filtrados de `/movements`; sus
  endpoints y formularios especializados siguen disponibles para el curso.
- `/settings` guarda preferencias por Usuario: filtros predeterminados,
  agrupación `date` o `type` y secciones visibles del Panel. Inicialmente
  todos los tipos, mes actual, orden descendente y todas las secciones disponibles.
  El mes actual es relativo, no una fecha congelada al guardar. Los filtros
  explícitos de una URL prevalecen; volver a la vista sin parámetros usa preferencias.
- Ocultar una sección nunca modifica cálculos ni permisos; las advertencias al
  registrar un Gasto siguen visibles. Las preferencias se validan, se conservan
  entre sesiones y se borran al eliminar al Usuario.
- `GET /api/settings/preferences` y `PUT /api/settings/preferences` (sesión y
  CSRF en `PUT`) los atiende `webapp` con `user_preferences` en `webapp-db`, una
  fila por Usuario que se borra con él. Sin fila guardada, `GET` devuelve los
  valores iniciales sin crear nada. Forma, idéntica en ambos sentidos:
  `{movement_type, account_id, period, from, to, grouping, visible_sections}`.
  `movement_type` es uno de los seis tipos o `null` (todos); `account_id` es
  un entero o `null`; `period` es `current_month` (relativo, por defecto), `all`
  o `custom`, y solo `custom` guarda `from` y `to` (`YYYY-MM-DD`, al menos uno,
  inclusivos y en orden); `grouping` es `date` o `type`; `visible_sections` lista
  las secciones del Panel visibles entre `available`, `budgets`, `net_worth`,
  `upcoming` y `accounts`. `PUT` reemplaza el documento completo.
- Ocultar los montos es una elección del dispositivo, no una preferencia del
  Usuario: el navegador la guarda y no llega al servidor. Solo cambia lo que se
  muestra; las respuestas de la API y los archivos de Excel llevan los valores.
- El idioma de la interfaz también es una elección del dispositivo. Los servidores
  responden siempre en español y el navegador traduce sus mensajes: uno nuevo o
  cambiado se añade a `webapp/frontend/src/i18n/enServer.ts`; mientras falte, se
  muestra en español.
- Un valor inválido responde `400` con `{"errors": {campo: [...]}}` y no guarda
  nada. Una `account_id` se confirma contra `api-service` con el Usuario de la
  sesión: una Cuenta ajena o inexistente responde `400` en `account_id`, y si
  `api-service` no responde, `502`.

## API pública autenticada

- Única entrada externa: `webapp`, bajo `/api/v1` y el
  [conector](#conector-para-asistentes), con
  `Authorization: Bearer <token>`. Rechaza token ausente, inválido o revocado
  con `401` y permiso insuficiente con `403`; una cookie no sustituye al token.
  La identidad del cuerpo o cabeceras del cliente nunca elige al Usuario interno.
- En `/settings/integrations`, mediante sesión y CSRF, se crean, listan y revocan
  tokens. Se eligen `finance:read` y/o `movements:create` explícitamente.
  El secreto aleatorio se muestra solo al crearlo, se almacena únicamente su hash
  en `webapp-db` y nunca se escribe en logs ni URLs. La lista muestra nombre,
  prefijo identificador, permisos, creación y revocación, nunca el secreto.
- Revocar corta las peticiones posteriores; cerrar sesión no revoca tokens.
  Cambiar/restablecer contraseña revoca todos los tokens. Eliminar al Usuario
  bloquea tokens junto con las sesiones antes del borrado financiero.
- Lecturas con `finance:read`: `GET /api/v1/accounts` (incluye Saldos),
  `GET /api/v1/budgets` (incluye gastado, Comprometido y Restante),
  `GET /api/v1/categories` (sin paginar, archivadas incluidas),
  `GET /api/v1/movements`. Se aplican aislamiento, filtros y paginación.
  Los IDs de Activos se obtienen desde la aplicación en esta versión.
- Escritura con `movements:create`: `POST /api/v1/movements` con unión tipada
  por `type`. Campos comunes: `type`, `date`, `description` opcional;
  Ingreso: `account_id, amount` e `income_source_id` opcional; Gasto: `account_id,
  amount, category_id`;
  Transferencia: `source_account_id, destination_account_id, amount`;
  compra/venta: `account_id, asset_id, units, unit_price` y `commission` opcional;
  Dividendo: `account_id, asset_id, amount`. Decimales como cadenas.
- Las escrituras invocan las mismas reglas financieras de la aplicación: fechas,
  Cuentas propias existentes, Cuenta de inversión cerrada, validación de unidades
  y atomicidad. No crean Cuentas ni Activos. Registrar un Gasto por API no confirma
  una reserva; esa relación se resuelve explícitamente desde la aplicación.
- `Idempotency-Key` es obligatorio. La clave se delimita por Usuario y operación,
  compartida entre sus tokens. Se guarda huella canónica del contenido y resultado
  en `api-db`, atómicamente con el registro financiero. Reintentos idénticos,
  incluso concurrentes o tras una respuesta perdida, devuelven el original;
  otro contenido con esa clave devuelve `409`. Se conserva durante la vida del
  Usuario, incluso si luego se elimina el registro. Los permisos se verifican
  antes de devolver un resultado guardado. Errores de validación no consumen clave.
- Primera creación: `201`; repetición exitosa: `200`; campo inválido o clave
  ausente: `400`; referencia ajena: `404`. El cuerpo identifica tipo e ID del
  registro. El contrato OpenAPI que entregue el ticket documentará los seis
  esquemas, filtros, paginación, permisos y respuestas con ejemplos verificables.
- El contrato OpenAPI se publica sin token en `GET /api/v1/openapi.json` y el
  ejemplo está en `docs/examples/google-apps-script/okane.gs`.
- El ejemplo de Google Apps Script usa un token guardado en propiedades del
  script y conserva la misma clave para reintentar una operación. No se entrega
  OAuth, sincronización automática, edición/borrado externo ni gestión de reglas.

## Conector para asistentes

- `POST /mcp` habla el Model Context Protocol sobre Streamable HTTP, revisiones
  2025-11-25 y 2025-06-18, sin sesiones ni flujo de eventos: cada petición
  recibe JSON, una notificación `202` y otro método HTTP `405`.
- Usa los tokens, permisos y límites de `/api/v1`, con los mismos `401` y `429`.
  Cada mensaje cuenta para el límite del token. Una cabecera `Origin` que no sea
  la de Okane o la de Claude recibe `403`.
- `prepare_expense` exige `finance:read`. Devuelve `operation_id` nuevo, `today`
  en Panamá, y `id` y nombre de las Categorías sin archivar y de las Cuentas de
  gastos y de ahorro sin archivar. No devuelve Saldos.
- `create_expense` exige `movements:create`. Recibe `operation_id` (UUID),
  `amount`, `account_id`, `category_id`, y `date` y `description` opcionales. Crea
  el Gasto con `POST /api/v1/movements` y usa `operation_id` como clave de
  idempotencia. Indica en `created` si el Gasto es nuevo o ya estaba registrado.
- Un rechazo llega como resultado con `isError` y un mensaje en español. Si no se
  sabe si el Gasto se guardó, el mensaje pide repetir el mismo `operation_id`.
- `/.well-known/*` responde `404`: no hay OAuth que descubrir.

## Activos, Posiciones y precios

- El ticket #11 incluye la búsqueda `GET /api/investments/assets/search` y
  el catálogo persistido con identidad estable del proveedor y mercado.
  El símbolo no es una clave global ni se acepta texto libre como Activo.
  El ticket #23 añade la actualización automática, no la selección inicial.
- El proveedor se elige al implementar #11 tras comprobar en fuentes oficiales
  sus condiciones y límites. Las pruebas usan un adaptador de prueba. Si el
  proveedor falla, se pueden seleccionar Activos ya conocidos del catálogo;
  si no hay resultados conocidos, la interfaz informa la indisponibilidad.
- En #11, el precio de la última operación conocida es el respaldo de un
  Precio de referencia ausente; se muestra su origen y fecha. El respaldo de
  un cierre usa solo operaciones con fecha igual o anterior a ese cierre.
- El costo promedio se lleva por Cuenta y Activo. Una venta reduce unidades
  y costo por el promedio previo; la próxima compra no mezcla el precio de
  venta con el costo. Una Posición que llega a cero reinicia su costo.
- Una comisión de compra se incorpora al costo; una de venta reduce el
  efectivo recibido, y puede superar el monto de la venta: el Saldo baja por la
  diferencia, como cobra el bróker al vender una Posición casi sin valor.
  Agrupar un Activo de varias Cuentas suma unidades y costos, y calcula un
  promedio ponderado; no promedia promedios sin pesos.
  El valor agrupado suma los valores de cada Cuenta redondeados a centavos.
  Así la distribución coincide con `positions_value`, incluso con fracciones.
- El porcentaje de una Posición usa como denominador el valor total de las
  Posiciones, sin efectivo. Con denominador cero el porcentaje no aplica.
  El porcentaje de Rendimiento tampoco aplica si el Aporte neto no es positivo.
- Precio de referencia de un Usuario y un Activo: gana la fecha más reciente
  que no sea futura y, con la misma fecha, el precio manual del Usuario sobre
  el de la última operación. Un precio manual anterior a la última operación
  no la reemplaza. Un precio tomado de una operación se marca `estimated: true`;
  un Activo sin ningún precio responde `price: null`, nunca cero.
  `PUT /api/investments/assets/{id}/price` recibe `value` (hasta ocho decimales,
  mayor que cero) y `date` (por defecto hoy, nunca futura); guardar otro valor
  el mismo día lo corrige. `GET` en la misma ruta devuelve `{asset, price}` con
  el precio que usan las valoraciones de ese Usuario:
  `price = {value, source: "manual" | "provider" | "last_transaction", date, estimated}`.
- `GET /api/investments/dashboard` y `GET /api/investments/performance` aceptan
  `as_of` (hoy por defecto, nunca futuro) y calculan efectivo, Aporte neto,
  Posiciones y precios al cierre de ese día; una Cuenta que empieza después no
  participa. Responden `value`, `cash`, `positions_value`, `net_contribution`,
  `return {amount, percent}` (el porcentaje es `null` si el Aporte neto no es
  positivo), `estimated` y `accounts`. El dashboard añade `distribution`
  (hasta siete Activos por valor, más `others_value` y `others_percent`) y
  `performance` añade `positions` con ganancia contra costo. Con `from` (primer
  día del período), `performance` añade `period`: el Rendimiento acumulado al
  cierre menos el acumulado al cierre del día anterior a `from`.
- El servicio `price-refresher` ejecuta `refresh_prices` y espera 15 minutos
  entre rondas. Solo consulta Activos con unidades en cartera y un cierre
  diario pendiente. Cada consulta cubre a todos sus titulares. Guarda en
  `asset_quotes` el cierre con fecha de mercado, proveedor y verificación
  (`source: "provider"`, `estimated: false`). La búsqueda y los dos modos
  de actualización comparten un contador en PostgreSQL por minuto y día UTC
  (ADR 0006). Una fecha futura o un importe no positivo se descarta. Ante un
  fallo se conserva el último cierre válido con su fecha. En empate de fecha
  gana el precio manual propio, seguido del cierre y de la última operación.
- La búsqueda informa el proveedor y la moneda de cada Activo. El catálogo
  local solo permite precios manuales o de operaciones en USD. Se excluyen de
  las valoraciones los precios de muestra y las cotizaciones anteriores a la
  verificación de identidad y sesión. La migración conserva las filas previas.
  Los cierres automáticos de Twelve Data deben coincidir con símbolo, mercado,
  moneda USD y frecuencia diaria. Un valor no finito o fuera de los límites de
  precio se descarta sin interrumpir la actualización de los demás Activos.
- `GET /api/investments/positions` conserva `price` y `value` para la valoración
  efectiva. Añade `market_close` (nulo o `{date, price, value, provider}` con
  precio por unidad y valor total de las unidades al último cierre válido del
  corte), `can_refresh`, que requiere proveedor configurado y Activo compatible,
  y `close_current`, que indica si el cierre ya alcanza el último día esperado.
  El cierre sigue visible aunque una corrección manual o una operación más
  reciente determine el valor efectivo. Posiciones suma los valores por Cuenta
  ya redondeados a centavos. Muestra el valor sin efectivo, el costo de las
  unidades abiertas y la diferencia, además del número de Activos con cierre.
  Solo hay total alternativo cuando todos tienen cierre y algún precio efectivo
  proviene de otra fuente.
- `POST /api/investments/assets/{id}/price/refresh` no recibe importes. Requiere
  sesión y Posición abierta del Usuario en el Activo (404 en otro caso).
  Devuelve `status` como `updated`, `current`, `recent`, `unavailable`,
  `rate_limited` o `unsupported`. Si el cierre ya cubre la sesión esperada,
  responde `current` sin consultar la red. Los intentos comparten una espera
  mínima de 15 minutos por Activo. Ante una falla se conserva el precio anterior.
  La pantalla vuelve a consultar las Posiciones tras actualizar o encontrar
  un cierre reciente. La compra se confirma antes de esta consulta.
- La consulta automática guarda la fecha real del dato y su origen; una
  respuesta tardía no reemplaza un dato manual más reciente por uno anterior.
  Cada cierre histórico usa datos conocidos a esa fecha. Un respaldo estimado
  se identifica como tal; la falta de precio no se presenta como valor cero.

## Patrimonio y Rendimiento por período

- Rendimiento acumulado = efectivo de inversión + valor de Posiciones −
  Aporte neto, incluido el Saldo inicial de inversión.
- Rendimiento de un período = acumulado al cierre − acumulado al inicio.
  Los Aportes entre Cuentas de inversión se cancelan al agregar el portafolio.
- Patrimonio final − Patrimonio inicial = Saldos iniciales incorporados en el
  período + Ahorro neto del período + Rendimiento del período. La interfaz
  muestra la incorporación aparte; no la llama ahorro ni Rendimiento.
- Una Cuenta nueva aparece en su fecha de inicio del registro. El primer punto
  de la serie declara el Patrimonio de apertura; posteriores períodos tienen
  un cierre inicial y final explícitos. El período actual cierra en hoy.
- Se conservan Cuentas archivadas en las valoraciones y se distingue una serie
  reconstruida con precios estimados de una con precios históricos obtenidos.
- `GET /api/net-worth/history` devuelve períodos, fechas de corte, Patrimonio,
  Ahorro neto, Rendimiento del período, incorporación de Saldos iniciales y
  procedencia de los precios. Las cifras del Panel coinciden con esa serie.
- Respuesta: `{as_of, periods}`, con `as_of` igual a hoy y `periods` ordenados del
  mes más antiguo al actual (vacío sin Cuentas). La serie empieza en el mes de la
  Cuenta más antigua, aunque sea anterior al primer uso. Cada período tiene
  `month` (`2026-11`), `opening_cut` (cierre que lo abre: el día anterior al
  primero del mes) y `closing_cut` (fin de mes; hoy en el mes actual),
  `opening_net_worth`, `net_worth` (al cierre), `opening_balances_added`
  (Saldos iniciales de las Cuentas que empiezan en el período), `net_savings`
  (Ingresos − Gastos del período), `return` (Rendimiento del período, no el
  acumulado) y `estimated`. Todos los importes son cadenas decimales exactas y se
  cumple `net_worth − opening_net_worth = opening_balances_added + net_savings +
  return`.
- El primer mes de una Cuenta nueva debe admitir un día anterior para
  `opening_cut`. Se rechaza enero del año 1 en `opening_date`. Si ya existe
  esa fecha, el primer corte abre con cero y se representa en el primer día
  disponible del calendario.
- Patrimonio al cierre = Saldos de las Cuentas que no son de inversión + valor
  de las Cuentas de inversión (efectivo y Posiciones al precio de referencia de
  ese cierre). Una Transferencia no lo cambia. `estimated` es `true` si algún
  precio del cierre del período sale de la última Transacción de inversión (el
  cierre inicial se juzga en el período anterior); nunca se usa un precio posterior al corte ni se valora en cero.
- `net_worth` de `GET /api/dashboard` es el Patrimonio al cierre de hoy de esa
  serie, con inversiones.

## Eliminar un Usuario entre las dos bases

- Exige contraseña actual. Se bloquean nuevas escrituras mientras se elimina
  la información financiera. El borrado interno es autenticado e idempotente.
- Si falla antes de completar el borrado financiero, se conserva el Usuario
  para permitir el reintento. Un resultado incierto se reconcilia antes de
  declarar éxito; una sesión anterior no puede crear datos después del borrado.
- Solo al completar el borrado se elimina el Usuario, se invalidan sus sesiones
  y sus tokens, se borran preferencias e idempotencia, y se libera su correo.
  Cada nuevo módulo incorpora sus datos a este contrato.
- El borrado interno es `DELETE /internal/users/me` en `api-service`, fuera de
  `/api/`: `webapp` nunca lo reenvía desde el navegador y lo llama solo con la
  credencial y el `X-Okane-User-Id` del Usuario autenticado. Responde `204`
  también al repetirse. Borra los datos del Usuario y registra su identificador
  en la misma transacción, bajo un candado por Usuario que espera a las
  escrituras en curso. Desde entonces toda escritura de ese Usuario en `/api/`
  responde `409` y no crea nada, y las lecturas devuelven vacío.
- `webapp` solo elimina al Usuario tras recibir `204`. Si `api-service` no
  responde o contesta otra cosa, repite la llamada una vez (es idempotente);
  si sigue sin confirmar, responde `502`, conserva al Usuario y su sesión, y la
  pantalla permite reintentar.

## Ejemplos para las pruebas HTTP

| Escenario | Resultado observable |
|---|---|
| Una Cuenta de inversión tiene Aporte neto de $100, valor previo $110 y valor actual $115 | Acumulado $15; Rendimiento del período $5, no $15 |
| Patrimonio de apertura $1,000, Ingreso $100 y Gasto $30, sin inversiones | Cierre $1,070; Ahorro neto $70; Rendimiento $0 |
| Se incorpora otra Cuenta con Saldo inicial de $500 al escenario anterior | Cierre $1,570; incorporación $500; Ahorro neto $70; Rendimiento $0 |
| Se archiva una Cuenta con $500 | El Patrimonio permanece igual y la Cuenta deja de ofrecerse para nuevos registros |
| Disponible: Cuenta de gastos $900, tarjeta −$150 y pagos futuros de gastos $200 | Disponible $550; un pago futuro de ahorro de $50 no lo reduce |
| Materializar o vencer dos veces la misma regla | Una reserva pendiente, ningún Gasto ni cambio de Saldo |
| Saldo $1,000, reserva $100; confirmar por $120 dos veces | Un Gasto; Saldo $880, Comprometido $0, Disponible $880 (antes $900) |
| Presupuesto $300, reserva de noviembre $100 pendiente en diciembre; regla detenida y sin otras reservas; cancelar en diciembre | Noviembre conserva Restante $200; diciembre libera $100 sin Gasto |
| La reserva anterior se paga en diciembre por $120, con Presupuesto $300 | Noviembre conserva Restante $200; diciembre tiene Gasto $120 y Restante $180, sin doble descuento |
| Proyección $1,000, un mes, aporte $100, tasa anual −12% | Capital final $1,090; aportado $1,100; resultado −$10 |
| Reintentar una creación de API con igual clave y contenido | Un registro; otro contenido con la misma clave devuelve `409` |
| Se inicializa un mes, se borran sus Presupuestos y se consulta de nuevo | El mes permanece vacío |
| Compra de 2 unidades a $100, venta de 1 a $150 y compra de 1 a $200, sin comisiones | 2 unidades; costo total $300; promedio $150 |
| Proyección de $1,000 al 12% nominal anual, un mes y aporte final de $100 | Saldo proyectado $1,110; interés $10; sin modificar la Cuenta |
| Se reemplaza una Cuenta propia por un identificador ajeno en una Transferencia | `404`; ninguno de los dos Saldos cambia |
| Seis inicios de sesión fallidos seguidos con el mismo correo | El sexto devuelve `429` con `Retry-After`, con la misma respuesta para un correo inexistente |
| Ingresos del mes: $1,000 con Fuente Salario, $50 con Intereses y $20 sin Fuente | Salario $1,000; Intereses $50; Sin fuente $20; total $1,070, igual al Ingreso del Panel; el Disponible no cambia al reasignar la Fuente |
| Se pide un listado con tamaño de página 500 | `400`; con tamaño omitido devuelve 50 elementos y el total |

Estas pruebas se escriben en los tickets que implementan cada comportamiento,
por la API HTTP acordada. Esta revisión documenta los criterios; no declara
implementado el backend ni ejecutadas esas futuras pruebas.

## Catálogo y portafolios (#103)

El buscador devuelve catalog y admite kind=securities o kind=crypto. El alta manual en POST /api/investments/assets/manual acepta symbol, name, asset_type y currency USD. Las búsquedas, compras y precios validan el propietario. El catálogo de ejemplo no cotiza.

GET /api/investments/performance/series requiere kind (all, securities o crypto). Admite account y range (1D, 1W, 1M, 6M, YTD, 1Y, 5Y o MAX). 1D contiene ayer y hoy, 1W contiene siete días naturales, incluido hoy. Cada punto informa el valor de las posiciones de esa clase al final del día. Solo all suma el efectivo a las posiciones en value. El efectivo y los aportes corresponden a la Cuenta completa y no se suman entre clases. Sin cierres verificados, la interfaz desactiva 1D y 1W. Un dividendo requiere un activo distinto de una moneda digital. El campo `marks` contiene las operaciones del intervalo. El campo `history` contiene todas las operaciones de la cartera y Cuenta seleccionadas hasta hoy, incluso las anteriores al intervalo. Las pestañas Transacciones y Eventos y sus exportaciones usan este historial. El cambio diario compara las unidades actuales a los dos últimos cierres verificados, redondeando por Cuenta. Sin dos cierres para cada posición se omite la variación total.

Los Ingresos y Gastos anteriores a la apertura llevan historical y figuran sin saldo en el extracto. Se incluyen en el informe de su mes y en Presupuestos. Se excluyen del movimiento de efectivo y de la conciliación patrimonial. GET /api/dashboard?report_month=AAAA-MM devuelve ingresos, gastos, ahorro neto y fecha de corte del informe. Las reservas confirmadas, transferencias y operaciones de inversión siguen requiriendo una Cuenta abierta en la fecha elegida.
