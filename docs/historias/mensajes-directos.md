# Historias de usuario: Mensajes directos

**Intención:** Los Usuarios de Hedwig, Empleados y Administradores, necesitan escribirse de forma privada, uno a uno, recibir cada Mensaje al momento sin recargar y responder a un Mensaje concreto en su Hilo, para tratar un tema aparte sin mezclarlo con el resto. Sin esto, Hedwig no sirve para comunicarse: hoy solo permite entrar y crear cuentas.

**Responsable:** Jose Marin

**Origen:** Requerimiento

## Mapa

| ID | Historia | Rol | Grupo |
|---|---|---|---|
| HU-01 | Inicio de Conversaciones | Usuario | Proceso |
| HU-02 | Envío de Mensajes | Usuario | Proceso |
| HU-03 | Indicador «está escribiendo» | Usuario | Proceso |
| HU-06 | Respuestas en Hilos | Usuario | Proceso |
| HU-08 | Activación de avisos del navegador | Usuario | Proceso |
| HU-10 | Envío de Archivos | Usuario | Proceso |
| HU-11 | Grabación de Notas de audio | Usuario | Proceso |
| HU-04 | Consulta de una Conversación | Usuario | Salida |
| HU-05 | Lista de Conversaciones | Usuario | Salida |
| HU-07 | Consulta de un Hilo | Usuario | Salida |
| HU-09 | Avisos de Mensajes nuevos | Usuario | Salida |
| HU-12 | Consulta y descarga de Archivos y Notas de audio | Usuario | Salida |

## Prerrequisitos

- Cuentas de Usuario creadas por un Administrador (`autenticacion.md` HU-02).
- Inicio de sesión (`autenticacion.md` HU-03): todas estas historias requieren la sesión iniciada.

## Proceso

### HU-01: Inicio de Conversaciones

**Como:** Usuario.

**Quiero:** buscar a otro Usuario por su nombre o su email y abrir una Conversación con él.

**Para:** escribirle de forma privada a cualquier persona de la empresa con cuenta en Hedwig.

**Criterios de aceptación:**

1. Dado que el Usuario escribe parte de un nombre o de un email, cuando busca, entonces ve los Usuarios cuyo nombre o email contiene ese texto, cada uno con su nombre y su email.
2. La búsqueda incluye a todos los Usuarios, Empleados y Administradores, y también al propio Usuario, que puede tener una Conversación consigo mismo.
3. Dado que elige un Usuario con el que ya tiene una Conversación, cuando la abre, entonces continúa esa misma Conversación, porque entre dos Usuarios hay una sola.
4. Dado que elige un Usuario con el que aún no tiene Conversación, cuando la abre, entonces ve una Conversación vacía, lista para escribir el primer Mensaje.
5. Una Conversación sin Mensajes no aparece en la lista de Conversaciones de ninguno de los dos (HU-05) hasta que se envía el primer Mensaje.
6. Si ningún Usuario coincide con la búsqueda, se muestra «No hay Usuarios que coincidan».
7. La búsqueda muestra como máximo 20 Usuarios, ordenados por nombre; para llegar a otro, el Usuario afina el texto.

### HU-02: Envío de Mensajes

**Como:** Usuario.

**Quiero:** enviar Mensajes de texto en una Conversación.

**Para:** comunicarme por escrito con otro Usuario sin salir de Hedwig.

**Criterios de aceptación:**

