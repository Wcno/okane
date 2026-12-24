# Cronología de implementación de Okane

La [spec versionada](spec.md), revisada en el [issue #3](https://github.com/Wcno/okane/issues/3),
agrupa **25 tickets aprobados, 76 historias y 58 casos de uso** (28 originales, 24 N2 y 6 N3),
más la [ampliación de Fuentes de ingreso](#ampliación-de-fuentes-de-ingreso) #88
y la [sección de criptomonedas](#extensiones-pedidas-por-el-usuario) #89.
El equipo aprobó el plan inicial el 2026-11-15. Los 27 tickets de implementación y ampliación ya se integraron. La revisión [#99](https://github.com/Wcno/okane/issues/99) refuerza casos existentes.

La revisión de feedback reemplaza los Gastos recurrentes automáticos por reservas
con confirmación manual, unifica Movimientos, amplía Proyección y añade
preferencias visuales y API pública autenticada. Los contratos están en
[contratos.md](contratos.md); el ADR 0005 está aceptado.

El orden es una secuencia válida, no la obligación de trabajar en serie:
cualquier ticket cuyos bloqueos estén terminados puede avanzar en paralelo.
Los números de issue son identificadores, no posiciones cronológicas.

| Orden sugerido | Issue | Requiere |
|---:|---|---|
| 1 | [#4 — Esqueleto de los cuatro contenedores](https://github.com/Wcno/okane/issues/4) | — |
| 2 | [#5 — Registro, inicio y cierre de sesión](https://github.com/Wcno/okane/issues/5) | #4 |
| 3 | [#7 — Cuentas con Saldo derivado](https://github.com/Wcno/okane/issues/7) | #5 |
| 4 | [#6 — Recuperar, restablecer y cambiar contraseña](https://github.com/Wcno/okane/issues/6) | #5 |
| 5 | [#8 — Gastos con Categorías fijas](https://github.com/Wcno/okane/issues/8) | #7 |
| 6 | [#11 — Compra y venta de Activos, y Posiciones](https://github.com/Wcno/okane/issues/11) | #7 |
| 7 | [#14 — Eliminar usuario](https://github.com/Wcno/okane/issues/14) | #7 |
| 8 | [#15 — Ingresos](https://github.com/Wcno/okane/issues/15) | #7 |
| 9 | [#16 — Transferencias y Aportes](https://github.com/Wcno/okane/issues/16) | #7 |
| 10 | [#17 — Pagos recurrentes: reservas y confirmación manual](https://github.com/Wcno/okane/issues/17) | #8 |
| 11 | [#12 — Consultar, editar y eliminar Transacciones de inversión](https://github.com/Wcno/okane/issues/12) | #11 |
| 12 | [#13 — Panel de inversiones y Rendimiento](https://github.com/Wcno/okane/issues/13) | #11, #16 |
| 13 | [#10 — Proyección de ahorro e inversión con escenarios](https://github.com/Wcno/okane/issues/10) | #13 |
| 14 | [#9 — Presupuestos y Restante](https://github.com/Wcno/okane/issues/9) | #17 |
| 15 | [#21 — Estado de cuenta](https://github.com/Wcno/okane/issues/21) | #8, #12, #15, #16 |
| 16 | [#22 — Dividendos y comisiones](https://github.com/Wcno/okane/issues/22) | #12, #13 |
| 17 | [#23 — Actualización automática de Precios de referencia](https://github.com/Wcno/okane/issues/23) | #13 |
| 18 | [#18 — Panel conectado a la API](https://github.com/Wcno/okane/issues/18) | #9, #15 |
| 19 | [#20 — Categorías propias](https://github.com/Wcno/okane/issues/20) | #9 |
| 20 | [#30 — Vista unificada de Movimientos con filtros](https://github.com/Wcno/okane/issues/30) | #8, #12, #15, #16, #22 |
| 21 | [#31 — Configuración de preferencias visuales por Usuario](https://github.com/Wcno/okane/issues/31) | #30, #18, #14 |
| 22 | [#32 — API pública v1 con tokens personales e idempotencia](https://github.com/Wcno/okane/issues/32) | #5, #9, #30, #6, #14 |
| 23 | [#19 — Pruebas de punta a punta en navegador](https://github.com/Wcno/okane/issues/19) | #18, #13, #10, #31, #32 |
| 24 | [#24 — Evolución del Patrimonio](https://github.com/Wcno/okane/issues/24) | #18, #22, #23 |
| 25 | [#25 — Copia de Presupuestos al cambiar de mes](https://github.com/Wcno/okane/issues/25) | #20 |
| 26 | [#88 — Fuentes de ingreso](https://github.com/Wcno/okane/issues/88) | #15, #20, #30, #32 |
| 27 | [#89 — Sección de criptomonedas](https://github.com/Wcno/okane/issues/89) | #11, #13, #23 |
| 28 | [#99 — Ahorro mensual y cierres de mercado verificables](https://github.com/Wcno/okane/issues/99) | #18, #23, #24, #30 |

## Ampliación de Fuentes de ingreso

#88 agrega las Fuentes de ingreso (historias 77–79 y cuatro casos N3) después
de la aprobación del 2026-11-15. Sigue el modelo de las Categorías propias
(#20), añade su filtro a Movimientos (#30) y su campo opcional a la API pública
(#32). El equipo la aprobó el 2026-12-15 sin cambios en el Panel; sus
dependencias técnicas ya están cerradas y el issue lleva `ready-for-agent`.
Con #88, el plan suma 26 tickets, 79 historias y 62 casos de
uso (28 originales, 24 N2 y 10 N3).

## Extensiones pedidas por el Usuario

#89 agrega la sección de criptomonedas (historia 80 y un caso N3). La pidió el
Usuario el 2026-12-14 y se implementa directamente: no añade endpoints, tablas
ni reglas, solo filtra las Posiciones en el navegador. Con #88 y #89, el plan
suma 27 tickets, 80 historias y 63 casos de uso (28 originales, 24 N2 y 11 N3).

## Precisiones del orden

- #9 espera a #17 para calcular Restante con reservas reales, su arrastre y sus
  resoluciones. #18 hereda ese contrato mediante #9.
- #11 incluye la búsqueda y selección de Activos. #23 añade precios automáticos.
- #13 espera a #16 para medir Aportes y retiros. #10 ahora espera a #13 para
  obtener una valoración real de Cuenta de inversión o portafolio completo.
- #21 espera los registros de #8/#12/#15/#16. #22 incorpora Dividendos y comisiones.
- #30 espera esos registros y #22 para mostrar los seis tipos en una vista.
  #31 espera #30 y #18 para guardar filtros y secciones reales del Panel, y #14
  para comprobar que las preferencias se eliminan con el Usuario.
- #32 espera autenticación #5, Presupuestos #9 y los seis tipos agregados en #30.
  También espera #6/#14 para comprobar revocación al cambiar/restablecer contraseña
  y el borrado del Usuario. Crea su sección de tokens en Configuración sin depender
  de las preferencias #31.
- #19 espera Panel, inversiones, Proyección, preferencias y API para comprobar
  los flujos principales en navegador; las combinaciones se prueban por HTTP.
- #24 espera #18/#22/#23 para conciliar el Patrimonio. #25 espera las Categorías
  propias para excluir las archivadas al copiar Presupuestos.
- La prioridad N3 no permite recortar un requisito de N2 sin revisar el alcance:
  #22 es necesario para Movimientos y API con los seis tipos acordados.

## Ruta mínima para los 28 casos del curso

Los 28 casos originales de la Asignación 5 se entregan en once tickets: #4, #5,
#6, #7, #8, #9, #10, #11, #12, #13 y #14. Por sus dependencias, esos once
arrastran dos tickets de nivel 2:

| Ticket original | Espera a | Motivo |
|---|---|---|
| #9 Presupuestos y Restante | #17 Pagos recurrentes | El Restante descuenta las reservas |
| #13 Panel de inversiones y Rendimiento | #16 Transferencias y Aportes | El Rendimiento resta el Aporte neto |
| #10 Proyección | #13 | Parte de una valoración real de inversión |

La ruta mínima es de **13 tickets**: los once anteriores más #16 y #17. Los otros
doce (#15, #18–#25 y #30–#32) no bloquean ningún caso original.

Riesgo de calendario: #17 es uno de los tickets más complejos del plan
(reservas, arrastre entre meses, confirmación atómica y cortes históricos) y
bloquea a #9, un caso original. El equipo aprobó el plan con esta dependencia.
Si el tiempo aprieta, cambiarla exige actualizar primero la spec y registrar la
decisión en #3.

## Estado del plan

La aprobación inicial está registrada en #3. El #99 conserva las 80 historias
y los 63 casos de uso. Precisa los importes que se muestran en el Panel y la
procedencia de los precios en Posiciones. Sus dependencias nativas están cerradas.
El estado operativo y las verificaciones se registran en [HANDOFF.md](../HANDOFF.md).

## Ampliación de inversiones

[#103](https://github.com/Wcno/okane/issues/103) amplía el catálogo y separa acciones y fondos de criptomonedas. Incluye alta privada, históricos, filtros y proyección. La activación compartida de los cierres requiere permiso de distribución y la reasignación de datos existentes requiere respaldo y revisión previa.

[#105](https://github.com/Wcno/okane/issues/105) separa Bolsa de valores del resumen global, incluye periodos cortos y permite exportar informes a Excel. Parte de #103, integrado en #104.

- #107 · Cotizaciones para uso interno, escala de la cartera y correcciones de formularios. Sin dependencias pendientes.

- #109 · Confirmar la activación del proveedor y la ejecución completa del despliegue por SSH. Sin dependencias pendientes.

- [#111](https://github.com/Wcno/okane/issues/111) · Registrar un Gasto desde Claude mediante un conector MCP en `webapp`. Requiere #32, integrado.

- [#113](https://github.com/Wcno/okane/issues/113) · Ocultar y mostrar los montos en pantalla. Sin dependencias pendientes.

- [#115](https://github.com/Wcno/okane/issues/115) · Elegir el idioma de la interfaz en Preferencias. Requiere #113.
