# 17: Aviso de un Mensaje con Hedwig fuera de la vista

**What to build:** con los avisos concedidos y la pestaña de Hedwig oculta, el Usuario recibe un aviso del navegador por cada Mensaje o Respuesta del otro participante, y al hacer clic llega a esa Conversación o a su Hilo.

**Delivers:** `docs/historias/mensajes-directos.md` HU-09 (1, 2, 3, 4, 8)

**Blocked by:** None (can start immediately). Para probarlo sin el ticket 16, conceder el permiso a mano en la configuración del sitio en el navegador.

**Status:** resolved

- [x] El aviso de un Mensaje nuevo trae el nombre del remitente y el comienzo del texto, con un test de feature sobre lo que se emite
- [x] Los avisos llegan en cualquier página de Hedwig, no solo en las que muestran la lista de Conversaciones
- [x] Verificación manual en el navegador con dos sesiones: Mensaje, Respuesta, clic en el aviso y Mensajes propios
- [x] Comprobaciones locales en verde y la app arranca
- [x] Los criterios HU citados pasan

## Comments

- Heredado del ticket 16: verificar HU-08 (3) en lo que toca a este ticket, que tras aceptar el permiso con «Activar notificaciones» los avisos llegan desde ese momento, sin recargar.
- 2026-12-03, confirmado por el usuario en Chrome, con la pestaña de verdad fuera de la vista: tras pasar las notificaciones a «Preguntar» y aceptarlas con «Activar notificaciones», el aviso de un Mensaje sale sin recargar (HU-08 (3), HU-09 (1, 3)) y el clic trae Chrome al frente con la Conversación (HU-09 (4)).
- 2026-12-03, verificado en Chrome con dos sesiones, con la pestaña oculta de forma simulada y el clic lanzado por script: Mensaje en «Cambiar contraseña», Respuesta en Inicio con el texto cortado a 100 caracteres, clic en el aviso de la Respuesta con su Hilo abierto, ningún aviso de los Mensajes propios en otra pestaña del remitente, y aviso en la página de error 404.
- HU-09 (4), clic con el resumen de una cuenta abierto: cubierto solo por test de componente, no se probó en el navegador.
- HU-09 (1), ventana tapada por completo: depende de que el navegador la dé por oculta; no se probó.
- 2026-12-03: hacer clic en el aviso estando ya en la Conversación borraba el borrador; corregido y verificado en Chrome. La misma prueba destapó un fallo anterior: salir de una Conversación a media frase dejaba la aplicación en blanco (indicador «está escribiendo»); corregido aparte, con su test.
