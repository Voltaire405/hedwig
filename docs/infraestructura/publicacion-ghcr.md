---
title: Publicación del paquete en GitHub
description: Cómo se publica la imagen de Hedwig como paquete en GitHub Container Registry con cada release, qué etiquetas recibe y cómo comprobar o corregir una publicación. Consultar antes de publicar una versión, al cambiar el workflow `Release` o cuando un release no aparezca en GHCR.
---

# Publicación del paquete en GitHub

La imagen se publica como paquete de contenedor en GitHub Container Registry (GHCR):

```
ghcr.io/voltaire405/hedwig
```

El paquete está enlazado al repositorio `Voltaire405/hedwig` y es público: cualquiera puede descargarlo sin credenciales. El nombre va en minúsculas porque GHCR no acepta mayúsculas, y el dueño es `Voltaire405`.

## Versionado

Hedwig sigue el versionado semántico (`MAJOR.MINOR.PATCH`). La única fuente de la versión es `version` en `Cargo.toml`, y cada release la publica con un tag `vMAJOR.MINOR.PATCH`.

| Tag del release | Etiquetas en GHCR |
| --- | --- |
| `v0.1.0` | `0.1.0`, `0.1`, `latest` |
| `v1.2.3` | `1.2.3`, `1.2`, `1`, `latest` |
| `v0.2.0-rc.1` (pre-release) | `0.2.0-rc.1` |

La etiqueta `MAJOR` solo se publica desde la 1.0: antes, `0` agruparía versiones incompatibles entre sí. En los despliegues, fija la versión completa (`HEDWIG_VERSION=0.1.0`), nunca `latest`.

## Publicar una versión

1. Sube `version` en `Cargo.toml` y actualiza `Cargo.lock` con `cargo check`.
2. Haz commit en `main` y espera a que el CI pase.
3. Crea el release:

   ```bash
   gh release create v0.2.0 --target main --generate-notes
   ```

   Para una pre-release, el tag lleva el sufijo y se añade `--prerelease`, y `version` en `Cargo.toml` debe llevar el mismo sufijo.
4. Sigue el workflow con `gh run list --workflow Release` y, cuando acabe, comprueba la publicación (más abajo).

## Qué hace el workflow `Release`

`.github/workflows/release.yml` se dispara cuando un release pasa a publicado:

1. **Check version.** Comprueba que el tag tenga la forma `vMAJOR.MINOR.PATCH`, con sufijo de pre-release opcional, y que coincida con `Cargo.toml`. Si no, el workflow para y no se publica nada.
2. **Build.** Compila cada plataforma en un runner nativo: `ubuntu-24.04` para `linux/amd64` y `ubuntu-24.04-arm` para `linux/arm64`. Rust emulado con QEMU tardaría horas. Cada build sube su imagen a GHCR solo por digest, sin etiqueta, y guarda su caché de capas en la caché de GitHub Actions. En la v0.1.0 cada build tardó unos 6 min, en paralelo.
3. **Publish.** Une los dos digests en una lista de manifiestos multi-plataforma, le pone las etiquetas de la tabla y la inspecciona.

El workflow se autentica en GHCR con el `GITHUB_TOKEN` del propio run. Los jobs que publican piden `packages: write`, y el resto solo `contents: read`. No hay secretos que configurar.

## Comprobar una publicación

```bash
docker buildx imagetools inspect ghcr.io/voltaire405/hedwig:0.1.0
```

- **Plataformas:** deben aparecer `linux/amd64` y `linux/arm64`. Una entrada `unknown/unknown` es la atestación de procedencia que añade BuildKit, no una imagen.
- **Etiquetas:** `0.1`, `latest` y `0.1.0` deben dar el mismo digest con `--format '{{.Manifest.Digest}}'`.
- **Visibilidad:** `gh api /users/Voltaire405/packages/container/hedwig --jq .visibility` debe responder `public`.

La prueba de arranque de la imagen en cada arquitectura está en [`imagen-docker.md`](imagen-docker.md#comprobar-una-imagen).

## Problemas conocidos

- **El release no lanza el workflow.** Pasó con el primer release, creado justo después del primer push del repo. Pasar el release a borrador y volver a publicarlo genera otra vez el evento, sin tocar el tag ni las notas:

  ```bash
  gh release edit v0.1.0 --draft=true
  gh release edit v0.1.0 --draft=false
  ```

- **«Tag does not match Cargo.toml version».** El tag y `version` difieren. Corrige `Cargo.toml` en `main`, borra el release y su tag, y créalo de nuevo; no muevas un tag que ya se publicó.
- **Un release creado con el `GITHUB_TOKEN` desde otro workflow** no dispara `Release`: GitHub no lanza workflows por eventos creados con ese token. Crea los releases con `gh` o desde la web.
