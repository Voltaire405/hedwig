# 04: Volver con «Atrás» desde otro documento marca lo nuevo

**What to build:** Al volver con «Atrás» a una Conversación desde otro documento (el Usuario salió cargando otra dirección), se ve como si la abriera, también con la línea «Nuevo» y el resaltado.

**Delivers:** `docs/historias/mensajes-directos.md` HU-04 (9), en el caso que dejó pendiente el ticket 03

**Blocked by:** None (can start immediately)

**Status:** needs-triage

## Lo observado

En Chrome, con dos sesiones: Ana tiene abierta la Conversación, carga `/password/edit` como documento nuevo, Luis le escribe y Ana vuelve con «Atrás».

- La página vuelve desde la caché de ida y vuelta (`pageshow` con `persisted`), sin `popstate` en el documento restaurado: el módulo del ticket 03 no interviene.
- Ana ve el Mensaje nuevo, que queda Leído, sin la línea «Nuevo» ni el resaltado.

## Por comprobar

- Con la caché de ida y vuelta descartada, el navegador carga el documento e Inertia restaura la página desde el historial (`InitialVisit.handleBackForward`), tampoco con `popstate`. Sale de leer el código, no se reprodujo.
- Qué petición marca Leído el Mensaje al restaurar. Si es la reconexión de las props en vivo, una visita nueva lanzada en `pageshow` llegaría tarde y no traería la línea «Nuevo».

## Por decidir

La spec (`../spec.md`, ««Atrás» to a Conversación») solo diseña el caso de `popstate`: falta el diseño de este.

Aparte, de la revisión del ticket 03 y sin reproducir: con dos «Atrás» seguidos que pasan por una Conversación, o «Atrás» y enseguida «Adelante», sale la petición que la abre y el navegador la cancela. Si el servidor la completa igualmente, sus Mensajes quedan Leídos sin haberse visto (HU-05 (3)). Nace de la visita nueva que diseña la spec.

## Checklist

- [ ] Diseño acordado y escrito en la spec.
- [ ] Tests con Vitest de la decisión.
- [ ] Verificación en el navegador de los dos caminos: con la caché de ida y vuelta y sin ella.
- [ ] HU-04 (9) de `mensajes-directos.md` se verifica y se marca, y el Mapa queda en 9/9.
