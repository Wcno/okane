# Especificación de Okane

Estado: **aprobada por el equipo el 2026-11-15; implementación en curso** (el
avance por ticket está en [plan-de-trabajo.md](plan-de-trabajo.md)).
Esta es la fuente versionada de la spec. El [issue #3](https://github.com/Wcno/okane/issues/3)
coordina su revisión y los tickets derivados enumerados en [plan-de-trabajo.md](plan-de-trabajo.md).

## Idioma y autorización para implementar

La interfaz pública, validaciones y etiquetas accesibles se escriben en español y
se traducen al inglés para quien lo elige en Preferencias ([#115](https://github.com/Wcno/okane/issues/115)).
El código, identificadores, nombres de archivos fuente, comentarios y
nombres de pruebas se escriben en inglés, según [code-language.md](code-language.md).
El equipo aprobó los 25 tickets del plan, con las precisiones de esta revisión y
los ADR 0004 y 0005. Se conserva el frontend de demostración; ningún ticket
del plan se considera iniciado ni completado por esta preparación.

La ampliación de Fuentes de ingreso (historias 77–79, [issue #88](https://github.com/Wcno/okane/issues/88))
se agregó después de la aprobación. El equipo la aprobó el 2026-12-15 sin
cambios en el Panel, y el ticket lleva `ready-for-agent`.

La sección de criptomonedas (historia 80, [#89](https://github.com/Wcno/okane/issues/89)) la pidió el Usuario el
2026-12-14 como extra de nivel 3 y se implementa sin esperar esa revisión: solo
filtra en el navegador datos que ya existen, sin endpoints ni tablas nuevas.

El flujo es **spec → tickets con criterios y dependencias → revisión del equipo →
decisión de inicio → implementación**. La agenda está en [team-review.md](team-review.md).

## Problem Statement

Una persona asalariada que lleva sus finanzas a mano conoce el saldo de su banco, pero ese número no le dice cuánto puede gastar: parte está comprometida en pagos que aún no vencen y parte la apartó para ahorrar o invertir. Para responder "¿cuánto puedo gastar hasta fin de mes?" tiene que reunir los movimientos de varias cuentas y compararlos con su presupuesto.

Con sus inversiones le pasa algo parecido: ve que su patrimonio subió o bajó, pero no sabe si fue porque ahorró o porque sus acciones y criptomonedas cambiaron de valor, porque el dinero que aportó y lo que este rindió están mezclados.

## Solution

Okane es una aplicación web que reúne el presupuesto mensual y el portafolio de inversión del Usuario. Al abrirla, el Panel le da dos respuestas sin que calcule nada:

1. **Disponible:** cuánto puede gastar hasta fin de mes, que es el Saldo de sus Cuentas de gastos menos lo Comprometido en Ocurrencias de pago pendientes (incluidas las vencidas) vinculadas a esas mismas Cuentas.
2. **Variación del Patrimonio:** cuánto cambió este mes y qué parte se debe al Ahorro neto (Ingresos menos Gastos) y cuál al Rendimiento de ese período. Los Saldos iniciales de Cuentas incorporadas se muestran aparte; no son ahorro ni ganancia.

Toda cifra se puede explicar con lo que el Usuario registró. El sistema informa, no autoriza: acepta un gasto que excede el presupuesto o deja un saldo negativo, y lo señala.

El vocabulario es el de `GLOSSARY.md`. Los 63 casos de uso, con sus rutas y endpoints, están en `docs/matrices.md`.

## User Stories

### Autenticación y usuarios

1. Como visitante, quiero registrarme con mi correo y una contraseña, para empezar a llevar mis finanzas.
2. Como Usuario, quiero iniciar sesión, para acceder solo a mis propios datos.
3. Como Usuario, quiero cerrar sesión y que el acceso se corte de inmediato, para que nadie más use mi sesión en ese dispositivo.
4. Como Usuario que olvidó su contraseña, quiero recibir un correo con un enlace de un solo uso que expira, para recuperar el acceso sin ayuda.
5. Como Usuario, quiero restablecer mi contraseña desde ese enlace, para volver a entrar.
6. Como Usuario, quiero cambiar mi contraseña desde mi perfil, para mantener mi cuenta segura.
7. Como Usuario, quiero eliminar mi usuario escribiendo de nuevo mi contraseña, para que se borren todos mis datos, incluidos los financieros.
8. Como Usuario, quiero que nadie más pueda ver ni modificar mis datos, para confiarle al sistema mi información financiera.

### Cuentas

9. Como Usuario, quiero crear una Cuenta de tipo gastos, ahorro o inversión con su Saldo inicial y fecha de inicio del registro, para reflejar dónde está mi dinero y desde cuándo.
10. Como Usuario, quiero ver mis Cuentas con su Saldo, para saber cuánto tengo en cada una.
11. Como Usuario, quiero que el Saldo se calcule a partir de lo que registré y no se pueda escribir a mano, para poder explicar cada cifra.
12. Como Usuario, quiero editar el nombre de una Cuenta y, en una de ahorro, su tasa de interés anual, para mantenerla al día.
13. Como Usuario con tarjeta de crédito, quiero registrarla como una Cuenta de gastos con Saldo negativo, para que lo que debo reste de lo que puedo gastar.
14. Como Usuario, quiero eliminar una Cuenta que creé por error y que no tiene movimientos, para limpiar mi lista.
15. Como Usuario, quiero que una Cuenta con movimientos se archive en lugar de borrarse, para conservar mi historial.
16. Como Usuario, quiero ver el Estado de cuenta de una Cuenta, para compararlo con el de mi banco y encontrar un error de registro.

### Movimientos

17. Como Usuario, quiero registrar un Gasto con solo el monto y la Categoría, para anotarlo en segundos desde el teléfono.
18. Como Usuario, quiero que la fecha parta en hoy y la Cuenta en la última que usé, para no repetir datos.
19. Como Usuario, quiero registrar un Gasto con fecha pasada, para ponerme al día con lo que no anoté.
20. Como Usuario, quiero que el sistema no acepte un Gasto con fecha futura, para que lo futuro viva solo en los Pagos recurrentes.
21. Como Usuario, quiero que un Gasto se registre aunque exceda el Presupuesto o deje el Saldo en negativo, porque el gasto ya ocurrió.
22. Como Usuario, quiero ver al registrar un Gasto cómo queda el Restante de su Categoría, para conocer la consecuencia.
23. Como Usuario, quiero consultar, editar y eliminar mis Gastos, para corregir errores.
24. Como Usuario, quiero registrar un Ingreso en una Cuenta, para que mi salario y los intereses del banco aumenten mi Saldo.
25. Como Usuario, quiero consultar, editar y eliminar mis Ingresos, para corregir errores.
26. Como Usuario, quiero registrar una Transferencia entre dos de mis Cuentas, para mover dinero al ahorro sin que cuente como gasto.
27. Como Usuario, quiero consultar, editar y eliminar mis Transferencias, para corregir errores.
28. Como Usuario, quiero registrar un Gasto desde cualquier pantalla, para no tener que navegar antes de anotarlo.

### Presupuesto

29. Como Usuario, quiero definir un Presupuesto para una Categoría en un mes, para ponerle un límite a ese gasto.
30. Como Usuario, quiero consultar, editar y eliminar mis Presupuestos, incluidos los de meses pasados, para ajustarlos.
31. Como Usuario, quiero que solo exista un Presupuesto por Categoría y mes, para no tener límites contradictorios.
32. Como Usuario, quiero ver el Restante de cada Categoría, descontando lo gastado y lo Comprometido, para saber cuánto me queda de verdad.
33. Como Usuario, quiero ver marcada como excedida una Categoría cuyo Restante es negativo, para darme cuenta a tiempo.
34. Como Usuario, quiero ver cuánto gasté en una Categoría sin Presupuesto, para decidir si le pongo uno.
35. Como Usuario, quiero que un mes nuevo empiece con los Presupuestos del anterior, para no recrearlos cada mes.
36. Como Usuario, quiero crear, renombrar y archivar mis propias Categorías, para que el presupuesto refleje cómo gasto.
37. Como Usuario, quiero que una Categoría con Gastos se archive y no se borre, para conservar mi historial.

### Pagos recurrentes

38. Como Usuario, quiero crear un Pago recurrente con monto, Categoría, Cuenta y día del mes, para reservar el dinero de mis pagos fijos.
39. Como Usuario, quiero confirmar cada pago realizado para crear su Gasto y liberar la reserva una sola vez, sin confundir un vencimiento con un pago real.
40. Como Usuario, quiero revisar monto, Cuenta y fecha al confirmar un pago, para registrar lo que realmente pagué.
41. Como Usuario, quiero ver las reservas del mes y las vencidas aún pendientes, para conocer todo mi Comprometido aunque cambie el mes.
42. Como Usuario, quiero que un pago del día 31 venza el último día en los meses más cortos, para no perder un pago.
43. Como Usuario, quiero editar o eliminar una regla sin alterar ocurrencias existentes ni Gastos confirmados, para conservar mi pasado y resolver explícitamente los pendientes.

### Panel

44. Como Usuario, quiero ver al entrar mi Disponible hasta fin de mes, para saber cuánto puedo gastar.
45. Como Usuario, quiero ver de qué sale el Disponible (Saldo de las Cuentas de gastos menos lo Comprometido), para confiar en la cifra.
46. Como Usuario, quiero ver cuánto es por día durante los días que quedan del mes, para dosificar mi gasto.
47. Como Usuario, quiero ver mi Patrimonio y su variación del mes separada en Ahorro neto y Rendimiento del período, con las incorporaciones de Saldos iniciales identificadas aparte, para saber a qué se debe.
48. Como Usuario, quiero ver la evolución mensual de mi Patrimonio en un gráfico y en una tabla, para ver la tendencia.
49. Como Usuario, quiero que esa evolución incluya los meses anteriores a que empecé a usar Okane, si registré sus movimientos, para no ver un gráfico vacío.
50. Como Usuario, quiero usar el Panel igual de bien en el teléfono y en la computadora, en tema claro u oscuro.

### Proyección de ahorro e inversión

51. Como Usuario, quiero proyectar una Cuenta de ahorro, una Cuenta de inversión o mi portafolio con capital, tasa anual hipotética, plazo y aporte mensual editables, para planificar una meta.
52. Como Usuario, quiero que la Proyección no cree movimientos ni cambie mi Saldo, para no confundir lo que pasó con lo que podría pasar.

### Portafolio de inversión

53. Como Usuario, quiero fondear mi Cuenta de inversión con una Transferencia, para que cuente como Aporte.
54. Como Usuario, quiero elegir un Activo buscándolo por símbolo o nombre, para no escribir texto libre ni crear duplicados.
55. Como Usuario, quiero registrar la compra de un Activo, incluso en unidades fraccionarias y con comisión opcional, para reflejar lo que hice en mi bróker.
56. Como Usuario, quiero registrar la venta de un Activo, sin poder vender más unidades de las que tengo.
57. Como Usuario, quiero que una compra sin efectivo suficiente se acepte con un aviso, para cargar mi historial sin un orden estricto.
58. Como Usuario, quiero registrar un Dividendo, para que el efectivo de mi Cuenta cuadre con el de mi bróker.
59. Como Usuario, quiero consultar, editar y eliminar mis Transacciones de inversión, y que el sistema rechace un cambio que deje más unidades vendidas que poseídas en algún momento.
60. Como Usuario, quiero ver mis Posiciones con sus unidades, costo promedio, valor y porcentaje del portafolio, agrupadas por Activo.
61. Como Usuario, quiero que el Precio de referencia se actualice solo y poder corregirlo a mano, para no digitar precios a diario.
62. Como Usuario, quiero ver de qué fecha es cada Precio de referencia, para saber qué tan vigente es el valor.
63. Como Usuario, quiero ver el Rendimiento de mi portafolio separado de mi Aporte neto, para saber cuánto gané o perdí de verdad.
64. Como Usuario, quiero un panel de inversiones con el valor total, el Aporte neto, el Rendimiento y la distribución por Activo.

### Movimientos, Configuración e integraciones

65. Como Usuario, quiero cancelar una Ocurrencia de pago pendiente y liberar su reserva sin crear un Gasto, o cancelar de una vez todas las pendientes de una regla creada por error.
66. Como Usuario, quiero consultar Ingresos, Gastos, Transferencias, compras, ventas y Dividendos en una sola vista.
67. Como Usuario, quiero filtrar esa vista por tipo, Cuenta y período, viendo cada Transferencia una sola vez.
68. Como Usuario, quiero guardar mis filtros y agrupación preferidos para recuperar mi forma de consultar los datos.
69. Como Usuario, quiero elegir las secciones visibles sin cambiar las reglas financieras ni ocultar las consecuencias al registrar un Gasto.
70. Como Usuario, quiero comparar hasta tres escenarios de Proyección, incluidas rentabilidades negativas para inversiones.
71. Como Usuario, quiero distinguir capital aportado, resultado proyectado y evolución mensual de cada escenario.
72. Como Usuario, quiero crear un token personal con permisos elegidos y ver su secreto una sola vez para integrar mis herramientas.
73. Como Usuario, quiero consultar y revocar mis tokens para controlar el acceso externo a mis datos.
74. Como Usuario, quiero leer mis Cuentas, Saldos, Presupuestos y los seis tipos de registros mediante una API autenticada.
75. Como Usuario, quiero crear esos seis tipos de registros sobre Cuentas existentes mediante la API, con las mismas reglas que la aplicación.
76. Como Usuario, quiero reintentar una creación desde Google Apps Script sin duplicar registros financieros.

### Fuentes de ingreso

77. Como Usuario, quiero crear, renombrar y archivar mis Fuentes de ingreso, como Salario, Trabajo independiente o Intereses, para saber de dónde viene mi dinero.
78. Como Usuario, quiero elegir la Fuente al registrar o editar un Ingreso, para clasificarlo sin pasos extra.
79. Como Usuario, quiero ver en una sección propia cuánto recibí en un mes por cada Fuente, para entender mis ingresos.

### Criptomonedas

80. Como Usuario, quiero ver mis criptomonedas en una sección propia, con su valor, su costo, su ganancia o pérdida y su parte del portafolio, para seguirlas aparte de mis acciones.

## Implementation Decisions

**Arquitectura**

- Cuatro contenedores, fijados por el curso y levantados con un solo archivo de Docker Compose: `webapp` (React servido por Django), `webapp-db`, `api-service` (Django REST) y `api-db`, ambas bases en PostgreSQL.
- El navegador solo habla con `webapp`. Django mantiene la sesión con cookie para la aplicación y autentica tokens personales para `/api/v1`; reenvía cada llamada financiera a `api-service` por la red interna, obteniendo el Usuario de la sesión o del token validado y descartando identidades internas enviadas por el cliente (ADR 0001 y ADR 0005). `api-service` valida la autenticidad de `webapp` mediante una credencial o firma. Las rutas de autenticación y el estado mínimo `/api/health` son excepciones explícitas al requisito de sesión. Entre ellas, `GET /auth/session` devuelve quién inició sesión y el token CSRF que el navegador envía en cada escritura.
- `api-db` no tiene llave foránea hacia los usuarios: guarda el identificador de Usuario que recibe. Eliminar un Usuario hace que `webapp` pida a `api-service` borrar sus datos.
- Rutas, endpoints y tablas son los de `docs/matrices.md`; los 28 casos originales de la Asignación 5 conservan nombre, ruta y endpoint.

**Módulos de `api-service`**

- *Libro de movimientos:* Cuentas, Ingresos con su Fuente de ingreso, Gastos, Transferencias y el cálculo del Saldo y del Estado de cuenta. El Saldo nunca se almacena ni se edita: se deriva del saldo inicial y de lo registrado (ADR 0002).
- *Presupuesto:* Categorías, Presupuestos, Pagos recurrentes, y el cálculo de Comprometido, Restante y Disponible.
- *Portafolio:* Activos, Transacciones de inversión, Posiciones con costo promedio, Aporte neto y Rendimiento. La Cuenta de inversión guarda efectivo y solo se fondea por Transferencia (ADR 0003).
- *Cotizaciones:* el adaptador de Twelve Data busca Activos y obtiene el último cierre diario en USD. Cada precio conserva la fecha de mercado y su origen. Si el servicio falla, se conserva el último cierre válido. El catálogo de ejemplo sirve para elegir Activos sin conexión y nunca aporta precios a las valoraciones.
- *Patrimonio:* la serie mensual y su descomposición en Ahorro neto y Rendimiento.
- *Reloj:* la fecha de hoy se obtiene de una sola función reemplazable, en hora de Panamá.

**Reglas de cálculo**

- Disponible = suma de los Saldos de las Cuentas de gastos − Comprometido vinculado a esas mismas Cuentas.
- Comprometido = reservas pendientes con vencimiento hasta el fin del mes consultado, incluidas las atrasadas; se evalúan al corte de ese período.
- Restante = Presupuesto − gastado − Comprometido de la Categoría.
- Rendimiento de una Cuenta de inversión = valor actual (Posiciones + efectivo) − Aporte neto. El saldo inicial de esa Cuenta cuenta como primer Aporte.
- Rendimiento del período = Rendimiento acumulado al cierre − Rendimiento acumulado al inicio.
- Cada Posición se valora por Cuenta y Activo, al centavo. La distribución de un Activo en varias Cuentas suma esos valores. Conserva las unidades y los costos con precisión completa para el promedio ponderado.
- El Ahorro neto del mes es la suma de los Ingresos menos la suma de los Gastos registrados. Los Saldos iniciales, Transferencias, aportes, compras, ventas, Dividendos y reservas pendientes no forman parte de esas dos sumas. Al confirmar un pago cuenta una sola vez el Gasto real.
- Variación mensual del Patrimonio = Saldos iniciales incorporados + Ahorro neto + Rendimiento del período. La incorporación de dinero ya existente se muestra separada; con cobertura constante permanecen los dos componentes originales (ADR 0004).
- Proyección: tasa anual nominal dividida entre 12, capitalización mensual y aporte opcional al final de cada mes. Plazo entero positivo, aporte no negativo y redondeo del resultado final.
- Los importes monetarios usan decimal exacto de dos cifras; unidades y precios unitarios admiten hasta ocho. Se conserva precisión en productos y promedios y se redondea el efectivo al registrar la operación. La API transmite cadenas decimales. Una sola moneda, dólares.

**Comportamiento**

- Cada regla reserva una ocurrencia única por mes, sin crear Gastos ni modificar Saldos. Las consultas recuperan reservas desde el inicio de la regla, que puede estar hasta 12 meses atrás, hasta el cierre del mes actual. Solo confirmar crea el Gasto y libera la reserva atómicamente; cancelar libera sin Gasto. Las pendientes vencidas siguen comprometidas al cambiar de mes. Editar la regla afecta solo ocurrencias aún no materializadas; eliminarla detiene las futuras y conserva las existentes. Los estados y fechas permiten reconstruir cortes históricos según los [contratos](contratos.md).
- El mes actual se inicializa una vez por Usuario; si no tiene Presupuestos, copia los del mes calendario anterior, excepto los de Categorías archivadas. La marca de inicialización se conserva aunque se borren todos los Presupuestos.
- Cada Usuario parte de una copia propia del catálogo inicial de dieciséis Categorías y puede crear más, eligiendo para cada una su nombre y su icono.
- Cada Usuario tiene sus propias Fuentes de ingreso. Parte de un catálogo inicial (Salario, Trabajo independiente, Intereses y Otros ingresos) y puede crear, renombrar, archivar y eliminar Fuentes, igual que las Categorías. Una Fuente con Ingresos se archiva en lugar de borrarse.
- La Fuente de un Ingreso es opcional: un Ingreso sin Fuente se muestra como «Sin fuente». Los Ingresos registrados antes de esta ampliación quedan sin Fuente; la migración no los reasigna.
- La Fuente solo clasifica. No cambia Saldos, Disponible, Presupuestos, Ahorro neto ni Patrimonio, y no tiene Presupuesto propio. El resumen por Fuente vive en su propia sección.
- El Panel muestra juntos los Ingresos, los Gastos con signo de resta y el Ahorro neto del mes. El desglose sigue disponible aunque no se pueda cargar la evolución histórica. Se puede abrir la lista del mes de cada tipo desde el desglose. El Disponible conserva su definición independiente.
- Cuando hay Cuentas de inversión, el Panel distingue el efectivo del bróker del valor de las Posiciones, ambos ya incluidos en el Patrimonio. Se puede abrir Posiciones desde el importe y comprobar el origen de sus precios.
- En Posiciones, el Usuario puede consultar el último cierre de mercado en USD y actualizarlo para un Activo que posee. El mismo cierre se comparte entre Usuarios, con límites de frecuencia. Se distinguen la fecha de mercado, el precio manual y la estimación por última operación. Una corrección manual propia conserva su prioridad en la misma fecha. Si el cierre difiere del precio utilizado, se identifican ambos. La consulta es de cierre diario, sin promesa de precio intradía.
- Posiciones resume el valor de los Activos sin efectivo, el costo de lo que aún se posee y su ganancia o pérdida. Indica cuántos Activos tienen cierre de mercado. Solo muestra un total alternativo a precios de cierre cuando hay cobertura completa. El Rendimiento del portafolio incluye también efectivo, ventas y Dividendos.
- Solo se aceptan cierres de la identidad contratada (proveedor, mercado, símbolo y USD). Un cambio de proveedor no reasigna Activos ni mezcla sus precios. Para Activos del catálogo de ejemplo o en otra moneda se registran importes manuales en USD, sin conversión implícita ni valoración automática con datos de muestra.
- Al registrar una compra en la aplicación, Posiciones consulta el cierre de un Activo compatible si hace falta. La confirmación de la compra es independiente de esa consulta. El proceso en segundo plano comprueba periódicamente si ya terminó otra sesión de mercado. Búsquedas y actualizaciones comparten la cuota del proveedor. Las cotizaciones anteriores sin verificación se conservan para auditoría, fuera de las valoraciones.
- En Movimientos, elegir todos los tipos, todas las Cuentas y cualquier fecha permite ver todo el historial aunque existan preferencias guardadas. Al cambiar de mes o de filtros se oculta el resumen anterior hasta recibir los datos correspondientes. Los avisos y formularios con datos financieros pertenecen al Usuario de la sesión. Tras caducar una sesión, el inicio de sesión devuelve a la pantalla pedida solo a ese mismo Usuario; otro Usuario de la misma pestaña entra al Panel.
- El Usuario se identifica con su correo. El registro no exige verificarlo. En desarrollo los correos se imprimen en la consola.

**Frontend**

- React con TypeScript y Tailwind CSS, siguiendo `DESIGN.md`. Cada pantalla se verifica en teléfono y en PC, en tema claro y oscuro.
- Los Saldos, Disponible, Restante, Ahorro neto y resultados se muestran en verde si son positivos, en rojo si son negativos y en tinta neutra si son cero. Los movimientos con dirección de efectivo muestran el signo correspondiente. Una Transferencia en la vista general tiene un importe neutro y en el Estado de cuenta muestra su efecto sobre esa Cuenta.
- El Panel muestra los importes calculados por `api-service`. Registrar, corregir o eliminar un movimiento actualiza el desglose, los Saldos y el Patrimonio.
- Cada mes del historial del Patrimonio debe conciliar con el cierre individual de ese mes, incluso cuando cubre varios años. Para abrir una Cuenta se requiere que el día anterior al primer mes exista en el calendario.

**Criptomonedas**

- Una criptomoneda es un Activo cuyo tipo es `Digital Currency`, el `instrument_type` que da Twelve Data y que usa el catálogo de ejemplo. Se compra, se vende y se valora como cualquier Activo.
- La sección `/investments/crypto`, en el grupo Patrimonio, filtra en el navegador lo que devuelve `GET /api/investments/positions`: no añade endpoints, tablas ni reglas de cálculo. Ganancia = valor − costo de lo que aún se tiene; su porcentaje se mide sobre el costo y su parte del portafolio sobre el valor de todas las Posiciones, con dos decimales y «No aplica» sin base positiva.

**Vista de Movimientos y Configuración**

- Una entrada principal `/movements` reúne los seis tipos con filtros por tipo, Cuenta y período, y por Fuente de ingreso cuando se consultan solo Ingresos. Una Transferencia aparece una sola vez con origen y destino; el orden descendente por fecha tiene desempate estable y paginación.
- Se conservan las rutas originales: `/expenses`, `/incomes`, `/transfers` y `/investments/transactions` abren la misma vista con su filtro. Formularios y modelos especializados permanecen separados.
- `/income-sources` es una sección propia del menú, junto a Categorías. Lista las Fuentes del Usuario con lo recibido en el mes elegido por cada una, incluida la fila «Sin fuente», y el total del mes. El mes inicial es el actual.
- En `/settings`, cada Usuario guarda filtros predeterminados, agrupación por fecha o tipo y secciones visibles. Valores iniciales: todos los tipos, mes actual y fecha descendente. Las preferencias no cambian cálculos, permisos ni confirmación manual de pagos.

**Proyección ampliada**

- Una Cuenta de ahorro parte de su Saldo; una de inversión, de efectivo más Posiciones; el portafolio suma sus Cuentas de inversión sin duplicar Aportes internos. Se muestra fecha y procedencia de la valoración.
- Se comparan de uno a tres escenarios. Capital inicial, aporte mensual, plazo y tasa anual hipotética son editables. Valores iniciales: capital seleccionado, aporte cero, doce meses y tasa cero hasta introducir un supuesto; la tasa de ahorro guardada puede usarse mediante selección explícita.
- Se muestran capital aportado, resultado proyectado y serie mensual con la misma convención nominal anual / 12 y aportes al cierre. Se admiten tasas negativas de inversión según los límites de [contratos](contratos.md). No se crean registros reales.

**API pública autenticada**

- `/api/v1` entra por `webapp`; `api-service` permanece interno y valida la identidad reenviada. Los cuatro contenedores se conservan. Véase el [ADR 0005](adr/0005-public-api-through-webapp.md).
- Configuración permite crear, listar y revocar tokens personales con permisos `finance:read` y `movements:create`. El secreto se muestra una sola vez y solo se guarda su hash; cada token pertenece a un Usuario.
- La API consulta Cuentas, Saldos, Presupuestos y Movimientos, y crea los seis tipos sobre Cuentas existentes utilizando las mismas reglas de la aplicación. Un Ingreso creado por API acepta una Fuente de ingreso propia y opcional; la API no crea Fuentes. Cada creación exige una clave de idempotencia; un reintento idéntico devuelve el original y otro contenido con la misma clave produce conflicto.
- El ticket de API entrega OpenAPI y un ejemplo para Google Apps Script. Esta preparación especifica el contrato; todavía no publica un servicio operativo.

**Acceso y calidad transversal**

- Contraseñas de al menos diez caracteres, respuestas de acceso que no revelan si un correo existe y límite de intentos en inicio de sesión, registro, recuperación y tokens. La sesión y el enlace de restablecimiento caducan en plazos configurados. `/api/v1` limita las peticiones por token. Los valores están en [contratos](contratos.md); se aplican en #5, #6 y #32.
- Los listados se paginan con un tamaño por defecto y un máximo. Toda pantalla se opera con teclado, cumple contraste, tiene estado vacío y de error, y se verifica en teléfono y PC en ambos temas. Es criterio de aceptación de cada ticket con interfaz, no una historia aparte.

**Orden de construcción**

Los niveles expresan prioridad de producto; las dependencias imprescindibles pueden adelantarse. La cronología de los 25 tickets se mantiene en el [plan de trabajo](plan-de-trabajo.md). La búsqueda de Activos se entrega en #11; #23 añade la actualización automática de precios.

1. Los 28 casos originales.
2. Lo que la descripción y el feedback acordado prometen: Ingresos, Transferencias, reservas y confirmación de pagos, Panel, Movimientos unificados, preferencias, Proyección de inversiones, API pública y corrección del Precio de referencia.
3. Diferenciadores: Categorías propias, Fuentes de ingreso, Estado de cuenta, Dividendos, precios automáticos, evolución del Patrimonio. Si falta tiempo, se recorta desde aquí.

## Testing Decisions

Una buena prueba ejercita el comportamiento que el Usuario observa (una petición y su respuesta, o una pantalla), no la estructura interna, y sigue pasando si el código se reorganiza.

Tres puntos de prueba aprobados por el equipo:

1. **API HTTP de `api-service`.** Es el punto principal: todas las reglas financieras se prueban aquí, con peticiones reales contra una base PostgreSQL de prueba y la identidad del Usuario en la petición. Ejemplo: crear dos Cuentas, registrar un Ingreso, un Gasto y un Pago recurrente por vencer, y comprobar el Disponible que devuelve el Panel.
2. **Superficie HTTP de `webapp`.** Registro, inicio y cierre de sesión, recuperación de contraseña, que una petición sin sesión ni token válido no llegue a `api-service`, y que el reenvío lleve la identidad correcta.
3. **Punta a punta en un navegador real.** Unas pocas pruebas que recorren `webapp` y `api-service` juntos por los flujos que definen el producto: registrarse, registrar un Gasto y ver cambiar el Disponible; registrar una compra y ver el Rendimiento.

Dos dependencias se reemplazan en las pruebas: la fecha de hoy (para probar vencimientos y cambios de mes) y el servicio de cotizaciones (para no depender de la red).

Las pruebas incluyen dos Usuarios, referencias ajenas, reintentos y escrituras concurrentes para Transferencias, ventas, Pagos recurrentes y copia de Presupuestos. Los ejemplos de los [contratos verificables](contratos.md) son criterios de aceptación de sus tickets, no resultados ya ejecutados.

No se prueban funciones internas de cálculo por separado ni componentes de React de forma aislada. El frontend conserva las pruebas de formato de dinero.

Antecedente en el repositorio: las pruebas del frontend sobre Disponible, Restante y Patrimonio describen las reglas con ejemplos numéricos; las de `api-service` deben cubrir los mismos casos por su API, y entonces las del frontend se retiran junto con los datos de ejemplo.

La CI ejecuta las pruebas de cada servicio en cada PR.

## Out of Scope

- Sincronización con bancos o brókeres.
- Más de una moneda y conversión de divisas.
- Finanzas compartidas y roles distintos del Usuario.
- Metas de ahorro, importación de archivos del banco y alertas por correo.
- Rendimiento ajustado por tiempo; se usa el rendimiento simple sobre el Aporte neto.
- Pagos recurrentes con frecuencia distinta de la mensual.
- Ingresos recurrentes: cada Ingreso se registra cuando llega.
- Verificación del correo al registrarse.
- Despliegue en un servidor: se decide después de la entrega.
- Selector manual de tema claro u oscuro; sigue al sistema.
- OAuth, sincronización automática con Google y escrituras externas (API o conector) para editar/eliminar registros o administrar Cuentas, reglas y Presupuestos.
- Predicciones de rentabilidad, proyecciones por Activo y análisis histórico de escenarios.

## Further Notes

- Entrega: diciembre de 2026. Programan los cuatro integrantes.
- En #11 se verifica el proveedor para búsqueda y catálogo; en #23/#24 se verifica su capacidad de obtener precios históricos. Un respaldo usa solo la última Transacción de inversión conocida al cierre, nunca una futura, y señala la estimación. Un precio ausente no se convierte en valor cero.
- Para el uso real hará falta una cuenta de envío de correo; es configuración, no diseño.
- Los 28 casos originales del curso no se completan solo con tickets de nivel 1: por sus dependencias requieren también #16 y #17, de nivel 2. La [ruta mínima](plan-de-trabajo.md#ruta-mínima-para-los-28-casos-del-curso) son 13 de los 25 tickets, con las dependencias aprobadas.

## Contratos transversales de la revisión

Los [contratos verificables](contratos.md) precisan aislamiento por Usuario, CSRF, autenticidad de servicio, fechas, cantidades, Cuentas archivadas, borrado entre dos bases, costo promedio, precios manuales por Usuario, conciliación del Patrimonio, límites de acceso, paginación y calidad de la interfaz. Cada ticket incorpora sus criterios comprobables; se conservan las 64 historias previas (con las decisiones revisadas) y se añaden 12: 76 historias y 58 casos de uso, incluidos los 28 originales. La ampliación de Fuentes de ingreso, aprobada el 2026-12-15, suma 3 historias y 4 casos de uso: 79 historias y 62 casos. La sección de criptomonedas ([#89](https://github.com/Wcno/okane/issues/89)) suma la historia 80 y un caso N3: 80 historias y 63 casos.

Las tablas de apoyo conservan ocurrencias y sus resoluciones, inicialización mensual, preferencias, tokens e idempotencia; las [matrices](matrices.md) distinguen los diez casos nuevos de sus tablas de apoyo. Las relaciones `Blocked by` se reflejan también como dependencias nativas de GitHub.

## Ampliación del catálogo y portafolios (16 de diciembre de 2026)

La búsqueda devuelve catalog (sample, twelvedata o null) y admite kind securities o crypto. El catálogo de ejemplo contiene 25 Activos y explica sus límites incluso sin coincidencias. Si no hay coincidencia se puede crear un Activo manual privado en USD con símbolo único en el catálogo visible. Las operaciones y precios manuales pueden reasignarse mediante un comando administrativo explícito a un destino inequívoco, con simulación predeterminada y respaldo previo.

Inversiones y Criptomonedas separan posiciones, transacciones, pesos y cambios diarios. Cada vista conserva rango y pestaña en la dirección. La serie diaria distingue efectivo, posiciones y aportes, marca operaciones y usa únicamente precios conocidos a cada fecha. Sin cierre anterior se indica que la variación no está disponible. Los eventos corporativos quedan para la segunda versión.

Ingresos y Gastos anteriores al inicio se indican como históricos al introducir la fecha. Cuentan en sus informes mensuales pero quedan fuera del saldo y del cambio patrimonial porque el saldo inicial ya los incorpora. El extracto los identifica sin saldo acumulado. Transferencias e inversiones conservan el límite. Los formularios priorizan la última Cuenta usada o la primera de gastos, conservan el origen al editar y enfocan errores. Proyección propone la tasa de ahorro y las preferencias admiten los tipos de inversión.

## Resumen de inversiones, periodos cortos y exportación

Inversiones reúne todas las Cuentas de inversión con su efectivo una sola vez, las posiciones en Bolsa de valores y las Criptomonedas. Cada cartera mantiene sus operaciones y su gráfico independiente. Los enlaces anteriores con pestaña o rango de acciones abren Bolsa de valores. La serie global incluye efectivo. 1D compara el final del día anterior con la valoración de hoy en Panamá y 1W abarca los últimos siete días hasta hoy. Se indican los precios estimados y se conservan los rangos existentes.

Excel permite descargar archivos .xlsx desde el resumen, las carteras, Transacciones, Eventos, Rendimiento, Patrimonio, Movimientos, Presupuestos, Estado de cuenta y Proyección. Los resultados conservan los filtros aplicados, incluyen todas las páginas y usan cantidades numéricas. El texto del usuario se guarda como texto, nunca como fórmula. La generación se realiza en el navegador.

Los ingresos proponen la primera Cuenta de gastos y, si no hay, la primera disponible. Las pestañas admiten teclado y anuncian la selección. Transacciones y Eventos muestran todo el historial sin depender del gráfico. Las compras tienen marcadores contrastados. Eventos permite registrar el dividendo cobrado y explica que solo se contabiliza el efectivo recibido. Los formularios tienen identificadores y nombres estables. Cada cartera distingue estimaciones y disponibilidad del proveedor.

La instancia interna puede activar Twelve Data desde un secreto de producción. Los rangos 1D y 1W se desactivan sin cierres de mercado. El gráfico muestra importes en el eje vertical. Los dividendos excluyen criptoactivos y cuentas sin operaciones en valores. Eliminar un gasto anterior a la apertura no modifica el saldo. Los enlaces de regreso identifican la cartera de origen.

La interfaz retira Proyección y sus exportaciones. Los enlaces antiguos vuelven a Cuentas o Inversiones. La API mantiene compatibilidad.

El gasto rápido protege cambios al cerrar accidentalmente. El aviso se pausa con foco o puntero. El saldo inicial se distingue de su ejemplo.

En Movimientos, por debajo de 640 px los filtros empiezan plegados con un resumen de tipo, cuenta, fuente y fechas. Desplegar o plegar no cambia la consulta ni la exportación. Un periodo inválido deja los campos accesibles. En escritorio permanecen visibles.

El CI conserva la compilación de producción y las pruebas del sistema. Se retira la preparación y publicación de la demo estática en GitHub Pages. El despliegue sigue en Azure.

La activación del mercado debe confirmar la recepción de cierres verificados incluso sin posiciones de ejemplo. El despliegue confirma que el script remoto llega al final.

## Conector para Claude (23 de diciembre de 2026)

El Usuario puede dictarle un Gasto a Claude desde cualquier dispositivo y que quede registrado con su computadora apagada ([#111](https://github.com/Wcno/okane/issues/111)). `webapp` ofrece en `/mcp` un servidor MCP que usa los tokens personales, sus permisos y sus límites. Solo prepara y registra Gastos, con las mismas reglas que la aplicación. Repetir una operación no duplica el Gasto. Se conservan los cuatro contenedores. Véanse el [ADR 0007](adr/0007-claude-connector-inside-webapp.md) y la [guía](claude-connector.md).

La API pública permite además consultar las Categorías, necesarias para crear un Gasto.

## Ocultar montos (23 de diciembre de 2026)

El Usuario puede ocultar y volver a mostrar los montos con un botón junto al logotipo, para usar Okane donde otros ven la pantalla ([#113](https://github.com/Wcno/okane/issues/113)). Mientras están ocultos, cada monto se ve como `$••••`, sin revelar tamaño, signo ni color, también en frases, avisos, ejes de gráficos y textos para lectores de pantalla. Los campos de los formularios, los porcentajes, las unidades y los archivos de Excel conservan sus valores. La elección se guarda en el dispositivo.

## Idioma de la interfaz (23 de diciembre de 2026)

El Usuario puede elegir en Preferencias entre español e inglés ([#115](https://github.com/Wcno/okane/issues/115)). El español sigue siendo el idioma inicial. La elección se guarda en el dispositivo, vale también para las pantallas de inicio de sesión y vuelve a cargar la página. Cambian todos los textos, etiquetas accesibles, avisos, fechas, meses, gráficos y archivos de Excel, además de los rechazos que responden los servidores.

Las Categorías y Fuentes iniciales se muestran traducidas mientras el Usuario no las renombre; su nombre guardado no cambia. No se traducen lo que escribió el Usuario, los correos, ni los mensajes de la API pública y del conector de Claude.
