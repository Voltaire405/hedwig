# 05: Extracto sin texto en la lista y en el aviso

**What to build:** cuando el último Mensaje o la última Respuesta solo llevan Archivos, la lista de Conversaciones y el aviso del navegador muestran el nombre del Archivo, o el del primero y cuántos más.

**Delivers:** `docs/historias/mensajes-directos.md` HU-05 (15) y HU-09 (9), en la parte de los Archivos. La Nota de audio se completa en 06.

**Blocked by:** 01

**Status:** resolved

- [x] Un único cálculo del extracto alimenta la lista de Conversaciones y el evento `MessageSent`
- [x] Feature tests de la lista y del payload del evento con uno y con varios Archivos, y con texto más Archivos
- [x] Verificación manual en el navegador: la lista y el aviso con un Mensaje sin texto
- [x] Comprobaciones locales en verde y la app arranca
- [x] Los criterios HU citados pasan

## Comments

Pendiente: la lista con un Mensaje sin texto se verificó en Chrome («imagen.png», «imagen2.png y 1 archivo más», «Nota de audio (0:05)»). El aviso solo se comprobó con la pestaña oculta simulada y `Notification` sustituida (título «Ana Pérez», cuerpo «imagen.png»). Falta un aviso real con la pestaña oculta y el permiso concedido.

El Responsable verificó a mano el aviso real del navegador.