1. Dado que el Usuario escribió un texto en una Conversación, cuando lo envía, entonces el Mensaje aparece al final de la Conversación y el campo de escritura queda vacío.
2. Un Mensaje lleva texto, Archivos (HU-10) o una Nota de audio (HU-11), y no se puede enviar uno sin ninguno de ellos. El texto, si lo hay, tiene entre 1 y 4000 caracteres. Un texto con solo espacios o saltos de línea cuenta como vacío.
3. El texto de un Mensaje se muestra tal como se escribió, conservando sus saltos de línea, sin formato.
4. Un Usuario solo puede enviar Mensajes en Conversaciones de las que es participante.
5. Un Mensaje enviado no se puede editar ni eliminar.
6. Dado que un Mensaje no se pudo enviar, cuando falla, entonces aparece marcado como No enviado, sin perder su texto, y el remitente puede reintentar el envío. El Mensaje No enviado sigue ahí, con su reintento, si el remitente va a otra Conversación y vuelve; se pierde si recarga la página o cierra Hedwig.
7. El destinatario no recibe un Mensaje que no llegó a Hedwig mientras el reintento no tenga éxito. Si llegó aunque el remitente lo vea como No enviado, el reintento no lo duplica, porque desde el navegador no se puede saber si llegó.
8. Mientras el Usuario escribe un Mensaje, ve cuántos caracteres lleva y el máximo de 4000, y no puede escribir más de 4000.
9. El remitente puede descartar un Mensaje o una Respuesta No enviados (6): desaparecen de su Conversación o de su Hilo y ya no se reintentan. Si llegaron a Hedwig de todos modos (7), antes o después de descartarlos, el destinatario los recibe y el remitente los ve al recargar.
10. El Usuario envía un Mensaje o una Respuesta con la tecla Enter o con el botón «Enviar», que está siempre visible junto al campo de escritura de la Conversación y del Hilo. Mientras no haya nada que enviar (2), el botón está inactivo y Enter no hace nada ni muestra ningún aviso.

### HU-03: Indicador «está escribiendo»

**Como:** Usuario.

**Quiero:** ver cuándo el otro participante de la Conversación está escribiendo.

**Para:** saber que viene un Mensaje suyo y esperarlo en lugar de escribir a la vez.

**Criterios de aceptación:**

1. Dado que el otro participante está escribiendo en la Conversación, cuando el Usuario la tiene abierta, entonces ve «<nombre> está escribiendo…» sin recargar.
2. El indicador desaparece cuando el otro participante envía el Mensaje, vacía el campo de escritura o deja de escribir durante 5 segundos.
3. El indicador solo se muestra en esa Conversación; lo ve únicamente el otro participante.
4. En una Conversación consigo mismo no se muestra el indicador.
5. Dado que el otro participante está escribiendo una Respuesta en un Hilo (HU-06), cuando el Usuario tiene ese Hilo abierto, entonces ve el indicador en el Hilo, no en la Conversación. Las reglas de (2) y (4) se aplican igual.
6. Dado que el otro participante está grabando una Nota de audio (HU-11), cuando el Usuario tiene abierta la Conversación, o el Hilo si la Nota de audio es una Respuesta, entonces ve «<nombre> está grabando una nota de audio…» sin recargar. El indicador desaparece cuando el otro participante detiene o cancela la grabación. Las reglas de (3), (4) y (5) se aplican igual.

### HU-06: Respuestas en Hilos

**Como:** Usuario.

**Quiero:** responder a un Mensaje concreto de una Conversación dentro de su Hilo.

**Para:** tratar un tema aparte sin mezclarlo con el resto de la Conversación.

**Criterios de aceptación:**

1. Dado que el Usuario tiene abierta una Conversación, cuando responde a uno de sus Mensajes, entonces se abre el Hilo de ese Mensaje, la Respuesta aparece al final del Hilo y el campo de escritura del Hilo queda vacío.
2. Cualquier Mensaje de la Conversación puede iniciar un Hilo, lo haya enviado quien sea. Una Respuesta no puede iniciar otro Hilo.
3. Un Mensaje tiene un solo Hilo: responder otra vez al mismo Mensaje continúa ese Hilo.
4. Una Respuesta aparece solo en su Hilo, no entre los Mensajes de la Conversación.
5. Las Respuestas siguen las mismas reglas que los Mensajes: longitud y contenido (HU-02 (2, 3)), contador y tope de caracteres al escribir (HU-02 (8)), solo los participantes pueden enviarlas (HU-02 (4)), no se editan ni se eliminan (HU-02 (5)), y se marcan como no enviadas y se pueden reintentar (HU-02 (6, 7)).

### HU-08: Activación de avisos del navegador

**Como:** Usuario.

