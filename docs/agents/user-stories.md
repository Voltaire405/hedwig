# User stories

The **user stories (HU)** in `docs/historias/` are the **source of truth** for how this system should behave. They are written with `/elicitar-historias` and approved one by one by the person who requested them (the **Responsable**).

Each HU file covers a system or module, not a feature: an **Intención**, a **Mapa** of `HU-NN` stories, numbered acceptance criteria per story, and *Fuera de alcance*, *Supuestos* and *Preguntas abiertas* sections.

## Source of truth

When anything else disagrees with an HU about behavior, the HU wins:

- **Code and tests** that behave differently from a criterion are a defect, even when they came first or look reasonable. What the code does is evidence of what was built, never of what should have been built.
- **A spec or ticket** that contradicts a criterion is wrong, and is fixed to match the HU.
- **The HU itself** changes only when the user decides the expected behavior is different: they amend it through the `elicitar-historias` skill, and then the spec, tickets, code and tests follow.

Each behavior has exactly one HU across all HU files. Engineering skills never write stories of their own: they call `elicitar-historias`, which checks every existing HU first and extends or amends the one that already covers the behavior instead of writing a second.

Provisional user stories written into a spec without an HU file are not a source of truth until the user turns them into approved HU.

## Implementation marks

Each acceptance criterion carries a checkbox: `1. [x]` implemented and verified, `1. [ ]` pending. The **Mapa** sums them per story in its *Implementada* column (`3/5`); retired criteria have no box and don't count.

- Tick a criterion only when this session verified it: a passing test, a check that was run, a manual check in the browser. Leave the rest `[ ]`.
- Engineering skills tick the criteria they deliver, in the same commit as the work, and update the Mapa count. The marks are the one part of an HU file they may change: they record the state of the system, not its behavior.
- Whoever confirms that a ticked criterion no longer holds (a bug, a regression) unticks it.
- An amendment through `elicitar-historias` unticks every criterion of each story it touches, so the story is verified again as a whole.
- An HU file written before the marks has no checkboxes. Don't add them as `[ ]` by hand, which would show working behavior as pending: call `elicitar-historias` in Verificación mode, which adds them and ticks what the system already does. The same mode re-checks a file whose marks are no longer trusted.

## Who owns what

| Artifact | Owns | Written by |
| --- | --- | --- |
| HU file | Behavior seen from the user's side: roles, permissions, data rules, states and transitions, calculations, empty and error cases, behavior ruled out of scope | `/elicitar-historias` |
| Spec | Construction: modules, interfaces, seams, schema, API contracts, testing decisions, technical scope | `/to-spec` |
| Tickets | Slicing: tracer bullets, blocking edges, technical done criteria | `/to-tickets` |
| `GLOSSARY.md` and ADRs | Vocabulary and hard-to-reverse decisions | `/domain-modeling` |

The layers meet by **citation**: a spec or ticket names the HU file and the stories and criteria it delivers, as `HU-03 (1, 2, 4)`, and never restates their text. One meaning, one home: the behavior lives in the HU, the construction in the spec and tickets.

## Read-only

Engineering skills read HU files and leave their text as approved; only the implementation marks change outside `elicitar-historias`. A behavior change is a decision for the user and the Responsable, so when technical work surfaces one, record it as an **HU gap**:

- a case no criterion covers,
- a criterion that cannot be built or tested as written,
- two stories or criteria that contradict each other,
- construction that would change behavior a criterion fixes.

Each HU gap names the story, what is missing or in conflict, and the question for the Responsable. The skill that found them calls `elicitar-historias` in Enmienda mode, passing the HU file and the gaps; the user approves each change there, IDs stay stable, and the work that depends on a gap waits for that answer. Subagents report gaps to the main session, which makes the call.

## Finding the HU for a piece of work

1. A path cited in the conversation, the spec or the ticket.
2. The folder above: pick the file whose **Mapa** covers the work. When several files could apply, ask the user which one.

No HU file for the work means the behavior has not been pinned down yet: call `elicitar-historias` in Requerimiento mode before building. If the skill isn't available, tell the user; provisional stories are the fallback.
