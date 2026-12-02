# Spec: Autenticación

Status: ready-for-agent
Branch: main (sin rama de integración: el Responsable decidió trabajar sobre `main` porque nada está en producción)

## Problem Statement

Ver la **Intención** de `docs/historias/autenticacion.md`.

## Solution

Autenticación por sesión con el guard que ya configura la aplicación (`Users<User>`), sin registro público: un registro de un solo uso para el primer Administrador, creación de cuentas por un Administrador con contraseña generada que se entrega una sola vez, inicio de sesión con bloqueo por email, cierre de sesión y cambio de contraseña. Todo el sitio, salvo el inicio de sesión y el registro del primer Administrador, queda detrás del middleware `Authenticate`; mientras no exista ningún Usuario, todo lleva al registro. La interfaz son páginas Inertia + React en español con un layout común.

## User Stories

- **HU file:** `docs/historias/autenticacion.md`
- **Delivers:** `HU-01 (all)`, `HU-02 (all)`, `HU-03 (all)`, `HU-04 (all)`, `HU-05 (all)`

## Implementation Decisions

### Modelo y esquema

- Se edita la migración inicial de `users` (no se ha ejecutado en ningún entorno compartido) en vez de añadir otra: se añade la columna `role` como enumeración restringida a `admin` y `employee`, y se elimina `email_verified_at` (la verificación de email está fuera de alcance). La base local se rehace con `migrate:fresh`.
- Nuevo enum `Role { Admin, Employee }` con serialización `snake_case`, guardado como texto. El código va en inglés; el glosario conserva los términos de dominio en español (Rol, Administrador, Empleado).
- `User` gana `role: Role` y pierde `email_verified_at`. La factory crea Empleados por defecto y expone un estado `admin()`; se elimina el estado `unverified()`.
- `UserPolicy::create(user) -> bool` (solo `Role::Admin`), en el mismo archivo que el modelo, como manda la convención del repo.
- El seeder por defecto deja de crear Usuarios, para que HU-01 sea alcanzable en local.

### Reglas compartidas

- Una sola regla de contraseña para toda la aplicación, registrada en `with_services`: `PasswordRule::min(8).max(64).mixed_case().numbers().symbols()`, que cuenta caracteres, no bytes. La usan el registro (HU-01 (4)) y el cambio de contraseña (HU-05 (4)) a través de la regla `password` + `confirmed`.
- Generación de la contraseña de HU-02: `laravel::str::password(16)` repetido hasta que cumpla esa misma regla, con un máximo de 100 intentos tras los que falla con un error 500 en vez de seguir indefinidamente. `str::password` garantiza letras, dígitos y símbolos, pero no mayúsculas y minúsculas a la vez. No hay una segunda definición de la regla.
- Los emails se normalizan a minúsculas con `#[transform(lowercase)]` en registro, creación de cuentas e inicio de sesión. La unicidad usa `unique(User::email)`.
- No hay locale global de validación: cada campo de cada input struct lleva `label` y `.message("…")` en español. Los campos `Password` de contraseña nueva llevan además `invalid = "…"`, que sustituye el mensaje inglés del límite de 72 bytes de bcrypt: una contraseña de hasta 64 caracteres con letras acentuadas, eñes o emojis puede superar esos bytes, y el mensaje explica que entonces admite menos de 64 caracteres. La contraseña actual y la del inicio de sesión no son `Password`, sino texto: una de más de 72 bytes no puede ser correcta y cuenta como intento fallido.

### Rutas y handlers (resource-oriented)

| Recurso | Rutas | Middleware | HU |
|---|---|---|---|
| `registration::{create, store}` | `GET/POST /register` | ninguno de auth | HU-01 |
| `session::{create, store}` | `GET/POST /login` | `RedirectIfAuthenticated` | HU-03 |
| `session::destroy` | `DELETE /logout` | `Authenticate` | HU-04 |
| `home::show` | `GET /` | `Authenticate` | HU-03 (2, 6) |
| `users::{create, store}` | `GET /users/create`, `POST /users` | `Authenticate` | HU-02 |
| `password::{edit, update}` | `GET /password/edit`, `PUT /password` | `Authenticate` | HU-05 |

