---
title: Mediciones de capacidad
description: Consumo y rendimiento medidos de la imagen de producción de Hedwig, y el dimensionado del servidor que se deduce de ellos. Consultar antes de elegir o ampliar el servidor, o al cambiar los límites de `docker-compose.coolify.yaml`.
---

# Mediciones de capacidad

Medido el 2026-12-04 con la imagen Docker de producción construida sobre el commit `74e2751`, en un Mac arm64 de 18 núcleos con Docker 29.8.2. Cada contenedor llevaba el límite de CPU y memoria de `docker-compose.coolify.yaml`, salvo cuando se indica otro. Son cifras de una sola máquina: un núcleo de un VPS rinde menos que uno de este Mac, así que los mismos números en el servidor real serán menores.

Las pruebas de carga usan [`carga.mjs`](carga.mjs) contra el stack de Compose con los datos del seeder `messaging`.

## Resultados

### Ejecución

| Medición | Límite del contenedor | Resultado |
| --- | --- | --- |
| Memoria en reposo: web, cola, Reverb, scheduler | 256 MB (scheduler 128 MB) | 16–20 MiB cada uno |
| Página `/register` (consulta Postgres), 50 conexiones | web 1 CPU | 802 peticiones/s, p50 50 ms, p99 201 ms, 0 errores |
| Página `/register`, 200 conexiones | web 1 CPU | 862 peticiones/s, p50 211 ms, p99 620 ms, 0 errores |
| Memoria pico de la web durante esa carga | 256 MB | 75 MiB |
| Envío de Mensajes (`POST /conversations/{id}/messages`), 10 emisores, 20 s | web 1 CPU, Postgres sin límite | 803 Mensajes/s, p50 9 ms, p99 45 ms, 0 errores |
| El mismo envío | web 1 CPU, Postgres 0,5 CPU | 664 Mensajes/s, p50 9 ms, p99 72 ms, 0 errores |
| Cola procesando los 16.061 envíos anteriores | cola 0,5 CPU | sin pendientes ni fallidos menos de 20 s después de acabar el envío |
| WebSockets abiertos en Reverb (sin suscribirse a canales) | 256 MB | 1.000 → 24 MiB; 5.000 → 73 MiB; 10.000 → 144 MiB (unos 13 KB por conexión) |
| Hilos de Tokio según el límite de CPU | 1 / 2 CPU / sin límite / `TOKIO_WORKER_THREADS=3` | 1 / 2 / 18 / 3 |

El envío de Mensajes recorre el camino completo: valida, autoriza, guarda en Postgres, encola y la cola emite por Reverb. Los 16.061 Mensajes quedaron guardados.

### Build

| Medición | Resultado |
| --- | --- |
| `cargo build --release` en un contenedor `rust:1.99-slim-trixie` con 2 CPU | 4 min 10 s, pico de 3,6 GB de RAM |
| Imagen final con runtime `debian:trixie-slim` | 242 MB, de los que 45 MB son el binario y 0,6 MB los assets |
| Disco del build | imagen de Rust 1,1 GB, caché de compilación 1,6 GB, registro de crates 0,4 GB, caché de npm 0,13 GB |

## Dimensionado que se deduce

| Escenario | Servidor |
| --- | --- |
| Coolify compila la imagen en el propio servidor | 2 vCPU, 8 GB de RAM, 40 GB de SSD (o 4 GB de RAM más 4 GB de swap, con el servidor lento en cada deploy) |
| La imagen se compila en CI y Coolify solo la descarga | 2 vCPU, 4 GB de RAM, 30–40 GB de SSD |

En el build se suman los 3,6 GB de pico, Coolify (que pide un mínimo de 2 GB), Postgres y los procesos de Hedwig.

**Usuarios simultáneos (estimación).** Con 664 Mensajes/s por CPU de web y un perfil supuesto de 8 peticiones por minuto por usuario activo en hora punta, una CPU se satura con unos 5.000 usuarios activos. Si se deja la CPU al 50% para picos y se asume que una vCPU de VPS rinde entre 1,5 y 2 veces menos que un núcleo de este Mac, quedan unos **1.000–1.500 usuarios escribiendo a la vez**. Los conectados sin escribir solo cuestan su WebSocket: con el límite de 256 MB, Reverb admite unas 15.000 conexiones.

El perfil de uso y el factor de la vCPU son supuestos. Para sustituirlos por datos, repite el envío en un entorno de staging con el mismo tamaño de servidor.

## Lo que no se midió

- Conversaciones con más de dos participantes: el coste de emitir cada Mensaje crecerá con ellas.
- Memoria de Reverb con canales privados y de presencia suscritos.
- Postgres con un historial grande: necesitará más RAM para caché y más disco.
- Lo que consume Coolify en el servidor.

## Cómo repetirlas

1. Levanta un stack de staging, nunca el de producción (el seeder crea usuarios de prueba), con el mismo `APP_URL` que usarás en la prueba. En producción, la app responde 400 a cualquier otro `Host`, y una prueba con otro host solo mide esos 400.
2. Siembra los datos con `/app/hedwig db:seed messaging --force` en la Terminal de Coolify del servicio `web`, o con `docker compose run --rm web db:seed messaging --force`. Con `APP_ENV=production`, el seeder pide confirmación sin `--force`.
3. Envío de Mensajes durante 20 s, con el id de la Conversación y el número de emisores:

   ```bash
   APP_URL=https://hedwig.ejemplo.com node docs/infraestructura/carga.mjs send 1 10
   ```

4. WebSockets abiertos durante 20 s, mientras miras `docker stats` del contenedor de Reverb:

   ```bash
   REVERB_URL=wss://ws.hedwig.ejemplo.com REVERB_APP_KEY=… node docs/infraestructura/carga.mjs sockets 5000
   ```

5. Páginas, con `ab` y la cabecera `Host` que corresponde a `APP_URL`:

   ```bash
   ab -n 10000 -c 50 -H 'Host: hedwig.ejemplo.com' http://<ip>:8000/register
   ```

`/register` solo responde 200 mientras no hay ningún usuario; con usuarios, redirige al login.
