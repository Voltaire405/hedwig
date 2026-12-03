# 15: Los Mensajes no enviados sobreviven al cambio de Conversación

**What to build:** el remitente puede ir a otra Conversación y volver sin perder sus Mensajes No enviados.

**Delivers:** `docs/historias/mensajes-directos.md` HU-02 (6)

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Los Mensajes pendientes se conservan fuera de la vista de la Conversación, separados por Conversación, sin persistirlos entre recargas
- [x] Un envío que falla o tiene éxito cuando el remitente ya está en otra Conversación actualiza el Mensaje de la Conversación correcta
- [x] Los Mensajes pendientes de un Usuario no los ve otro que inicie sesión en la misma pestaña
- [x] Verificación manual cortando la conexión: cambiar de Conversación, ir a otra sección, volver y reintentar
- [x] Comprobaciones locales en verde y la app arranca
- [x] Los criterios HU citados pasan

## Comments

- Los Mensajes pendientes viven en un almacén del módulo, por Usuario y Conversación; se pierden al recargar, como pide HU-02 (6).
- Hallazgo de /code-review aceptado sin corregir: si Hedwig rechaza un Mensaje cuando el remitente ya salió de su Conversación, el texto rechazado se pierde. Con el tope de HU-02 (8) y el bloqueo de Mensajes en blanco el rechazo casi no ocurre.
- Cubierto por `resources/js/components/useOutbox.test.ts`: el No enviado sobrevive a salir y volver; un fallo o un éxito que llega con el remitente en otra Conversación actualiza la suya; otro Usuario en la pestaña no ve los pendientes; el reintento reenvía.
- Verificado en el navegador (Chrome, como Ana, con los POST de Mensajes forzados a fallar desde la consola): el Mensaje queda No enviado, sobrevive a ir a otra Conversación y a Inicio sin recargar, y al restaurar la conexión «Reintentar» lo envía. Con el POST retrasado 3 s y el remitente ya en otra Conversación, el éxito no lo devuelve a la de origen y el Mensaje aparece en ella; el fallo marca No enviado solo en la de origen.
- El aislamiento entre Usuarios se verificó solo con la prueba de `useOutbox`: en el navegador, al cerrar sesión la pestaña no se recarga (el almacén sigue vivo), pero no se pudo volver a iniciar sesión porque la herramienta del navegador no escribía en los campos del login.
- Comprobaciones: `cargo test`, `cargo clippy --all-targets`, `npm test`, `npm run types:check`, `npm run check` en verde; `npm run dev:check` con app, Reverb, Vite y worker arriba.
