# 03: Lista de Conversaciones con no leídos

**What to build:** el Usuario ve sus Conversaciones con al menos un Mensaje, la más reciente primero, con extracto, hora y contador de no leídos que se pone a cero al abrirla.

**Delivers:** `docs/historias/mensajes-directos.md` HU-01 (5), HU-05 (1, 2, 3, 5, 7)

**Blocked by:** 02 (Envío y consulta de Mensajes)

**Status:** resolved

- [x] Registro por participante de hasta dónde leyó cada Conversación; abrirla marca todos sus Mensajes como leídos
- [x] Contador de no leídos que solo cuenta Mensajes del otro participante; la Conversación consigo mismo nunca tiene no leídos
- [x] Lista ordenada por el Mensaje más reciente, sin Conversaciones vacías, con nombre del otro participante (o el propio), extracto y hora del último Mensaje; caso vacío «Aún no tienes Conversaciones»
- [x] La lista ocupa la página principal o el panel lateral del diseño, sin consultas N+1 al calcular extractos y contadores
- [x] Feature tests HTTP: orden, Conversación vacía oculta para ambos, contador antes y después de abrir, Mensajes propios y Conversación consigo mismo, caso vacío
- [x] Comprobaciones locales en verde y la app arranca
- [x] Los criterios HU citados pasan
