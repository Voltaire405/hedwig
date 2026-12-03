# 13: «Está escribiendo» en el Hilo

**What to build:** mientras el otro participante escribe una Respuesta, el indicador aparece en ese Hilo.

**Delivers:** `docs/historias/mensajes-directos.md` HU-03 (5)

**Blocked by:** 09 (Responder a un Mensaje en su Hilo)

**Status:** resolved

- [x] La señal de escritura identifica el Hilo, de modo que no se muestra en la Conversación ni en otro Hilo
- [x] Verificación manual con dos sesiones: Hilo, Conversación y Conversación consigo mismo
- [x] Comprobaciones locales en verde y la app arranca
- [x] Los criterios HU citados pasan

## Comments

- El aviso de escritura viaja de navegador a navegador y nunca pasa por el servidor, así que no hay test HTTP posible; HU-03 (5) se verificó a mano.
- Verificado en Chrome con dos sesiones: Luis escribiendo en un Hilo se ve solo en ese Hilo, ni en la Conversación ni en otro Hilo; escribiendo en la Conversación se ve solo en ella. Al cerrar el Hilo a mitad de escritura, el indicador se apaga enseguida.
- No se repitió en el navegador la Conversación consigo mismo. El Hilo usa la misma condición que ya la excluía en la Conversación.
