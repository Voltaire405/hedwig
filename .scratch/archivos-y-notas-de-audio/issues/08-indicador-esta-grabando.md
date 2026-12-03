# 08: Indicador «está grabando una nota de audio»

**What to build:** mientras el otro participante graba una Nota de audio, el Usuario lo ve en la Conversación o en el Hilo, y el indicador desaparece cuando detiene o cancela la grabación.

**Delivers:** `docs/historias/mensajes-directos.md` HU-03 (6)

**Blocked by:** 06

**Status:** ready-for-agent

- [ ] `useTypingIndicator` transmite y muestra el estado de grabación con las mismas reglas de canal, Hilo y Conversación consigo mismo
- [ ] Tests de Vitest del estado de grabación
- [ ] Verificación manual en el navegador con dos sesiones
- [ ] Comprobaciones locales en verde y la app arranca
- [ ] Los criterios HU citados pasan
