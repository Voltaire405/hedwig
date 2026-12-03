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

En producción, `AllowedOrigins` lleva el origen de Hedwig. `content-type` hace falta porque el navegador envía el tipo del Archivo en el `PUT`.

En `.env`, con un token de R2 de lectura y escritura sobre el bucket:

```ini
FILESYSTEM_DISK=s3
AWS_ACCESS_KEY_ID=…
AWS_SECRET_ACCESS_KEY=…
AWS_DEFAULT_REGION=auto
AWS_BUCKET=…
AWS_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com
```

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
