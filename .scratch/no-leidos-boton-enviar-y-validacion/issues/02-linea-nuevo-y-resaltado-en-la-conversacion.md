# 02: Línea «Nuevo» y resaltado en la Conversación

**What to build:** Al abrir una Conversación, sus Mensajes No leídos se ven tras la línea «Nuevo» y resaltados, con el componente del ticket 01.

**Delivers:** `docs/historias/mensajes-directos.md` HU-04 (6, 7)

**Blocked by:** 01 (Línea «Nuevo» y resaltado rosado en el Hilo)

**Status:** ready-for-agent

- [ ] La página de la Conversación recibe `first_unread_message_id`, calculado antes de marcarla como leída.
- [ ] Tests HTTP: apunta al primer Mensaje del otro participante posterior a la última lectura; es nulo si no hay nada No leído; ignora los Mensajes propios.
- [ ] Los Mensajes que llegan en tiempo real con la Conversación abierta no se resaltan.
- [ ] Si el primer No leído es más antiguo que los Mensajes cargados, el divisor aparece al cargarlo subiendo en la Conversación.
- [ ] Pasan `cargo test`, `cargo clippy --all-targets`, `npm test` y `npm run types:check`.
- [ ] Se cumplen los criterios de HU citados.
