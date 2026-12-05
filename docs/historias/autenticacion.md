# Historias de usuario: Autenticación

**Intención:** Hedwig es un sistema de mensajería interna, así que solo deben acceder empleados autenticados. Quien pone en marcha el sistema necesita crear la primera cuenta, de Administrador, sin que después cualquiera pueda registrarse por su cuenta. Sin esto, o nadie puede entrar o cualquiera puede crearse una cuenta.

**Responsable:** Jose Marin

**Origen:** Requerimiento

## Mapa

| ID | Historia | Rol | Grupo | Implementada |
|---|---|---|---|---|
| HU-01 | Registro del primer Administrador | Persona que pone en marcha Hedwig | Entrada | 7/7 |
| HU-02 | Creación de cuentas de Usuario | Administrador | Entrada | 11/11 |
| HU-03 | Inicio de sesión | Usuario | Proceso | 8/8 |
| HU-04 | Cierre de sesión | Usuario | Proceso | 0/5 |
| HU-05 | Cambio de contraseña | Usuario | Proceso | 0/9 |
| HU-06 | Avisos de validación en formularios | Usuario | Proceso | 7/7 |

## Entrada

### HU-01: Registro del primer Administrador

**Como:** persona que pone en marcha Hedwig en la empresa.

**Quiero:** registrar la primera cuenta del sistema.

**Para:** contar con un Administrador que pueda dar acceso al resto de empleados.

**Criterios de aceptación:**

1. [x] Dado que no existe ningún Usuario, cuando alguien abre la página de registro, entonces ve el formulario para crear la primera cuenta.
2. [x] El registro pide nombre, email, contraseña y confirmación de contraseña; todos son obligatorios.
3. [x] El email debe tener un formato válido.
4. [x] La contraseña debe tener entre 8 y 64 caracteres (menos si incluye letras acentuadas, eñes o emojis) e incluir mayúsculas, minúsculas, números y símbolos; la confirmación debe coincidir.
5. [x] Dado que el formulario es válido, cuando se envía, entonces se crea el Usuario con rol Administrador y queda con la sesión iniciada.
6. [x] Dado que ya existe al menos un Usuario, cuando alguien abre la página de registro o envía el formulario, entonces no se crea ninguna cuenta y se le lleva al inicio de sesión.
7. [x] Mientras no exista ningún Usuario, abrir cualquier página de Hedwig, incluido el inicio de sesión, lleva al registro.

### HU-02: Creación de cuentas de Usuario

**Como:** Administrador.

**Quiero:** crear las cuentas de los empleados eligiendo su rol.

**Para:** dar acceso a Hedwig solo a quien la empresa decida, ya que no existe registro público.

**Criterios de aceptación:**

1. [x] Solo un Administrador puede crear cuentas.
2. [x] Al crear una cuenta se indican nombre, email y rol (Empleado o Administrador); los tres son obligatorios.
3. [x] El email debe tener un formato válido.
4. [x] No puede haber dos Usuarios con el mismo email, porque es lo que identifica al Usuario al iniciar sesión.
5. [x] Dado que los datos son válidos, cuando el Administrador crea la cuenta, entonces el sistema genera una contraseña segura y muestra un resumen de la cuenta con nombre, email, rol, contraseña y el enlace de inicio de sesión de Hedwig.
6. [x] En el resumen la contraseña aparece oculta, y el Administrador puede mostrarla u ocultarla a demanda.
7. [x] El Administrador puede copiar al portapapeles el resumen completo, con la contraseña en claro, para enviarlo manualmente al empleado.
8. [x] Dado que el Administrador confirma el resumen, cuando lo cierra, entonces la contraseña ya no puede volver a verse.
9. [x] La opción de crear cuentas solo se ofrece a Administradores.
10. [x] El resumen solo se cierra confirmándolo; mientras está abierto, el Administrador no puede pasar a otra parte de Hedwig.
11. [x] Dado que el resumen está abierto, cuando el Administrador intenta recargar o salir de la página, entonces el navegador muestra su aviso estándar de salida, cuando el navegador lo permite; cuando intenta volver atrás, entonces se le advierte de que la contraseña se perderá. En ambos casos, si continúa, la contraseña ya no puede volver a verse.

## Proceso

### HU-03: Inicio de sesión

**Como:** Usuario.

**Quiero:** iniciar sesión con mi email y contraseña.

