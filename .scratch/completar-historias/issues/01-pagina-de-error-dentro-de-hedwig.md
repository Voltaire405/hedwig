# 01: La página de error se muestra dentro de Hedwig

**What to build:** Con la sesión iniciada, la página de error de cualquier estado se ve con la navegación y el menú de la cuenta de Hedwig; sin sesión, se ve sola como hoy.

**Delivers:** `docs/historias/autenticacion.md` HU-04 (3), HU-05 (6)

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] La página `Error` usa el mismo layout que las demás páginas con sesión cuando llega `auth.user`, y ninguno sin él; sus avisos de Mensajes siguen funcionando.
- [x] Test de componente con Vitest: con `auth.user` muestra la navegación, el cierre de sesión y el acceso al cambio de contraseña; sin él, no.
- [x] Verificación en el navegador: abrir una dirección que no existe y la Conversación de otro Usuario, y desde allí cerrar sesión e ir al cambio de contraseña.
- [x] Pasan `npm test`, `npm run types:check`, `npm run check` y `cargo test`, y la app arranca.
- [x] Se cumplen los criterios de HU citados, y HU-04 y HU-05 de `autenticacion.md` se verifican completas de nuevo.

Spec: `../spec.md`, «Error page inside Hedwig».

## Comments

- Las direcciones que solo aceptan acciones daban el 405 del router, anterior a la sesión, sin layout ni redirección al inicio de sesión. Por decisión del usuario se corrigió aquí: tienen ruta `GET` que responde como una dirección que no existe (`src/routes/web.rs`). Una ruta nueva que solo acepte acciones debe añadirse a esa lista.
