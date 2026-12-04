---
name: coolify-deployment
description: Despliega una versión publicada de Hedwig en la Aplicación de producción de Coolify y comprueba que quedó sana. Uso - /coolify-deployment [versión]; sin versión, la del último release.
disable-model-invocation: true
argument-hint: '[versión, como 0.2.0]'
---

# Desplegar Hedwig en Coolify

Lleva la Aplicación `hedwig` de Coolify a una versión ya publicada en GHCR y la deja `running:healthy`. Las acciones sobre Coolify pasan por las skills del plugin `coolify` (Voltaire405/coolify-claude-plugin): invócalas con la herramienta Skill y sigue sus reglas, incluida la confirmación antes de cada cambio. Los scripts de `scripts/` son atajos de solo lectura; dónde vive Hedwig (UUIDs, servidor, dominio) está en `scripts/hedwig.sh`.

Este flujo actualiza una Aplicación que ya existe. Para montar un entorno desde cero, sigue el checklist de [`docs/infraestructura/despliegue-coolify.md`](../../../docs/infraestructura/despliegue-coolify.md).

## 1. Versión

La versión es el argumento, sin `v`. Sin argumento, toma la del último release: `gh release view --json tagName --jq .tagName`.

Comprueba que la imagen existe para las dos plataformas:

```bash
docker buildx imagetools inspect ghcr.io/voltaire405/hedwig:<versión>
```

Si no existe, detente: falta publicar el release ([`publicacion-ghcr.md`](../../../docs/infraestructura/publicacion-ghcr.md)). Hecho cuando la versión está fijada y su imagen lista `linux/amd64` y `linux/arm64`.

## 2. Variables

```bash
sh .claude/skills/coolify-deployment/scripts/vars-check.sh <versión>
```

Informa `ok`, `EMPTY` o `MISSING` por variable, nunca su valor. Si `HEDWIG_VERSION` difiere, cámbiala con la skill `coolify:recursos`. Una variable `EMPTY` o `MISSING` la rellena el usuario (los valores son secretos o salen de la interfaz): dile cuáles y espera. Hecho cuando el script sale con 0.

## 3. Despliegue

Redespliega `vtkj9auc5k1rotm6cnml6yj4` con la skill `coolify:despliegue` y sigue su estado hasta que termine. Avisa antes de que el despliegue recrea los contenedores y deja unos segundos sin servicio. Hecho cuando el despliegue figura terminado; si falla, ve al paso 5.

## 4. Comprobación

```bash
sh .claude/skills/coolify-deployment/scripts/verify.sh <versión>
```

Comprueba el estado en Coolify, que `web`, `queue`, `reverb` y `scheduler` corren la versión, que `migrate` salió con 0, `/up`, `/login` y que no hay jobs fallidos. Los health checks tardan hasta un minuto: si solo falla `coolify status` con `starting` o `unknown`, espera con Monitor y vuelve a lanzarlo. Hecho cuando el script sale con 0.

## 5. Si algo falla

Busca el síntoma en la tabla *Síntomas conocidos* de `despliegue-coolify.md` antes de tocar nada. Los logs de `web` y `reverb` se leen con la skill `coolify:logs`; los de `queue`, `scheduler` y `migrate`, por SSH:

```bash
ssh root@x-automation-server "docker logs --tail 50 \$(docker ps -a --filter name=<servicio>-vtkj9auc5k1rotm6cnml6yj4 --format '{{.Names}}' | head -1)"
```

Para volver atrás, repite desde el paso 2 con la versión anterior. Las migraciones solo avanzan: si la versión nueva migró la base de datos, avisa al usuario antes de volver a una versión que no conoce ese esquema.

## 6. Informe

Cierra con la versión desplegada, la salida de `verify.sh` y lo que quedó para el usuario.
