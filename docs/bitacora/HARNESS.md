---
title: Ajustes del harness
description: Cambios al entorno de trabajo de los agentes (checks, hooks, skills, configuración, convenciones de test). Consultar al montar el harness de otro proyecto o al corregir o prevenir un fallo parecido en este.
formato: "- **<área>** · <qué se ajustó>: <por qué>."
areas:
  test: convención de los tests
  check: comprobación automática (script, pre-commit, CI)
  hook: hook de Claude Code
  docs: instrucciones y registros para agentes (skills, CLAUDE.md, bitácora)
  config: configuración de Claude Code
convenciones:
  - Una línea corta por ajuste, con el qué y el porqué; el cómo está en el código.
  - Solo hechos comprobados; nada de supuestos, causas probables ni planes.
  - Agrupados por fecha (AAAA-MM-DD), la más reciente arriba.
  - La marca (local) señala lo que vive fuera de git y hay que recrear en cada máquina.
  - Lo reemplazado no se borra; se marca (reemplazado AAAA-MM-DD: <por qué>).
---

## 2026-12-04

- **hook** · `.claude/hooks/grill_doc.py` rechaza iniciar `/grill-with-ui` sin `--doc .scratch/<feature>/…`, y `docs/agents/issue-tracker.md` lo pide: la skill deja por defecto el diseño en `docs/`, lejos de la spec y los tickets de su feature. El plugin `harness` (0.2.0) lo instala igual en otros proyectos, con la carpeta del tracker en `DESIGN_ROOT`.
- **docs** · `CLAUDE.md` nombra el Administrador y los 20 Empleados que crea el seeder `messaging`: sin un Administrador de prueba, el resumen de cuenta no se podía verificar en el navegador.
- **docs** · Skill `/coolify-deployment`, solo invocable a mano, con scripts de solo lectura que revisan las variables y el despliegue: en el primer despliegue se vaciaron variables y `running:unknown` ocultaba el estado real; los cambios en Coolify pasan por las skills del plugin `coolify`, que piden confirmación.
- **check** · El paso de tests del frontend en CI fija `LARAVEL_BYPASS_ENV_CHECK=1`: `laravel-vite-plugin` aborta su servidor en CI y vitest lo arranca, así que `npm test` fallaba en el primer CI del repo.
- **check** · El workflow `Release` rechaza un tag que no sea `vMAJOR.MINOR.PATCH` igual a la versión de `Cargo.toml`, y publica la imagen en GHCR compilada en un runner nativo por arquitectura: una release publica solo la versión que declara, y Rust emulado con QEMU tarda horas.
- **test** · Props y flash se leen con `prop()` y `flash()`: indexar el JSON devuelve `null` también si no existen.
- **check** · `scripts/test-check.sh` prohíbe indexar props y flash y exige un `component()` por página: la revisión no detectó ninguno de los dos casos.
- **check** · `test-check.sh` corre en `pre-commit` y CI: una regla que no corre sola se olvida.
- **docs** · `writing-laravel-rust-apps` explica cómo encontrar el código del framework: está repartido en varios crates.
- **hook** · (reemplazado 2026-12-04: pasó a `.claude/hooks/`) `~/.claude/hooks/fff_only.py` bloquea `grep`, `rg` y `find` en el repo: la regla escrita de usar `fff-mcp` no se cumplía.
- **hook** · `.claude/hooks/fff_only.py` bloquea `grep`, `rg` y `find` en el repo: desde `~/.claude` no viajaba con el repo.
- **check** · (reemplazado 2026-12-04: pasó a `bitacora-check.sh`) `pre-commit` exige una línea en este archivo al cambiar el harness: pedirlo por escrito no bastaba.
- **check** · `.claude/hooks/bitacora-check.sh` exige la línea de la bitácora; lo ejecutan el hook de commit de Claude y `pre-commit`: el `pre-commit` hay que activarlo en cada clon y `--no-verify` lo salta.
- **docs** · `SESSION.md` lleva una línea por implementación con su estado: una por commit repetía el historial de git.
- **docs** · Sin registro propio de cambios en las HU: el estado está en las casillas de cada criterio y el porqué en git.
- **docs** · `docs/agents/user-stories.md` incluye las reglas de las casillas: se generó antes de que existieran.
- **hook** · `historias_pending.py` lista al iniciar sesión los criterios pendientes o sin casilla: que ninguna HU enmendada se pierda de vista.
- **check** · `historias_check.py` rechaza criterios sin casilla y enmiendas que conservan `[x]` (salida `HU_CHECK=skip`): una enmienda debe verificarse de nuevo.
- **config** · (local) Plugin `mtt-05-productivity-skills` habilitado: `/retro` usa su skill `writing-for-agents`.
- **config** · (local) Los plugins de gedsys instalados seguían en `2a68c38`, sin casillas ni modo Verificación: el repo de plugins ahora exige subir la versión con cada cambio.
- **docs** · El plugin `harness` (`/setup-harness`) instala esta bitácora y sus hooks en otro proyecto: para no empezar de cero.
