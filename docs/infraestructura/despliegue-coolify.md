---
title: Despliegue en Coolify
description: Pasos en orden para desplegar Hedwig en Coolify, qué se hace con el plugin y qué en la interfaz, cómo comprobar el despliegue y qué significa cada síntoma conocido. Consultar antes de un despliegue nuevo, al cambiar `docker-compose.coolify.yaml` o cuando producción falle.
---

# Despliegue en Coolify

Hedwig corre en Coolify como una Aplicación con el build pack Docker Compose, que lee `docker-compose.coolify.yaml` del repositorio y descarga la imagen del release de GHCR. Cómo se construye y publica esa imagen está en [`imagen-docker.md`](imagen-docker.md) y [`publicacion-ghcr.md`](publicacion-ghcr.md).

El primer despliegue (v0.1.0, 2026-12-04) quedó así:

| | |
| --- | --- |
| Instancia | `coolify.gedsys.dev` (Coolify 4.7.10) |
| Proyecto › entorno | Hedwig › `production` |
| Servidor | `x-automation-server` |
| Aplicación | `hedwig` (`vtkj9auc5k1rotm6cnml6yj4`) |
| Base de datos | Postgres 18 (`postgres:18-alpine`, `rwu9vdr0fygin8xswtnk88nm`), sin acceso público |
| Dominios | `https://hedwig.gedsys.co` (`web`) y `https://wshedwig.gedsys.co` (`reverb`), con proxy de Cloudflare |
| Archivos | bucket de producción en Cloudflare R2 |

## Checklist en orden

El orden importa: Coolify no deja asignar dominios hasta que carga los servicios del compose, y la app no arranca sin la base de datos.

