# 04: Avisos de validación en español en los formularios

**What to build:** El inicio de sesión, el registro, la creación de cuentas y el cambio de contraseña muestran los avisos en español junto a cada campo, sin el aviso del navegador.

**Delivers:** `docs/historias/autenticacion.md` HU-06 (1, 2, 3, 4, 5)

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [x] Los cuatro formularios usan `noValidate`.
- [x] Toda regla que hoy aplica solo el navegador (obligatoriedad, formato de email, rol) la valida también el servidor, con su mensaje en español.
- [x] Tests HTTP por formulario: un envío vacío o inválido devuelve el mensaje en español en ese campo.
- [x] Tras un envío con errores, el foco pasa al primer campo con error; tiene un test de componente con Vitest.
- [x] Pasan `cargo test`, `npm test`, `npm run types:check` y `npm run check`.
- [ ] Se cumplen los criterios de HU citados.

## Comments

Verificado en `005fb1a`: `cargo test`, `cargo clippy --all-targets`, `npm test`, `npm run types:check`, `npm run check`. En Chrome: inicio de sesión y cambio de contraseña (sin globo del navegador, foco, avisos que se quitan al editar).

Pendiente:

- «Se cumplen los criterios de HU citados»: falta que se apruebe la precisión de `docs/historias/autenticacion.md` HU-06 (7) sobre contraseña que no cumple y además no coincide.
- Sin probar en el navegador: registro, creación de cuentas y aviso de rechazo del campo de escritura (cubiertos por tests).
- La regla ASCII del email y los ajustes del campo de escritura (HU-06 (2, 4)) quedaron dentro de `b14f675`, un commit de otra sesión con otro mensaje.
