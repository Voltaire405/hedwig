# 06: Grabar y enviar una Nota de audio

**What to build:** el Usuario graba una Nota de audio de hasta 15 minutos en una Conversación o un Hilo, la escucha y la envía o la descarta. El otro participante la reproduce con su duración, la descarga y ve «Nota de audio (m:ss)» en la lista y en el aviso.

**Delivers:** `docs/historias/mensajes-directos.md` HU-11 (1, 2, 3, 4, 5, 6); HU-12 (5); HU-05 (15) y HU-09 (9), en la parte de la Nota de audio

**Blocked by:** 03, 05

**Status:** resolved

- [x] La firma valida la duración (máximo 15 minutos) y el envío rechaza una Nota de audio acompañada de texto o de Archivos
- [x] La Nota de audio se guarda en el formato que grabó el navegador, sin convertirla, y se descarga con su fecha y hora de envío
- [x] Feature tests de la validación, del extracto y de la descarga; tests de Vitest de la grabación con `MediaRecorder` simulado (cancelar, detener, tope de 15 minutos, escuchar, enviar y descartar)
- [x] Verificación manual en el navegador, en Chrome y en Safari: grabar, enviar y reproducir en el otro navegador
- [x] Comprobaciones locales en verde y la app arranca
- [x] Los criterios HU citados pasan

## Comments

Pendiente: en Chrome se grabó con un oscilador de `AudioContext` en lugar del micrófono. Se escuchó, se envió, el otro participante la reprodujo y se movió a otro punto, y se descargó como «Nota de audio 2026-12-03 20.28.webm» en hora de Bogotá. Faltan el micrófono real y Safari (grabar en MP4, reproducir WebM/Opus de Chrome y al revés).

El Responsable verificó a mano las Notas de audio en Safari y la grabación con el micrófono real.
