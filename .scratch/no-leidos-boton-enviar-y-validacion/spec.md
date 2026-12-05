Status: ready-for-agent

# Spec: No leídos resaltados, botón «Enviar» y avisos de validación

Design: `design.md` in this folder.

## Problem Statement

See the **Intención** of `docs/historias/mensajes-directos.md` and `docs/historias/autenticacion.md`. Users cannot tell new Mensajes apart when they open a Conversación, can send only with Enter, and get generic English validation popups.

## Solution

- **Unread Mensajes in the Conversación.** The Conversación page learns which Mensaje was the first No leído at the moment it was opened. The server computes this before anything marks the Conversación read, the same way the Hilo already does for its Respuestas.
- **One shared look for new content.** A single «Nuevo» divider and a single unread highlight, both from the `brand` palette, are used by the Conversación and the Hilo.
- **Send button.** The shared Composer gains a «Enviar» icon button. It is inactive whenever there is nothing to send.
- **Validation.** Every form drops native browser validation with `noValidate` and relies on the server's existing Spanish validation messages. On a failed submit, the client moves focus to the first field with an error.

## User Stories

- **HU files:** `docs/historias/mensajes-directos.md`, `docs/historias/autenticacion.md`
- **Delivers:**
  - `mensajes-directos.md` HU-02 (10), HU-04 (6, 7, 8), HU-07 (5, 9), HU-11 (11)
  - `autenticacion.md` HU-06 (all)

## Implementation Decisions

- **Conversación page payload.** It gains `first_unread_message_id` (nullable). This is the oldest Mensaje sent by the other participant after the viewer's read mark, read **before** the page confirms it as read (`docs/adr/0004-leido-lo-confirma-la-pagina.md`). Like the Hilo payload, it is captured once on page load and kept for as long as the page stays open.
- **What counts as unread on screen.** A Mensaje or Respuesta is shown as unread when its id is at or after the first unread id and it was sent by the other participant. The Hilo derives this from the existing `first_unread_reply_id`; the server is not changed for the Hilo.
- **Arrivals while the page stays open** (`mensajes-directos.md` HU-04 (8), HU-05 (4), HU-07 (9)). Only the ones that arrive out of sight are marked. The `MessageSent` payload carries `message_id`, also on a retried send, and the client marks by that id. It marks it when the list is out of sight at the live event, or goes out of sight before the Mensaje shows up: the tab is hidden or, for the Conversación, a Hilo covers it.
- **Browser Back.** Going back from a Hilo to a Conversación that stayed on screen requests its Mensajes again, because history restores the old list. A Conversación the Usuario had left is not requested again.
- **When the first unread Mensaje is older than the loaded page.** If that Mensaje is not among the recent Mensajes on screen, the divider appears once scrolling back loads it. The highlight applies to every loaded Mensaje that counts as unread.
- **Shared presentation.**
  - Divider line: `bg-brand-300`. Label «Nuevo»: `text-brand-600`.
  - Unread background: `bg-brand-50`.
  - Both views use one shared component, which replaces the current red divider in the Hilo.
  - The highlight disappears when the user leaves the Conversación, or closes the Hilo.
- **Composer.**
  - The send button has the accessible name «Enviar» and a paper-plane icon, and sits next to the record button.
  - The button is disabled under the same condition that blocks sending today: no text after trimming, no Archivos, and no Nota de audio.
  - Enter with nothing to send does nothing and shows no notice.
  - The field loses its `required` attribute, so the empty field never triggers a native popup.
- **Forms.** Login, Register, Users/Create, Password/Edit and the Composer render with `noValidate`.
  - After a submit that returns errors, focus moves to the first field with an error, in form order.
  - Error messages come only from the server's `#[validate]` messages, which already exist in Spanish.
  - Any rule that today is enforced only by the browser (for example `type=email` format, the role radio) must have a server rule with a Spanish message.

## Testing Decisions

- Tests assert observable behavior only: props a page receives, what the user sees, and where focus lands. They do not assert class names, except the shared highlight marker that the tests rely on.
- **HTTP feature tests (conversations):**
  - `first_unread_message_id` points at the first Mensaje the other participant sent since the viewer last read the Conversación.
  - It is null when nothing is unread.
  - The viewer's own Mensajes are ignored.
  - Prior art: the Hilo's `first_unread_reply_id` tests.
- **HTTP feature tests (forms):** for every rule the browser used to enforce, an empty or invalid submit returns the Spanish message on that field. Prior art: the existing session, registration, users and password tests.
- **Vitest component tests:**
  - Composer: the button is disabled with nothing to send, enabled with text, Archivos or a Nota de audio, and submits like Enter.
  - The shared divider and highlight component, in the Conversación and in the Hilo.
  - Focus on the first field with an error in the shared form `Field` usage.
  - Prior art: `Composer.test.tsx`, `MessageItem.test.tsx`.

## Out of Scope

- Client-side validation rules: the server stays the only source of rules.
- Changing any validation rule or message wording beyond adding the missing server rules.

## Further Notes

- Risk: a form whose server rules are weaker than its current browser checks would start accepting bad input. Close this risk with the form-by-form HTTP tests above before removing native validation.
