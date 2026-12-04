# Historias de usuario: Autenticación

**Intención:** Hedwig es un sistema de mensajería interna, así que solo deben acceder empleados autenticados. Quien pone en marcha el sistema necesita crear la primera cuenta, de Administrador, sin que después cualquiera pueda registrarse por su cuenta. Sin esto, o nadie puede entrar o cualquiera puede crearse una cuenta.

**Responsable:** Jose Marin

**Origen:** Requerimiento

## Mapa

| ID | Historia | Rol | Grupo |
|---|---|---|---|
| HU-01 | Registro del primer Administrador | Persona que pone en marcha Hedwig | Entrada |
| HU-02 | Creación de cuentas de Usuario | Administrador | Entrada |
| HU-03 | Inicio de sesión | Usuario | Proceso |
| HU-04 | Cierre de sesión | Usuario | Proceso |
| HU-05 | Cambio de contraseña | Usuario | Proceso |
| HU-06 | Avisos de validación en formularios | Usuario | Proceso |

## Entrada

### HU-01: Registro del primer Administrador

**Como:** persona que pone en marcha Hedwig en la empresa.

**Quiero:** registrar la primera cuenta del sistema.

**Para:** contar con un Administrador que pueda dar acceso al resto de empleados.

**Criterios de aceptación:**

1. Dado que no existe ningún Usuario, cuando alguien abre la página de registro, entonces ve el formulario para crear la primera cuenta.
2. El registro pide nombre, email, contraseña y confirmación de contraseña; todos son obligatorios.
3. El email debe tener un formato válido.
4. La contraseña debe tener entre 8 y 64 caracteres (menos si incluye letras acentuadas, eñes o emojis) e incluir mayúsculas, minúsculas, números y símbolos; la confirmación debe coincidir.
5. Dado que el formulario es válido, cuando se envía, entonces se crea el Usuario con rol Administrador y queda con la sesión iniciada.
6. Dado que ya existe al menos un Usuario, cuando alguien abre la página de registro o envía el formulario, entonces no se crea ninguna cuenta y se le lleva al inicio de sesión.
7. Mientras no exista ningún Usuario, abrir cualquier página de Hedwig, incluido el inicio de sesión, lleva al registro.

### HU-02: Creación de cuentas de Usuario

**Como:** Administrador.

**Quiero:** crear las cuentas de los empleados eligiendo su rol.

**Para:** dar acceso a Hedwig solo a quien la empresa decida, ya que no existe registro público.

**Criterios de aceptación:**

1. Solo un Administrador puede crear cuentas.
2. Al crear una cuenta se indican nombre, email y rol (Empleado o Administrador); los tres son obligatorios.
3. El email debe tener un formato válido.
4. No puede haber dos Usuarios con el mismo email, porque es lo que identifica al Usuario al iniciar sesión.
5. Dado que los datos son válidos, cuando el Administrador crea la cuenta, entonces el sistema genera una contraseña segura y muestra un resumen de la cuenta con nombre, email, rol, contraseña y el enlace de inicio de sesión de Hedwig.
6. En el resumen la contraseña aparece oculta, y el Administrador puede mostrarla u ocultarla a demanda.
7. El Administrador puede copiar al portapapeles el resumen completo, con la contraseña en claro, para enviarlo manualmente al empleado.
8. Dado que el Administrador confirma el resumen, cuando lo cierra, entonces la contraseña ya no puede volver a verse.
9. La opción de crear cuentas solo se ofrece a Administradores.
10. El resumen solo se cierra confirmándolo; mientras está abierto, el Administrador no puede pasar a otra parte de Hedwig.
11. Dado que el resumen está abierto, cuando el Administrador intenta recargar o salir de la página, entonces el navegador muestra su aviso estándar de salida, cuando el navegador lo permite; cuando intenta volver atrás, entonces se le advierte de que la contraseña se perderá. En ambos casos, si continúa, la contraseña ya no puede volver a verse.

