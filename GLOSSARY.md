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

## Mensajería

**Conversación**:
Intercambio de Mensajes entre dos Usuarios, o de un Usuario consigo mismo. Hay una sola por pareja de Usuarios.
_Avoid_: chat, mensaje directo

**Mensaje**:
Texto, Archivos o una Nota de audio que un Usuario envía en una Conversación.
_Avoid_: DM

**Archivo**:
Archivo que un Usuario adjunta a un Mensaje o una Respuesta.
_Avoid_: adjunto

**Nota de audio**:
Audio que un Usuario graba en Hedwig y envía como Mensaje o Respuesta, sin texto ni Archivos.
_Avoid_: audio, mensaje de voz

**Hilo**:
Las Respuestas a un Mensaje de una Conversación. Cada Mensaje tiene como máximo uno, y una Respuesta no inicia otro.

**Respuesta**:
Mensaje enviado dentro de un Hilo; aparece solo en su Hilo, no entre los Mensajes de la Conversación.
