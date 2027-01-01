# Backlog

Ordered by value for the effort. Each item should land as its own PR with tests for any logic it adds.

1. **Demo board hygiene.** Seed the demo room with a starter layout and reset it on a schedule (a Netlify scheduled function calling the Liveblocks REST API to replace storage), plus a per-room object cap so one visitor cannot flood it. Today anyone can clear the demo board.
2. **Board sharing permissions.** Replace "any signed-in user with the link can edit" with explicit access: owner invites by email, read-only vs edit links, and a revocable share token. Enforce in `/api/liveblocks-auth` (`session.READ_ACCESS` for viewers) and record grants in room `usersAccesses`.
3. **Export PNG and SVG.** Fabric.js already exposes `toDataURL` and `toSVG`; add an export menu that renders the whole board bounds (not just the viewport) and names the file after the board title.
4. **Templates.** A handful of starter boards (retro, brainstorm, user journey, 2x2 prioritisation) stored as JSON and copied into a new room's storage on creation. Reuse the same mechanism for the demo seed in item 1.
5. **Mobile and touch.** Pinch-zoom and two-finger pan, a bottom toolbar on narrow screens, larger hit targets, and long-press for the context actions. Today the canvas assumes a mouse.
6. **Comments.** Pin threads to a point or object using Liveblocks Comments (threads, mentions, resolve), gated on signed-in users; guests can read but not post.
7. **Observability.** Client error reporting for auth and room-join failures, and a lightweight metric for time-to-first-sync, matching `docs/metrics-and-outcomes.md`.
8. **Performance budget.** Measure boards with 1,000+ objects: batch storage updates, virtualise off-screen objects, and set an interaction latency target.
9. **Rate limiting for guest auth.** Per-IP limits on `/api/liveblocks-auth` need shared state across serverless instances (for example Netlify Blobs or an edge KV); worth adding once demo traffic justifies it.
