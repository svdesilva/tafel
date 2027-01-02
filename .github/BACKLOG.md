# Backlog

Ordered by value for the effort. Each item should land as its own PR with tests for any logic it adds.

1. **Free hosted realtime backend.** Keyless boards only sync inside one browser. Add a third `BoardSync` adapter that works across devices without paid accounts: the best fit is a Yjs document per board over `y-webrtc` (peer-to-peer, public signalling) or a small WebSocket relay (PartyKit / Cloudflare Durable Objects free tier), with share-by-link rooms and `y-indexeddb` for offline. The adapter interface in `lib/sync/context.tsx` already isolates this from the canvas.
2. **Keyless storage hardening.** Move board documents from `localStorage` (about 5 MB, synchronous) to IndexedDB, add JSON import/export of a board so it can be moved between browsers, and warn when storage is nearly full.
3. **Demo board hygiene.** Seed the demo room with a starter layout and reset it on a schedule (a Netlify scheduled function calling the Liveblocks REST API to replace storage), plus a per-room object cap so one visitor cannot flood it. Today anyone can clear the demo board.
4. **Board sharing permissions.** Replace "any signed-in user with the link can edit" with explicit access: owner invites by email, read-only vs edit links, and a revocable share token. Enforce in `/api/liveblocks-auth` (`session.READ_ACCESS` for viewers) and record grants in room `usersAccesses`.
5. **Export SVG.** PNG export of the whole board shipped; add SVG via Fabric.js `toSVG` and an export menu.
6. **Templates.** A handful of starter boards (retro, brainstorm, user journey, 2x2 prioritisation) stored as JSON and copied into a new room's storage on creation. Reuse the same mechanism for the demo seed in item 1.
7. **Mobile and touch.** Pinch-zoom and two-finger pan, a bottom toolbar on narrow screens, larger hit targets, and long-press for the context actions. Today the canvas assumes a mouse.
8. **Comments.** Pin threads to a point or object using Liveblocks Comments (threads, mentions, resolve), gated on signed-in users; guests can read but not post.
9. **Observability.** Client error reporting for auth and room-join failures, and a lightweight metric for time-to-first-sync, matching `docs/metrics-and-outcomes.md`.
10. **Performance budget.** Measure boards with 1,000+ objects: batch storage updates, virtualise off-screen objects, and set an interaction latency target.
11. **Rate limiting for guest auth.** Per-IP limits on `/api/liveblocks-auth` need shared state across serverless instances (for example Netlify Blobs or an edge KV); worth adding once demo traffic justifies it.
