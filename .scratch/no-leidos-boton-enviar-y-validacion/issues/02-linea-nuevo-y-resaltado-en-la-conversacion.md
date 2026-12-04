# 02: Línea «Nuevo» y resaltado en la Conversación

**What to build:** Al abrir una Conversación, sus Mensajes No leídos se ven tras la línea «Nuevo» y resaltados, con el componente del ticket 01.

**Delivers:** `docs/historias/mensajes-directos.md` HU-04 (6, 7)

**Blocked by:** 01 (Línea «Nuevo» y resaltado rosado en el Hilo)

**Status:** resolved

- [x] La página de la Conversación recibe `first_unread_message_id`, calculado antes de marcarla como leída.
- [x] Tests HTTP: apunta al primer Mensaje del otro participante posterior a la última lectura; es nulo si no hay nada No leído; ignora los Mensajes propios.
- [x] Los Mensajes que llegan en tiempo real con la Conversación abierta no se resaltan.
- [x] Si el primer No leído es más antiguo que los Mensajes cargados, el divisor aparece al cargarlo subiendo en la Conversación.
- [x] Pasan `cargo test`, `cargo clippy --all-targets`, `npm test` y `npm run types:check`.
- [x] Se cumplen los criterios de HU citados.

## Comments

Verificado:

- Prop y casos HTTP: tests `hu_04_6_*` de `tests/unread_replies.rs`.
- Llegadas en tiempo real sin resaltar: tests de `MessagesWithUnread` (en el navegador la prueba en vivo no tenía nada No leído).
- Divisor al cargar historial: tests de `MessagesWithUnread` y prueba en el navegador.
- Comprobaciones: `cargo test`, `cargo clippy --all-targets`, `npm test` y `npm run types:check` pasan.
- HU-04 (6, 7): lo anterior y, en el navegador, «Atrás» desde un Hilo mantiene la línea y el resaltado, y volver con «Atrás» después de ir a Inicio no los revive.
