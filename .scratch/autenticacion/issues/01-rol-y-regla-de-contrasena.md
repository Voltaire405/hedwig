# 01: Rol en el modelo y regla de contraseña global

**What to build:** prefactor sin cambio de comportamiento. El Usuario pasa a tener Rol, desaparece la verificación de email y existe una única regla de contraseña para toda la app, de modo que los tickets siguientes solo añadan comportamiento.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Migración inicial de `users` editada: columna `role` restringida a `admin`/`employee`, sin `email_verified_at`; `migrate:fresh` la aplica
- [ ] Enum `Role` (`Admin`, `Employee`) en el modelo `User`; factory con Empleado por defecto y estado `admin()`; sin estado `unverified()`
- [ ] Seeder por defecto sin Usuarios
- [ ] Regla de contraseña global registrada en servicios: mínimo 8, mayúsculas y minúsculas, números y símbolos
- [ ] `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings` y `cargo test` en verde
