# 01: Línea «Nuevo» y resaltado rosado en el Hilo

**What to build:** Las Respuestas No leídas del Hilo se ven en el tono rosado de Hedwig, con un divisor y un resaltado compartidos que la Conversación reutilizará después.

**Delivers:** `docs/historias/mensajes-directos.md` HU-07 (5)

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Hay un único componente compartido para el divisor «Nuevo» y el resaltado de lo No leído, en la paleta `brand`, que reemplaza el divisor rojo actual.
- [x] Las Respuestas posteriores a la primera No leída enviadas por el otro participante se resaltan, y las del Usuario no.
- [x] Tests de componente con Vitest para el divisor y el resaltado en el Hilo.
- [x] Pasan `npm test`, `npm run types:check`, `npm run check` y `cargo test`.
- [x] Se cumplen los criterios de HU citados.
