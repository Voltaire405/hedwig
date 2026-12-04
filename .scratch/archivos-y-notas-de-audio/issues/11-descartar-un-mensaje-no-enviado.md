# 11: Descartar un Mensaje No enviado

**What to build:** el remitente quita de la Conversación o del Hilo un Mensaje o una Respuesta No enviados, con o sin Archivos, sin reintentarlos. Ver *`useOutbox`* en la spec.

**Delivers:** `docs/historias/mensajes-directos.md` HU-02 (9)

**Blocked by:** 03

**Status:** ready-for-agent

- [ ] Un Mensaje o una Respuesta No enviados muestran «Descartar» junto a «Reintentar», y al descartarlos desaparecen de la cola
- [ ] Tests de Vitest de `useOutbox` y del Mensaje saliente: descartar un No enviado de texto y uno con Archivos
- [ ] Verificación manual en el navegador
- [ ] Comprobaciones locales en verde y la app arranca
- [ ] Los criterios HU citados pasan
