# Roadmap

This is a working list, not a promise schedule. Items are ordered by **risk reduction** first, then polish.

## Near term

1. **Hosted demo** — Netlify config, signed-out landing page and guest demo board are in place (see README, "Deploy on Netlify"); remaining: production Clerk domain and the URL in the repo About section.
2. **CI on every PR** — lint, typecheck, unit tests for access rules and a secret-free build run on every PR; grow the suite as features land.
3. **Observability baseline** — structured client error reporting for auth + room join failures; enough signal to debug real sessions.

## Medium term

4. **Board permissions model** — read-only vs edit shipped (see [`docs/board-permissions.md`](docs/board-permissions.md)); share links / invites and basic abuse considerations still open.
5. **Performance budget** — large boards, many objects; define what “good” latency means for interactions.

## Explicit non-goals (for now)

- Full enterprise admin / audit exports
- Offline-first editing with complex merge semantics
- Native mobile clients

If one of the non-goals should be reprioritized, open an issue with the customer scenario; maintainers can respond with a scope proposal or a deliberate “not yet.”
