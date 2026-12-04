# 07: Permiso del micrófono y falta de soporte

**What to build:** el navegador pide el micrófono solo cuando el Usuario empieza a grabar; si está bloqueado, el Usuario ve cómo habilitarlo, y si no se puede grabar, la opción no aparece.

**Delivers:** `docs/historias/mensajes-directos.md` HU-11 (7, 8, 9)

**Blocked by:** 06

**Status:** resolved

- [x] Tests de Vitest con `getUserMedia` simulado: permiso concedido, bloqueado y sin soporte
- [ ] Verificación manual en el navegador: bloquear el micrófono y ver el aviso
- [x] Comprobaciones locales en verde y la app arranca
- [x] Los criterios HU citados pasan

## Comments

Pendiente: el aviso de micrófono bloqueado y la ocultación sin `MediaRecorder` se verificaron en Chrome sustituyendo `getUserMedia` (`NotAllowedError`) y `permissions.query` (`denied`). Falta bloquear el micrófono de verdad desde la configuración del sitio, porque el diálogo real de permiso no se puede manejar con la automatización del navegador.

El Responsable verificó a mano el diálogo real de permiso con el micrófono. Sigue pendiente confirmar el aviso tras bloquear el micrófono en la configuración del sitio.
