# Leído lo confirma la página que ya muestra la Conversación

Pedir una Conversación o un Hilo no marca nada como leído. La marca la pide la página que ya los tiene en pantalla, con una cabecera que dice hasta qué Mensaje o Respuesta mostró; el servidor nunca retrocede la marca. Cuando la petición que abría también marcaba, salir antes de que respondiera (un segundo «Atrás», otro clic) dejaba Leídos Mensajes que no se vieron, porque cancelar en el navegador no detiene lo que el servidor ya hizo.

Una excepción: la recarga en vivo de una página a la vista marca lo que ella misma trae. Lo que llega con la Conversación abierta y a la vista no cuenta como No leído (`mensajes-directos.md` HU-05 (4)).

## Considered Options

- **Marcar en la petición que abre** (lo que se hacía): una sola petición, pero marca lo que no llegó a verse.
- **Pausar antes de pedir tras «Atrás»:** no cubre el clic, ni una red lenta, y retrasa cada vuelta.
- **Confirmar también lo que llega en vivo, solo tras pintarlo:** sin excepción, pero el contador y el punto rojo aparecerían un instante con cada Mensaje recibido a la vista.

## Consequences

- Cada apertura cuesta una petición más, y hasta que responde la lista sigue mostrando esa Conversación como No leída.
- Una confirmación que no llega deja lo visto como No leído, nunca al revés.
- Un Mensaje que llega a la vista y cuya recarga se abandona a medias queda Leído sin pintarse.
