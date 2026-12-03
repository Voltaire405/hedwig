# Archivos en R2 con subida directa y URL firmada

Los Archivos y las Notas de audio, de hasta 1 GB, se guardan en un bucket privado de Cloudflare R2. El navegador los sube directamente con una URL firmada que genera Hedwig, sin que los bytes pasen por el servidor. Por eso Hedwig comprueba en R2, al crear el Mensaje, que cada objeto existe y que su tamaño coincide, en lugar de fiarse de lo que declara el navegador.

Ver o descargar pasa por un handler que autoriza al participante y redirige a una URL firmada válida 60 minutos. Quien copie esa dirección puede abrir el Archivo hasta que caduque (HU-12 (8)). Se aceptó ese plazo para que un vídeo largo o una Nota de audio de 15 minutos se reproduzcan enteros.

## Considered Options

- **Un POST multipart por Mensaje:** hasta 10 GB por petición, que se repite entera si falla.
- **Subir y servir a través de Hedwig:** control total del acceso, pero todo el tráfico de vídeo pasa por el servidor.

## Consequences

- El bucket necesita CORS para los orígenes de Hedwig.
- Los Archivos subidos y nunca enviados quedan pendientes, y una tarea programada los borra a las 24 horas.
