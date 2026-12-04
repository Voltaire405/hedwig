---
title: Ajustes del harness
description: Cambios al entorno de trabajo de los agentes (checks, hooks, skills, configuración, convenciones de test). Consultar al montar el harness de otro proyecto o al corregir o prevenir un fallo parecido en este.
formato: "- **<área>** · <qué se ajustó>: <por qué>."
areas:
  test: convención o hueco de cobertura en los tests
  check: comprobación automática (script, pre-commit, CI)
  hook: restricción sobre las herramientas del agente
  skill: instrucciones y punteros para agentes
  config: configuración de Claude Code
  limite: lo que un ajuste no cubre
convenciones:
  - Una línea por ajuste, con el qué y el porqué; el cómo está en el código.
  - Agrupados por fecha (AAAA-MM-DD), la más reciente arriba.
  - La marca (local) señala lo que vive fuera de git y hay que recrear en cada máquina o proyecto.
  - La marca (sin verificar) señala lo que aún no se ha visto funcionar; quitarla al comprobarlo.
---

## 2026-12-04

- **test** · La página `Error` se aserta en 404 y 403: comprobar solo el status no detecta que deje de renderizarse.
- **test** · Props y flash se leen con accesores que distinguen ausente de `null`: indexar el JSON daba por buena una prop inexistente.
- **check** · `scripts/test-check.sh` prohíbe indexar props y flash: la revisión no lo había detectado y es una regla mecánica.
- **check** · El mismo script exige un `component("…")` por página: nada avisaba de una página sin test.
- **check** · El script corre en `pre-commit` y CI (CI sin verificar): una regla que no se ejecuta sola se olvida.
- **check** · El comentario del `pre-commit` declara que `cargo test` y el build quedan para la CI: prometía más de lo que ejecutaba.
- **hook** · (local) `~/.claude/hooks/fff_only.py` rechaza `grep`, `rg` y `find` dentro del repo: la regla escrita de usar `fff-mcp` no se cumplía.
- **limite** · El hook deja pasar tuberías y rutas externas, y se esquiva con `xargs`: previene despistes, no es una barrera.
- **skill** · `writing-laravel-rust-apps` indica cómo hallar el código fuente del framework: está repartido en crates y buscarlo a ciegas dejó dudas sin resolver.
- **hook** · `pre-commit` exige la nota en este archivo cuando cambian los del harness (salida: `HARNESS_NOTE=skip`): pedirlo solo por escrito no garantiza que se haga.
- **limite** · Ese control mira rutas: no ve lo local fuera de git ni convenciones nuevas en `tests/`; esas notas dependen de quien hace el cambio.
- **config** · (local, sin verificar) Habilitado el plugin `mtt-05-productivity-skills`: `/retro` depende de su skill `writing-for-agents`.
