# Diseño: implementar las historias nuevas y las enmendadas

Construye `mensajes-directos.md` HU-02 (10) (botón «Enviar»), HU-04 (6, 7) y HU-07 (5) (línea «Nuevo» y resaltado de lo No leído en el tono rosado de Hedwig), y `autenticacion.md` HU-06 (avisos de validación en español junto a cada campo). Las tres decisiones reutilizan lo que ya existe: la validación del servidor, la paleta `brand` y el `Composer` compartido.

## Términos

- **Validación nativa**: el globo del navegador que producen `required` o `type=email`, en el idioma del navegador. Evitar: «tooltip».
- **Tono rosado de Hedwig**: la paleta `brand` de `resources/css/app.css` (oklch, matiz 15.4). Evitar: «rojo», «rosa genérico».

## Por qué

El Usuario no distingue qué Mensajes son nuevos al abrir una Conversación, solo puede enviar con Enter y recibe avisos genéricos en inglés («Please fill out this field») cuando un formulario rechaza lo que escribió.

## Decisiones fijadas

### Validación de HU-06: solo en el servidor, con `noValidate`

| Opción | UX | Corrección | Riesgo | Coste |
|---|---|---|---|---|
| **A. `noValidate` en cada formulario; valida el servidor y el cliente pasa el foco al primer campo con error** | good | good | good | mixed |
| B. Validación en el cliente que duplica reglas y mensajes | good | poor | mixed | good |
| C. `setCustomValidity` en español en el globo nativo | mixed | poor | good | good |

**Decisión: A.** Las reglas y los mensajes en español ya existen en los `#[validate]` del servidor (por ejemplo, `Login` en `src/http/handlers/session.rs`), y las páginas ya pintan `errors.*` junto a cada campo. Su punto más débil es el coste: cada error exige un viaje al servidor, que en estos formularios cortos no se nota.

- B perdió porque hay dos fuentes de reglas que acaban divergiendo.
- C perdió porque el globo muestra un solo aviso a la vez y no va junto a cada campo, y HU-06 (2) exige las dos cosas.

Formularios afectados: `Auth/Login.tsx`, `Auth/Register.tsx`, `Users/Create.tsx`, `Password/Edit.tsx` y `Composer.tsx`. El campo de escritura vacío no muestra ningún aviso, porque en ese caso el envío está inactivo (HU-02 (10), HU-06 (6)).

## Decisiones de rutina

- Colores de la línea «Nuevo» y del resaltado: línea `bg-brand-300`, texto «Nuevo» `text-brand-600` y fondo de lo No leído `bg-brand-50`. Son los mismos en la Conversación y en el Hilo, a partir de un único componente, y reemplazan el rojo actual de `Conversations/Show.tsx`.
- Botón «Enviar»: icono de avión de papel con `aria-label="Enviar"`, junto al botón de grabar en `Composer.tsx`. Sirve para la Conversación y para el Hilo, y está inactivo cuando no hay nada que enviar.

## Hechos verificados

- El servidor ya valida con mensajes en español (`src/http/handlers/session.rs`, `users.rs`).
- Hoy el envío es solo con Enter, y Shift+Enter inserta un salto de línea (`Composer.tsx:47`).
- La línea «Nuevo» del Hilo ya existe, en rojo (`Conversations/Show.tsx:377`).
- La paleta `brand` está definida en `resources/css/app.css`.

## Riesgos

- Alguna regla que hoy solo comprueba el navegador (por ejemplo, `type=email`) podría no tener su equivalente en el servidor: hay que revisar cada formulario al quitar la validación nativa.

## Aplazado

Nada.

## Hilos abiertos

Nada.