**Quiero:** activar los avisos del navegador de Hedwig.

**Para:** enterarme de los Mensajes que recibo aunque no esté mirando Hedwig (HU-09).

**Criterios de aceptación:**

1. Dado que el Usuario no ha concedido ni bloqueado las notificaciones de Hedwig en su navegador, cuando inicia sesión, entonces ve la invitación «Activar notificaciones».
2. El navegador pregunta por el permiso solo cuando el Usuario pulsa «Activar notificaciones»; Hedwig nunca lo pide por su cuenta.
3. Dado que el Usuario pulsa «Activar notificaciones», cuando acepta en el navegador, entonces la invitación desaparece y desde ese momento recibe los avisos de HU-09.
4. Dado que el Usuario cierra la invitación sin activarlas, cuando sigue usando Hedwig, entonces no vuelve a verla hasta su próximo inicio de sesión.
5. Dado que el Usuario bloqueó las notificaciones de Hedwig en el navegador, cuando inicia sesión, entonces ve que están bloqueadas y que se activan desde la configuración del navegador. Hedwig funciona igual, sin avisos.
6. Los avisos se desactivan quitando el permiso en el navegador; Hedwig no tiene una opción propia para desactivarlos.
7. Dado que el Usuario activó los avisos en un navegador, cuando inicia sesión en otro, entonces ve la invitación otra vez, porque el permiso se da en cada navegador.
8. Si el navegador del Usuario no admite notificaciones, Hedwig no muestra ni la invitación ni el aviso de bloqueo, y funciona igual, sin avisos.

### HU-10: Envío de Archivos

**Como:** Usuario.

**Quiero:** adjuntar Archivos a un Mensaje o a una Respuesta.

**Para:** pasarle documentos, imágenes o vídeos a otro Usuario sin salir de Hedwig.

**Criterios de aceptación:**

1. Dado que el Usuario tiene abierta una Conversación o un Hilo, cuando añade Archivos con el selector de archivos, arrastrándolos o pegándolos, entonces los ve junto al campo de escritura, cada uno con su nombre y su tamaño, antes de enviar.
2. Antes de enviar, el Usuario puede quitar cualquiera de los Archivos añadidos, y puede acompañarlos de un texto o enviarlos sin texto (HU-02 (2)).
3. Dado que el Usuario envía un Mensaje con Archivos, cuando lo envía, entonces el Mensaje aparece al final de la Conversación, o del Hilo si es una Respuesta, con el avance del envío de cada Archivo, y el campo de escritura queda vacío.
4. Mientras los Archivos se envían, el remitente puede cancelar el envío: el Mensaje desaparece y el destinatario no lo recibe.
5. El destinatario recibe el Mensaje solo cuando todos sus Archivos llegaron a Hedwig.
6. Si el envío falla, el Mensaje queda No enviado con su texto y sus Archivos, y se reintenta según HU-02 (6, 7).
7. Un Mensaje o una Respuesta llevan como máximo 10 Archivos. Si el Usuario intenta añadir más, no se añaden y se le indica que el máximo es 10.
8. Cada Archivo pesa como máximo 1 GB. Uno más grande no se añade y se le indica al Usuario que supera ese máximo.
9. Se puede enviar un Archivo de cualquier tipo, porque solo los empleados con cuenta acceden a Hedwig.
10. Un Archivo enviado conserva su nombre original y no se puede eliminar ni reemplazar, igual que el Mensaje que lo lleva (HU-02 (5)).
11. Un Archivo vacío, de 0 bytes, no se añade, y se le indica al Usuario que está vacío.

### HU-11: Grabación de Notas de audio

**Como:** Usuario.

**Quiero:** grabar una Nota de audio en una Conversación o en un Hilo y enviarla.

**Para:** explicar algo de viva voz cuando escribirlo me tomaría más tiempo.

**Criterios de aceptación:**