## Proceso

### HU-03: Inicio de sesión

**Como:** Usuario.

**Quiero:** iniciar sesión con mi email y contraseña.

**Para:** acceder a Hedwig, que solo está disponible para quien tiene cuenta.

**Criterios de aceptación:**

1. Dado que una persona no ha iniciado sesión, cuando intenta abrir cualquier dirección de Hedwig, exista o no, distinta del inicio de sesión y del registro de HU-01, entonces se le lleva al inicio de sesión.
2. Dado que el email y la contraseña son correctos, cuando inicia sesión, entonces vuelve a la página que había pedido o, si no pidió ninguna, a Inicio.
3. Dado que el email o la contraseña son incorrectos, cuando intenta iniciar sesión, entonces ve el mensaje «Las credenciales no son válidas», sin indicar cuál de los dos falló, para no revelar qué emails tienen cuenta.
4. Tras 5 intentos fallidos con el mismo email dentro de 1 minuto, los siguientes intentos con ese email se rechazan durante 1 minuto, indicando cuánto falta para poder reintentar. Pasado ese minuto, vuelve a haber 5 intentos.
5. El Usuario puede marcar «Recordarme» para que su sesión siga abierta en ese navegador aunque lo cierre.
6. Dado que un Usuario ya ha iniciado sesión, cuando abre la página de inicio de sesión, entonces se le lleva a Inicio.
7. El email y la contraseña son obligatorios; un email con formato no válido se trata como credenciales no válidas (3).

### HU-04: Cierre de sesión

**Como:** Usuario.

**Quiero:** cerrar mi sesión.

**Para:** que nadie más use mi cuenta desde ese navegador, por ejemplo en un equipo compartido.

**Criterios de aceptación:**

1. Dado que el Usuario ha iniciado sesión, cuando cierra sesión, entonces se le lleva al inicio de sesión.
2. Tras cerrar sesión, abrir cualquier página de Hedwig lleva al inicio de sesión, aunque se hubiera marcado «Recordarme» (HU-03 (5)).
3. El Usuario puede cerrar sesión desde cualquier página de Hedwig con la sesión iniciada.
4. Cerrar sesión desactiva el «Recordarme» del Usuario en todos sus navegadores; sus otras sesiones abiertas siguen.
5. Tras cerrar sesión, volver atrás en el navegador no muestra el contenido visto con la sesión abierta, sino que lleva al inicio de sesión.

### HU-05: Cambio de contraseña

**Como:** Usuario.

**Quiero:** cambiar mi contraseña cuando lo decida.

**Para:** reemplazar la contraseña generada, que el Administrador llegó a conocer, por una que solo yo sepa.

**Criterios de aceptación:**

1. El cambio es opcional: el Usuario puede seguir usando la contraseña generada en HU-02 sin cambiarla.
2. Para cambiarla, el Usuario indica su contraseña actual, la nueva y la confirmación de la nueva.
3. Dado que la contraseña actual es incorrecta, cuando intenta cambiarla, entonces la contraseña no cambia y se le informa.
4. La nueva contraseña cumple la regla de HU-01 (4).
5. Dado que los datos son válidos, cuando confirma el cambio, entonces a partir de ese momento solo la nueva contraseña permite iniciar sesión.
6. El Usuario puede ir a cambiar su contraseña desde cualquier página de Hedwig con la sesión iniciada.
7. Dado que los datos son válidos, cuando confirma el cambio, entonces se cierran sus sesiones en los demás dispositivos y la actual sigue abierta.
8. La nueva contraseña debe ser distinta de la actual.
9. Tras 5 contraseñas actuales incorrectas dentro de 1 minuto, el cambio de contraseña se rechaza durante 1 minuto, indicando cuánto falta para poder reintentar (la misma regla de HU-03 (4)).

### HU-06: Avisos de validación en formularios

**Como:** Usuario.

