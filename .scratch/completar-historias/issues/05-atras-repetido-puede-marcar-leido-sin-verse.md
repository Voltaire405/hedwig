# 05: «Atrás» repetido puede marcar Leído sin verse

**What to build:** Primero reproducir: con dos «Atrás» seguidos que pasan por una Conversación, o «Atrás» y enseguida «Adelante», sale la petición que la abre y el navegador la cancela. Si el servidor la completa igualmente, sus Mensajes quedan Leídos sin haberse visto.

**Delivers:** `docs/historias/mensajes-directos.md` HU-05 (3, 10)

**Blocked by:** None (can start immediately)

**Status:** resolved

## Origen

Revisión del ticket 03, sin reproducir. El diseño del ticket 04 (`../design-atras-desde-otro-documento.md`, Q3) lo dejó en ticket propio: es otra causa.

## Checklist

- [x] Reproducido o descartado en el navegador.
- [x] Si ocurre, corregido con un test.

## Comments

**2026-12-04, reproducido en Chrome** (Ana y Luis, en local):

- Dos «Atrás», el segundo 10 ms después de salir la petición: la visita se canceló a los 14 ms, la Conversación no llegó a verse y los No leídos pasaron de 1 a 0.
- Un clic en la Conversación y otro en «Mensajes directos» 10 ms después: igual. No es exclusivo de «Atrás»; el servidor marca en la misma petición que la abre.

**Decidido:** se marca al mostrarse. El servidor solo marca cuando la página que ya muestra la Conversación (o el Hilo) lo pide.

**2026-12-04, corregido** (`docs/adr/0004-leido-lo-confirma-la-pagina.md`). Comprobado en Chrome: salir 10 ms después de abrir, con un clic o con «Atrás», deja los No leídos como estaban; abrir en una pestaña de fondo no marca hasta verla.

Sin comprobar en Chrome: la pantalla estrecha con un Hilo tapando (la cubren los tests) y otros navegadores.

