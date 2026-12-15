---
version: 1
slug: "webapp-frontend-src-pages-dashboard-tsx"
primary_target: "webapp/frontend/src/pages/Dashboard.tsx"
related_targets: ["webapp/frontend/src/components/AppShell.tsx"]
---

# Panel (`/dashboard`) y estructura de navegación

Scope: la pantalla de inicio tras iniciar sesión y el armazón de navegación que comparten las 48 pantallas. Visitor mode: Operate.

Audience and job: el Usuario abre Okane, en el teléfono o en la PC, para saber cuánto puede gastar hasta fin de mes y por qué cambió su Patrimonio; desde aquí registra un Gasto. Las cifras vienen de `GET /api/dashboard`; ninguna es de ejemplo. Vocabulario obligatorio: GLOSSARY.md.

El tema claro u oscuro sigue al sistema. Las secciones visibles se eligen en Preferencias.

## Direction contract

THESIS: El Panel responde las dos preguntas del producto, cada una como una cifra abierta en sus partes. Rechaza la fila de cuatro indicadores iguales: hay una sola cifra dominante, el Disponible, y todo lo demás la explica o la acompaña.

OWN-WORLD: El carbón y el blanco cálido definen las pantallas interiores. Los iconos de Presupuestos, Cuentas, Inversiones y Criptomonedas llevan pequeños acentos de color. La ilustración de la bahía de Panamá acompaña el acceso, la primera Cuenta y el Disponible. El mismo grabado, creado para Okane con ImageGen el 14 de diciembre de 2026, se adapta a ambos temas mediante CSS. Figtree para textos y cifras. Los importes con dirección conservan su signo y su color.

STORY: El Usuario ve cuánto puede gastar, de qué sale esa cifra, cuánto le queda en cada Categoría y por qué se movió su Patrimonio. Luego registra un Gasto.

FIRST VIEWPORT: Escritorio 1440: barra lateral de 248px; título con el mes; a la izquierda, 7 columnas, la tarjeta del Disponible con la cifra a 64px, el monto por día y una barra segmentada (Saldo de Cuentas de gastos = Disponible + Comprometido), y debajo el Restante por Categoría; a la derecha, 5 columnas, Patrimonio con su variación del mes explicada y su gráfico. "Registrar gasto" arriba a la derecha. Móvil 390: la cifra a 48px es lo primero; barra inferior con el botón + al centro.

SIGNATURE INTERACTION: Registrar un Gasto recalcula a la vista el Disponible y el Restante de su Categoría: los importes y los medidores se actualizan con el registro.

FORM: canon, el estándar de la categoría, elegido por el Usuario en la página de decisión (no es una posición de la lista propia); seed key 50821216.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
