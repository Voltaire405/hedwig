# 08: Protección del resumen contra pérdida

**What to build:** con el resumen abierto, el Administrador no puede salir sin confirmarlo, y recargar, cerrar o volver atrás le avisa antes de perder la contraseña.

**Delivers:** `docs/historias/autenticacion.md` HU-02 (10, 11)

**Blocked by:** 07 (Creación de cuentas con resumen de un solo uso)

**Status:** ready-for-agent

- [ ] El modal no se cierra con Escape ni con clic fuera; solo con el botón de confirmación
- [ ] Mientras está abierto: `beforeunload` avisa al recargar o cerrar; `inertia:before` cancela visitas; una entrada extra en el historial intercepta el botón «atrás» y pide confirmación
- [ ] Verificación manual en el navegador de HU-02 (10, 11), incluido el botón «atrás»
- [ ] Comprobaciones locales en verde y la app arranca
- [ ] Los criterios HU citados pasan
