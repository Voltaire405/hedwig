# 04: Carga del historial anterior

**What to build:** al subir en una Conversación se cargan los Mensajes anteriores, por tandas, hasta el primero.

**Delivers:** `docs/historias/mensajes-directos.md` HU-04 (2)

**Blocked by:** 02 (Envío y consulta de Mensajes)

**Status:** resolved

- [x] Paginación por cursor (no por desplazamiento), estable aunque lleguen Mensajes nuevos mientras se pagina
- [x] Al llegar arriba se piden los anteriores sin perder la posición de lectura; al alcanzar el primer Mensaje no se piden más
- [x] Feature tests HTTP: tandas consecutivas sin huecos ni repeticiones, fin del historial, acceso de un tercero rechazado
- [x] Verificación manual en el navegador del desplazamiento hacia arriba
- [x] Comprobaciones locales en verde y la app arranca
- [x] Los criterios HU citados pasan

## Comments

- Verificado en Chrome con 120 Mensajes (seeder `messaging`): las tandas cargan 71→21→1, el Mensaje a la vista no se desplaza, no se piden más tras el primero y no hay huecos ni repetidos.
