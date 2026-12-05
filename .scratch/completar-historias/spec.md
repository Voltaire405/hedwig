Status: ready-for-agent

# Spec: Completar las historias de usuario pendientes

Design: `design.md` in this folder.

## Problem Statement

See the **Intención** of `docs/historias/autenticacion.md` and `docs/historias/mensajes-directos.md`. The criteria below are amended or still unbuilt, and so the stories stay unticked.

## Solution

There are four independent pieces:

- **Login.** After signing in, a requested page the Usuario cannot see sends them to Inicio instead of an error.
- **Error page.** It is shown inside the app's layout for a signed-in Usuario.
- **Back to a Conversación.** Going back with «Atrás» refetches the Conversación from the server instead of restoring it from history.
- **Notices.** Browser notices are coordinated across the tabs of one browser: a single leader tab notifies, only when no tab is in view. There is one notice per Conversación, and none twice for the same Mensaje.

## User Stories

- **HU files:** `docs/historias/autenticacion.md`, `docs/historias/mensajes-directos.md`
- **Delivers:**
  - `autenticacion.md` HU-03 (8), HU-04 (3), HU-05 (6)
  - `mensajes-directos.md` HU-04 (9), HU-09 (5, 6, 7)
- **Re-verify:** each of these stories was amended, so it is unticked in full: `autenticacion.md` HU-03, HU-04 and HU-05, and `mensajes-directos.md` HU-04 and HU-09. Once their tests and browser checks pass, every criterion of each one is verified and ticked again, not only the new ones.

## Implementation Decisions

### Inaccessible requested page after login (`autenticacion.md` HU-03 (8))

- **Login handler.** It keeps `Redirect::intended` to Inicio and flashes a one-request marker on that redirect.
- **New web middleware.** It wraps the response, so it runs outside the Inertia middleware and sees the final status. When the marker is present and the response is 403 or 404, it replaces the response with a redirect to Inicio.
  - 403 and 404 are treated alike, so that the response does not reveal whether the address exists.
- **Marker lifetime.** Flash data lives for exactly one request. A later 403 or 404 shows the error page as usual.
- **Request order.** The redirect after a successful login is followed by a single GET of the requested page, so that GET is the request that consumes the marker.

### Error page inside Hedwig (`autenticacion.md` HU-04 (3), HU-05 (6))

- **Layout.** The `Error` page renders inside the same app layout as the other signed-in pages whenever the shared `auth.user` is present, for every status. That layout brings the navigation and the account menu, with logout and the password change.
- **Without a Usuario,** the page renders bare, as today.
- **Notices.** The page keeps its message notices, which the layout may now provide.

### «Atrás» to a Conversación (`mensajes-directos.md` HU-04 (9))

- **Why Inertia cannot do it.** Inertia v3 restores a page from `history.state` on `popstate`, and it has no per-page opt-out. History is encrypted (`encrypt_history(true)`), so the component of the state being restored cannot be read before it is decrypted.
- **Interceptor.** The app's own `popstate` listener already runs ahead of Inertia's. It recognises a Conversación by the destination URL, `/conversations/{id}` with or without `?thread=`, stops Inertia's restore, and visits that URL again, replacing the history entry.
  - That request is the same one as opening the Conversación, so the server computes the «Nuevo» line and the highlight, and the page marks the Mensajes read once it shows them, as on open (`docs/adr/0004-leido-lo-confirma-la-pagina.md`).
- **Small module.** The decision ("is this destination a Conversación, and is the guard of another page vetoing the navigation") moves out of the app entry point into a small module, so it can be tested.
- **Unsaved-changes guard.** The guard of `Users/Create` uses the `hedwig:popstate` veto, and it keeps precedence: a vetoed navigation is not refetched.
- **Back within the same Conversación.** Closing a Hilo with Back keeps today's behavior: it already refetches the Mensajes of a Conversación that stayed on screen. The interceptor acts only when the page being left is not that same Conversación, that is, when the path differs.
- **Back from another document.** There is no `popstate` then. Design: `design-atras-desde-otro-documento.md`.
  - **No stored copy.** A Conversación answers with `Cache-Control: no-store`. Without it the browser serves the document from its HTTP cache on Back, with no request to the server.
  - **Cancelled send.** The visits made on Back cancel what is in flight; the outbox treats a cancelled send as a failed one.
  - **Back-forward cache.** On a persisted `pageshow` over a Conversación, the same visit as above is made, even though that Conversación is the one on screen. The held «Nuevo» mark is forgotten before the page mounts again, because leaving by loading another document tells Inertia nothing.
  - **Document loaded again.** Before Inertia starts, when the navigation type is `back_forward` and the address is a Conversación, Inertia's history entry is discarded, so the page the server sent wins. That document request is the opening one, so no other visit is made.

