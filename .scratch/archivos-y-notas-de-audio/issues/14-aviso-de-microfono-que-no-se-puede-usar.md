# 14: Aviso de micrófono que no se puede usar

**What to build:** si el micrófono falla por una causa distinta de estar bloqueado o de no existir, por ejemplo porque otra aplicación lo está usando, el Usuario ve que no se pudo usar y puede volver a intentarlo. Cerrar el diálogo de permiso sin elegir no muestra aviso (Supuesto de HU-11 (8)).

**Delivers:** `docs/historias/mensajes-directos.md` HU-11 (10)

**Blocked by:** 07

**Status:** ready-for-agent

- [ ] Un fallo de `getUserMedia` como `NotReadableError` o `AbortError` muestra el aviso, y el botón de grabar sigue disponible
- [ ] Tests de Vitest con `getUserMedia` simulado: micrófono ocupado y reintento que funciona
- [ ] Comprobaciones locales en verde y la app arranca
- [ ] Los criterios HU citados pasan
