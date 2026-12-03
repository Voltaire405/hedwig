# 19: Fijar que las recargas en vivo se pausan con la pestaña oculta

**What to build:** lo que llega con la pestaña de Hedwig oculta sigue No leído hasta volver a ella, sin depender de un valor por defecto que puede cambiar.

**Delivers:** `docs/historias/mensajes-directos.md` HU-05 (4, 11)

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] La pausa de las recargas en vivo con la pestaña oculta queda declarada en la configuración de la app, con el porqué
- [ ] Verificación manual: Mensaje y Respuesta con la pestaña oculta quedan No leídos y pasan a Leídos al volver
- [ ] Comprobaciones locales en verde y la app arranca
- [ ] Los criterios HU citados pasan

## Comments

- 2026-12-03: verificado en el navegador, con ocultamiento simulado, que HU-05 (4) y (11) ya se cumplen con el valor por defecto de Inertia (`pauseWhenHidden`, activo por defecto). La pestaña oculta no recarga, y al volver recarga y marca como Leído (Mensaje 163 y Respuesta 164 de la Conversación del seeder).
