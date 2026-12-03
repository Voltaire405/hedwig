# 04: Ver imágenes, PDF, vídeo y audio en Hedwig

**What to build:** las imágenes se ven en tamaño reducido y se amplían, los PDF se abren en un panel de Hedwig, y los vídeos y los audios se reproducen dentro del Mensaje. Lo que el navegador no sabe mostrar sigue como tarjeta para descargar.

**Delivers:** `docs/historias/mensajes-directos.md` HU-12 (2, 3, 4). Se apoya en HU-12 (6).

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] `MessageItem` elige la presentación según el tipo y cae a la tarjeta de descarga si el navegador no puede reproducir el Archivo
- [ ] Tests de Vitest de cada presentación y de la tarjeta de respaldo
- [ ] Verificación manual en el navegador: ampliar una imagen, recorrer un PDF, reproducir un vídeo y avanzar en él (peticiones parciales a R2), y reproducir un audio
- [ ] Comprobaciones locales en verde y la app arranca
- [ ] Los criterios HU citados pasan