1. **Base de datos.** Crea Postgres 18 en el mismo proyecto, entorno y servidor que la Aplicación, sin acceso público, y arráncala.
2. **Aplicación.** Créala desde `github.com/Voltaire405/hedwig`, rama `main`, build pack *Docker Compose* y `/docker-compose.coolify.yaml`. No la despliegues todavía.
3. **Red.** Activa *Connect to Predefined Network* en la Aplicación, para que alcance la base de datos.
4. **Servicios del compose.** Pulsa *Reload Compose File* hasta que la Aplicación muestre los servicios `migrate`, `web`, `queue`, `reverb` y `scheduler`.
5. **Dominios.** Asigna a `web` el dominio de la app con el puerto 8000 y a `reverb` el de WebSockets con el 8080, como `https://hedwig.gedsys.co:8000` y `https://wshedwig.gedsys.co:8080`. Crea los DNS hacia el Traefik del servidor; Traefik obtiene el certificado de Let's Encrypt aunque Cloudflare haga de proxy.
6. **Variables.** Rellénalas y vuelve a comprobarlas justo antes de desplegar (ver [Variables](#variables)).
7. **R2.** Configura el CORS del bucket de producción con el origen de la app. La política y cómo comprobarla están en el README, en "Archivos en Cloudflare R2".
8. **Despliegue.** Despliega y sigue [Comprobar un despliegue](#comprobar-un-despliegue).

## Variables

Coolify crea en la Aplicación casi todas las variables que usa el compose, vacías o con su valor por defecto, pero **no creó `HEDWIG_VERSION`**: hay que añadirla a mano.

| Variable | Valor | Quién la pone |
| --- | --- | --- |
| `HEDWIG_VERSION` | versión a desplegar, como `0.1.0` | plugin o interfaz |
| `APP_KEY` | `base64:` y 32 bytes aleatorios; `cargo run -- key:generate --show` | plugin o interfaz |
| `APP_URL` | `https://hedwig.gedsys.co` | plugin o interfaz |
| `DATABASE_URL` | *Postgres URL (internal)* de la base de datos | interfaz: el plugin la enmascara y no puede copiarla |
| `REVERB_APP_ID`, `REVERB_APP_KEY`, `REVERB_APP_SECRET` | identificador y dos valores aleatorios | plugin o interfaz |
| `VITE_REVERB_HOST` | dominio de `reverb`, sin esquema: `wshedwig.gedsys.co` | plugin o interfaz |
| `VITE_REVERB_PORT`, `VITE_REVERB_SCHEME` | `443` y `https` | plugin o interfaz |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_BUCKET`, `AWS_ENDPOINT` | token y bucket de R2 de producción | interfaz |
| `MAIL_MAILER`, `MAIL_FROM_ADDRESS`, `RESEND_API_KEY` | opcionales: sin ellas el correo va al log | interfaz |

Las variables de preview pueden quedar vacías: solo cuentan las de producción.

Comprueba las variables justo antes de cada despliegue. En el primero, `APP_URL` y las tres `VITE_REVERB_*` quedaron vacías después de guardarlas, probablemente al recargar el compose.

## Qué hace el plugin y qué la interfaz

El plugin de Coolify para Claude Code necesita un token de la API con alcance **All resources** y los permisos `write`, `deploy` y `read:sensitive`. Con un alcance limitado a proyectos, el plugin no puede crear nada aunque el token sea `root`, porque siempre consulta `/servers`, y ese endpoint queda fuera de los tokens limitados.

| Con el plugin | Solo en la interfaz |
| --- | --- |
| crear la Aplicación | crear la base de datos |
| poner y revisar variables | leer y copiar la URL interna de la base de datos |
| asignar dominios, una vez cargados los servicios | activar *Connect to Predefined Network*: la API acepta el cambio, pero al releerlo sigue vacío |
| desplegar, arrancar y reiniciar | recargar el compose |
| leer los logs de `web` y `reverb` | ver `queue`, `scheduler` y `migrate`: el plugin solo muestra `web` y `reverb` |

Para lo que no cubre ninguno de los dos, entra al servidor con `ssh root@x-automation-server`.

## Comprobar un despliegue

1. **Contenedores.** Deben salir cuatro `Up` y `migrate` con `Exited (0)`:

   ```bash
   docker ps -a --filter name=vtkj9auc5k1rotm6cnml6yj4 --format '{{.Names}}\t{{.Status}}'
   ```

   Los nombres siguen el patrón `<servicio>-<uuid de la Aplicación>-<fecha del despliegue>`.
2. **Migraciones.** El log de `migrate` debe acabar en `… migrations ran.` o `No pending migrations found.`
3. **Web.** `https://hedwig.gedsys.co/up` debe dar 200, y `/login` debe redirigir a una URL `https://`.
4. **Reverb.** Una petición de upgrade a WebSocket contra `https://wshedwig.gedsys.co/app/<key>?protocol=7` debe dar 101.
5. **Cola.** El log de `queue` registra cada `events::MessageSent`. Sin jobs pendientes ni fallidos:

   ```bash
   docker exec <contenedor de postgres> psql -U postgres -d postgres -tAc \
     "select (select count(*) from jobs), (select count(*) from failed_jobs)"
   ```

6. **Scheduler.** Su log muestra `Running scheduled tasks every minute` y, cada hora, `purge_stale_attachments` e `inspire`.
7. **De punta a punta.** Abre la misma Conversación con dos usuarios y envía un mensaje y una nota de audio: deben llegar al otro sin recargar.

## Health checks

La pestaña *Healthcheck* de la Aplicación no aplica a las aplicaciones Docker Compose: Coolify usa los health checks del compose.

- **`web`:** comprueba `/up` con `curl`.
- **`reverb`:** comprueba su puerto 8080.
- **`queue`, `scheduler` y `migrate`:** llevan `exclude_from_hc: true`, porque no escuchan HTTP y la app no trae un comando para comprobarlos. Si su proceso muere, Docker lo reinicia (`restart: unless-stopped`). Sin esa clave, Coolify marca la Aplicación como `running:unknown` aunque todo funcione.

## Síntomas conocidos

| Síntoma | Causa | Arreglo |
| --- | --- | --- |
| Todas las páginas dan 400 y `/up` da 200 | `APP_URL` vacía o con otro host: en producción la app solo acepta el host de `APP_URL` | pon `APP_URL` y redespliega |
| Las notas de audio y los Archivos no se envían, sin errores en los logs | CORS de R2 sin el origen de la app o sin `AllowedHeaders: content-type`; el navegador cancela la subida antes de llegar al servidor | corrige la política del bucket (README, "Archivos en Cloudflare R2") |
| Los mensajes solo aparecen al recargar | `queue` parada, o `VITE_REVERB_*` vacías o erróneas | revisa el contenedor `queue` y la configuración `<script id="reverb">` de la página |
| Coolify avisa *Unrecognized internal port* al asignar un dominio | el servicio no declara el puerto en `expose` | el compose ya los declara; si el aviso vuelve, se puede aceptar igualmente |
| La Aplicación sale `running:unknown` | un servicio sin health check que no lleva `exclude_from_hc` | añade `exclude_from_hc: true` a ese servicio |
| El plugin responde *limited to selected projects… cannot use this endpoint* | token con alcance limitado | token con alcance *All resources* |

## Actualizar a otra versión

1. Publica el release (ver [`publicacion-ghcr.md`](publicacion-ghcr.md)).
2. Cambia `HEDWIG_VERSION` a la versión nueva.
3. Redespliega y repite [Comprobar un despliegue](#comprobar-un-despliegue).

En Claude Code, `/coolify-deployment <versión>` hace los pasos 2 y 3 y la comprobación.

Cada despliegue recrea los contenedores, así que habrá unos segundos sin servicio. Las migraciones corren antes de que arranquen la web, la cola y el scheduler.
