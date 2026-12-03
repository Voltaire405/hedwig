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
- [x] Verificación manual en pantalla ancha y estrecha, incluidos el contador y el tope en el campo del Hilo
- [x] Comprobaciones locales en verde y la app arranca
- [x] Los criterios HU citados pasan

## Comments

- Pruebas en `tests/threads.rs`: HU-06 (1, 2, 3, 4), HU-06 (5) en longitud, reintento sin duplicar y acceso, HU-07 (1, 8) y HU-05 (9) en orden y extracto. El resumen del Hilo sale de una sola consulta agrupada por tramo de Mensajes.
- El Hilo se abre con `?thread=` en la Conversación; abrirlo y cerrarlo solo recarga el panel.
- El contador y los Mensajes pendientes quedaron en componentes compartidos (campo de escritura y Mensaje) que usan la Conversación y el Hilo.
- Verificado en Chrome con la app levantada (`laravel dev`, migración aplicada a la base local): en pantalla ancha el Hilo se abre al lado de la Conversación, que sigue a la vista; la X lo cierra. La barra sobre el Mensaje y la tecla T lo abren; enviar una Respuesta la muestra en el Hilo, pone «N respuestas · última …» bajo el Mensaje y actualiza el extracto de la Lista de Conversaciones.
- Contador y tope en el campo del Hilo: un pegado de 4001 emojis se corta en 4000, el contador marca «4000 / 4000» y la Respuesta con el máximo exacto se envía sin error.
- Pantalla estrecha simulada con un iframe de 390 px (la ventana no se dejó redimensionar): el Hilo ocupa toda la pantalla y la X vuelve a la Conversación. Defecto encontrado y corregido: con la Conversación oculta tras el Hilo, la lista medía cero y cargaba todo el historial, y al cerrar el Hilo se veía el primer Mensaje; ahora vuelve donde estaba el Usuario, o al último Mensaje si la página se abrió en el Hilo.
- El teclado y la escritura reales no llegaban a la página desde la extensión; se simularon con eventos de JavaScript.
