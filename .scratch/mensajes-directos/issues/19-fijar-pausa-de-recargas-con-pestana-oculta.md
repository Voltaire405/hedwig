# 19: Fijar que las recargas en vivo se pausan con la pestaña oculta

**What to build:** lo que llega con la pestaña de Hedwig oculta sigue No leído hasta volver a ella, sin depender de un valor por defecto que puede cambiar.

**Delivers:** `docs/historias/mensajes-directos.md` HU-05 (4, 11)

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] La pausa de las recargas en vivo con la pestaña oculta queda declarada en la configuración de la app, con el porqué
- [x] Verificación manual: Mensaje y Respuesta con la pestaña oculta quedan No leídos y pasan a Leídos al volver
- [x] Comprobaciones locales en verde y la app arranca
- [x] Los criterios HU citados pasan

## Comments

- 2026-12-03: verificado en el navegador, con ocultamiento simulado, que HU-05 (4) y (11) ya se cumplen con el valor por defecto de Inertia (`pauseWhenHidden`, activo por defecto). La pestaña oculta no recarga, y al volver recarga y marca como Leído (Mensaje 163 y Respuesta 164 de la Conversación del seeder).
- 2026-12-03: la pausa queda declarada en `resources/js/live.ts` (`pauseWhenHidden: true`, con su porqué) y `app.tsx` la pasa a `echo()`. El test `resources/js/live.test.ts` monta Inertia de verdad con un transporte simulado: con la pestaña oculta un evento no recarga, y al volver a verse recarga una vez. Con `pauseWhenHidden: false` el test falla.
- 2026-12-03: verificado de nuevo en Chrome con la pestaña de Luis (Hilo abierto) oculta de forma simulada, no de verdad: un Mensaje y una Respuesta de Ana no se muestran y el contador de la Conversación sube de 3 a 5; al volver a verse aparecen y baja a 3.
- Para poder commitear hubo que excluir `.claude/settings.local.json` del formato (`vite.config.ts`), porque Claude Code lo reescribió con otro formato.
- 2026-12-03, comprobaciones locales: `cargo test` (170), `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `npm run types:check`, `npm run check`, `npm test` (34), `npm run build` y `npm run dev:check` (app, Reverb, Vite y worker en marcha), todo en verde.
- Límites del test de `live.test.ts`: protege el comportamiento (falla con `pauseWhenHidden: false`), no la declaración; quitar la opción lo dejaría pasar mientras el valor por defecto de Inertia siga siendo `true`. Tampoco prueba que `app.tsx` pase `liveOptions` a `echo()`, porque importar `app.tsx` arranca la aplicación.
- La parte de HU-05 (4) sobre un Hilo que tapa la Conversación no es de este ticket: la cubren los tests `hu_05_4_messages_stay_unread_while_the_thread_covers_the_conversation` y `hu_05_4_messages_are_read_while_the_thread_sits_beside_the_conversation` de `tests/unread_replies.rs`.

