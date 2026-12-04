# 02: Varios Archivos: añadir, quitar y límites

**What to build:** el Usuario añade varios Archivos con el selector, arrastrándolos o pegándolos, los ve antes de enviar, quita los que sobran y Hedwig le impide pasar de 10 Archivos o de 1 GB por Archivo.

**Delivers:** `docs/historias/mensajes-directos.md` HU-10 (1, 2, 7, 8, 11)

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] Un Archivo vacío no se añade y se avisa (HU-10 (11)); el servidor ya rechaza firmarlo
- [ ] Los límites de 10 Archivos y de 1 GB se aplican en el cliente y en el servidor (firma y envío), con mensajes en español
- [ ] Una tanda de Archivos que no cabe entera no añade ninguno
- [ ] Feature tests de los límites en el servidor y tests de Vitest de añadir, arrastrar, pegar, quitar y los avisos
- [ ] Verificación manual en el navegador de arrastrar y pegar
- [ ] Comprobaciones locales en verde y la app arranca
- [ ] Los criterios HU citados pasan
