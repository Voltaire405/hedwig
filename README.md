# Hedwig

Hedwig es un sistema de mensajería interna en tiempo real para los empleados de una empresa, en la línea de Slack. Reúne las conversaciones del equipo en un único espacio propio de la organización, sin depender de servicios externos.

> **Estado:** en fase inicial. El repositorio contiene por ahora el esqueleto de la aplicación; las funcionalidades descritas abajo son el alcance previsto, no lo ya implementado.

## Alcance previsto

- **Canales** públicos y privados por equipo, proyecto o tema.
- **Mensajes directos** entre dos o más empleados.
- **Tiempo real**: los mensajes nuevos aparecen al instante, sin recargar la página.
- **Hilos** para responder a un mensaje concreto sin desviar el canal.
- **Presencia**: saber quién está conectado.
- **Notificaciones** de menciones y mensajes no leídos.
- **Búsqueda** en el historial de mensajes.
- **Acceso solo para empleados**, con cuentas de la empresa.

## Stack

- **Backend:** [Laravel for Rust](https://laravel.com/rust/docs) con PostgreSQL, Redis y colas.
- **Tiempo real:** [broadcasting de eventos](https://laravel.com/rust/docs/broadcasting) del framework.
- **Frontend:** Inertia v3 + React + TypeScript + Tailwind CSS, empaquetado con Vite Plus.

## Puesta en marcha

Requisitos: Rust 1.99 o superior, Node.js 22.18+, PostgreSQL y Redis.

```bash
cp .env.example .env        # configura la base de datos y Redis
npm install
cargo run -- migrate
npm run dev                 # servidor, worker de colas y Vite a la vez
```

### Archivos en Cloudflare R2

Los Archivos y las Notas de audio se guardan en un bucket privado de R2: uno de desarrollo y otro de producción. El navegador los sube directamente al bucket con una URL firmada, así que cada bucket necesita esta política de CORS (en Cloudflare: *R2 › bucket › Settings › CORS Policy*):

```json
[
  {
    "AllowedOrigins": ["http://localhost:8000", "http://127.0.0.1:8000"],
    "AllowedMethods": ["PUT", "GET"],
    "AllowedHeaders": ["content-type"],
    "MaxAgeSeconds": 3600
  }
]
```

En producción, `AllowedOrigins` lleva solo el origen de Hedwig, `["https://hedwig.gedsys.co"]`.

- **Solo dos métodos:** `PUT` para que el navegador suba al bucket y `GET` para que lo descargue. Permitir `POST` o `DELETE` no aporta nada y deja más operaciones abiertas desde el navegador.
- **`AllowedHeaders` es obligatorio:** el navegador envía el tipo del Archivo en el `PUT` (`Content-Type: audio/webm`, por ejemplo), y sin `content-type` en la lista R2 no lo permite y el navegador cancela la subida sin que el servidor vea nada.

Para comprobar la política sin el navegador, la respuesta debe ser 204 e incluir `Access-Control-Allow-Headers: content-type`:

```bash
curl -s -o /dev/null -D - -X OPTIONS "https://<bucket>.<account-id>.r2.cloudflarestorage.com/x" \
  -H 'Origin: https://hedwig.gedsys.co' \
  -H 'Access-Control-Request-Method: PUT' \
  -H 'Access-Control-Request-Headers: content-type'
```

Si R2 responde 403 con *CORS not configured for this bucket*, la política no está guardada en ese bucket.

En `.env`, con un token de R2 de lectura y escritura sobre el bucket:

```ini
FILESYSTEM_DISK=s3
AWS_ACCESS_KEY_ID=…
AWS_SECRET_ACCESS_KEY=…
AWS_DEFAULT_REGION=auto
AWS_BUCKET=…
AWS_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com
```

## Imagen Docker de producción

El `Dockerfile` compila los assets con Node y el binario release con Rust, y deja un runtime `debian:trixie-slim` sin Node que corre como el usuario sin privilegios `hedwig`. Las etapas, el porqué de cada decisión, la publicación y cómo comprobar una imagen están en [`docs/infraestructura/imagen-docker.md`](docs/infraestructura/imagen-docker.md).

Cada release publica la imagen multi-plataforma (`linux/amd64` y `linux/arm64`) en `ghcr.io/voltaire405/hedwig` (ver [Versiones](#versiones)). Una misma imagen sirve para cualquier entorno: el servidor indica al navegador dónde está Reverb al cargar la página. Para construirla en local:

```bash
docker build -t hedwig .
```

La misma imagen ejecuta cada proceso según el comando:

| Proceso | Comando |
| --- | --- |
| Servidor web (puerto 8000) | *(ninguno)* |
| Worker de colas | `queue:work` |
| Reverb (puerto 8080) | `reverb:start` |
| Migraciones, una vez por despliegue | `migrate --force` |
| Scheduler (proceso continuo) | `schedule:work` |

Toda la configuración (`APP_KEY`, `APP_URL`, `DATABASE_URL`, `REVERB_*`, `AWS_*`…) llega por variables de entorno. `REVERB_HOST`, `REVERB_PORT` y `REVERB_SCHEME` dicen dónde publica la app a Reverb, y `VITE_REVERB_HOST`, `VITE_REVERB_PORT` y `VITE_REVERB_SCHEME` dónde conecta el navegador; detrás de un proxy son distintos. La imagen ya fija `APP_ENV=production`, `APP_DEBUG=false`, `LOG_CHANNEL=stderr` y `SERVER_HOST=0.0.0.0`. La salud se comprueba en `GET /up`.

Recomendaciones de recursos:

- **CPU**: Tokio crea un hilo por CPU disponible y respeta el límite de CPU del contenedor (cgroup v2). Con `cpus: 1` usa un hilo; `TOKIO_WORKER_THREADS` lo fija a mano.
- **Memoria**: el binario usa mimalloc. En reposo, la web, el worker y Reverb ocupan unos 20 MB cada uno; 256 MB es un límite de partida razonable que conviene ajustar con la carga real. En contenedores de 512 MB o menos, baja `SERVER_MAX_CONNECTIONS` (8192 por defecto), porque cada conexión abierta consume memoria.
- **Base de datos**: cada proceso abre hasta `DB_MAX_CONNECTIONS` conexiones (10 por defecto). Mantén réplicas × procesos × pool por debajo de `max_connections` de Postgres. El worker suele necesitar menos que la web.
- **Parada**: Docker mata el contenedor a los 10 s, y la imagen fija `SERVER_SHUTDOWN_TIMEOUT=8` para terminar antes las peticiones en curso. Si lo subes, sube también `stop_grace_period`.
- **Escala**: escala la web y los workers horizontalmente. Las sesiones, la caché y las colas viven en la base de datos o en Redis, nunca en el contenedor; los Archivos van a R2.

Las cifras medidas, el tamaño de servidor que se deduce de ellas y cómo repetir las pruebas están en [`docs/infraestructura/mediciones.md`](docs/infraestructura/mediciones.md).

### Despliegue en Coolify

`docker-compose.coolify.yaml` levanta los cinco procesos en una única Aplicación de Coolify con la imagen del release, así que el servidor no compila. Las migraciones corren antes que la web, la cola y el scheduler. Lleva `exclude_from_hc`, una clave propia de Coolify, así que `docker compose` en local la rechaza.

Los pasos en orden, las variables (`HEDWIG_VERSION` hay que crearla a mano), qué hace el plugin y qué la interfaz, cómo comprobar un despliegue y los síntomas conocidos están en [`docs/infraestructura/despliegue-coolify.md`](docs/infraestructura/despliegue-coolify.md). Para actualizar, cambia `HEDWIG_VERSION` y vuelve a desplegar.

## Versiones

Hedwig sigue el [versionado semántico](https://semver.org/lang/es/): `MAJOR.MINOR.PATCH`. Para publicar una versión:

1. Sube `version` en `Cargo.toml` (y `Cargo.lock` con `cargo check`) y haz commit en `main`.
2. Crea el release en GitHub con el tag `vMAJOR.MINOR.PATCH`, por ejemplo `gh release create v0.2.0 --generate-notes`.

El detalle del proceso está en [`docs/infraestructura/publicacion-ghcr.md`](docs/infraestructura/publicacion-ghcr.md). El workflow `Release` rechaza un tag que no coincida con la versión de `Cargo.toml`. Compila la imagen en un runner nativo por arquitectura y publica en GHCR las etiquetas `MAJOR.MINOR.PATCH`, `MAJOR.MINOR` y `latest` (y `MAJOR` a partir de la 1.0). Una pre-release como `v0.2.0-rc.1` no mueve `latest`.

## Comandos útiles

| Tarea | Comando |
| --- | --- |
| Tests | `cargo test` |
| Lint de Rust | `cargo clippy --all-targets` |
| Formato de Rust | `cargo fmt` |
| Tipos del frontend | `npm run types:check` |
| Lint/formato del frontend | `npm run check` / `npm run check:fix` |
| Compilar assets | `npm run build` |

## Licencia

Software de código abierto bajo la [licencia MIT](LICENSE.md).
