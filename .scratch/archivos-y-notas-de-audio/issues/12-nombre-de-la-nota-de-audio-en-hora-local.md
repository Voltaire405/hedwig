# 12: Nombre de la Nota de audio en hora local

**What to build:** la Nota de audio se descarga con la fecha y hora de envío en la hora local de quien la descarga, no en UTC. Ver `attachment_downloads::show` en la spec.

**Delivers:** `docs/historias/mensajes-directos.md` HU-12 (7), según su Supuesto sobre el nombre de descarga

**Blocked by:** 06

**Status:** resolved

- [x] El enlace de descarga de una Nota de audio lleva la zona horaria del navegador y el nombre usa esa hora; sin zona, o con una inválida, UTC
- [x] Feature tests de la descarga con una zona válida, inválida y ausente
- [x] Comprobaciones locales en verde y la app arranca
- [x] Los criterios HU citados pasan
