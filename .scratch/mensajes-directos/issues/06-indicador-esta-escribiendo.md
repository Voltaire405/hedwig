# 06: Indicador «está escribiendo»

**What to build:** mientras un participante escribe, el otro ve «<nombre> está escribiendo…» en esa Conversación, y el indicador desaparece al enviar, al vaciar el campo o tras 5 segundos sin escribir.

**Delivers:** `docs/historias/mensajes-directos.md` HU-03 (1, 2, 3, 4)

**Blocked by:** 05 (Mensajes en tiempo real)

**Status:** resolved

- [x] Eventos de cliente (whisper) por el canal privado de la Conversación, sin peticiones HTTP a la app por cada pulsación y con envío limitado en frecuencia
- [x] Reverb acepta eventos de cliente solo de conexiones suscritas al canal
- [x] No se emite ni se muestra en la Conversación consigo mismo
- [x] Verificación manual con dos navegadores: aparición, desaparición al enviar, al vaciar y tras 5 segundos
- [x] Comprobaciones locales en verde y la app arranca
- [x] Los criterios HU citados pasan

## Comments

- Verificado en Chrome con Ana (`127.0.0.1`) y Luis en dos pestañas (`localhost`): el indicador aparece al instante, desaparece ~5 s después de la última pulsación, al vaciar el campo y al enviar; la otra pestaña de Luis no lo muestra.
- La Conversación consigo mismo no se probó en el navegador: el cliente no emite ni escucha cuando `viewer_id` coincide con el participante, y un test cubre que la página recibe ambos datos.
- Reverb solo acepta eventos de cliente de conexiones suscritas: `REVERB_APP_ACCEPT_CLIENT_EVENTS_FROM=members` en `.env.example`.
