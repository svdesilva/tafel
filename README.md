# Tafel: a real-time collaborative whiteboard

**Try it in your browser:** [tafel.netlify.app](https://tafel.netlify.app/) (suggested Netlify URL; open the demo board, no account needed).

This repository is a **reference build** for collaboration product work end-to-end: crisp problem framing, explicit tradeoffs, and a codebase that is straightforward for engineers to extend.

For reviewers: start with **Tradeoffs** and the docs in `/docs`.

---

## Executive summary

**Problem:** Remote and hybrid teams still lose alignment on visual work. Screensharing is broadcast-only; async screenshots go stale; “everyone edits a file” breaks down under concurrency.

**What shipped here:** Authenticated users can create boards, collaborate in real time with presence, and edit a shared canvas (vector tooling, undo/redo). The focus is **reliable shared state** and **identifiable participants**, not feature parity with mature whiteboard incumbents.

**What is intentionally not in v1:** Enterprise admin, compliance packaging, mobile-native clients, deep enterprise IdP edge cases — see [`ROADMAP.md`](ROADMAP.md).

**Stack:** Next.js, Clerk (identity), Liveblocks (rooms + presence), Fabric.js (canvas), Zustand, Tailwind + shadcn/ui.

---

## Run it locally

The app needs your own Clerk and Liveblocks keys. Copy `.env.example` to `.env.local`, add the keys, then run `npm ci && npm run dev`. Open `/demo` (or the same board) in two browsers to see presence and live edits.

---

## Website and public demo

Signed-out visitors land on a product page at `/` with a **Try the demo board** button. `/demo` opens one shared, public Liveblocks room without an account:

- Guests get a random display name and colour (for example "Quiet Heron (guest)"), kept in an `httpOnly` cookie so reconnects reuse the same identity.
- The auth endpoint (`app/api/liveblocks-auth/route.ts`) authorizes guests for **exactly one allow-listed room**, `tafel-demo:playground`. Guests cannot open real boards, cannot create new demo rooms, and wildcard room patterns are rejected. The rules live in `lib/access.ts` and are unit-tested in `tests/` (`npm test`).
- Signed-in users can open the demo too, and any board created through the app (boards are shared by link with other signed-in users, as before). Rooms not created through `/api/boards` are refused.
- The demo board is public and may be wiped at any time. Set `DEMO_ENABLED=false` to switch guest access off; each guest counts as a Liveblocks monthly active user.

---

## Deploy on Netlify

`netlify.toml` configures everything; Netlify's Next.js runtime is detected automatically.

1. In Netlify: **Add new project > Import an existing project**, pick this repository. Suggested site name: `tafel` (URL `https://tafel.netlify.app/`, if the name is free).
2. Build settings (already in `netlify.toml`): base directory empty, build command `npm run build`, publish directory `.next`, Node 22.
3. **Site configuration > Environment variables**, add:

   | Variable | Value | Scope |
   |----------|-------|-------|
   | `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Clerk publishable key (`pk_live_...` for production, `pk_test_...` works for a trial) | Builds + runtime. Public, do not mark as secret. |
   | `CLERK_SECRET_KEY` | Clerk secret key (`sk_...`) | Runtime (functions). Secret. |
   | `LIVEBLOCKS_SECRET_KEY` | Liveblocks secret key (`sk_...`) | Runtime (functions). Secret. |
   | `NEXT_PUBLIC_CLERK_SIGN_IN_URL` | `/sign-in` | Builds + runtime |
   | `NEXT_PUBLIC_CLERK_SIGN_UP_URL` | `/sign-up` | Builds + runtime |
   | `NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL` | `/dashboard` | Builds + runtime |
   | `NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL` | `/dashboard` | Builds + runtime |
   | `DEMO_ENABLED` | `true` (default) or `false` | Runtime, optional |

   If Netlify's secret scanning flags the publishable key (it is inlined into the client bundle by design), add `SECRETS_SCAN_OMIT_KEYS=NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`.
4. **Clerk dashboard:** a development instance (`pk_test_`) works on any domain, so the Netlify URL works straight away for a trial. For a production instance (`pk_live_`), Clerk requires a domain you own: add it under **Domains**, create the DNS records Clerk lists, and point that domain at the Netlify site. `*.netlify.app` cannot be used for a Clerk production instance.
5. Deploy. No secrets are needed at build time: only the public Clerk publishable key.

Boards are stored as Liveblocks rooms (metadata `ownerId`, `title`), not on disk, so they survive serverless deploys.

---

## Users and jobs-to-be-done

| User | Job |
|------|-----|
| Facilitator | Spin up a board quickly, invite collaborators, sketch structure live. |
| Contributor | Join without install friction; trust edits reconcile under concurrency. |

---

## Architecture (high level)

```
Browser (Next.js)
  ├── Clerk — session + identity
  ├── Liveblocks — room, presence, shared document sync
  └── Fabric.js — canvas scene graph + tools
```

Identity stays in Clerk; **collaborative state and the board list** live in Liveblocks (each board is a room with `ownerId` and `title` metadata). That separation keeps reviews straightforward: auth and billing-adjacent concerns do not get entangled with canvas CRDT-ish behavior.

---

## Tradeoffs (non-exhaustive)

| Decision | Rationale | Cost |
|----------|-----------|------|
| **Liveblocks vs. self-hosted WS + CRDT/OT** | Faster path to reliable presence and conflict handling at my current stage of the build. | Vendor lock-in; cost at scale; data residency needs explicit validation for regulated customers. |
| **Clerk vs. custom OAuth** | Smaller auth surface area for a focused reference implementation. | Less flexibility for exotic IdP flows without leaning on Clerk capabilities. |
| **Fabric.js vs. DOM/SVG-only** | Strong object-level editing model and hit testing for tools work. | Bundle weight; advanced scene operations take learning time. |
| **Zustand vs. Redux** | Less boilerplate for UI-local state that is not the collaborative source of truth. | Team discipline required to avoid duplicating Liveblocks state locally. |

---

## Security and operations

- **Secrets:** never commit keys; use `.env.local` (gitignored) and CI secrets for deploy targets.
- **Environment:** start from `.env.example` when present; document new variables when they are introduced.
- **Dependencies:** run `npm audit` before meaningful releases; treat major upgrades as scheduled risk.

---

## Provenance

This repository is maintained at `github.com/svdesilva/tafel` (formerly `miro-clone`; GitHub redirects the old URL). **This remote is canonical**. The narrative and tradeoff notes here are maintained alongside the code in this repository.

```bash
git clone https://github.com/svdesilva/tafel.git
cd tafel
```

---

## Local development

### Prerequisites

- Node.js **22** (see `.nvmrc`; CI and Netlify use 22, and `npm test` relies on Node 22's built-in TypeScript type stripping)
- Clerk + Liveblocks accounts (free tiers are fine for local work)

### Setup

```bash
npm ci
cp .env.example .env.local
```

Fill `CLERK_*` and Liveblocks keys from each vendor dashboard, then:

```bash
npm run dev
```

Open `http://localhost:3000`.

Checks (the same ones CI runs):

```bash
npm run lint && npm run typecheck && npm test
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_ZXhhbXBsZS5jbGVyay5hY2NvdW50cy5kZXYk npm run build   # placeholder key is enough to build
```

---

## Features (current)

- Signed-out landing page and a public demo board (guest identity, no account)
- Sign up / sign in (Clerk)
- Board CRUD (stored as Liveblocks rooms)
- Real-time canvas editing + live cursors
- Drawing tools (shapes, text, freehand) — see code for the exact tool matrix
- Undo / redo
- Participant avatars with server-assigned colours

---

## Docs in this repo

- [`ROADMAP.md`](ROADMAP.md)
- [`.github/BACKLOG.md`](.github/BACKLOG.md): ordered list of bigger upgrades
- [`docs/metrics-and-outcomes.md`](docs/metrics-and-outcomes.md)
- [`docs/release-checklist.md`](docs/release-checklist.md)

Cross-repo ADRs that are not code-bound live in [**decisions**](https://github.com/svdesilva/decisions).

---

## License

All rights reserved until a `LICENSE` file is added to the default branch.
