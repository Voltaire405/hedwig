# 04: Avisos de validación en español en los formularios

**What to build:** El inicio de sesión, el registro, la creación de cuentas y el cambio de contraseña muestran los avisos en español junto a cada campo, sin el aviso del navegador.

**Delivers:** `docs/historias/autenticacion.md` HU-06 (1, 2, 3, 4, 5)

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Los cuatro formularios usan `noValidate`.
- [ ] Toda regla que hoy aplica solo el navegador (obligatoriedad, formato de email, rol) la valida también el servidor, con su mensaje en español.
- [ ] Tests HTTP por formulario: un envío vacío o inválido devuelve el mensaje en español en ese campo.
- [ ] Tras un envío con errores, el foco pasa al primer campo con error; tiene un test de componente con Vitest.
- [ ] Pasan `cargo test`, `npm test`, `npm run types:check` y `npm run check`.
- [ ] Se cumplen los criterios de HU citados.
