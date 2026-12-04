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

- **test** · Props y flash se leen con `prop()` y `flash()`: indexar el JSON devuelve `null` también si no existen.
- **check** · `scripts/test-check.sh` prohíbe indexar props y flash y exige un `component()` por página: la revisión no detectó ninguno de los dos casos.
- **check** · `test-check.sh` corre en `pre-commit` y CI: una regla que no corre sola se olvida.
- **docs** · `writing-laravel-rust-apps` explica cómo encontrar el código del framework: está repartido en varios crates.
- **hook** · (reemplazado 2026-12-04: pasó a `.claude/hooks/`) `~/.claude/hooks/fff_only.py` bloquea `grep`, `rg` y `find` en el repo: la regla escrita de usar `fff-mcp` no se cumplía.
- **hook** · `.claude/hooks/fff_only.py` bloquea `grep`, `rg` y `find` en el repo: desde `~/.claude` no viajaba con el repo.
- **check** · `pre-commit` exige una línea en este archivo al cambiar el harness: pedirlo por escrito no bastaba.
- **config** · (local) Plugin `mtt-05-productivity-skills` habilitado: `/retro` usa su skill `writing-for-agents`.
