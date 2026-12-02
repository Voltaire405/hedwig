# 03: Registro del primer Administrador

**What to build:** sin Usuarios, quien pone en marcha Hedwig se registra como Administrador y entra; después el registro queda cerrado.

**Delivers:** `docs/historias/autenticacion.md` HU-01 (all)

**Blocked by:** 02 (Inicio de sesión y páginas protegidas)

**Status:** ready-for-agent

- [ ] Página y handlers de registro con mensajes de validación en español y la regla global de contraseña
- [ ] Comprobación «no hay Usuarios» e inserción en una transacción con la tabla `users` bloqueada en modo exclusivo
- [ ] Feature tests HTTP de cada criterio (GET y POST redirigen al login cuando ya hay Usuarios)
- [ ] Comprobaciones locales en verde y la app arranca
- [ ] Los criterios HU citados pasan
