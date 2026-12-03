# 14: Contador y tope de caracteres al escribir

**What to build:** mientras escribe un Mensaje, el Usuario ve cuántos caracteres lleva respecto al máximo y el campo no le deja pasarse.

**Delivers:** `docs/historias/mensajes-directos.md` HU-02 (8)

**Blocked by:** None (can start immediately)

**Status:** ready-for-human

- [ ] El contador y el tope cuentan los caracteres igual que la validación del servidor, también con emojis y saltos de línea
- [ ] El tope se mantiene al escribir y al pegar
- [x] La validación del servidor y sus feature tests siguen vigentes
- [ ] Verificación manual en el navegador: escribir y pegar en el límite, y enviar un Mensaje con el máximo exacto
- [ ] Comprobaciones locales en verde y la app arranca
- [ ] Los criterios HU citados pasan

## Comments

- Cuenta por punto de código, como el servidor: la prueba `hu_02_8_the_limit_counts_an_emoji_as_one_character` acepta 4000 emojis. El campo no usa `maxLength` nativo porque cuenta unidades UTF-16.
- Un Mensaje rechazado que vuelve al campo junto al borrador también se corta en el tope (hallazgo de /code-review).
- Pendiente: verificación manual en el navegador (escribir, pegar y enviar en el límite); no hay pruebas de frontend, así que HU-02 (8) en la interfaz queda sin verificar.
- «La app arranca» no se comprobó: solo `npm run build` y `cargo clippy`, sin levantar el servidor.
- Emojis verificados con la prueba del servidor; los saltos de línea (si el navegador los envía como uno o dos caracteres) no.