1. Dado que el Usuario tiene abierta una Conversación o un Hilo, cuando empieza a grabar, entonces Hedwig graba con el micrófono y muestra el tiempo transcurrido.
2. Mientras graba, el Usuario puede cancelar la grabación: se descarta y no se envía nada.
3. Dado que el Usuario detiene la grabación, entonces la Nota de audio queda junto al campo de escritura, con su duración. Allí puede escucharla antes de enviarla o descartarla.
4. Una Nota de audio dura como máximo 15 minutos. Al llegar al máximo, la grabación se detiene y queda como en (3).
5. Una Nota de audio se envía sola, sin texto ni Archivos (HU-02 (2)).
6. Dado que el Usuario envía la Nota de audio, entonces aparece al final de la Conversación, o del Hilo si es una Respuesta. El avance del envío, la cancelación y el reintento si falla son los de los Archivos (HU-10 (3, 4, 5, 6)).
7. El navegador pide permiso para usar el micrófono solo cuando el Usuario empieza a grabar por primera vez; Hedwig nunca lo pide por su cuenta.
8. Dado que el Usuario bloqueó el micrófono para Hedwig, cuando intenta grabar, entonces ve que el micrófono está bloqueado y que se habilita desde la configuración del navegador.
9. Si el navegador o el equipo del Usuario no permiten grabar audio, no se muestra la opción de grabar. Hedwig funciona igual en lo demás.
10. Dado que el micrófono no se puede usar por otra causa, por ejemplo porque otra aplicación lo está usando, cuando el Usuario intenta grabar, entonces ve que no se pudo usar el micrófono y puede volver a intentarlo.
11. Dado que una Nota de audio espera junto al campo de escritura (3), cuando el Usuario pulsa «Enviar» o la tecla Enter en el campo (HU-02 (10)), entonces se envía la Nota de audio sola, y el texto y los Archivos que hubiera en el campo se quedan ahí para un siguiente envío. Ese «Enviar» es el único: la Nota de audio no tiene un botón de envío propio.

## Salida

### HU-04: Consulta de una Conversación

**Como:** Usuario.

**Quiero:** ver los Mensajes de una Conversación y recibir los nuevos en el momento.

**Para:** seguir el intercambio con el otro Usuario y responder sin demora.

**Criterios de aceptación:**

1. Dado que el Usuario abre una Conversación, cuando se muestra, entonces ve sus Mensajes más recientes, ordenados del más antiguo al más reciente, cada uno con el nombre de quien lo envió y su fecha y hora de envío.
2. Dado que el Usuario sube en la Conversación, cuando llega a los Mensajes más antiguos que tiene a la vista, entonces se cargan los anteriores, hasta el primer Mensaje de la Conversación.
3. Los Mensajes se conservan indefinidamente.
4. Dado que el otro participante envía un Mensaje, cuando el Usuario tiene la Conversación abierta, entonces el Mensaje aparece en ella sin recargar, en menos de 5 segundos.
5. Solo los participantes de una Conversación pueden verla; ningún otro Usuario, tampoco un Administrador, puede ver sus Mensajes.
6. Dado que la Conversación tiene Mensajes No leídos (HU-05 (3)), cuando el Usuario la abre, entonces una línea «Nuevo» aparece antes del primer Mensaje No leído, y los Mensajes No leídos se ven resaltados para distinguirlos de los ya leídos.
7. La línea «Nuevo» y el resaltado se muestran en el tono rosado de Hedwig, y se mantienen mientras la Conversación sigue abierta; desaparecen cuando el Usuario sale de ella.
8. Dado que la Conversación sigue abierta y le llegaron Mensajes que quedaron No leídos (HU-05 (4)), cuando el Usuario vuelve a verla, entonces esos Mensajes se ven resaltados como en (7), además de los que ya lo estaban. La línea «Nuevo» que ya hubiera no se mueve; si no había, aparece antes del primero de ellos.

### HU-05: Lista de Conversaciones

**Como:** Usuario.

**Quiero:** ver todas mis Conversaciones, con las que tienen Mensajes No leídos.

**Para:** saber quién me escribió y retomar cualquier Conversación.

**Criterios de aceptación:**

