# 14: Contador y tope de caracteres al escribir

**What to build:** mientras escribe un Mensaje, el Usuario ve cuántos caracteres lleva respecto al máximo y el campo no le deja pasarse.

**Delivers:** `docs/historias/mensajes-directos.md` HU-02 (8)

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] El contador y el tope cuentan los caracteres igual que la validación del servidor, también con emojis y saltos de línea
- [x] El tope se mantiene al escribir y al pegar
- [x] La validación del servidor y sus feature tests siguen vigentes
- [x] Verificación manual en el navegador: escribir y pegar en el límite, y enviar un Mensaje con el máximo exacto
- [x] Comprobaciones locales en verde y la app arranca
- [x] Los criterios HU citados pasan

## Comments

- Cuenta por punto de código, como el servidor. El campo no usa `maxLength` nativo porque cuenta unidades UTF-16.
- Un Mensaje rechazado que vuelve al campo junto al borrador también se corta en el tope (hallazgo de /code-review).
- Cubierto por `resources/js/components/Composer.test.tsx` (contador, emoji y salto de línea como un carácter, corte al pegar y al escribir, envío en el máximo) y por `hu_02_8_the_limit_counts_a_line_break_as_one_character` en `tests/messages.rs`: Inertia envía el cuerpo en JSON, así que un salto de línea llega como `\n`.
- Verificado en el navegador (Chrome, como Ana): contador «6 / 4000» con un emoji; pegar 1999 «a\n» + 10 emojis se corta en «4000 / 4000»; escribir con el campo lleno no añade nada; el Mensaje de 4000 se envía y persiste entero tras recargar.
- Comprobaciones: `cargo test`, `cargo clippy --all-targets`, `npm test`, `npm run types:check`, `npm run check` en verde; `npm run dev:check` con app, Reverb, Vite y worker arriba.
