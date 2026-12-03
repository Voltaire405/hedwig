# 16: Invitación a activar las notificaciones

**What to build:** el Usuario puede activar los avisos del navegador desde Hedwig, y Hedwig le muestra en cada inicio de sesión si están sin decidir, bloqueadas o sin soporte.

**Delivers:** `docs/historias/mensajes-directos.md` HU-08 (1, 2, 3, 4, 5, 6, 7, 8)

**Blocked by:** None (can start immediately)

**Status:** ready-for-human

- [x] Cerrar la invitación dura lo que dura la sesión y vuelve en el siguiente inicio de sesión, con un test de feature sobre la sesión
- [ ] El permiso se pide al navegador solo tras pulsar «Activar notificaciones»
- [ ] Verificación manual en el navegador de los estados sin decidir, concedido y bloqueado
- [x] Comprobaciones locales en verde y la app arranca
- [ ] Los criterios HU citados pasan

## Comments

- El cierre de la invitación se guarda en la sesión; cerrar sesión la vacía, así que vuelve en el siguiente inicio (tests `hu_08_1` y `hu_08_4`).
- En el navegador se comprobó que la invitación aparece y que, una vez cerrada, no vuelve al cambiar de página.
- Pendiente de verificación manual: pulsar «Activar notificaciones» y aceptar o bloquear el permiso (1, 2, 3, 5, 6, 7) y un navegador sin soporte (8). El cuadro de permiso del navegador lo tiene que responder una persona.
