# 02: Varios Archivos: añadir, quitar y límites

**What to build:** el Usuario añade varios Archivos con el selector, arrastrándolos o pegándolos, los ve antes de enviar, quita los que sobran y Hedwig le impide pasar de 10 Archivos o de 1 GB por Archivo.

**Delivers:** `docs/historias/mensajes-directos.md` HU-10 (1, 2, 7, 8, 11)

**Blocked by:** 01

**Status:** resolved

- [x] Un Archivo vacío no se añade y se avisa (HU-10 (11)); el servidor ya rechaza firmarlo
- [x] Los límites de 10 Archivos y de 1 GB se aplican en el cliente y en el servidor (firma y envío), con mensajes en español
- [x] Una tanda de Archivos que no cabe entera no añade ninguno
- [x] Feature tests de los límites en el servidor y tests de Vitest de añadir, arrastrar, pegar, quitar y los avisos
- [x] Verificación manual en el navegador de arrastrar
- [ ] Verificación manual en el navegador de pegar
- [x] Comprobaciones locales en verde y la app arranca
- [x] Los criterios HU citados pasan

## Comments

Pendiente: arrastrar y pegar se verificaron en Chrome contra R2 solo con eventos sintéticos (`DataTransfer` sobre la Conversación y el Hilo, `ClipboardEvent` con un Archivo). Falta un arrastre real desde el sistema operativo y pegar una captura o un Archivo copiado en Finder, en Chrome y en Safari.

El Responsable verificó a mano el arrastre real de Archivos desde el sistema operativo. Sigue pendiente pegar una captura o un Archivo copiado en Finder.
