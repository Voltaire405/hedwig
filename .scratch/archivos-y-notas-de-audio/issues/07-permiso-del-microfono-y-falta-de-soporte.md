# 07: Permiso del micrófono y falta de soporte

**What to build:** el navegador pide el micrófono solo cuando el Usuario empieza a grabar; si está bloqueado, el Usuario ve cómo habilitarlo, y si no se puede grabar, la opción no aparece.

**Delivers:** `docs/historias/mensajes-directos.md` HU-11 (7, 8, 9)

**Blocked by:** 06

**Status:** ready-for-agent

- [ ] Tests de Vitest con `getUserMedia` simulado: permiso concedido, bloqueado y sin soporte
- [ ] Verificación manual en el navegador: bloquear el micrófono y ver el aviso
- [ ] Comprobaciones locales en verde y la app arranca
- [ ] Los criterios HU citados pasan
