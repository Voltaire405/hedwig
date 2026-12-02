# 04: Carga del historial anterior

**What to build:** al subir en una Conversación se cargan los Mensajes anteriores, por tandas, hasta el primero.

**Delivers:** `docs/historias/mensajes-directos.md` HU-04 (2)

**Blocked by:** 02 (Envío y consulta de Mensajes)

**Status:** ready-for-agent

- [ ] Paginación por cursor (no por desplazamiento), estable aunque lleguen Mensajes nuevos mientras se pagina
- [ ] Al llegar arriba se piden los anteriores sin perder la posición de lectura; al alcanzar el primer Mensaje no se piden más
- [ ] Feature tests HTTP: tandas consecutivas sin huecos ni repeticiones, fin del historial, acceso de un tercero rechazado
- [ ] Verificación manual en el navegador del desplazamiento hacia arriba
- [ ] Comprobaciones locales en verde y la app arranca
- [ ] Los criterios HU citados pasan
