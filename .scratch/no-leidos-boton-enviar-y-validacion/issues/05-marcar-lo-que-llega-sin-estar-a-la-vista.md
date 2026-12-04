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

- Tests: `MessagesWithUnread.test.tsx`. Comprobaciones: `npm test`, `npm run types:check`, `npm run check` y `cargo test` pasan.
- Navegador: la pestaña oculta y la pantalla estrecha se simularon (`visibilityState` y `matchMedia`), porque la ventana no se pudo ocultar ni estrechar. Conversación tapada con el enlace y con «Atrás», y Hilo con la pestaña oculta.
- Pendiente «Se cumplen los criterios de HU citados»: HU-04 (8) y HU-07 (9) no se cumplen si lo que llega no emite el evento en vivo (reconexión del socket), si llegan más de 50 sin estar a la vista, o si la pestaña se oculta en el segundo que tarda en recargar un Mensaje que llegó a la vista.
- Aparte, anterior a este ticket: volver con «Atrás» a una Conversación de la que se había salido muestra la lista antigua; lo nuevo sigue No leído hasta abrirla otra vez.
