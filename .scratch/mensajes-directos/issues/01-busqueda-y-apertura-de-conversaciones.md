# 01: Búsqueda de Usuarios y apertura de Conversaciones

**What to build:** el Usuario busca a otro Usuario (o a sí mismo) por nombre o email y abre la Conversación única con él, vacía si aún no existe.

**Delivers:** `docs/historias/mensajes-directos.md` HU-01 (1, 2, 3, 4, 6)

**Blocked by:** None (can start immediately)

**Status:** resolved

- [ ] Migración y modelo de Conversación con sus dos participantes; la unicidad por pareja (incluida la de un Usuario consigo mismo) la garantiza la base de datos, no solo la aplicación
- [ ] Búsqueda de Usuarios por fragmento de nombre o email, sin distinguir mayúsculas, accesible solo con sesión iniciada
- [ ] Abrir la Conversación con un Usuario reutiliza la existente; abrirla con alguien nuevo no la hace aparecer en ninguna lista (lo verifica el ticket 03)
- [ ] Página de la Conversación vacía, lista para escribir, y acceso a la búsqueda desde el diseño de la app
- [ ] Feature tests HTTP: coincidencias por nombre y por email, inclusión del propio Usuario, Conversación reutilizada, caso sin coincidencias
- [ ] Comprobaciones locales en verde y la app arranca
- [ ] Los criterios HU citados pasan
