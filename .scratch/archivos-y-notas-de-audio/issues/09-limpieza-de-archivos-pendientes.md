# 09: Limpieza de Archivos pendientes

**What to build:** cada hora, Hedwig borra de R2 y de la base de datos los Archivos pendientes que llevan más de 24 horas sin pertenecer a ningún Mensaje: los que se quitaron, se cancelaron o se abandonaron.

**Delivers:** ningún criterio HU; es la decisión Q5 de `.scratch/archivos-y-notas-de-audio/design.md`. El plazo de 24 horas respeta el reintento de `docs/historias/mensajes-directos.md` HU-02 (6).

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] La tarea está registrada en el planificador cada hora
- [ ] Test directo de la tarea: borra los pendientes antiguos, con su fila y su objeto; respeta los recientes y los ya asignados; borra la fila aunque el objeto ya no exista
- [ ] Comprobaciones locales en verde y la app arranca
