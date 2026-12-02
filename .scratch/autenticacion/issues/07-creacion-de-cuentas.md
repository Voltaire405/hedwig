# 07: Creación de cuentas con resumen de un solo uso

**What to build:** el Administrador crea la cuenta de un empleado con su Rol y recibe, una sola vez, un resumen con la contraseña generada para enviárselo.

**Delivers:** `docs/historias/autenticacion.md` HU-02 (1, 2, 3, 4, 5, 6, 7, 8, 9)

**Blocked by:** 02 (Inicio de sesión y páginas protegidas)

**Status:** ready-for-agent

- [ ] `UserPolicy::create` (solo Administrador) aplicada en el input y en la página; Empleado recibe 403
- [ ] Contraseña generada de 16 caracteres que cumple la regla global; la contraseña en claro solo viaja en el flash `account` con nombre, email, rol, contraseña y URL absoluta de login
- [ ] Página con el formulario y el resumen modal: contraseña oculta con mostrar/ocultar, «Copiar» con la contraseña en claro, botón de confirmación que la descarta
- [ ] «Crear cuenta» en la cabecera solo para Administradores
- [ ] Feature tests HTTP de los criterios de servidor (autorización, unicidad sin distinguir mayúsculas, flash con contraseña válida que permite iniciar sesión)
- [ ] Verificación manual en el navegador de HU-02 (6, 7, 8, 9)
- [ ] Comprobaciones locales en verde y la app arranca
- [ ] Los criterios HU citados pasan
