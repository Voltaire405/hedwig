# 04: Ver imágenes, PDF, vídeo y audio en Hedwig

**What to build:** las imágenes se ven en tamaño reducido y se amplían, los PDF se abren en un panel de Hedwig, y los vídeos y los audios se reproducen dentro del Mensaje. Lo que el navegador no sabe mostrar sigue como tarjeta para descargar.

**Delivers:** `docs/historias/mensajes-directos.md` HU-12 (2, 3, 4). Se apoya en HU-12 (6).

**Blocked by:** 01

**Status:** resolved

- [x] `MessageItem` elige la presentación según el tipo y cae a la tarjeta de descarga si el navegador no puede reproducir el Archivo
- [x] Tests de Vitest de cada presentación y de la tarjeta de respaldo
- [x] Verificación manual en el navegador: ampliar una imagen, recorrer un PDF, reproducir un vídeo y avanzar en él (peticiones parciales a R2), y reproducir un audio
- [x] Comprobaciones locales en verde y la app arranca
- [x] Los criterios HU citados pasan

## Comments

Verificado en Chrome contra R2: miniatura que se amplía y se cierra (con eventos sintéticos), PDF de 2 páginas en el panel, vídeo con salto a mitad y respuestas 206 de R2 a peticiones *Range*, audio MP3, y tarjeta para `.bin`. No se recorrieron las páginas del PDF con el ratón; no se probó en Safari ni en móvil.

Repetido en Chrome sobre el código final (`cf243e1`), con clics reales: imagen ampliada y cerrada, PDF recorrido de 1/2 a 2/2 con la rueda y con la miniatura, vídeo con salto y 206 de R2, y audio MP3. Falta Safari.
