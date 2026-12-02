# 04: Bloqueo por intentos fallidos

**What to build:** tras 5 intentos fallidos con el mismo email, el login de ese email queda bloqueado 1 minuto y se indica cuánto falta.

**Delivers:** `docs/historias/autenticacion.md` HU-03 (4)

**Blocked by:** 02 (Inicio de sesión y páginas protegidas)

**Status:** ready-for-agent

- [ ] Límite de 5 por minuto con clave por email en minúsculas (sin IP); se limpia al acertar
- [ ] El exceso se muestra como error del campo email con los segundos restantes, no como página 429
- [ ] Feature tests: el 6.º intento se rechaza aunque la contraseña sea correcta; otro email no se ve afectado
- [ ] Comprobaciones locales en verde y la app arranca
- [ ] Los criterios HU citados pasan
