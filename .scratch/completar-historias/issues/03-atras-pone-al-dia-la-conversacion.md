# 03: Volver con «Atrás» a una Conversación la pone al día

**What to build:** Al volver con «Atrás» a una Conversación que el Usuario había dejado, se ve como si la abriera: con lo llegado mientras tanto, marcado como Leído y con la línea «Nuevo» y el resaltado.

**Delivers:** `docs/historias/mensajes-directos.md` HU-04 (9)

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] La decisión de volver a pedir la página sale del punto de entrada a un módulo pequeño: destino `/conversations/{id}` (con o sin Hilo) distinto de la página que se deja y sin veto de `hedwig:popstate` → visita nueva que reemplaza la entrada del historial en lugar de la restauración de Inertia.
- [ ] Tests con Vitest del módulo: una Conversación desde otra página vuelve a pedirse; otras direcciones, la misma Conversación (cerrar un Hilo) y una navegación vetada, no.
- [ ] Verificación en el navegador con dos sesiones: Luis sale de la Conversación, Ana le escribe, Luis vuelve con «Atrás» y ve los Mensajes nuevos con la línea «Nuevo», y su lista deja de contarlos como No leídos. El guardián de cambios sin guardar de crear Usuario sigue funcionando.
- [ ] Pasan `npm test`, `npm run types:check`, `npm run check` y `cargo test`, y la app arranca.
- [ ] Se cumplen los criterios de HU citados, y HU-04 de `mensajes-directos.md` se verifica completa de nuevo.

Spec: `../spec.md`, ««Atrás» to a Conversación».
