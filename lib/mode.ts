// Which backend this deployment runs on.
//
// Keyless (the default): no accounts and no environment variables. Boards live
// in the visitor's browser and sync between tabs over BroadcastChannel.
// Hosted: Clerk (sign-in) + Liveblocks (cross-device realtime), used only when
// BOTH keys are configured. Dependency-free so it can be unit-tested.

type Env = Record<string, string | undefined>;

export type AppMode = "keyless" | "hosted";

export function resolveMode(env: Env): AppMode {
  const clerk = env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim();
  const liveblocks = env.LIVEBLOCKS_SECRET_KEY?.trim();
  return clerk && liveblocks ? "hosted" : "keyless";
}

/** Server-side only: LIVEBLOCKS_SECRET_KEY is never exposed to the browser. */
export function isKeyless(): boolean {
  return resolveMode(process.env) === "keyless";
}

/** API routes only exist in hosted mode; keyless boards never touch the server. */
export function keylessResponse(): Response {
  return new Response("This deployment runs without a backend: boards are stored in the browser.", {
    status: 404,
  });
}
