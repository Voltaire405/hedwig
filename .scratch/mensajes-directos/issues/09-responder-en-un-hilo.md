# 09: Responder a un Mensaje en su Hilo

**What to build:** el Usuario abre el Hilo de un Mensaje junto a la Conversación, responde en él y ve bajo el Mensaje el resumen del Hilo; sin tiempo real todavía.

**Delivers:** `docs/historias/mensajes-directos.md` HU-06 (1, 2, 3, 4), HU-06 (5) en lo que remite a HU-02 (2, 3, 4, 5, 8), HU-07 (1, 2, 3, 8), HU-05 (9) en orden, extracto y hora

**Blocked by:** 14 (Contador y tope de caracteres al escribir)

**Status:** resolved

- [x] Prefactor: la lista de Mensajes y el campo de escritura se separan de la página de la Conversación para que el Hilo los reutilice, sin cambiar su comportamiento
- [x] Migración que liga cada Respuesta al Mensaje que inicia su Hilo; el historial de la Conversación y su paginación excluyen las Respuestas
- [x] El servidor rechaza responder a una Respuesta y a un Mensaje de otra Conversación
- [x] Leer y responder un Hilo exige ser participante; para cualquier otro Usuario responde 404
- [x] Número de Respuestas y hora de la última en cada Mensaje, también en los cargados al subir, sin consultas N+1
- [x] Feature tests HTTP: responder, continuar el mismo Hilo, Respuesta ausente del historial, límites de contenido, acceso de un tercero y de un Administrador, extracto y orden de la Lista de Conversaciones
- [ ] Verificación manual en pantalla ancha y estrecha, incluidos el contador y el tope en el campo del Hilo
- [x] Comprobaciones locales en verde y la app arranca
- [ ] Los criterios HU citados pasan

## Comments

- Pruebas en `tests/threads.rs`: HU-06 (1, 2, 3, 4), HU-06 (5) en longitud, reintento sin duplicar y acceso, HU-07 (1, 8) y HU-05 (9) en orden y extracto. El resumen del Hilo sale de una sola consulta agrupada por tramo de Mensajes.
- El Hilo se abre con `?thread=` en la Conversación; abrirlo y cerrarlo solo recarga el panel.
- Pendiente: verificación manual en el navegador, en pantalla ancha y estrecha, del panel junto a la Conversación (HU-07 (2, 3)), del enlace «Responder» y del contador en el campo del Hilo (HU-02 (8)). Sin ella, «los criterios HU citados pasan» queda sin marcar.
- El contador y los Mensajes pendientes quedaron en componentes compartidos (campo de escritura y Mensaje) que usan la Conversación y el Hilo.
