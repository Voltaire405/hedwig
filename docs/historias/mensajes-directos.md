# Historias de usuario: Mensajes directos

**Intención:** Los Usuarios de Hedwig, Empleados y Administradores, necesitan escribirse de forma privada, uno a uno, y que cada Mensaje le llegue al otro al momento, sin recargar. Si no se construye, Hedwig no sirve para comunicarse: hoy solo permite entrar y crear cuentas.

**Responsable:** Jose Marin

**Origen:** Requerimiento

## Mapa

| ID | Historia | Rol | Grupo |
|---|---|---|---|
| HU-01 | Inicio de Conversaciones | Usuario | Proceso |
| HU-02 | Envío de Mensajes | Usuario | Proceso |
| HU-03 | Indicador «está escribiendo» | Usuario | Proceso |
| HU-04 | Consulta de una Conversación | Usuario | Salida |
| HU-05 | Lista de Conversaciones | Usuario | Salida |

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
6. Dado que un Mensaje no se pudo enviar, cuando falla, entonces aparece marcado como no enviado, sin perder su texto, y el remitente puede reintentar el envío.
7. El destinatario no recibe un Mensaje marcado como no enviado mientras el reintento no tenga éxito.

### HU-03: Indicador «está escribiendo»

**Como:** Usuario.

**Quiero:** ver cuándo el otro participante de la Conversación está escribiendo.

**Para:** saber que viene una respuesta y esperarla en lugar de escribir a la vez.

**Criterios de aceptación:**

1. Dado que el otro participante está escribiendo en la Conversación, cuando el Usuario la tiene abierta, entonces ve «<nombre> está escribiendo…» sin recargar.
2. El indicador desaparece cuando el otro participante envía el Mensaje, vacía el campo de escritura o deja de escribir durante 5 segundos.
3. El indicador solo se muestra en esa Conversación; lo ve únicamente el otro participante.
4. En una Conversación consigo mismo no se muestra el indicador.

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

**Quiero:** ver todas mis Conversaciones, con las que tienen Mensajes sin leer.

**Para:** saber quién me escribió y retomar cualquier Conversación.

**Criterios de aceptación:**

1. Dado que el Usuario consulta su lista, cuando se muestra, entonces ve sus Conversaciones con al menos un Mensaje (HU-01 (5)), primero la del Mensaje más reciente.
2. Cada Conversación muestra el nombre del otro participante (el propio, en la Conversación consigo mismo), un extracto y la hora del último Mensaje, y cuántos Mensajes no ha leído el Usuario.
3. Un Mensaje enviado por el otro participante queda no leído hasta que el Usuario abre la Conversación; al abrirla, todos pasan a leídos y el contador desaparece.
4. Los Mensajes que llegan mientras el Usuario tiene la Conversación abierta no cuentan como no leídos.
5. Los Mensajes del propio Usuario nunca cuentan como no leídos, tampoco en la Conversación consigo mismo.
6. Dado que llega un Mensaje nuevo, cuando el Usuario tiene la lista a la vista, entonces la lista se actualiza sin recargar: esa Conversación pasa al primer lugar y su contador aumenta.
7. Si el Usuario no tiene ninguna Conversación, se muestra «Aún no tienes Conversaciones».
8. La lista se ve tanto en la sección Mensajes directos como en Inicio, con el mismo contenido en ambas.

## Fuera de alcance

- Editar o eliminar Mensajes enviados (HU-02 (5)).
- Confirmación de lectura para el remitente.
- Buscar texto dentro de los Mensajes: solo se busca a qué Usuario escribirle (HU-01).
- Mensajes que no sean texto: adjuntos, imágenes, formato enriquecido.
- Conversaciones de grupo: una Conversación es entre dos Usuarios o de un Usuario consigo mismo.
- Avisos fuera de Hedwig (notificaciones del navegador, sonidos): basta con que el Mensaje llegue sin recargar a quien tiene Hedwig abierto.
- Acceso de Administradores a Conversaciones ajenas (HU-04 (5)).
- Caducidad o borrado automático de Mensajes (HU-04 (3)).

## Supuestos

- La búsqueda de Usuarios no distingue mayúsculas de minúsculas (HU-01).
- El texto exacto de los casos vacíos «No hay Usuarios que coincidan» y «Aún no tienes Conversaciones» (HU-01, HU-05).
- El texto exacto del indicador y el plazo de 5 segundos sin escribir (HU-03).
- El plazo de 5 segundos como valor concreto de que un Mensaje llegue «al momento» (HU-04).
- Quien intenta abrir una Conversación ajena la ve como si no existiera, para no revelar que existe (HU-04).
- La longitud del extracto del último Mensaje (HU-05).
- Los Mensajes recibidos con la Conversación abierta cuentan como leídos (HU-05).

## Términos nuevos

| Término | Definición | HU |
|---|---|---|
| Conversación | Intercambio de Mensajes entre dos Usuarios, o de un Usuario consigo mismo. Hay una sola por pareja de Usuarios | HU-01, HU-02, HU-03, HU-04, HU-05 |
| Mensaje | Texto que un Usuario envía en una Conversación | HU-02, HU-04, HU-05 |