1. Dado que el Usuario consulta su lista, cuando se muestra, entonces ve sus Conversaciones con al menos un Mensaje (HU-01 (5)), primero la del Mensaje más reciente.
2. Cada Conversación muestra el nombre del otro participante (el propio, en la Conversación consigo mismo), un extracto y la hora del último Mensaje, y cuántos Mensajes no ha leído el Usuario.
3. Un Mensaje enviado por el otro participante queda No leído hasta que el Usuario abre la Conversación. Al abrirla, todos sus Mensajes pasan a Leídos, y el contador desaparece si no quedan Respuestas No leídas (10).
4. Los Mensajes que llegan mientras el Usuario tiene la Conversación abierta y a la vista no cuentan como No leídos. Si la pestaña de Hedwig no está a la vista, o un Hilo tapa la Conversación por completo (HU-07 (2)), los Mensajes que llegan quedan No leídos hasta que el Usuario vuelve a verla.
5. Los Mensajes del propio Usuario nunca cuentan como No leídos, tampoco en la Conversación consigo mismo.
6. Dado que llega un Mensaje nuevo, cuando el Usuario tiene la lista a la vista, entonces la lista se actualiza sin recargar: esa Conversación pasa al primer lugar y su contador aumenta.
7. Si el Usuario no tiene ninguna Conversación, se muestra «Aún no tienes Conversaciones».
8. La lista se ve tanto en la sección Mensajes directos como en Inicio, con el mismo contenido en ambas.
9. Una Respuesta (HU-06) cuenta como el último Mensaje de su Conversación: la sube al primer lugar (1), da el extracto y la hora (2) y actualiza la lista sin recargar (6).
10. Una Respuesta enviada por el otro participante queda No leída hasta que el Usuario abre su Hilo, aunque tenga la Conversación abierta. Mientras tanto, suma al contador de la Conversación.
11. Las Respuestas que llegan mientras el Usuario tiene su Hilo abierto y a la vista no cuentan como No leídas. Si la pestaña de Hedwig no está a la vista, quedan No leídas hasta que el Usuario vuelve a ver el Hilo.
12. Dado que el Usuario tiene Mensajes o Respuestas No leídos en alguna Conversación, cuando ve la navegación, entonces los enlaces «Inicio» y «Mensajes directos» muestran un punto rojo, sin número, también si está en una de esas secciones.
13. Dado que el Usuario no tiene nada No leído, cuando ve la navegación, entonces ninguno de los dos enlaces muestra el punto.
14. El punto aparece y desaparece sin recargar en cualquier pantalla de Hedwig con la sesión iniciada; ante un Mensaje o una Respuesta nuevos del otro participante, aparece en menos de 5 segundos. Si el Usuario lee lo pendiente en otra pestaña o en otro dispositivo, las demás ponen el punto al día cuando navega en ellas o cuando se envía otro Mensaje o Respuesta en sus Conversaciones.
15. Si el último Mensaje o la última Respuesta no tienen texto, el extracto (2) depende de lo que lleven: con un solo Archivo, su nombre, por ejemplo «informe.pdf»; con varios Archivos, el nombre del primero y cuántos más, por ejemplo «informe.pdf y 2 archivos más»; con una Nota de audio, «Nota de audio» con su duración, por ejemplo «Nota de audio (0:42)». Si tienen texto, el extracto es el texto, aunque también lleven Archivos.

### HU-07: Consulta de un Hilo

**Como:** Usuario.

**Quiero:** ver las Respuestas de un Hilo junto a la Conversación y enterarme de las nuevas.

**Para:** seguir el tema del Hilo sin perder de vista la Conversación.

**Criterios de aceptación:**

