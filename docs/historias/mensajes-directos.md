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
| HU-04 | Consulta de una Conversación | Usuario | Salida |
| HU-05 | Lista de Conversaciones | Usuario | Salida |
| HU-07 | Consulta de un Hilo | Usuario | Salida |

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
2. Un Mensaje tiene entre 1 y 4000 caracteres; no se puede enviar uno vacío ni uno con solo espacios o saltos de línea.
3. Un Mensaje es solo texto: se muestra tal como se escribió, conservando sus saltos de línea.
4. Un Usuario solo puede enviar Mensajes en Conversaciones de las que es participante.
5. Un Mensaje enviado no se puede editar ni eliminar.
6. Dado que un Mensaje no se pudo enviar, cuando falla, entonces aparece marcado como No enviado, sin perder su texto, y el remitente puede reintentar el envío. El Mensaje No enviado sigue ahí, con su reintento, si el remitente va a otra Conversación y vuelve; se pierde si recarga la página o cierra Hedwig.
7. El destinatario no recibe un Mensaje que no llegó a Hedwig mientras el reintento no tenga éxito. Si llegó aunque el remitente lo vea como No enviado, el reintento no lo duplica, porque desde el navegador no se puede saber si llegó.
8. Mientras el Usuario escribe un Mensaje, ve cuántos caracteres lleva y el máximo de 4000, y no puede escribir más de 4000.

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

### HU-05: Lista de Conversaciones

**Como:** Usuario.

**Quiero:** ver todas mis Conversaciones, con las que tienen Mensajes No leídos.

**Para:** saber quién me escribió y retomar cualquier Conversación.

**Criterios de aceptación:**

1. Dado que el Usuario consulta su lista, cuando se muestra, entonces ve sus Conversaciones con al menos un Mensaje (HU-01 (5)), primero la del Mensaje más reciente.
2. Cada Conversación muestra el nombre del otro participante (el propio, en la Conversación consigo mismo), un extracto y la hora del último Mensaje, y cuántos Mensajes no ha leído el Usuario.
3. Un Mensaje enviado por el otro participante queda No leído hasta que el Usuario abre la Conversación. Al abrirla, todos sus Mensajes pasan a Leídos, y el contador desaparece si no quedan Respuestas No leídas (10).
4. Los Mensajes que llegan mientras el Usuario tiene la Conversación abierta no cuentan como No leídos. Si un Hilo la tapa por completo (HU-07 (2)), los Mensajes que llegan quedan No leídos hasta que el Usuario cierra el Hilo y vuelve a verla.
5. Los Mensajes del propio Usuario nunca cuentan como No leídos, tampoco en la Conversación consigo mismo.
6. Dado que llega un Mensaje nuevo, cuando el Usuario tiene la lista a la vista, entonces la lista se actualiza sin recargar: esa Conversación pasa al primer lugar y su contador aumenta.
7. Si el Usuario no tiene ninguna Conversación, se muestra «Aún no tienes Conversaciones».
8. La lista se ve tanto en la sección Mensajes directos como en Inicio, con el mismo contenido en ambas.
9. Una Respuesta (HU-06) cuenta como el último Mensaje de su Conversación: la sube al primer lugar (1), da el extracto y la hora (2) y actualiza la lista sin recargar (6).
10. Una Respuesta enviada por el otro participante queda No leída hasta que el Usuario abre su Hilo, aunque tenga la Conversación abierta. Mientras tanto, suma al contador de la Conversación.
11. Las Respuestas que llegan mientras el Usuario tiene su Hilo abierto no cuentan como No leídas.

### HU-07: Consulta de un Hilo

**Como:** Usuario.

**Quiero:** ver las Respuestas de un Hilo junto a la Conversación y enterarme de las nuevas.

**Para:** seguir el tema del Hilo sin perder de vista la Conversación.

**Criterios de aceptación:**

1. Dado que un Mensaje tiene Hilo, cuando el Usuario ve la Conversación, entonces bajo ese Mensaje ve cuántas Respuestas tiene el Hilo y la hora de la última.
2. Dado que el Usuario abre el Hilo, cuando se muestra, entonces lo ve al lado de la Conversación, que sigue a la vista; en una pantalla estrecha, como la de un móvil, donde no caben lado a lado, el Hilo ocupa toda la pantalla. Arriba está el Mensaje que lo inició y debajo sus Respuestas, de la más antigua a la más reciente, cada una con el nombre de quien la envió y su fecha y hora de envío.
3. El Usuario puede cerrar el Hilo y seguir en la Conversación.
4. Si el Hilo tiene Respuestas No leídas (HU-05 (10)), bajo el Mensaje se muestra «Sin leer», sin indicar cuántas son.
5. Dado que el Hilo tiene Respuestas No leídas, cuando el Usuario lo abre, entonces una línea «Nuevo» aparece antes de la primera Respuesta No leída.
6. Dado que el otro participante envía una Respuesta, cuando el Usuario tiene ese Hilo abierto, entonces la Respuesta aparece en él sin recargar, en menos de 5 segundos.
7. Dado que el otro participante envía una Respuesta, cuando el Usuario tiene la Conversación abierta y ese Hilo cerrado, entonces el número de Respuestas, la hora de la última y «Sin leer» se actualizan bajo el Mensaje sin recargar.
8. Solo los participantes de la Conversación pueden ver sus Hilos, igual que sus Mensajes (HU-04 (5)).

## Fuera de alcance

- Editar o eliminar Mensajes enviados (HU-02 (5)).
- Confirmación de lectura para el remitente.
- Buscar texto dentro de los Mensajes: solo se busca a qué Usuario escribirle (HU-01).
- Mensajes que no sean texto: adjuntos, imágenes, formato enriquecido.
- Conversaciones de grupo: una Conversación es entre dos Usuarios o de un Usuario consigo mismo.
- Avisos fuera de Hedwig (notificaciones del navegador, sonidos): basta con que el Mensaje llegue sin recargar a quien tiene Hedwig abierto.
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

## Términos nuevos

| Término | Definición | HU |
|---|---|---|
| Conversación | Intercambio de Mensajes entre dos Usuarios, o de un Usuario consigo mismo. Hay una sola por pareja de Usuarios | HU-01, HU-02, HU-03, HU-04, HU-05, HU-06, HU-07 |
| Mensaje | Texto que un Usuario envía en una Conversación | HU-01, HU-02, HU-03, HU-04, HU-05, HU-06, HU-07 |
| Hilo | Las Respuestas a un Mensaje de una Conversación. Cada Mensaje tiene como máximo uno, y una Respuesta no inicia otro | HU-03, HU-05, HU-06, HU-07 |
| Respuesta | Mensaje enviado dentro de un Hilo; aparece solo en su Hilo, no entre los Mensajes de la Conversación | HU-03, HU-05, HU-06, HU-07 |
