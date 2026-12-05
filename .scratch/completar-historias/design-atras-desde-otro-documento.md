# Volver con «Atrás» desde otro documento

Diseño del ticket `issues/04-atras-desde-otro-documento-marca-lo-nuevo.md`: cumplir `docs/historias/mensajes-directos.md` HU-04 (9) cuando el Usuario salió de la Conversación cargando otro documento. Hay dos caminos de vuelta: si el documento vuelve desde la caché de ida y vuelta, se hace de nuevo la Apertura; si se carga otra vez, se descarta la entrada de historial de Inertia para que mande la página del servidor. El servidor solo cambia en una cabecera (ver «Enmiendas al construir»).

## Terms

- **Apertura**: la petición completa de una Conversación. Calcula dónde va la línea «Nuevo»; sus Mensajes pasan a Leídos cuando la página los muestra y lo confirma (`docs/adr/0004-leido-lo-confirma-la-pagina.md`). Las peticiones posteriores ya no traen esa línea. *Evitar:* recarga parcial.
- **Caché de ida y vuelta**: el navegador guarda entero el documento que se deja y lo devuelve tal cual con «Atrás», sin cargarlo de nuevo (bfcache). *Evitar:* caché HTTP.

## Why

Al volver con «Atrás» a una Conversación desde otro documento, el Usuario debe verla como si la abriera, también con la línea «Nuevo» y el resaltado (HU-04 (9)). El ticket 03 lo resolvió dentro del mismo documento, donde hay `popstate`. Desde otro documento no lo hay, y la spec (`spec.md`, ««Atrás» to a Conversación») solo diseña el caso de `popstate`.

## Locked decisions

### Q1. Vuelta desde la caché de ida y vuelta

**Decisión: en `pageshow` con `persisted`, sobre una Conversación (con o sin `?thread=`), se hace de nuevo la Apertura con una visita de Inertia que reemplaza la entrada del historial, y la marca guardada se olvida.**

| Opción | Experiencia | Corrección | Riesgo | Coste por uso |
|---|---|---|---|---|
| **A. Visita nueva en `pageshow` y olvidar la marca** | mixed | good | mixed | good |
| B. `location.reload()` | poor | good | mixed | mixed |
| C. No pedir nada: el cliente marca lo que traiga la reconexión y borra la marca anterior | mixed | poor | mixed | good |
| D. Impedir que la Conversación entre en la caché de ida y vuelta (`Cache-Control: no-store`) | mixed | poor | poor | mixed |

Cómo se construye:

- La visita es la misma que ya hace `resources/js/popstate.ts` para `popstate`: `router.cancelAll({ prefetch: false })` y `router.visit(pathname + search, { replace: true })`.
- La condición «distinta de la página que se deja» (`isConversationOnScreen`) no vale aquí: el documento restaurado ya tiene esa Conversación en pantalla.
- La visita no conserva el estado, así que la página se vuelve a montar. `MessagesWithUnread` guarda la marca en `onScreen` y la recupera al montarse en la misma dirección cuando no llega una nueva. Hay que olvidarla antes de que se monte, o la línea anterior seguiría ahí si no llegó nada (HU-04 (7)). Salir cargando otro documento no emite `navigate` ni `success`, que son lo que hoy la olvida.

Qué se acepta:

- Hasta que responde la visita se ve la página vieja, con su línea anterior.
- Se pierde el texto a medio escribir, porque la página se vuelve a montar.
- Los Mensajes No enviados se conservan: viven en memoria (`outboxes` en `useOutbox.ts`).
- La reconexión del socket pide las props en vivo cerca de 1 s después. La Apertura sale antes; si tardara más de ese margen en el servidor, la reconexión podría marcar Leído primero.

Por qué no las otras:

- B es más limpia, pero pierde además los Mensajes No enviados (HU-02 (6)).
- C no es «como si la abriera»: el cliente no sabe qué estaba No leído.
- D depende de un comportamiento del navegador que no se comprobó.

### Q2. Vuelta cargando el documento de nuevo

**Decisión: antes de arrancar Inertia, si la carga es `back_forward` y la dirección es una Conversación, se descarta la entrada de historial (`history.state`), para que mande siempre la página del servidor.**

| Opción | Experiencia | Corrección | Riesgo | Coste por uso |
|---|---|---|---|---|
| **A. Descartar la entrada de historial antes de arrancar Inertia** | good | good | mixed | good |
| B. No tocar nada: solo verificar y anotar que funciona | good | mixed | poor | good |

Cómo se construye:

- El tipo de carga sale de `performance.getEntriesByType('navigation')[0].type`.
- Va antes de `createInertiaApp`, porque `router.init` corre durante el primer render.
- Sin `history.state.page`, `InitialVisit.handleBackForward` devuelve `false` y, salvo una visita externa de Inertia pendiente, se usa `handleDefault`, con la página que mandó el servidor. Esa petición del documento es la Apertura.
- No se lanza otra visita: la Apertura ya ocurrió, y una segunda no traería la línea «Nuevo».

Por qué no la otra: hoy la línea aparece, pero ningún código de Hedwig lo garantiza, y una actualización de Inertia o de React podría romperlo sin que ninguna prueba avise.

Qué se acepta: se toca un estado de historial que pertenece a Inertia, y una versión nueva podría cambiar cómo lo lee. Se pierde la posición de scroll restaurada, como al abrir.

## Enmiendas al construir

Decididas el 2026-12-04, al verificar en Chrome.