1. Dado que un Mensaje tiene Hilo, cuando el Usuario ve la Conversación, entonces bajo ese Mensaje ve cuántas Respuestas tiene el Hilo y la hora de la última.
2. Dado que el Usuario abre el Hilo, cuando se muestra, entonces lo ve al lado de la Conversación, que sigue a la vista; en una pantalla estrecha, como la de un móvil, donde no caben lado a lado, el Hilo ocupa toda la pantalla. Arriba está el Mensaje que lo inició y debajo sus Respuestas, de la más antigua a la más reciente, cada una con el nombre de quien la envió y su fecha y hora de envío.
3. El Usuario puede cerrar el Hilo y seguir en la Conversación.
4. Si el Hilo tiene Respuestas No leídas (HU-05 (10)), bajo el Mensaje se muestra «Sin leer», sin indicar cuántas son.
5. Dado que el Hilo tiene Respuestas No leídas, cuando el Usuario lo abre, entonces una línea «Nuevo» aparece antes de la primera Respuesta No leída, y las Respuestas No leídas se ven resaltadas, con el tono y la duración de HU-04 (6, 7).
6. Dado que el otro participante envía una Respuesta, cuando el Usuario tiene ese Hilo abierto, entonces la Respuesta aparece en él sin recargar, en menos de 5 segundos.
7. Dado que el otro participante envía una Respuesta, cuando el Usuario tiene la Conversación abierta y ese Hilo cerrado, entonces el número de Respuestas, la hora de la última y «Sin leer» se actualizan bajo el Mensaje sin recargar.
8. Solo los participantes de la Conversación pueden ver sus Hilos, igual que sus Mensajes (HU-04 (5)).
9. Dado que el Hilo sigue abierto y le llegaron Respuestas que quedaron No leídas (HU-05 (11)), cuando el Usuario vuelve a verlo, entonces esas Respuestas se marcan como los Mensajes en HU-04 (8).

### HU-09: Avisos de Mensajes nuevos

**Como:** Usuario.

**Quiero:** recibir un aviso del navegador cuando me llega un Mensaje y no estoy mirando Hedwig.

**Para:** responder a tiempo aunque esté trabajando en otra pestaña u otra aplicación.

**Criterios de aceptación:**

1. Dado que el Usuario activó los avisos (HU-08) y tiene Hedwig abierto pero ninguna pestaña de Hedwig a la vista, porque está en otra pestaña o la ventana del navegador está minimizada o tapada por completo, cuando el otro participante le envía un Mensaje, entonces recibe un aviso del navegador en menos de 5 segundos. Una pestaña de Hedwig que se ve en pantalla está a la vista aunque su ventana no tenga el foco.
2. Las Respuestas que envía el otro participante (HU-06) también generan aviso, igual que los Mensajes.
3. El aviso muestra el nombre de quien envió el Mensaje y el comienzo de su texto.
4. Dado que el Usuario recibió un aviso, cuando hace clic en él, entonces Hedwig pasa al frente con esa Conversación abierta; si el aviso es de una Respuesta, también con su Hilo abierto. Si el Administrador tiene abierto el resumen de una cuenta (`autenticacion.md` HU-02 (10)), el clic solo trae Hedwig al frente: el resumen sigue abierto y la Conversación no se abre.
5. Si alguna pestaña de Hedwig está a la vista, no se muestra aviso, aunque esté en otra Conversación o en Inicio, porque allí la lista ya se actualiza sola (HU-05 (6)).
6. Cada Conversación tiene como máximo un aviso: el de un Mensaje o una Respuesta nuevos reemplaza al anterior de la misma Conversación.
7. El Usuario recibe un solo aviso por Mensaje aunque tenga varias pestañas de Hedwig abiertas.
8. Los Mensajes del propio Usuario no generan aviso, tampoco en la Conversación consigo mismo.
9. Si el Mensaje o la Respuesta no tienen texto, el aviso muestra, en lugar del comienzo del texto (3), el mismo extracto que la lista de Conversaciones (HU-05 (15)).

### HU-12: Consulta y descarga de Archivos y Notas de audio

**Como:** Usuario.

**Quiero:** ver, escuchar y descargar los Archivos y las Notas de audio de mis Conversaciones e Hilos.

**Para:** revisar lo que me enviaron sin salir de Hedwig y guardar en mi equipo lo que necesito.

**Criterios de aceptación:**

