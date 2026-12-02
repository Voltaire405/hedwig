# 02: Inicio de sesión y páginas protegidas

**What to build:** un Usuario existente inicia sesión con email y contraseña (con «Recordarme») y llega a la página principal; todo lo demás exige sesión.

**Delivers:** `docs/historias/autenticacion.md` HU-03 (1, 2, 3, 5, 6)

**Blocked by:** 01 (Rol en el modelo y regla de contraseña global)

**Status:** ready-for-agent

- [ ] Página de login y handlers de sesión; credenciales comprobadas sin `auth.attempt` para usar el mensaje de la HU; email en minúsculas
- [ ] `Home` protegida sustituye a `Welcome` (se retiran la página, sus recursos y su test); `Authenticate` sobre las rutas protegidas, `RedirectIfAuthenticated` sobre el login, redirección a la URL pedida
- [ ] Prop compartida `auth.user` (nombre, email, rol) y `AppLayout` con el nombre del Usuario en la cabecera
- [ ] Feature tests HTTP de cada criterio citado
- [ ] Comprobaciones locales en verde (Rust, `npm run types:check`, `npm run check`, `npm run build`) y la app arranca
- [ ] Los criterios HU citados pasan
