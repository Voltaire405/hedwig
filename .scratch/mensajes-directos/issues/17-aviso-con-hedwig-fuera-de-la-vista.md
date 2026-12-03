# 17: Aviso de un Mensaje con Hedwig fuera de la vista

**What to build:** con los avisos concedidos y la pestaña de Hedwig oculta, el Usuario recibe un aviso del navegador por cada Mensaje o Respuesta del otro participante, y al hacer clic llega a esa Conversación o a su Hilo.

**Delivers:** `docs/historias/mensajes-directos.md` HU-09 (1, 2, 3, 4, 8)

**Blocked by:** None (can start immediately). Para probarlo sin el ticket 16, conceder el permiso a mano en la configuración del sitio en el navegador.

**Status:** ready-for-agent

- [ ] El aviso de un Mensaje nuevo trae el nombre del remitente y el comienzo del texto, con un test de feature sobre lo que se emite
- [ ] Los avisos llegan en cualquier página de Hedwig, no solo en las que muestran la lista de Conversaciones
- [ ] Verificación manual en el navegador con dos sesiones: Mensaje, Respuesta, clic en el aviso y Mensajes propios
- [ ] Comprobaciones locales en verde y la app arranca
- [ ] Los criterios HU citados pasan

## Comments

- Heredado del ticket 16: verificar HU-08 (3) en lo que toca a este ticket, que tras aceptar el permiso con «Activar notificaciones» los avisos llegan desde ese momento, sin recargar.