**Para:** acceder a Hedwig, que solo está disponible para quien tiene cuenta.

**Criterios de aceptación:**

1. [x] Dado que una persona no ha iniciado sesión, cuando intenta abrir cualquier dirección de Hedwig, exista o no, distinta del inicio de sesión y del registro de HU-01, entonces se le lleva al inicio de sesión.
2. [x] Dado que el email y la contraseña son correctos, cuando inicia sesión, entonces vuelve a la página que había pedido o, si no pidió ninguna, a Inicio.
3. [x] Dado que el email o la contraseña son incorrectos, cuando intenta iniciar sesión, entonces ve el mensaje «Las credenciales no son válidas», sin indicar cuál de los dos falló, para no revelar qué emails tienen cuenta.
4. [x] Tras 5 intentos fallidos con el mismo email dentro de 1 minuto, los siguientes intentos con ese email se rechazan durante 1 minuto, indicando cuánto falta para poder reintentar. Pasado ese minuto, vuelve a haber 5 intentos.
5. [x] El Usuario puede marcar «Recordarme» para que su sesión siga abierta en ese navegador aunque lo cierre.
6. [x] Dado que un Usuario ya ha iniciado sesión, cuando abre la página de inicio de sesión, entonces se le lleva a Inicio.
7. [x] El email y la contraseña son obligatorios; un email con formato no válido se trata como credenciales no válidas (3).
8. [x] Dado que la página que había pedido no es accesible para el Usuario que inicia sesión, por ejemplo la Conversación de otro Usuario, cuando inicia sesión, entonces va a Inicio en lugar de a esa página (2), para no mostrarle un error ni revelar que esa dirección existe.

### HU-04: Cierre de sesión

**Como:** Usuario.

**Quiero:** cerrar mi sesión.

**Para:** que nadie más use mi cuenta desde ese navegador, por ejemplo en un equipo compartido.

**Criterios de aceptación:**

1. [ ] Dado que el Usuario ha iniciado sesión, cuando cierra sesión, entonces se le lleva al inicio de sesión.
2. [ ] Tras cerrar sesión, abrir cualquier página de Hedwig lleva al inicio de sesión, aunque se hubiera marcado «Recordarme» (HU-03 (5)).
3. [ ] El Usuario puede cerrar sesión desde cualquier página de Hedwig con la sesión iniciada, incluida la página de error que ve al abrir una dirección que no existe o que no puede ver. Esa página se muestra dentro de Hedwig, con su navegación y el menú de la cuenta, para que el Usuario no quede sin salida.
4. [ ] Cerrar sesión desactiva el «Recordarme» del Usuario en todos sus navegadores; sus otras sesiones abiertas siguen.
5. [ ] Tras cerrar sesión, volver atrás en el navegador no muestra el contenido visto con la sesión abierta, sino que lleva al inicio de sesión.

### HU-05: Cambio de contraseña

**Como:** Usuario.

**Quiero:** cambiar mi contraseña cuando lo decida.

**Para:** reemplazar la contraseña generada, que el Administrador llegó a conocer, por una que solo yo sepa.

**Criterios de aceptación:**

1. [ ] El cambio es opcional: el Usuario puede seguir usando la contraseña generada en HU-02 sin cambiarla.
2. [ ] Para cambiarla, el Usuario indica su contraseña actual, la nueva y la confirmación de la nueva.
3. [ ] Dado que la contraseña actual es incorrecta, cuando intenta cambiarla, entonces la contraseña no cambia y se le informa.
4. [ ] La nueva contraseña cumple la regla de HU-01 (4).
5. [ ] Dado que los datos son válidos, cuando confirma el cambio, entonces a partir de ese momento solo la nueva contraseña permite iniciar sesión.
6. [ ] El Usuario puede ir a cambiar su contraseña desde cualquier página de Hedwig con la sesión iniciada, incluida la página de error (HU-04 (3)).
7. [ ] Dado que los datos son válidos, cuando confirma el cambio, entonces se cierran sus sesiones en los demás dispositivos y la actual sigue abierta.
8. [ ] La nueva contraseña debe ser distinta de la actual.
9. [ ] Tras 5 contraseñas actuales incorrectas dentro de 1 minuto, el cambio de contraseña se rechaza durante 1 minuto, indicando cuánto falta para poder reintentar (la misma regla de HU-03 (4)).

