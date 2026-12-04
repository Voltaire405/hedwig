# El Archivo enviado se copia a una clave que el navegador no conoce

La dirección de subida firmada vale 30 minutos, así que si el Archivo se quedara en su clave pendiente, el navegador podría reemplazarlo después de enviado, y HU-10 (10) lo prohíbe. Al enviar, Hedwig copia cada Archivo dentro de R2 a una clave nueva y aleatoria por Conversación, y borra el pendiente cuando el Mensaje ya está guardado. R2 no renombra objetos, así que la copia es la única forma de cambiar la clave, y se hace en el propio bucket, sin que los bytes pasen por el servidor.

La copia de un Mensaje puede sumar 10 GB, así que va antes de la transacción, en una tarea propia que termina aunque se corte la petición. La transacción solo vuelve a comprobar los Archivos con bloqueo, crea el Mensaje y les asigna la clave final. Si falla o pierde la carrera contra un reintento simultáneo, la tarea borra sus copias y los pendientes siguen intactos para el siguiente reintento.

## Considered Options

- **Dejar el Archivo en su clave pendiente:** no hay copia, pero la dirección de subida sigue sirviendo para reemplazarlo hasta que caduque. Acortarla no basta con Archivos de 1 GB, que tardan minutos en subir.
- **Clave final derivada de la pendiente:** dos reintentos simultáneos copian al mismo objeto, y el que pierde la carrera ya no puede borrar su copia sin borrar la del ganador.
- **Copiar dentro de la transacción:** simplifica deshacer, pero retiene una conexión y los bloqueos mientras R2 copia hasta 10 GB.

## Consequences

- El envío de Mensajes y Respuestas tiene un límite de 10 minutos en lugar de 30 segundos: R2 tarda hasta 35 s en copiar 1 GB.
- Un reinicio del servidor a mitad de una copia deja objetos en `attachments/` que ninguna fila nombra, y la limpieza de pendientes no los ve.
