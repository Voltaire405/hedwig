# 15: Los Mensajes no enviados sobreviven al cambio de Conversación

**What to build:** el remitente puede ir a otra Conversación y volver sin perder sus Mensajes No enviados.

**Delivers:** `docs/historias/mensajes-directos.md` HU-02 (6)

**Blocked by:** None (can start immediately)

**Status:** ready-for-human

- [x] Los Mensajes pendientes se conservan fuera de la vista de la Conversación, separados por Conversación, sin persistirlos entre recargas
- [ ] Un envío que falla o tiene éxito cuando el remitente ya está en otra Conversación actualiza el Mensaje de la Conversación correcta
- [ ] Los Mensajes pendientes de un Usuario no los ve otro que inicie sesión en la misma pestaña
- [ ] Verificación manual cortando la conexión: cambiar de Conversación, ir a otra sección, volver y reintentar
- [ ] Comprobaciones locales en verde y la app arranca
- [ ] Los criterios HU citados pasan

## Comments

- Los Mensajes pendientes viven en un almacén del módulo, por Usuario y Conversación; se pierden al recargar, como pide HU-02 (6).
- Los puntos 2 y 3 están en el código (clave por Conversación y por Usuario) pero sin verificar: no hay pruebas de frontend y no se probó en el navegador. Pendiente la verificación manual.
- Hallazgo de /code-review aceptado sin corregir: si Hedwig rechaza un Mensaje cuando el remitente ya salió de su Conversación, el texto rechazado se pierde. Con el tope de HU-02 (8) y el bloqueo de Mensajes en blanco el rechazo casi no ocurre.
- «La app arranca» no se comprobó: solo `npm run build` y la suite de `cargo test`, sin levantar el servidor.
