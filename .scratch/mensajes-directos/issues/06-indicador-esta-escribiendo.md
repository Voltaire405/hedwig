# 06: Indicador «está escribiendo»

**What to build:** mientras un participante escribe, el otro ve «<nombre> está escribiendo…» en esa Conversación, y el indicador desaparece al enviar, al vaciar el campo o tras 5 segundos sin escribir.

**Delivers:** `docs/historias/mensajes-directos.md` HU-03 (1, 2, 3, 4)

**Blocked by:** 05 (Mensajes en tiempo real)

**Status:** ready-for-agent

- [ ] Eventos de cliente (whisper) por el canal privado de la Conversación, sin peticiones HTTP a la app por cada pulsación y con envío limitado en frecuencia
- [ ] Reverb acepta eventos de cliente solo de conexiones suscritas al canal
- [ ] No se emite ni se muestra en la Conversación consigo mismo
- [ ] Verificación manual con dos navegadores: aparición, desaparición al enviar, al vaciar y tras 5 segundos
- [ ] Comprobaciones locales en verde y la app arranca
- [ ] Los criterios HU citados pasan