### HU-06: Avisos de validación en formularios

**Como:** Usuario.

**Quiero:** que, cuando un formulario rechaza lo que escribí, el aviso me diga en español qué campo está mal y qué le falta.

**Para:** corregirlo a la primera, sin tener que adivinar qué pide un aviso genérico o en otro idioma.

**Criterios de aceptación:**

1. [x] Esta historia aplica a todos los formularios de Hedwig: el registro del primer Administrador (HU-01), la creación de cuentas (HU-02), el inicio de sesión (HU-03), el cambio de contraseña (HU-05) y el campo de escritura de Mensajes y Respuestas (`mensajes-directos.md` HU-02).
2. [x] Dado que el Usuario intenta enviar un formulario con campos que no cumplen sus reglas, cuando lo envía, entonces junto a cada uno de esos campos aparece un aviso, y el foco pasa al primero de ellos.
3. [x] Cada aviso está en español, nombra el campo y dice qué le falta o qué regla incumple, por ejemplo «Escribe tu email» o «El email no tiene un formato válido». Nunca se muestra un aviso genérico ni en otro idioma, como «Please fill out this field».
4. [x] El aviso de un campo desaparece en cuanto el Usuario modifica ese campo; si al enviar de nuevo sigue sin cumplir sus reglas, vuelve a aparecer. El aviso de que la confirmación no coincide (7) desaparece al modificar la contraseña o la confirmación.
5. [x] Los avisos no cambian las reglas de cada formulario: solo cambian cómo se le comunican al Usuario.
6. [x] El campo de escritura vacío no muestra aviso: el envío no está disponible (`mensajes-directos.md` HU-02 (10)).
7. [x] En el registro (HU-01) y en el cambio de contraseña (HU-05), una confirmación que no coincide, aunque esté vacía, se avisa junto a la contraseña, porque al rechazar el envío se vacían ambos campos y es el primero que hay que volver a escribir. Una confirmación vacía tiene además su propio aviso junto a la confirmación.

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

## Verificación de la implementación

Verificado el 2026-12-04 sobre `f3a1bf2`: `cargo test` (242) y `npm test` (178) pasan, y una pasada en Chrome con el seeder `messaging`. Las pruebas citan el criterio en su nombre; aquí se indica el archivo.

**Resumen:** 46 criterios: 46 cumplen, 0 parciales, 0 no cumplen, 0 no verificables.

HU-03, HU-04 y HU-05 se enmendaron después de esta verificación, para resolver los HU gaps que encontró. Sus filas describen la versión anterior y quedan pendientes de verificar de nuevo, con el criterio nuevo HU-03 (8).

