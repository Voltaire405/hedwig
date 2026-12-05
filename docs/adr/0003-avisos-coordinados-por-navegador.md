# Los avisos se coordinan entre las pestañas de cada navegador, sin presencia en el servidor

Un Usuario puede tener Hedwig abierto en varias pestañas y en varios dispositivos. Los avisos del navegador se activan en cada navegador (`mensajes-directos.md` HU-08 (7)), y cada navegador decide solo:

- **Quién avisa:** una sola pestaña, la líder, que tiene un Web Lock.
- **Cuándo avisa:** solo si ninguna pestaña de ese navegador está a la vista. Para saberlo, las pestañas anuncian su visibilidad por un `BroadcastChannel`.
- **Reemplazo:** cada aviso lleva un `tag` por Conversación, así que el nuevo reemplaza al anterior de esa Conversación. La líder ignora un `message_id` del que ya avisó.

Las pestañas de otros navegadores o dispositivos no cuentan. Si Luis tiene Hedwig a la vista en el equipo del trabajo y una pestaña oculta en el portátil, el portátil avisa. Quien está en el portátil no ve la otra pantalla, así que el aviso le sirve. HU-09 (5, 7) se enmendaron para decirlo.

## Considered Options

- **Presencia en el servidor:** cada pestaña informaría a Reverb de su visibilidad, y el servidor decidiría si un Mensaje genera aviso en algún dispositivo. Silenciaría el portátil del ejemplo, pero cada cambio de visibilidad sería un mensaje al servidor, habría que manejar presencias caducadas al cerrar o dormir un equipo, y el aviso dependería de una conexión más.
- **Preguntar «¿alguna a la vista?» y esperar unos 150 ms:** no necesita líder, pero añade esa espera a cada aviso y deja la deduplicación al `tag`, que en algunos sistemas vuelve a sonar.
- **Estado compartido en `localStorage` con latidos:** una pestaña que se cierra sin limpiar su estado deja latidos caducados, y otra tiene que adivinar cuándo darlos por muertos.

## Consequences

- Un Usuario con Hedwig abierto en dos dispositivos recibe un aviso en cada uno, aunque esté mirando Hedwig en el otro.
- Una pestaña líder colgada sin cerrarse retiene el lock y nadie más avisa en ese navegador hasta que se cierre.
- Donde no hay `BroadcastChannel` o Web Locks, cada pestaña decide sola, como antes, y pueden salir avisos repetidos.
- Pasar a presencia en el servidor exige enmendar HU-09 y rehacer cómo se decide quién avisa.
