# 05: Cierre de sesión

**What to build:** el Usuario cierra sesión desde la cabecera de cualquier página y vuelve al login, sin que «Recordarme» lo reautentique.

**Delivers:** `docs/historias/autenticacion.md` HU-04 (all)

**Blocked by:** 02 (Inicio de sesión y páginas protegidas)

**Status:** ready-for-agent

- [ ] Ruta `DELETE /logout` con `auth.logout()` y botón «Cerrar sesión» en la cabecera de `AppLayout`
- [ ] Feature tests: tras el logout el Usuario es invitado y la cookie de «Recordarme» anterior ya no autentica
- [ ] Comprobaciones locales en verde y la app arranca
- [ ] Los criterios HU citados pasan
