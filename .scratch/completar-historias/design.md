# Completar las historias de usuario pendientes

Este diseño cubre lo que falta construir para que el sistema cumpla las HU que quedaron en `[ ]` tras la verificación y la enmienda del 2026-12-04. Son cuatro piezas independientes:

1. Quien inicia sesión no llega a una página que no puede ver (`autenticacion.md` HU-03 (8)).
2. La página de error se muestra dentro de Hedwig, con su navegación y el menú de la cuenta (`autenticacion.md` HU-04 (3), HU-05 (6)).
3. Volver con «Atrás» a una Conversación la pone al día (`mensajes-directos.md` HU-04 (9)).
4. Los avisos del navegador no se duplican entre pestañas ni dentro de una Conversación (`mensajes-directos.md` HU-09 (5, 6, 7), ticket 18).

Cada pieza se entrega con su ticket en `.scratch/`, test-first, en un commit propio y verificada en el navegador.

## Terms

- **Página pedida**: la dirección que alguien sin sesión intentó abrir y a la que `Redirect::intended` lo devuelve tras iniciar sesión (HU-03 (2)). *Evitar:* URL intended, destino.
- **Pestaña a la vista**: una pestaña de Hedwig cuyo `document.visibilityState` es `visible`, tenga o no el foco (HU-09 (1)). *Evitar:* pestaña activa, pestaña con foco.

## Why

El objetivo es implementar lo que falta para cumplir estas HU: `autenticacion.md` HU-03 (8), HU-04 (3), HU-05 (6) y `mensajes-directos.md` HU-04 (9), HU-09 (5, 6, 7). Tras la enmienda, `autenticacion.md` HU-03, HU-04 y HU-05 y `mensajes-directos.md` HU-04 quedaron enteras en `[ ]`. Cuando esta implementación termine, hay que volver a verificarlas completas.

## Locked decisions

### Q1. Cómo se detecta que la Página pedida no es accesible (HU-03 (8))

**Decisión: al iniciar sesión, se deja en la sesión una marca de un solo uso.** La consume la petición siguiente, sea cual sea su resultado. Si esa petición termina en 403 o en 404, se redirige a Inicio en lugar de mostrar el error. Los dos códigos se tratan igual para no revelar si la dirección existe.

| Opción | ux | correct | risk | cost |
|---|---|---|---|---|
| **A. Marca de un solo uso; 403/404 en la siguiente petición → Inicio** | good | good | mixed | good |
| B. Resolver la Página pedida contra rutas y policies antes de redirigir | good | mixed | poor | good |
| C. Validar solo las rutas de Conversación e Hilo en el handler de inicio de sesión | mixed | poor | mixed | good |

- A usa el resultado real de la autorización en lugar de duplicarlo, así que cubre cualquier ruta, presente o futura.
- El punto débil de A es el riesgo: si la marca no se consume en la primera petición, un 404 posterior también acabaría en Inicio. Lo debe comprobar un test.
- B se descartó porque replica el enrutado y las policies, y se desincroniza al primer cambio.
- C se descartó porque deja fuera las páginas de Administrador y las rutas futuras.

### Q2. Cómo saben las pestañas si alguna de Hedwig está a la vista (HU-09 (5, 7))

**Decisión: la coordinación usa un `BroadcastChannel` y una pestaña líder.**

- Cada pestaña anuncia su visibilidad por el canal cada vez que cambia.
- Una sola pestaña, la líder, emite los avisos. La líder es la que tiene el lock de Web Locks.
- La líder emite un aviso solo si ninguna pestaña está a la vista.

| Opción | ux | correct | risk | cost |
|---|---|---|---|---|
| **A. `BroadcastChannel` de visibilidad + líder con Web Locks** | good | good | mixed | good |
| B. Preguntar «¿alguna a la vista?» y esperar ~150 ms; deduplicar con `tag` | mixed | mixed | mixed | mixed |
| C. Estado compartido en `localStorage` con latidos + `tag` | good | mixed | poor | good |

