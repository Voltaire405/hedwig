# 11: Respuestas sin leer

**What to build:** una Respuesta queda sin leer hasta que se abre su Hilo, con «Sin leer» bajo el Mensaje, la línea «Nuevo» y el contador de la Conversación.

**Delivers:** `docs/historias/mensajes-directos.md` HU-05 (3, 4, 10, 11), HU-07 (4, 5), HU-07 (7) en «Sin leer»

**Blocked by:** 10 (Respuestas en tiempo real)

**Status:** ready-for-agent

- [ ] Registro por participante de hasta dónde leyó cada Hilo; abrir la Conversación no marca sus Respuestas
- [ ] El contador de la Lista de Conversaciones suma Mensajes y Respuestas sin leer
- [ ] En pantalla estrecha, los Mensajes que llegan con el Hilo tapando la Conversación no se marcan como leídos hasta volver a ella
- [ ] Feature tests HTTP: contador antes y después de abrir la Conversación y el Hilo, Respuestas propias, Conversación consigo mismo
- [ ] Verificación manual de «Nuevo», de las Respuestas que llegan con el Hilo abierto y del caso de pantalla estrecha
- [ ] Comprobaciones locales en verde y la app arranca
- [ ] Los criterios HU citados pasan
