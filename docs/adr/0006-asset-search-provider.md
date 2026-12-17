# Búsqueda de Activos y cierres diarios de Twelve Data

El adaptador [quotes.py](../../api-service/investments/quotes.py) busca
Activos por [nombre o símbolo](https://twelvedata.com/docs/discovery/symbol-search)
y los agrega al catálogo compartido de Okane. El proveedor, el mercado y el
símbolo determinan la identidad. Para una acción se usa el código MIC cuando
existe. Para una criptomoneda se toma el nombre de la bolsa, porque el marcador
`DIGITAL_CURRENCY` no distingue bolsas.

## Decisión actualizada el 16 de diciembre de 2026

| `QUOTES_PROVIDER` | Con `TWELVE_DATA_API_KEY` | Sin clave |
|---|---|---|
| `auto` (predeterminado) | Twelve Data | Catálogo de ejemplo |
| `twelvedata` | Twelve Data | Solo Activos ya almacenados |
| `sample` | Catálogo de ejemplo | Catálogo de ejemplo |

El catálogo de ejemplo permite buscar seis Activos sin red. No genera precios.
Al cambiar de proveedor se conservan las identidades previas y se da prioridad
a los resultados compatibles con el mercado configurado. Las posiciones de
ejemplo se siguen valorando por última operación o corrección manual en USD.

Para el uso personal se aplica un máximo conservador de ocho consultas por
minuto y 800 al día. El servicio de precios y todos los procesos de la API
reservan un crédito por búsqueda o consulta en la misma fila de PostgreSQL.
El [contador del proveedor](https://support.twelvedata.com/en/articles/5615854-credits)
se renueva al inicio de cada minuto y a medianoche UTC. Un error 429 suspende
las consultas del resto del minuto. Un rechazo de acceso detiene la ronda.
La [prueba del proveedor](https://support.twelvedata.com/en/articles/5335783-trial)
es limitada. Se deben revisar los [términos de uso](https://twelvedata.com/terms)
y obtener los permisos aplicables antes de mostrar datos a terceros.

## Alternativas consideradas

- **Alpha Vantage:** devuelve la región, pero el plan gratuito permite solo 25 consultas por día, insuficiente incluso para una persona.
- **Finnhub:** 60 consultas por minuto, pero la búsqueda no identifica el mercado de cada resultado.
- **Yahoo Finance no oficial:** sin contrato ni garantías de estabilidad.

## Consecuencias

- La búsqueda se lanza al pulsar Buscar, al confirmar con el teclado o tras
  una pausa al escribir. Si falla, se pueden elegir los Activos conocidos.
  Solo `api-service` y `price-refresher` reciben la clave del servidor.
- La compra se confirma sin esperar al proveedor. Posiciones solicita el
  cierre si hace falta. La consulta manual exige una Posición abierta del
  Usuario en ese Activo. El proceso automático revisa solo los Activos que
  alguien conserva. Cada ronda espera 15 minutos antes de volver a comprobar.
- La comprobación usa [barras diarias](https://support.twelvedata.com/en/articles/5656039-how-to-get-historical-prices)
  con `interval=1day` y `outputsize=2` para poder descartar la sesión en curso.
  Se valida símbolo, mercado, moneda, frecuencia y fecha. Solo se aceptan
  importes en USD y criptomonedas con par y moneda de cotización en USD.
  Los precios se redondean a ocho decimales y se descartan si no son finitos,
  no resultan positivos o exceden el campo de la base de datos.
- El [cierre diario](https://support.twelvedata.com/en/articles/6374888-why-close-and-ohlc-prices-can-differ)
  puede diferir de un precio intradía. Para bolsas estadounidenses reconocidas
  Okane admite el día de hoy a partir de las 16:30 de Nueva York de lunes a
  viernes. Es un margen de la aplicación. Para cripto exige un día UTC completo.
  En otros mercados espera al siguiente día local de la bolsa y rechaza zonas
  desconocidas. Ningún cierre se adelanta al día contable de Panamá.
- Se conserva el último cierre válido con su fecha real, también en festivos.
  No se reconstruyen precios para días sin observaciones. Una consulta ya
  cubierta no consume créditos. Los intentos comparten una espera mínima de
  15 minutos por Activo. El proceso automático espera hasta cuatro horas si
  no se ha completado otra sesión y el dato aún no está disponible.
- La migración 0006 conserva las cotizaciones anteriores sin validarlas
  retroactivamente. Quedan fuera del Patrimonio y del Rendimiento hasta
  que se compruebe un cierre. Las operaciones y los precios manuales se
  mantienen. Si coinciden fechas, la corrección propia gana al cierre y el
  cierre gana a la última operación. Esta última se marca como estimación.

## Ampliación del 16 de diciembre de 2026

El catálogo local pasa a 25 instrumentos, sin precios ficticios. Los Activos manuales son privados. La reasignación de ejemplos y manuales exige una orden explícita, destino USD compatible y único y revisión previa. Se conservan los precios manuales del destino ante conflictos. La carga histórica valida cada cierre igual que la diaria. El acceso de prueba se limita al entorno de verificación. Mostrar cotizaciones a terceros requiere derechos de redistribución.
