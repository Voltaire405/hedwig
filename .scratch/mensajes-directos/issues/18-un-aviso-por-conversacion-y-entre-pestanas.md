# 18: Un solo aviso por Conversación y entre pestañas

**What to build:** los avisos no se acumulan: no aparecen si alguna pestaña de Hedwig está a la vista, el nuevo reemplaza al de la misma Conversación y sale uno solo aunque haya varias pestañas abiertas.

**Delivers:** `docs/historias/mensajes-directos.md` HU-09 (5, 6, 7)

**Blocked by:** 17 (Aviso de un Mensaje con Hedwig fuera de la vista)

**Status:** ready-for-agent

- [ ] Verificación manual con dos pestañas de Hedwig del mismo Usuario: una a la vista, ninguna a la vista y varios Mensajes seguidos de la misma Conversación
- [ ] Comprobaciones locales en verde y la app arranca
- [ ] Los criterios HU citados pasan

## Comments

- Heredado de la revisión del ticket 17: reintentar un Mensaje ya guardado vuelve a emitir el evento, así que quien lo recibe con Hedwig fuera de la vista puede tener dos avisos del mismo Mensaje. Comprobarlo junto con HU-09 (6, 7).
- 2026-12-04: el diseño está decidido en `.scratch/completar-historias/spec.md`, «One notice per browser and per Conversación» (líder con Web Locks, visibilidad por `BroadcastChannel`, `tag` por Conversación con `renotify`, `message_id` repetido ignorado). HU-09 (5, 7) se enmendaron: cuentan solo las pestañas del mismo navegador. HU-09 quedó entera en `[ ]` y se verifica completa de nuevo al cerrar este ticket.