- `session::create` lleva `#[laravel::auth::page(login)]` y `home::show` lleva `#[laravel::auth::page(home)]`, para que `Authenticate`, `RedirectIfAuthenticated` y `Redirect::intended` sepan adónde ir.
- `home::show` sustituye a `welcome::show`. Se eliminan la página `Welcome` y sus recursos (`resources/js/welcome/`).
- El registro del primer Administrador lleva el middleware `redirect_if_users_exist`; el resto de rutas web, incluido el fallback, va dentro de `redirect_to_registration_without_users`, por fuera de `Authenticate` y `RedirectIfAuthenticated`, para que sin Usuarios todo lleve al registro en un solo salto (HU-01 (7)). El health check `/up` y los archivos estáticos no pasan por esas rutas y se sirven siempre.
- El fallback lleva al invitado al inicio de sesión y da 404 al Usuario autenticado (HU-03 (1)). No va detrás de `Authenticate` porque este recordaría la dirección inexistente como página a la que volver tras iniciar sesión, y una petición suelta del navegador, como la de un icono, sustituiría la página que el invitado había pedido.

### Registro del primer Administrador (HU-01)

- `create` y `store` redirigen a `session::create` si existe algún Usuario.
- `store` comprueba e inserta dentro de una transacción que ejecuta primero `LOCK TABLE users IN EXCLUSIVE MODE`. Así, dos registros simultáneos no pueden crear dos Administradores. Después crea el Usuario con `Role::Admin` y lo autentica con `auth.login(&user)`.

### Inicio de sesión (HU-03)

- Usa `auth.validate(email, password)` + `auth.login(&user).remember(remember)`, no `auth.attempt`, cuyo mensaje fijo está en inglés. Las credenciales erróneas producen `invalid!(email => "Las credenciales no son válidas")`.
- Bloqueo por intentos fallidos, compartido con el cambio de contraseña (módulo `failed_attempts`): recibe una clave, el campo que recibe los errores, el mensaje de fallo y la comprobación. Por cada clave lleva dos contadores de `rate_limit`: los fallos, perdonados cada uno un minuto después, y el bloqueo de un minuto que abre el quinto fallo. El bloqueo se comprueba antes de la comprobación, el fallo se cuenta al fallar y los fallos se borran al acertar. `TooManyAttempts` se convierte en un error del campo con los segundos de `retry_after()`, no en la página 429. Los intentos de una misma clave se serializan con un `cache::lock` (espera hasta 5 s; si no lo obtiene, error del campo en español), para que intentos simultáneos no pasen todos la comprobación antes de que se cuente ningún fallo. La clave se guarda como hash, porque la caché en base de datos limita claves y nombres de lock a 255 caracteres.
- En el inicio de sesión la clave es `login:{email en minúsculas}` (solo el email, como fija la HU, sin IP) y el campo, email. Se asume que cualquiera puede bloquear durante 1 minuto el email de un compañero; así lo fija la HU.
- Tras el login: `Redirect::intended(home::show, ())`.

### Cierre de sesión (HU-04)

- `auth.logout()` renueva el token de «Recordarme», lo que invalida esas cookies en todos los navegadores del Usuario. Solo invalida la sesión actual. Esto cumple HU-04 (2, 4) tal cual. Después redirige a `session::create`.
- HU-04 (5): el historial de Inertia se cifra en todas las páginas (`encrypt_history(true)` en `HandleInertiaRequests::configure`) y el cierre de sesión llama a `inertia::clear_history()`. Al volver atrás, Inertia no puede descifrar la página guardada, la pide al servidor y este lleva al inicio de sesión. El cifrado usa Web Crypto, que solo existe en HTTPS y en `localhost`.

### Creación de cuentas (HU-02)