| HU | Criterio | Estado | Evidencia u observación |
|---|---|---|---|
| HU-01 | 1 | Cumple | `tests/registration.rs` `hu_01_1_*` |
| HU-01 | 2 | Cumple | `tests/registration.rs` `hu_01_2_*` |
| HU-01 | 3 | Cumple | `tests/registration.rs` `hu_01_3_*` |
| HU-01 | 4 | Cumple | `tests/registration.rs` `hu_01_4_*` (longitud, clases de carácter, 72 bytes, confirmación) |
| HU-01 | 5 | Cumple | `tests/registration.rs` `hu_01_5_*` |
| HU-01 | 6 | Cumple | `tests/registration.rs` `hu_01_6_*` (página, formulario inválido y válido) |
| HU-01 | 7 | Cumple | `tests/registration.rs` `hu_01_7_without_users_every_page_leads_to_the_registration` (incluye `/login`) |
| HU-02 | 1 | Cumple | `tests/users.rs` `hu_02_1_*` |
| HU-02 | 2 | Cumple | `tests/users.rs` `hu_02_2_*` |
| HU-02 | 3 | Cumple | `tests/users.rs` `hu_02_3_*` |
| HU-02 | 4 | Cumple | `tests/users.rs` `hu_02_4_*` (mayúsculas y altas simultáneas) |
| HU-02 | 5 | Cumple | `tests/users.rs` `hu_02_5_*` |
| HU-02 | 6 | Cumple | Chrome: la contraseña sale oculta y «Mostrar»/«Ocultar» la alternan |
| HU-02 | 7 | Cumple | Chrome: «Copiar» escribe nombre, email, rol, contraseña en claro y enlace |
| HU-02 | 8 | Cumple | `tests/users.rs` `hu_02_8_*` |
| HU-02 | 9 | Cumple | `tests/users.rs` `hu_02_1_only_an_administrador_is_offered_to_create_accounts` |
| HU-02 | 10 | Cumple | Chrome: Escape y clic fuera no lo cierran; un enlace de la navegación no sale de la página |
| HU-02 | 11 | Cumple | Chrome: `beforeunload` queda cancelado; «Atrás» avisa con el texto de la pérdida, al quedarse sigue el resumen y al salir no vuelve ni con «Adelante». El diálogo nativo se sustituyó por un stub |
| HU-03 | 1 | Cumple | `hu_03_1_*` en `tests/home.rs`, `session.rs`, `password.rs`, `users.rs`, `conversations.rs`, `conversation_list.rs` |
| HU-03 | 2 | Cumple | `tests/session.rs` `hu_03_2_*` |
| HU-03 | 3 | Cumple | `tests/session.rs` `hu_03_3_*` |
| HU-03 | 4 | Cumple | `tests/session.rs` `hu_03_4_*` (incluye el aviso de los segundos que faltan) |
| HU-03 | 5 | Cumple | `tests/session.rs` `hu_03_5_*` |
| HU-03 | 6 | Cumple | `tests/session.rs` `hu_03_6_*` |
| HU-03 | 7 | Cumple | `tests/session.rs` `hu_03_7_*`, `hu_06_3_an_empty_login_names_each_missing_field` |
| HU-04 | 1 | Cumple | `tests/session.rs` `hu_04_1_*`; Chrome |
| HU-04 | 2 | Cumple | `tests/session.rs` `hu_04_2_*` |
| HU-04 | 3 | Cumple | Chrome: «Cerrar sesión» en el menú de la cuenta del layout común a Inicio, Mensajes directos, Conversación, Cambiar contraseña y Crear cuenta. Ver HU gaps |
| HU-04 | 4 | Cumple | `tests/session.rs` `hu_04_4_*` |
| HU-04 | 5 | Cumple | `tests/session.rs` `hu_04_5_*`; Chrome: tras cerrar sesión, «Atrás» deja el inicio de sesión sin el contenido anterior |
| HU-05 | 1 | Cumple | `tests/users.rs` `hu_02_5_the_new_user_signs_in_with_the_generated_password_and_their_role` |
| HU-05 | 2 | Cumple | `tests/password.rs` `hu_05_2_*` |
| HU-05 | 3 | Cumple | `tests/password.rs` `hu_05_3_*` |
| HU-05 | 4 | Cumple | `tests/password.rs` `hu_05_4_*` |
| HU-05 | 5 | Cumple | `tests/password.rs` `hu_05_5_*` |
| HU-05 | 6 | Cumple | Chrome: «Cambiar contraseña» en el mismo menú de la cuenta que HU-04 (3). Ver HU gaps |
| HU-05 | 7 | Cumple | `tests/password.rs` `hu_05_7_*` |
| HU-05 | 8 | Cumple | `tests/password.rs` `hu_05_8_*` |
| HU-05 | 9 | Cumple | `tests/password.rs` `hu_05_9_*` |
| HU-06 | 1 | Cumple | Los criterios 2 a 7 se comprueban en los cinco formularios citados |
| HU-06 | 2 | Cumple | `ValidatedForm.test.tsx` HU-06 (2) en registro, inicio de sesión, cuenta y contraseña; `Composer.test.tsx` HU-06 (2) |
| HU-06 | 3 | Cumple | `hu_06_3_*` en `tests/session.rs` y `users.rs`; mensajes en español en `registration.rs` y `password.rs`; Chrome: cambio de contraseña vacío, sin globo del navegador |
| HU-06 | 4 | Cumple | `ValidatedForm.test.tsx` y `Composer.test.tsx` HU-06 (4); `hu_06_4_*` |
| HU-06 | 5 | Cumple | `hu_06_5_*` en `tests/registration.rs` y `users.rs` |
| HU-06 | 6 | Cumple | `Composer.test.tsx` «HU-02 (10), autenticacion HU-06 (6)» |
| HU-06 | 7 | Cumple | `hu_06_7_*` en `tests/registration.rs` y `password.rs`; `ValidatedForm.test.tsx` HU-06 (4, 7) |

