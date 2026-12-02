# 06: Cambio de contraseña

**What to build:** el Usuario cambia su contraseña desde la cabecera, indicando la actual; sus otras sesiones se cierran.

**Delivers:** `docs/historias/autenticacion.md` HU-05 (all)

**Blocked by:** 02 (Inicio de sesión y páginas protegidas)

**Status:** ready-for-agent

- [ ] Página y handlers de contraseña; contraseña actual comprobada con `auth.check_password`, nueva con la regla global y confirmación, cambio con `auth.update_password`
- [ ] Enlace «Cambiar contraseña» en la cabecera de `AppLayout`; mensajes en español
- [ ] Feature tests de cada criterio (contraseña actual errónea no cambia nada; solo la nueva permite iniciar sesión)
- [ ] Comprobaciones locales en verde y la app arranca
- [ ] Los criterios HU citados pasan
