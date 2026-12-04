# 02: Tras iniciar sesión, una página pedida inaccesible lleva a Inicio

**What to build:** Quien inicia sesión con una página pedida que no puede ver o que no existe llega a Inicio en lugar de a la página de error.

**Delivers:** `docs/historias/autenticacion.md` HU-03 (8)

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] El inicio de sesión deja un dato flash de una sola petición en su redirect, y un middleware web que ve el estado final convierte un 403 o un 404 de esa petición en un redirect a Inicio.
- [ ] Comprobado en la documentación del framework que el middleware ve el estado final de la respuesta, incluido el render de `Error`; si no, la decisión se lleva a la spec antes de construir.
- [ ] Tests HTTP: la Conversación de otro Usuario y una dirección inexistente como página pedida llevan a Inicio; un 403 o 404 en la petición siguiente sigue mostrando `Error`; una página pedida accesible no cambia.
- [ ] Verificación en el navegador: sin sesión, abrir la Conversación de Ana como Luis y comprobar que tras iniciar sesión llega a Inicio sin pasar por la página de error.
- [ ] Pasan `cargo test`, `cargo clippy --all-targets` y `npm test`, y la app arranca.
- [ ] Se cumplen los criterios de HU citados, y HU-03 de `autenticacion.md` se verifica completa de nuevo.

Spec: `../spec.md`, «Inaccessible requested page after login».
