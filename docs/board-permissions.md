# Board permissions

Roadmap item 4 ("read-only vs edit") in its smallest useful form. The goal is a model that is easy to reason about and enforced in one place, not a full sharing UI.

## Roles

| Role | Who | Board metadata (`/api/boards/:id`) | Room storage | Presence (cursor) |
|------|-----|-------------------------------------|--------------|-------------------|
| `owner` | The user who created the board | read + delete | read + write | yes |
| `viewer` | Any other signed-in user who has the board link | read | read only | yes |
| `none` | Signed-out users, or a board id that does not exist | 401 / 404 | refused (403) | – |

Rules are pure functions in [`lib/permissions.ts`](../lib/permissions.ts) (`resolveBoardRole`, `canEditBoard`, `canViewBoard`, `roomAccessForRole`) and are unit-tested. Board ids are 21-character nanoids, so "has the link" is the sharing primitive for now.

## Where it is enforced

1. **Liveblocks auth endpoint** (`app/api/liveblocks-auth/route.ts`) looks up the board for the requested room and grants `FULL_ACCESS` to the owner, `READ_ACCESS` to everyone else, or refuses the session. Liveblocks then rejects storage writes from read-only sessions server-side regardless of what the client does. `READ_ACCESS` still includes `room:presence:write`, which is why viewers' cursors show up for everyone.
2. **REST routes** use the same helpers: `GET /api/boards/:id` returns metadata (plus the caller's `role`) to owners and viewers; `DELETE` is owner-only; the dashboard list stays owner-only.
3. **UI** reads `canWrite` from the board sync adapter (`useBoardSync()`), which in hosted mode is Liveblocks' `self.canWrite` — the access the server actually granted — rather than re-deriving ownership on the client. Keyless boards live in the visitor's browser, so there it is always true. Viewers get a "View only" pill instead of the toolbar, and the canvas disables selection, dragging and drawing while leaving pan and zoom available.

## Out of scope (for now)

- Explicit share links or invite tokens (today: any signed-in user with the id can view).
- Granting edit access to collaborators other than the owner.
- Anonymous viewing without a Clerk session.
- Rate limiting / abuse handling on the auth endpoint.

Each of these only needs a change to `resolveBoardRole` and the data it reads; the enforcement points above stay the same.
