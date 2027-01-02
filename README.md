# Tafel: a real-time collaborative whiteboard

**Try it in your browser:** [trytafel.netlify.app](https://trytafel.netlify.app/) (no account, keys or sign-up needed).

This repository is a **reference build** for collaboration product work end-to-end: crisp problem framing, explicit tradeoffs, and a codebase that is straightforward for engineers to extend.

For reviewers: start with **Tradeoffs** and the docs in `/docs`.

---

## Executive summary

**Problem:** Remote and hybrid teams still lose alignment on visual work. Screensharing is broadcast-only; async screenshots go stale; “everyone edits a file” breaks down under concurrency.

**What shipped here:** Anyone can create boards, collaborate in real time with presence, and edit a shared canvas (vector tooling, undo/redo). It runs in two modes: **keyless** (the default: no accounts, boards in the browser, live sync between tabs and windows) and **hosted** (optional Clerk + Liveblocks keys: sign-in and realtime across devices). The focus is **reliable shared state** and **identifiable participants**, not feature parity with mature whiteboard incumbents.

**What is intentionally not in v1:** Enterprise admin, compliance packaging, mobile-native clients, deep enterprise IdP edge cases — see [`ROADMAP.md`](ROADMAP.md).

**Stack:** Next.js, Fabric.js (canvas), Zustand, Tailwind + shadcn/ui. Keyless mode uses browser storage + BroadcastChannel; hosted mode uses Clerk (identity) and Liveblocks (rooms + presence).

---

## Run it locally

```bash
npm ci && npm run dev
```

That is all: no keys, no `.env` file. Open `http://localhost:3000`, create a board, then open the same board in a second window to watch edits and cursors sync.

---

## Two modes

The mode is chosen from the environment (`lib/mode.ts`): **hosted** only when both `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `LIVEBLOCKS_SECRET_KEY` are set, otherwise **keyless**.

### Keyless (default, zero configuration)

- No sign-in. Each visitor gets a guest identity (a random name and colour such as "Quiet Heron (guest)") kept in `localStorage`.
- Boards are stored in the browser (`localStorage`): create, rename, delete and list them on `/dashboard`, open them at `/board/[id]`. `/demo` opens a personal scratch board.
- The canvas works fully, with undo/redo (Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z) and PNG export.
- Realtime works **between tabs and windows of the same browser** over `BroadcastChannel`: shared canvas state, live cursors and the avatar stack. Open a board in two windows to see it.
- **Limits, stated plainly:** keyless boards live in this browser only. A board link does not open on another device or in another browser, nothing is synced to a server, and clearing site data deletes the boards. Cross-device realtime needs the optional Liveblocks + Clerk keys below.
- Clerk and Liveblocks never run: no `ClerkProvider`, no Clerk middleware, and the `/api/*` routes answer 404.

### Hosted (optional: Clerk + Liveblocks keys)

Set the keys from `.env.example` and the app switches to accounts and cross-device realtime:

- Sign up / sign in with Clerk; boards are stored as Liveblocks rooms (metadata `ownerId`, `title`) and shared by link with other signed-in users.
- `/demo` opens one shared, public Liveblocks room without an account. Guests get a random name and colour kept in an `httpOnly` cookie, and the auth endpoint (`app/api/liveblocks-auth/route.ts`) authorizes guests for **exactly one allow-listed room**, `tafel-demo:playground`. The rules live in `lib/access.ts` and are unit-tested.
- The demo board is public and may be wiped at any time. Set `DEMO_ENABLED=false` to switch guest access off; each guest counts as a Liveblocks monthly active user.

---

## Deploy on Netlify

**No environment variables are needed.** `netlify.toml` configures everything; Netlify's Next.js runtime is detected automatically.

1. In Netlify: **Add new project > Import an existing project**, pick this repository. Site name: `trytafel` (URL `https://trytafel.netlify.app/`).
2. Leave the build settings as detected (they come from `netlify.toml`: build command `npm run build`, publish directory `.next`, Node 22). Do not add any environment variables.
3. Deploy. The site runs in keyless mode.

### Optional: cross-device realtime

To add accounts and realtime across devices, create free Clerk and Liveblocks accounts and add these under **Site configuration > Environment variables** (all scopes), then redeploy:

| Variable | Value |
|----------|-------|
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Clerk publishable key (`pk_test_...` or `pk_live_...`). Public, do not mark as secret. |
| `CLERK_SECRET_KEY` | Clerk secret key (`sk_...`). Secret. |
| `LIVEBLOCKS_SECRET_KEY` | Liveblocks secret key (`sk_...`). Secret. |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL` | `/sign-in` |
| `NEXT_PUBLIC_CLERK_SIGN_UP_URL` | `/sign-up` |
| `NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL` | `/dashboard` |
| `NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL` | `/dashboard` |
| `DEMO_ENABLED` | `true` (default) or `false`, optional |

Both `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `LIVEBLOCKS_SECRET_KEY` must be set for hosted mode; with only one, the site stays keyless. If Netlify's secret scanning flags the publishable key (it is inlined into the client bundle by design), add `SECRETS_SCAN_OMIT_KEYS=NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`. A Clerk development instance (`pk_test_`) works on any domain; a production instance (`pk_live_`) needs a domain you own, `*.netlify.app` cannot be used.

Boards made in keyless mode stay in the browser and are not migrated when keys are added later.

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
  ├── Fabric.js: canvas scene graph + tools
  └── BoardSync adapter (lib/sync/context.tsx), chosen by mode
        ├── LocalSync: localStorage + BroadcastChannel (keyless)
        └── LiveblocksSync: Liveblocks room + Clerk session (hosted)
```

The board UI (canvas, toolbar, cursors, avatars) only talks to the `BoardSync` interface: objects, add/update/remove, cursor presence, undo/redo. The keyless adapter is `lib/local/room.ts` (pure logic, unit-tested with a real `BroadcastChannel`) over `lib/local/store.ts`; the hosted adapter wraps the Liveblocks hooks.

In hosted mode, identity stays in Clerk; **collaborative state and the board list** live in Liveblocks (each board is a room with `ownerId` and `title` metadata). That separation keeps reviews straightforward: auth and billing-adjacent concerns do not get entangled with canvas CRDT-ish behavior.

---

## Tradeoffs (non-exhaustive)

| Decision | Rationale | Cost |
|----------|-----------|------|
| **Keyless default (browser storage + BroadcastChannel)** | The deployed site works with no accounts, keys or backend, and the two-window demo still shows live sync. | Boards stay in one browser; last write wins; no cross-device collaboration without the hosted keys. |
| **Liveblocks vs. self-hosted WS + CRDT/OT** | Faster path to reliable presence and conflict handling at my current stage of the build. | Vendor lock-in; cost at scale; data residency needs explicit validation for regulated customers. |
| **Clerk vs. custom OAuth** | Smaller auth surface area for a focused reference implementation. | Less flexibility for exotic IdP flows without leaning on Clerk capabilities. |
| **Fabric.js vs. DOM/SVG-only** | Strong object-level editing model and hit testing for tools work. | Bundle weight; advanced scene operations take learning time. |
| **Zustand vs. Redux** | Less boilerplate for UI-local state that is not the collaborative source of truth. | Team discipline required to avoid duplicating Liveblocks state locally. |

---

## Security and operations

- **Secrets:** never commit keys; use `.env.local` (gitignored) and CI secrets for deploy targets.
- **Environment:** start from `.env.example` when present; document new variables when they are introduced.
- **Dependencies:** run `npm audit` before meaningful releases; treat major upgrades as scheduled risk.
- **Client error reporting:** auth, room-join and sync failures on the board page go through `lib/report-error.ts` as structured reports (`kind`, message, small context, URL, timestamp). They always hit the console; set `NEXT_PUBLIC_ERROR_REPORT_URL` to also POST them to an ingestion endpoint via `navigator.sendBeacon`. Reports never include document contents or keys.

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
- Optional: Clerk + Liveblocks accounts (free tiers are fine) for hosted mode

### Setup

```bash
npm ci
npm run dev
```

Open `http://localhost:3000`. For hosted mode, `cp .env.example .env.local` and fill in the Clerk and Liveblocks keys first.

Checks (the same ones CI runs):

```bash
npm run lint && npm run typecheck && npm test
npm run build   # needs no environment variables
```

---

## Features (current)

- Keyless by default: guest identity, boards in the browser (create, rename, delete), live sync and cursors between tabs and windows
- Optional hosted mode: sign up / sign in (Clerk), boards as Liveblocks rooms, cross-device realtime, public demo room
- Starter templates for new boards (blank, kanban, retrospective)
- Drawing tools: sticky notes, rectangles, circles, arrows, freehand pen, text
- Undo / redo, PNG export of the whole board
- Participant avatars and live cursors
- Pan (space + drag), wheel zoom, and zoom controls (in / out, 100%, fit to content)
- Keyboard shortcuts for tools and editing (press `?` on a board for the full list)

---

## Docs in this repo

- [`ROADMAP.md`](ROADMAP.md)
- [`.github/BACKLOG.md`](.github/BACKLOG.md): ordered list of bigger upgrades
- [`docs/metrics-and-outcomes.md`](docs/metrics-and-outcomes.md)
- [`docs/release-checklist.md`](docs/release-checklist.md)
- [`docs/board-permissions.md`](docs/board-permissions.md) — owner edits, link holders view, enforced at the Liveblocks auth endpoint

Cross-repo ADRs that are not code-bound live in [**decisions**](https://github.com/svdesilva/decisions).

---

## License

All rights reserved until a `LICENSE` file is added to the default branch.
