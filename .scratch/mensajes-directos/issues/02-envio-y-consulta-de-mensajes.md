# 02: Envío y consulta de Mensajes

**What to build:** en una Conversación abierta el Usuario envía Mensajes de texto y ve el historial reciente con remitente y fecha y hora; sin tiempo real todavía (lo nuevo del otro se ve al recargar).

**Delivers:** `docs/historias/mensajes-directos.md` HU-02 (1, 2, 3, 4, 5), HU-04 (1, 3, 5)

**Blocked by:** 01 (Búsqueda de Usuarios y apertura de Conversaciones)

**Status:** ready-for-agent

- [ ] Migración y modelo de Mensaje ligado a la Conversación y a su remitente, sin borrado ni caducidad
- [ ] Validación de 1 a 4000 caracteres que rechaza texto vacío o solo con espacios y saltos de línea; el texto se guarda y se muestra sin interpretar formato, conservando los saltos de línea
- [ ] Política de Conversación: solo sus participantes la ven y envían en ella; para cualquier otro Usuario, Administradores incluidos, responde como si no existiera (404)
- [ ] Sin rutas ni acciones para editar o eliminar Mensajes
- [ ] La Conversación muestra los Mensajes más recientes en orden cronológico, con nombre del remitente y fecha y hora
- [ ] Feature tests HTTP: envío válido, límites de longitud, texto en blanco, acceso de un tercero y de un Administrador, orden y datos del historial
- [ ] Comprobaciones locales en verde y la app arranca
- [ ] Los criterios HU citados pasan
