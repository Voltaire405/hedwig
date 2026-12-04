# 08: Indicador «está grabando una nota de audio»

**What to build:** mientras el otro participante graba una Nota de audio, el Usuario lo ve en la Conversación o en el Hilo, y el indicador desaparece cuando detiene o cancela la grabación.

**Delivers:** `docs/historias/mensajes-directos.md` HU-03 (6)

**Blocked by:** 06

**Status:** resolved

- [x] `useTypingIndicator` transmite y muestra el estado de grabación con las mismas reglas de canal, Hilo y Conversación consigo mismo
- [x] Tests de Vitest del estado de grabación
- [x] Verificación manual en el navegador con dos sesiones
- [x] Comprobaciones locales en verde y la app arranca
- [x] Los criterios HU citados pasan

## Comments

Verificado en Chrome con dos sesiones, en la Conversación y en un Hilo: el indicador aparece y desaparece al detener y al cancelar.
