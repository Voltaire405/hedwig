# 09: Criterios añadidos por la enmienda de las historias

**What to build:** el comportamiento que la segunda enmienda de las HU añadió o cambió tras implementar los tickets 01-08.

**Delivers:** `docs/historias/autenticacion.md` HU-01 (4, 7), HU-03 (1), HU-04 (5), HU-05 (8, 9)

**Blocked by:** 01-08 (todos resueltos)

**Status:** ready-for-agent

- [ ] Contraseña de 8 a 64 caracteres en registro y cambio de contraseña (sustituye el mensaje de 72 bytes donde aplique); el inicio de sesión sigue tratando cualquier contraseña inválida como credenciales no válidas
- [ ] Sin Usuarios, cualquier página (incluido el inicio de sesión) lleva al registro
- [ ] Sin sesión, una dirección inexistente lleva al inicio de sesión (con sesión, sigue siendo «no encontrada»)
- [ ] Tras cerrar sesión, volver atrás no muestra contenido de la sesión (historial de Inertia cifrado y vaciado al cerrar sesión, según la doc)
- [ ] La nueva contraseña debe ser distinta de la actual
- [ ] Bloqueo del cambio de contraseña tras 5 contraseñas actuales incorrectas en 1 minuto, con la misma mecánica atómica que el inicio de sesión
- [ ] Spec actualizada con las decisiones de construcción nuevas
- [ ] Feature tests HTTP de cada criterio citado; verificación manual de HU-04 (5) si no es comprobable por HTTP
- [ ] Comprobaciones locales en verde y la app arranca
- [ ] Los criterios HU citados pasan
