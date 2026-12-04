---
title: Construcción de la imagen Docker
description: Cómo se construye y publica la imagen de producción de Hedwig, por qué cada etapa es como es y cómo comprobar una imagen nueva. Consultar antes de cambiar el `Dockerfile`, el `.dockerignore`, el perfil release de `Cargo.toml` o el workflow `Release`, o cuando un build o un release falle.
---

# Construcción de la imagen Docker

Hedwig se distribuye como una sola imagen que ejecuta todos sus procesos: la web, la cola, Reverb, el scheduler y las migraciones. La publica el workflow `Release` en `ghcr.io/voltaire405/hedwig` para `linux/amd64` y `linux/arm64`. Cómo desplegarla está en el README; este documento cubre cómo se construye.

## Etapas del `Dockerfile`

| Etapa | Base | Qué hace | Qué pasa a la imagen final |
| --- | --- | --- | --- |
| `assets` | `node:24-trixie-slim` | `npm ci` y `npm run build` | `public/build/` |
| `server` | `rust:1.99-slim-trixie` | `cargo build --release --locked --bin hedwig` | el binario `hedwig` |
| final | `debian:trixie-slim` | instala `ca-certificates` y `curl`, crea el usuario `hedwig` | binario, `public/`, `resources/views/` y `storage/` |

Las decisiones que no se ven en el código:

- **Mismo Debian en las tres etapas (trixie).** El binario enlaza contra la glibc de la etapa `server`. Un runtime con una Debian anterior no lo podría ejecutar.
- **Node solo en la etapa `assets`.** El SSR de Inertia está apagado (`INERTIA_SSR=false`), así que el runtime no necesita Node. Activar el SSR obliga a añadir Node al runtime y un proceso más.
- **`npm ci` sin `--omit=dev`.** `vite-plus`, que compila los assets, es una dependencia de desarrollo. `package-lock.json` ya incluye los binarios nativos `linux-*-gnu` para las dos arquitecturas.
- **`database/` entra en la etapa `server`.** Las migraciones se compilan dentro del binario (`build.rs` vigila `database/migrations` y `database/schema`), así que la imagen no necesita la carpeta.
- **`CARGO_BUILD_BUILD_DIR=/app/target`.** `.cargo/config.toml` manda los intermedios a una caché por usuario. Sin esta variable, el cache mount de `target/` no guardaría nada entre builds.
- **Cache mounts de BuildKit** para el registro de crates, `target/` y la caché de npm. Aceleran los builds locales, pero no persisten en los runners de GitHub.
- **Runtime `debian:trixie-slim` con `curl`, no distroless.** Coolify hace los health checks con `curl` dentro del contenedor, y ejecuta los comandos de deploy, las tareas programadas y su Terminal con `sh`. Distroless no trae ninguno de los dos.
- **`ca-certificates`.** La app usa rustls sin OpenSSL, pero necesita las raíces del sistema para hablar por TLS con R2, Resend o Sentry.
- **Usuario `hedwig` (uid 10001)** sin shell de login. Solo `storage/` es escribible.
- **`SERVER_SHUTDOWN_TIMEOUT=8`.** Docker mata el contenedor a los 10 s y el framework espera 20 s por defecto. Con 8 s, las peticiones en curso terminan antes del kill.
- **`ENTRYPOINT ["/app/hedwig"]` sin `CMD`.** El comando elige el proceso: ninguno para la web, o `queue:work`, `reverb:start`, `schedule:work` o `migrate --force`.

### Lo que la imagen no lleva

La configuración llega entera por variables de entorno al arrancar, nada se fija al compilar. Eso incluye la dirección de Reverb para el navegador: el servidor la escribe en la página (`VITE_REVERB_HOST`, `VITE_REVERB_PORT`, `VITE_REVERB_SCHEME` y `REVERB_APP_KEY`), así que la misma imagen sirve para staging y producción.

`.dockerignore` deja fuera, entre otros:

- `.env` y `.cargo/config.local.toml`, para que ningún secreto local entre en la imagen.
- `public/hot`: si entrara, la app pediría los assets al servidor de desarrollo de Vite.
- `public/build` y `bootstrap/ssr`, que se generan dentro del build.
- `target`, `node_modules`, `tests`, `docs`, `.git` y `.claude`, que no hacen falta para construir.

## Perfil release

`Cargo.toml` compila el release con `lto = "thin"`, `codegen-units = 1` y `strip = true`. Los panics siguen en `unwind` porque el framework captura el panic de un handler y responde 500 en vez de caer; con `panic = "abort"` el proceso entero moriría.

## Construir en local

```bash
docker build -t hedwig:local .
```

En un Mac arm64 de 18 núcleos tarda unos 2 min 40 s con las cachés vacías. Limitado a 2 CPU, el build de Rust llega a 3,6 GB de RAM y tarda unos 4 min. `docker build --check .` revisa el `Dockerfile` sin construir.

## Publicación

Cada release publica la imagen multi-plataforma en GHCR. El versionado, el workflow `Release` y cómo comprobar una publicación están en [`publicacion-ghcr.md`](publicacion-ghcr.md).

## Comprobar una imagen

1. **Plataformas y etiquetas:**

   ```bash
   docker buildx imagetools inspect ghcr.io/voltaire405/hedwig:0.1.0
   ```

2. **Arranque en cada arquitectura.** Debe dar `/up` 200 y usuario `hedwig`:

   ```bash
   docker run -d --rm --name hsmoke --platform linux/amd64 -p 18100:8000 \
     -e APP_KEY=base64:… ghcr.io/voltaire405/hedwig:0.1.0
   curl -s -o /dev/null -w '%{http_code}\n' localhost:18100/up
   docker exec hsmoke id -un
   ```

3. **Stack completo con Postgres.** Levanta `migrate`, `web`, `queue` y `reverb` con la imagen y comprueba:
   - que `migrate --force` termina con 0;
   - que la página trae `<script id="reverb">` con la dirección configurada;
   - que un mensaje enviado por un usuario aparece sin recargar en la Conversación abierta del otro.
4. **Parada limpia.** `docker stop` debe terminar en menos de 10 s con código 0.

## Trampas conocidas

- **Host distinto de `APP_URL`.** Con `APP_ENV=production`, la app responde 400 a cualquier `Host` que no sea el de `APP_URL`. Una prueba con `curl http://127.0.0.1:…` mide esos 400; envía la cabecera `Host` correcta. `/up` no está sujeto a esta comprobación.
- **Comandos que piden confirmación.** En producción, `migrate` y `db:seed` piden confirmación y se cancelan sin terminal; pásales `--force`.
- **`exclude_from_hc` en local.** `docker-compose.coolify.yaml` lleva esta clave propia de Coolify, y `docker compose` en local la rechaza. Para probarlo en local, usa una copia sin esa línea.
- **Tests del frontend en CI.** `laravel-vite-plugin` se niega a arrancar en CI, y vitest lo carga. El paso de tests de `ci.yml` fija `LARAVEL_BYPASS_ENV_CHECK=1` para evitarlo.

## Actualizar las bases

- **Rust:** la versión de `rust:<versión>-slim-trixie` debe cumplir el `rust-version` de `Cargo.toml`.
- **Node:** se mantiene en la misma versión mayor que el CI (`node-version` en `ci.yml`).
- **Debian:** si cambias de versión de Debian, cámbiala en las tres etapas a la vez.

Antes de fijar un tag, comprueba que existe con `docker manifest inspect <imagen>:<tag>`.
