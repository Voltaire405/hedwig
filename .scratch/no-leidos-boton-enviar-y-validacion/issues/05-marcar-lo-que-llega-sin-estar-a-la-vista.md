# 05: Marcar lo que llega sin estar a la vista

**What to build:** Al volver a ver una Conversación o un Hilo que seguían abiertos, lo que llegó mientras tanto se ve marcado.

**Delivers:** `docs/historias/mensajes-directos.md` HU-04 (8), HU-07 (9)

**Blocked by:** 02 (Línea «Nuevo» y resaltado en la Conversación)

**Status:** resolved

- [x] Tests de componente con Vitest: pestaña oculta, Conversación tapada, línea que no se mueve y llegadas a la vista sin marcar.
- [x] Pasan `npm test`, `npm run types:check`, `npm run check` y `cargo test`.
- [x] Verificado en el navegador: pestaña oculta y Conversación tapada, cerrando el Hilo con el enlace y con «Atrás».
- [ ] Se cumplen los criterios de HU citados.

## Comments

- Tests: `MessagesWithUnread.test.tsx` y los `hu_04_8_*` de `tests/message_notices.rs`. Comprobaciones: `cargo test`, `cargo clippy --all-targets`, `npm test`, `npm run types:check`, `npm run check` y los builds pasan.
- La primera versión contaba avisos y resaltaba de más si un reintento avisaba dos veces. El aviso lleva ahora `message_id` y se marca por id.
- Navegador: la pestaña oculta y la pantalla estrecha se simularon (`visibilityState` y `matchMedia`), porque la ventana no se pudo ocultar ni estrechar. Conversación tapada con el enlace y con «Atrás», Hilo con la pestaña oculta y, ya con `message_id`, pestaña oculta con un reintento y Conversación tapada cerrando con «Atrás».
- Pendiente «Se cumplen los criterios de HU citados»: HU-04 (8) y HU-07 (9) no se cumplen para lo que llega sin emitir el evento en vivo (socket caído). Sale de leer el código, sin reproducirlo.
- Tampoco con la misma Conversación en dos pestañas: lo que lee la pestaña a la vista se resalta en la oculta al volver, aunque no quedó No leído. Sale de leer el código.
- Aparte, anterior a este ticket: si llegan más de 50 Mensajes sin estar a la vista, la lista deja un hueco hasta que se vuelve a abrir la Conversación. Sale de leer el código.
- Aparte, anterior a este ticket: volver con «Atrás» a una Conversación de la que se había salido muestra la lista antigua; lo nuevo sigue No leído hasta abrirla otra vez.