### One notice per browser and per Conversación (`mensajes-directos.md` HU-09 (5, 6, 7))

- **Visibility channel.** Each tab announces its visibility on a `BroadcastChannel` when that visibility changes and when the tab closes. Each tab keeps a registry of which tabs are in view.
- **Leader.** One tab is the leader: it holds a Web Lock named for Hedwig's notices. Only the leader creates notices, and only when no tab is in view. When the leader closes, the lock passes to another tab.
- **Fallback.** Where `BroadcastChannel` or Web Locks are missing, each tab decides alone, as today.
- **Replacing a notice.**
  - Every notice carries `tag: conversation-<id>` and `renotify: true`, so the system replaces the previous notice of that Conversación, even if another leader created it, and sounds again.
  - The leader remembers the `message_id`s it has already notified and ignores a repeat. A retried send re-emits the same event, as ticket 18 notes.
- **Unchanged.** The click behavior of HU-09 (4) and the self-message rule of HU-09 (8) stay as they are.
- **Scope.** Coordination stays within one browser. Other browsers and devices notify on their own, as HU-09 (5, 7) say since their amendment.

### Delivery

- **Tickets.** One ticket per piece under `.scratch/completar-historias/issues/`. The notices piece is the existing ticket `.scratch/mensajes-directos/issues/18-un-aviso-por-conversacion-y-entre-pestanas.md`.
- **Each piece** is built test-first, goes in its own commit, gets its own `SESSION.md` line, and is verified in the browser.

## Testing Decisions

- **What a good test does.** It checks behavior the Usuario can observe through the seam (status, redirect, rendered component, notices shown), not internal state. Test names cite the criterion, `hu_NN_M_*` in Rust and "HU-NN (m)" in Vitest, prefixed with "autenticacion" when the criterion belongs to that file.
- **Login, HTTP feature tests in `tests/session.rs`.** Prior art: `hu_03_2_valid_credentials_lead_back_to_the_requested_page`.
  - Signing in with another Usuario's Conversación as the requested page lands on Inicio.
  - The same happens with a requested address that does not exist.
  - A 403 or 404 on the request after that one still renders `Error`.
  - An accessible requested page is unaffected.
- **Error page, Vitest component test.** Prior art: `ErrorPageNotices.test.tsx`.
  - With `auth.user`, the page shows the navigation and the account menu with logout and the password change.
  - Without `auth.user`, neither is shown.
- **«Atrás», Vitest test of the extracted popstate module.**
  - A Conversación URL, with or without a Hilo, triggers a fresh visit that replaces the history entry and stops Inertia's restore.
  - Other URLs and vetoed navigations do not.
  - A browser check with two sessions confirms that Mensajes sent while the Usuario was away appear with the «Nuevo» line and are marked read.
  - From another document: a persisted `pageshow` on a Conversación, with or without a Hilo, asks for it and forgets the mark; other addresses and a `pageshow` that is not persisted do not. A `back_forward` load of a Conversación discards the history entry; a normal load, a reload and other addresses do not. The browser check covers both paths, with and without new Mensajes.
  - An HTTP feature test asserts the `Cache-Control` header, with and without a Hilo, and a Vitest test of the outbox asserts that a cancelled send ends up No enviado.
- **Notices, Vitest tests extending `useMessageNotices.test.ts`.**
  - Two hook instances share Node's real `BroadcastChannel` and a fake Web Locks.
  - Cases: no notice while one instance is in view; exactly one notice when both are hidden; the `tag` and `renotify` options; a repeated `message_id` ignored; the fallback without the APIs.
  - A browser check with two tabs of the same Usuario confirms the behavior end to end.

## Out of Scope

- **More than 50 Mensajes out of sight.** The suspected gap that leaves (`mensajes-directos.md` HU-04 (2, 8)) is a separate defect, with no ticket yet.
- **Coordination across browsers or devices.** No server-side presence is built.

## Further Notes

- **Vetoes.** The `hedwig:popstate` veto contract in the app entry point is shared by the unsaved-changes guard and the new Back refetch. Any future page guard must keep vetoing through that event.
- **Leader lock.** A leader tab that hangs without closing keeps the lock. Accept this, and do not add heartbeats.