- El input `StoreUser` lleva `#[validate(authorize(UserPolicy::create))]` y `users::create` autoriza con la misma policy: un Empleado recibe 403.
- `store` genera la contraseña, crea el Usuario (`create!` hashea el `PasswordHash`) y redirige a `users::create` con un único `inertia::flash("account", {name, email, role, password, login_url})`. `login_url` es la URL absoluta de `/login` construida con la URL de la aplicación. La contraseña en claro solo viaja en ese flash: queda en la sesión, cifrada (`SESSION_ENCRYPT=true`), hasta que la siguiente petición lo lee, y no reaparece al recargar ni con el botón «atrás».
- Página `Users/Create`: cuando hay flash `account`, muestra un resumen modal en primer plano:
  - Contraseña oculta por defecto, con un control para mostrarla u ocultarla (HU-02 (6)).
  - «Copiar», que pone en el portapapeles el resumen completo con la contraseña en claro, mediante `navigator.clipboard.writeText` (HU-02 (7)). Si el portapapeles no está disponible o rechaza la escritura, muestra «No se pudo copiar; cópialo a mano.».
  - Un único botón de confirmación que lo cierra y descarta la contraseña del estado del cliente (HU-02 (8, 10)). No se cierra con Escape ni haciendo clic fuera.
  - Mientras está abierto (HU-02 (11)):
    - un listener `beforeunload` muestra el aviso nativo al recargar o cerrar la pestaña;
    - un listener `inertia:before` cancela cualquier visita Inertia;
    - como el botón «atrás» llega por `popstate`, que no se puede cancelar, al abrir el modal se añade una entrada extra al historial; en `popstate` se vuelve a añadir y se pide confirmación, y si el Administrador acepta, se sale.

### Cambio de contraseña (HU-05)

- Input con `current_password`, `password` (regla global + `confirmed` + `different(current_password)`, HU-05 (8)) y `password_confirmation`. La nueva se compara con el campo de la contraseña actual, no con el hash guardado: comparar con el hash revelaría la contraseña actual sin contar el intento.
- La contraseña actual no se comprueba con la regla `current_password`, que fallaría en la validación antes de poder contar el intento, sino en el handler con `auth.check_password`, dentro del bloqueo compartido con el inicio de sesión, con la clave `password-change:{id del Usuario}` y el campo `current_password` (HU-05 (9)). Por eso, con datos inválidos en los demás campos, el error de la contraseña actual no aparece hasta corregirlos.
- `auth.update_password(&new)` cierra las demás sesiones, que con el driver `database` se borran, e invalida los «Recordarme» de otros dispositivos. La sesión actual sigue con un ID nuevo. Esto cumple HU-05 (5, 7). Después redirige con un mensaje de estado.

### Props compartidas y layout

- `HandleInertiaRequests::share` añade `auth.user` (`name`, `email`, `role`, o `null`).
- Layout común `AppLayout` para las páginas autenticadas. La cabecera muestra el nombre del Usuario, «Cambiar contraseña», «Cerrar sesión» (`DELETE /logout`) y, solo si `role === "admin"`, «Crear cuenta». Esto cubre HU-02 (9), HU-04 (3) y HU-05 (6). Las páginas de invitado (`Auth/Login`, `Auth/Register`) usan un layout mínimo.
- Páginas: `Auth/Register`, `Auth/Login` (con «Recordarme»), `Home` (provisional: solo el layout y un saludo), `Users/Create`, `Password/Edit`. Toda la interfaz en español.

## Testing Decisions