1. Dado que un Mensaje o una Respuesta llevan Archivos, cuando el Usuario los ve en la Conversación o en el Hilo, entonces ve cada Archivo bajo el texto, si lo hay, en el orden en que se añadieron.
2. Las imágenes se ven dentro del Mensaje en tamaño reducido. Al pulsar una, se ve ampliada en pantalla.
3. Al pulsar un PDF, se abre dentro de Hedwig y el Usuario puede recorrer sus páginas.
4. Los vídeos y los archivos de audio se reproducen dentro del Mensaje.
5. Una Nota de audio se muestra con su duración y se reproduce dentro del Mensaje. Mientras suena, el Usuario puede pausarla y moverse a otro punto.
6. Los demás Archivos, y los que el navegador no sabe mostrar ni reproducir, se muestran con su nombre, su tipo y su tamaño, listos para descargar.
7. Cualquier Archivo y cualquier Nota de audio se pueden descargar. El Archivo se descarga con su nombre original (HU-10 (10)).
8. Solo los participantes de la Conversación pueden ver, reproducir o descargar sus Archivos y Notas de audio, igual que sus Mensajes (HU-04 (5)). Si otro Usuario, o alguien sin sesión iniciada, abre un Archivo o una Nota de audio desde Hedwig, no accede a su contenido. Si un participante copia la dirección directa que recibió su navegador al abrirlo y la comparte, esa dirección da acceso a quien la tenga hasta 60 minutos después de abrirlo, y luego ya no. El plazo es de 60 minutos para que un vídeo largo o una Nota de audio de 15 minutos se puedan reproducir enteros.

## Fuera de alcance

- Editar o eliminar Mensajes enviados (HU-02 (5)).
- Confirmación de lectura para el remitente.
- Buscar texto dentro de los Mensajes: solo se busca a qué Usuario escribirle (HU-01).
- Formato enriquecido en el texto de los Mensajes (HU-02 (3)).
- Eliminar o reemplazar un Archivo ya enviado (HU-10 (10)).
- Enviar un archivo de audio existente como Nota de audio: se envía como Archivo (HU-11).
- Una galería o lista de todos los Archivos de una Conversación.
- Buscar Archivos por nombre o contenido.
- Conversaciones de grupo: una Conversación es entre dos Usuarios o de un Usuario consigo mismo.
- Sonidos al recibir un Mensaje: el aviso del navegador (HU-09) basta.
- Avisos sin ninguna pestaña de Hedwig abierta: HU-09 avisa solo a quien tiene Hedwig abierto en otra pestaña o en segundo plano.
- Una opción dentro de Hedwig para desactivar los avisos: se desactivan desde el navegador (HU-08 (6)).
- Acceso de Administradores a Conversaciones ajenas (HU-04 (5)).
- Caducidad o borrado automático de Mensajes (HU-04 (3)).
- Publicar una Respuesta también en la Conversación («También enviar como mensaje directo»): una Respuesta aparece solo en su Hilo (HU-06 (4)).
- Hilos dentro de Hilos: una Respuesta no inicia otro Hilo (HU-06 (2)).

## Supuestos

