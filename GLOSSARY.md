# Hedwig

Sistema de mensajería interna de la empresa, al que solo acceden empleados con cuenta.

## Acceso

**Usuario**:
Persona con cuenta en Hedwig.
_Avoid_: cuenta, miembro

**Rol**:
Nivel de acceso de un Usuario: Administrador o Empleado.
_Avoid_: permiso, perfil

**Administrador**:
Usuario que puede crear cuentas. El primero se registra al poner en marcha Hedwig.
_Avoid_: admin, superusuario

**Empleado**:
Usuario sin permisos de administración.
_Avoid_: usuario normal, usuario estándar