**Quiero:** que, cuando un formulario rechaza lo que escribí, el aviso me diga en español qué campo está mal y qué le falta.

**Para:** corregirlo a la primera, sin tener que adivinar qué pide un aviso genérico o en otro idioma.

**Criterios de aceptación:**

1. Esta historia aplica a todos los formularios de Hedwig: el registro del primer Administrador (HU-01), la creación de cuentas (HU-02), el inicio de sesión (HU-03), el cambio de contraseña (HU-05) y el campo de escritura de Mensajes y Respuestas (`mensajes-directos.md` HU-02).
2. Dado que el Usuario intenta enviar un formulario con campos que no cumplen sus reglas, cuando lo envía, entonces junto a cada uno de esos campos aparece un aviso, y el foco pasa al primero de ellos.
3. Cada aviso está en español, nombra el campo y dice qué le falta o qué regla incumple, por ejemplo «Escribe tu email» o «El email no tiene un formato válido». Nunca se muestra un aviso genérico ni en otro idioma, como «Please fill out this field».
4. El aviso de un campo desaparece en cuanto el Usuario modifica ese campo; si al enviar de nuevo sigue sin cumplir sus reglas, vuelve a aparecer. El aviso de que la confirmación no coincide (7) desaparece al modificar la contraseña o la confirmación.
5. Los avisos no cambian las reglas de cada formulario: solo cambian cómo se le comunican al Usuario.
6. El campo de escritura vacío no muestra aviso: el envío no está disponible (`mensajes-directos.md` HU-02 (10)).
7. En el registro (HU-01) y en el cambio de contraseña (HU-05), una confirmación que no coincide, aunque esté vacía, se avisa junto a la contraseña, porque al rechazar el envío se vacían ambos campos y es el primero que hay que volver a escribir. Una confirmación vacía tiene además su propio aviso junto a la confirmación.

## Fuera de alcance

- Recuperación de contraseña por email.
- Verificación del email.
- Regenerar la contraseña de una cuenta ya creada si el empleado la pierde: será una historia de gestión de Usuarios.
- Listar, editar o desactivar Usuarios.
- Restringir los emails a un dominio de la empresa: las cuentas las crea el Administrador, que ya controla quién entra.
- Cambio obligatorio de contraseña en el primer inicio de sesión: se decidió que sea opcional (HU-05).
- El contenido de Inicio: lo definen las historias de mensajería (`mensajes-directos.md` HU-05 (8)).
- Cambiar las reglas de validación de los formularios: HU-06 solo cambia cómo se avisan (HU-06 (5)).

## Supuestos

- Tras registrarse, el primer Administrador entra directamente sin iniciar sesión (HU-01).
- «Contraseña segura» significa 16 caracteres aleatorios que cumplen la regla de HU-01 (4) (HU-02).
- El texto exacto del mensaje de credenciales no válidas (HU-03).
- Quien ya tiene sesión y abre el inicio de sesión va a Inicio (HU-03).
- Cambiar la contraseña exige indicar la actual, para que nadie con acceso momentáneo a una sesión abierta pueda cambiarla (HU-05).
- Tras cerrar sesión, al volver atrás la barra de direcciones puede seguir mostrando la dirección anterior mientras se ve el inicio de sesión (HU-04).
- Una contraseña actual incorrecta solo cuenta como intento fallido cuando el resto del formulario es válido (HU-05).
- El texto exacto de cada aviso de validación, siguiendo la forma de HU-06 (3) (HU-06).

## Términos nuevos

| Término | Definición | HU |
|---|---|---|
| Usuario | Persona con cuenta en Hedwig | HU-01, HU-02, HU-03, HU-04, HU-05 |
| Rol | Nivel de acceso de un Usuario: Administrador o Empleado | HU-01, HU-02 |
| Administrador | Usuario que puede crear cuentas. El primero se registra en HU-01 | HU-01, HU-02 |
| Empleado | Usuario sin permisos de administración | HU-02 |