- A garantiza un solo aviso (7) sin carreras y decide (5) sin esperas.
- El punto débil de A es el riesgo:
  - Si la líder se cierra, otra pestaña debe tomar el lock.
  - Una pestaña colgada sin cerrarse retiene el lock.
  - Una pestaña que se cierra debe retirar su estado de visibilidad del registro.
- B se descartó porque añade latencia a cada aviso y depende del `tag` para deduplicar, que en varios sistemas vuelve a sonar.
- C se descartó porque una pestaña cerrada no limpia su estado y obliga a manejar latidos caducos.

## Routine choices

- **Q3, «Atrás» a una Conversación (HU-04 (9)).** La página de Conversación no se restaura del historial: al volver, Inertia la pide de nuevo al servidor, como al abrirla. Así reutiliza el cálculo existente de la línea «Nuevo», del resaltado y de la marca de Leídos.
  - A cambio, cada «Atrás» a una Conversación hace una petición más y se pierde la posición de scroll restaurada.
  - Antes de implementar hay que comprobar en la documentación de Inertia v3 cómo excluir una página del historial. Si no se puede, la alternativa es la opción B: restaurar la página y luego `router.reload()` de los Mensajes y de la marca de Leídos.
- **Q4, página de error (HU-04 (3), HU-05 (6)).** `Error.tsx` se envuelve en `AppLayout` siempre que llegue `auth.user`, sea cual sea el estado HTTP. Sin Usuario, la página se muestra sola, como hoy.
- **Q5, reemplazo del aviso (HU-09 (6)).**
  - Cada aviso lleva `tag` por Conversación y `renotify: true`, así el sistema reemplaza el anterior aunque lo haya emitido otra líder, y el Mensaje nuevo vuelve a sonar.
  - La líder ignora un `message_id` del que ya avisó. Eso cierra el duplicado que menciona el ticket 18, porque reintentar un Mensaje ya guardado vuelve a emitir el evento.
- **Q6, entrega.**
  - Se crea un ticket en `.scratch/` para cada una de las tres piezas nuevas, y el ticket 18 cubre la cuarta.
  - Cada pieza va test-first, en su commit y con su línea en `docs/bitacora/SESSION.md`, y se verifica en el navegador.

## Verified facts

- `src/http/handlers/session.rs:40` redirige con `Redirect::intended(home::show, ())`. Hoy, una Página pedida inaccesible termina en la página de error.
- `resources/js/pages/Error.tsx` no usa layout. Llama a `useMessageNotices()`, pero no tiene navegación ni menú de la cuenta.
- En `resources/js/layouts/` hay dos layouts: `AppLayout.tsx` y `GuestLayout.tsx`.
- `resources/js/components/useMessageNotices.ts` decide en cada pestaña por separado con `document.visibilityState` y crea la `Notification` sin `tag`.
- `resources/js/app.tsx` registra antes que Inertia un listener de `popstate` que emite `hedwig:popstate` cancelable. Hoy lo usa `Users/Create.tsx` para impedir la salida con cambios sin guardar.
- El ticket 18 (`.scratch/mensajes-directos/issues/18-un-aviso-por-conversacion-y-entre-pestanas.md`) está en estado `ready-for-agent` y cubre HU-09 (5, 6, 7).

## Risks

- **Marca de inicio de sesión (Q1):** si una petición intermedia la consume, por ejemplo una petición de assets o un prefetch que pasa por el middleware, el redirect a Inicio no ocurre. La marca solo debe consumirse en peticiones de página.
- **Lock de la líder (Q2):** si la pestaña líder se cuelga, retiene el lock y nadie más avisa. Si el navegador no admite Web Locks o `BroadcastChannel`, hay que volver al comportamiento actual, en que cada pestaña decide sola.
- **Conversación fuera del historial (Q3):** quitarla del historial puede interferir con el guardián `hedwig:popstate` y con la restauración de scroll de otras páginas.

## Deferred

Ninguna.

## Open threads

- Hay un defecto sospechado sin ticket: si llegan más de 50 Mensajes sin estar a la vista, queda un hueco (`mensajes-directos.md` HU-04 (2, 8)). Queda fuera de este diseño. El ticket se iba a crear con `/triage`, pero esa skill no está disponible.