- La búsqueda de Usuarios no distingue mayúsculas de minúsculas (HU-01).
- El texto exacto de los casos vacíos «No hay Usuarios que coincidan» y «Aún no tienes Conversaciones» (HU-01, HU-05).
- El texto exacto del indicador y el plazo de 5 segundos sin escribir (HU-03).
- Un texto pegado que supere los 4000 caracteres se corta en el tope (HU-02 (8)).
- El contador de caracteres se ve siempre que el campo de escritura tiene texto (HU-02 (8)).
- El plazo de 5 segundos como valor concreto de que un Mensaje llegue «al momento» (HU-04).
- Quien intenta abrir una Conversación ajena la ve como si no existiera, para no revelar que existe (HU-04).
- La longitud del extracto del último Mensaje (HU-05).
- Los Mensajes recibidos con la Conversación abierta cuentan como Leídos (HU-05).
- El Hilo muestra todas sus Respuestas de una vez, sin cargarlas por tramos como la Conversación (HU-07).
- La línea «Nuevo» se mantiene mientras el Hilo sigue abierto y desaparece al cerrarlo (HU-07 (5)).
- El texto exacto de la invitación «Activar notificaciones» (HU-08).
- El aviso de notificaciones bloqueadas aparece en el mismo momento que la invitación y se cierra igual que ella (HU-08 (5)).
- El plazo de 5 segundos del aviso es el mismo de HU-04 (4) (HU-09 (1)).
- El extracto del aviso tiene la misma longitud que el de la lista (HU-09 (3)).
- El aviso se queda hasta que el Usuario lo cierra o hace clic, o hasta que el navegador lo retira; Hedwig no lo quita al abrir la Conversación por otro camino (HU-09).
- El indicador de grabación desaparece al detener la grabación, no al enviar la Nota de audio, y su texto exacto (HU-03 (6)).
- Si se intenta añadir de una vez más Archivos de los que caben, no se añade ninguno, y el texto exacto de los avisos de máximo (HU-10 (7, 8)).
- El texto o los Archivos que había en el campo de escritura se quedan ahí, sin enviarse, al enviar una Nota de audio (HU-11 (5)).
- Salir de la Conversación o del Hilo mientras se graba, o con una Nota de audio sin enviar, la descarta (HU-11).
- El «primer» Archivo del extracto es el primero en el orden en que se añadieron, y la duración se escribe en minutos y segundos (HU-05 (15)).
- Una Nota de audio se descarga con un nombre que lleva su fecha y hora de envío, en la hora local de quien la descarga, la misma que ve junto al Mensaje (HU-12 (7)).
- El texto exacto del aviso de Archivo vacío (HU-10 (11)).
- Con un solo Archivo de más, el extracto usa el singular: «informe.pdf y 1 archivo más» (HU-05 (15)).
- Si el Usuario cierra el diálogo de permiso del navegador sin elegir, no ve ningún aviso y puede volver a intentarlo; en los navegadores que no dejan consultar el permiso, ve el aviso de micrófono bloqueado (HU-11 (8)).
- El texto exacto del aviso de micrófono que no se pudo usar (HU-11 (10)).
- En una tanda de Archivos, los vacíos y los de más de 1 GB se apartan primero, cada uno con su aviso, y el tope de 10 se aplica al resto; si el resto no cabe, no se añade ninguno (HU-10 (7, 8, 11)).
- La imagen ampliada y el PDF se cierran volviendo a la Conversación o al Hilo donde estaba el Usuario (HU-12 (2, 3)).
- Shift+Enter inserta un salto de línea en el campo de escritura (HU-02 (10)).
- Los Mensajes que llegan con la Conversación abierta y a la vista no se resaltan, porque no cuentan como No leídos (HU-04 (6), HU-05 (4)).
- El tono exacto del rosado de Hedwig se decide al construirlo (HU-04 (7)).

## Términos nuevos

| Término | Definición | HU |
|---|---|---|
| Conversación | Intercambio de Mensajes entre dos Usuarios, o de un Usuario consigo mismo. Hay una sola por pareja de Usuarios | HU-01, HU-02, HU-03, HU-04, HU-05, HU-06, HU-07 |
| Mensaje | Texto, Archivos o una Nota de audio que un Usuario envía en una Conversación | HU-01, HU-02, HU-03, HU-04, HU-05, HU-06, HU-07, HU-10, HU-11, HU-12 |
| Hilo | Las Respuestas a un Mensaje de una Conversación. Cada Mensaje tiene como máximo uno, y una Respuesta no inicia otro | HU-03, HU-05, HU-06, HU-07 |
| Respuesta | Mensaje enviado dentro de un Hilo; aparece solo en su Hilo, no entre los Mensajes de la Conversación | HU-03, HU-05, HU-06, HU-07 |
| Archivo | Archivo que un Usuario adjunta a un Mensaje o una Respuesta | HU-02, HU-05, HU-09, HU-10, HU-12 |
| Nota de audio | Audio que un Usuario graba en Hedwig y envía como Mensaje o Respuesta, sin texto ni Archivos | HU-02, HU-03, HU-05, HU-09, HU-11, HU-12 |