- **Q2 no bastaba: la Conversación responde con `Cache-Control: no-store`.** Al volver con «Atrás», Chrome sirvió el documento desde su caché HTTP (`transferSize` 0): no hubo Apertura, el Mensaje llegado mientras tanto no apareció y volvió la línea «Nuevo» anterior. Con la cabecera, el documento llega de la red. Se descartó recargar desde el cliente cuando el documento venía de la caché, porque depende de una señal del navegador.
- **Consecuencia sobre Q1.** Chrome ya no guarda en la caché de ida y vuelta un documento cargado con esa cabecera (`response-cache-control-no-store`), y lo carga de nuevo (Q2). Sí guarda uno cargado en otra dirección que llegó a la Conversación navegando dentro de la app, que es donde actúa Q1. En un documento cargado directamente en la Conversación, la vuelta es por Q2 y se pierden los Mensajes No enviados y el texto a medio escribir, como al recargar (HU-02 (6)).
- **Un envío cancelado queda No enviado.** El riesgo de `router.cancelAll` se reprodujo con un `pageshow` simulado: el Mensaje se quedaba en «Enviando…». `useOutbox.ts` trata ahora la cancelación como un fallo (HU-02 (6, 7)), lo que cubre también el «Atrás» de `popstate`. La visita de Q1 sigue cancelando.

## Routine choices

- **Q3, posible Leído sin verse con «Atrás» repetido (HU-05 (3)).** Queda fuera de este ticket: tendrá ticket propio y primero se reproduce. Es otra causa (la cancelación de una petición) y no se sabe si ocurre.

## Entrega

Según el checklist del ticket 04:

- Este diseño se escribe también en `spec.md`, ««Atrás» to a Conversación».
- Tests con Vitest de las dos decisiones, en un módulo pequeño como `popstate.ts`: vuelta persistida a una Conversación (con y sin Hilo) pide la Apertura y olvida la marca; otras direcciones no; una carga `back_forward` a una Conversación descarta la entrada; una carga normal, una recarga u otra dirección no.
- Verificación en el navegador de los dos caminos, con dos sesiones, incluidos los casos con Mensajes nuevos y sin ellos (la línea anterior desaparece).
- HU-04 (9) se verifica y se marca, y el Mapa queda en 9/9.

Para reproducir cada camino en Chrome:

- Con caché: salir a `/password/edit` y volver con «Atrás». No siempre se usa la caché; se confirma con `pageshow` y `persisted`, o con una variable en `window` que sobreviva.
- Sin caché: cargar ocho documentos seguidos y volver con `history.go(-8)`. Un listener de `unload` no la evitó.
- Con el servidor de desarrollo la carga llegó a tardar unos 19 s; hay que esperar a que la app arranque antes de mirar el resultado.

## Verified facts

Observado en Chrome el 2026-12-04, con Ana en `localhost` y Luis en `127.0.0.1`, Inertia 3.11.0.

Con caché de ida y vuelta (2 pasadas):

- En ninguna aparece una línea «Nuevo» para el Mensaje llegado mientras tanto.
- Medido en una pasada: la autorización del canal sale unos 1006 ms después de `pageshow`, y a continuación una recarga parcial con `X-Inertia-Partial-Data: hasUnread,messages,thread,conversations`. La respuesta no trae `first_unread_message_id`.
- La línea «Nuevo» que había antes de salir sigue en pantalla (contra HU-04 (7)). Se vio en una pasada; en la otra no había línea antes de salir.

Sin caché de ida y vuelta (2 pasadas):

- La línea «Nuevo» aparece antes del Mensaje llegado mientras tanto.
- El documento llega de la red, y sus datos iniciales traen `first_unread_message_id`.

En el código:

- `show` en `src/http/handlers/conversations.rs` calcula `first_unread_message_id` y después marca Leída la Conversación, también en una recarga parcial.
- El runtime de props en vivo de Inertia marca todas como pendientes al reconectar el socket y las vuelve a pedir.
- Su listener de `pageshow` solo descifra de nuevo el historial; no pide la página.
- `App` de `@inertiajs/react` vuelve a montar la página cuando la visita no conserva el estado.
- `Show.tsx` añade `X-Conversation-Visible` en las visitas a su Conversación en pantalla ancha, así que la Apertura en `pageshow` con un Hilo al lado marca Leídos los Mensajes.
- `GET /login` responde sin `Cache-Control`. No se miraron las cabeceras de `/conversations/{id}`.

## Risks

- **Margen frente a la reconexión (Q1).** El segundo se midió una sola vez y en local.
- **Visita fallida (Q1).** Sin red al volver, quedaría la página vieja con su línea anterior. No se probó.
- **Envío en curso cancelado (Q1).** Resuelto: ver «Enmiendas al construir».
- **Documento servido desde la caché HTTP (Q2).** Ocurrió y está resuelto: ver «Enmiendas al construir».
- **Estado de historial ajeno (Q2).** Una versión nueva de Inertia podría guardar o leer la entrada de otra forma.

## Deferred

Ninguna.

## Open threads

- No se determinó por qué hoy gana la página del servidor sin caché de ida y vuelta. Una de las dos pasadas hizo una petición a `/conversations/2` a los 460 ms que quedó sin explicar, y la otra no la hizo. La decisión de Q2 no depende de ello.
- El hueco de HU-04 (8) que anota `.scratch/no-leidos-boton-enviar-y-validacion/issues/05-marcar-lo-que-llega-sin-estar-a-la-vista.md` (lo que llega sin evento en vivo) no lo cierra este diseño.