- **Seam única:** feature tests HTTP con `#[laravel::test]`: `app.get/post/put/delete`, `acting_as`, `assert_redirect_to_route`, `assert_authenticated(_as)`, `assert_guest`, `assert_forbidden`, `assert_redirect_back_with_errors`, `assert_inertia().flash(..)`. Precedente: el test existente de la página de bienvenida, que se sustituye por los de `home`.
- Se prueba solo el comportamiento externo: códigos, redirecciones, estado de autenticación, errores por campo y el flash. Nunca la estructura interna.
- Un archivo de tests por recurso (registro, sesión, Usuarios, contraseña, home). Cada test cita en su nombre o agrupación el criterio que prueba. Casos clave:
  - HU-01: formulario visible sin Usuarios; Administrador creado y autenticado; GET y POST redirigen al login si ya hay Usuarios; reglas de contraseña (de 8 a 64 caracteres, y en español si supera los 72 bytes) y confirmación.
  - HU-02: un Empleado recibe 403 en GET y POST; email duplicado rechazado, también con distinta capitalización; el flash `account` lleva una contraseña de 16 caracteres que cumple la regla y que permite iniciar sesión; el rol se guarda; el `login_url` es absoluto.
  - HU-03:
    - un invitado es redirigido al login desde `/`, `/users/create` y `/password/edit`;
    - el login vuelve a la URL pedida o a `/`;
    - el mensaje de credenciales es el de la HU;
    - el 6.º intento con el mismo email se rechaza con el tiempo restante, incluso con la contraseña correcta, y el bloqueo es independiente para otro email;
    - «Recordarme» emite la cookie;
    - un Usuario autenticado que abre el login va a `/`.
  - HU-01 (7): sin Usuarios, `/`, `/login`, las páginas protegidas y una dirección inexistente llevan al registro; `/up` y los archivos estáticos se sirven.
  - HU-03 (1): un invitado en una dirección inexistente va al login; un Usuario autenticado recibe 404.
  - HU-04: tras el logout el Usuario es invitado; la cookie de «Recordarme» anterior ya no autentica (con `with_cookies_from`); las páginas llevan el historial cifrado y la primera página tras el logout lo vacía.
  - HU-05: con la contraseña actual errónea no cambia nada; con la nueva solo inicia sesión la contraseña nueva; la regla se aplica, también el máximo de 64 caracteres; la nueva debe ser distinta de la actual; tras 5 contraseñas actuales incorrectas el cambio se bloquea un minuto con el tiempo restante, solo para ese Usuario.
- La carrera de HU-01 (6) no se prueba automáticamente; el bloqueo de tabla es la garantía.
- **Verificación manual en el navegador** (sin runner JS en el repo), antes de cerrar el trabajo:
  - [ ] HU-02 (6): la contraseña aparece oculta y se puede mostrar y ocultar.
  - [ ] HU-02 (7): «Copiar» pone en el portapapeles el resumen con la contraseña en claro.
  - [ ] HU-02 (8, 10): solo el botón de confirmación cierra el resumen; Escape y el clic fuera no lo cierran; los enlaces de la cabecera no navegan mientras está abierto; tras confirmar, la contraseña ya no se ve.
  - [ ] HU-02 (11): recargar, cerrar la pestaña y el botón «atrás» avisan antes de perder la contraseña; tras aceptar, ya no se ve.
  - [ ] HU-02 (9), HU-04 (3), HU-05 (6): la cabecera muestra las opciones correctas a un Administrador y a un Empleado.
  - [x] HU-04 (5): tras cerrar sesión, volver atrás no muestra el contenido visto con la sesión abierta, sino el inicio de sesión.
  - [x] HU-03 (2): un invitado que abre una página protegida y luego inicia sesión vuelve a ella aunque el navegador pida entretanto archivos inexistentes.
- Comprobaciones locales al terminar: `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test`, `npm run types:check`, `npm run check`, `npm run build` y que la app arranque.

## Out of Scope

- Infraestructura de tests de frontend (Vitest, Playwright).
- Autenticación de la API (`routes/api.rs`) y de los canales de broadcasting.
- Cambiar el driver de sesión o de caché (`database` en ambos).
- Diseño visual elaborado: Tailwind sencillo, sin librería de componentes.

## Further Notes

- `GLOSSARY.md` recoge Usuario, Rol, Administrador y Empleado. No hay ADRs: ninguna decisión es difícil de revertir.
- El texto exacto del mensaje de bloqueo y de los errores de validación es un supuesto menor (la HU fija solo «Las credenciales no son válidas»).
