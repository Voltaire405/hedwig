# 16: Invitación a activar las notificaciones

**What to build:** el Usuario puede activar los avisos del navegador desde Hedwig, y Hedwig le muestra en cada inicio de sesión la invitación si están sin decidir, o que están bloqueadas; sin soporte en el navegador no muestra nada.

**Delivers:** `docs/historias/mensajes-directos.md` HU-08 (1, 2, 3, 4, 5, 6, 7, 8)

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Cerrar la invitación dura lo que dura la sesión y vuelve en el siguiente inicio de sesión, con un test de feature sobre la sesión
- [x] El permiso se pide al navegador solo tras pulsar «Activar notificaciones»
- [x] Verificación manual en el navegador de los estados sin decidir, concedido y bloqueado
- [x] Comprobaciones locales en verde y la app arranca
- [x] Los criterios HU citados pasan

## Comments

- El cierre de la invitación se guarda en una cookie que solo borra el inicio de sesión (tests `hu_08_4_*`). Guardado en la sesión, «Recordarme» reabría una sesión caducada como una vacía y la invitación volvía sin que nadie iniciara sesión (hallazgo de /code-review).
- HU-08 (3), «desde ese momento recibe los avisos de HU-09»: por decisión del usuario se verifica en el ticket 17, porque aún no existe ningún aviso.
- Verificado en Chrome, con los gestos sobre el cuadro de permiso hechos por el usuario: el cuadro sale solo al pulsar (2); al bloquear, y al iniciar sesión bloqueado, se ve el aviso de bloqueo (5); al restablecer el permiso vuelve la invitación sin recargar (6); al permitir desaparece (3); con el permiso concedido no se muestra al iniciar sesión.
- HU-08 (4) verificado en Chrome: el aviso de bloqueo cerrado no vuelve al navegar y sí en el siguiente inicio de sesión. El cierre se pulsó por script: los clics de ratón los recibió la capa de la extensión Bitwarden, que tapaba el botón «Cerrar». Tras pasar el cierre a la cookie se repitió sobre la prop `notificationPrompt`, sin la franja a la vista porque el permiso ya estaba concedido. La reapertura con «Recordarme» solo está cubierta por test.
- HU-08 (7): visto entre dos orígenes del mismo Chrome (`localhost` concedido, `127.0.0.1` sin decidir), no con un segundo navegador; el usuario lo dio por suficiente.
- HU-08 (8): cubierto solo por el test de componente, no se probó un navegador sin soporte.
- Comprobaciones: `cargo test`, `cargo fmt --check`, `cargo clippy --all-targets`, `npm test`, `npm run types:check`, `npm run check` y `npm run build` en verde; `npm run dev:check` con app, Reverb, Vite y worker arriba.
