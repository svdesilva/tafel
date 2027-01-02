// Room access rules for the Liveblocks auth endpoint.
//
// This module is deliberately dependency-free (no imports) so the rules can be
// unit-tested with `node --test` without booting Next.js, Clerk or Liveblocks.
//
// The policy:
// - Guests (no Clerk session) may only join the fixed public demo room(s).
// - Signed-in users may join the demo room and any board created through this
//   app (the caller must confirm the board exists via `isAppBoard`).
// - Nothing else is ever authorized. In particular, wildcard patterns are
//   rejected, because Liveblocks `session.allow("prefix*")` treats `*` as a
//   prefix wildcard.

export const DEMO_ROOM_PREFIX = "tafel-demo:";
export const DEMO_ROOM_ID = `${DEMO_ROOM_PREFIX}playground`;

/** The complete list of demo rooms. Guests can never create new ones. */
export const DEMO_ROOMS: readonly string[] = [DEMO_ROOM_ID];

/** Liveblocks room IDs this app will ever authorize. No `*`, no spaces. */
const ROOM_ID_PATTERN = /^[A-Za-z0-9_:-]{1,128}$/;

export type AccessDecision =
  | { kind: "deny"; status: 400 | 401 | 403; reason: string }
  | { kind: "demo" }
  | { kind: "board" };

export function isValidRoomId(room: unknown): room is string {
  return typeof room === "string" && ROOM_ID_PATTERN.test(room);
}

export function isDemoRoom(room: unknown): boolean {
  return typeof room === "string" && DEMO_ROOMS.includes(room);
}

/**
 * Decide whether a request for `room` may proceed.
 * - `demo`: authorize the demo room for this caller (guest or signed in).
 * - `board`: caller is signed in; the route must still check the board exists
 *   and was created by this app before authorizing.
 * - `deny`: respond with the given status.
 */
export function decideRoomAccess(input: {
  room: unknown;
  userId: string | null | undefined;
  demoEnabled: boolean;
}): AccessDecision {
  const { room, userId, demoEnabled } = input;

  if (!isValidRoomId(room)) {
    return { kind: "deny", status: 400, reason: "Invalid room" };
  }

  if (room.startsWith(DEMO_ROOM_PREFIX)) {
    if (!demoEnabled) {
      return { kind: "deny", status: 403, reason: "Demo is disabled" };
    }
    if (!isDemoRoom(room)) {
      // Caps the number of demo rooms: unknown demo IDs are never created.
      return { kind: "deny", status: 403, reason: "Unknown demo room" };
    }
    return { kind: "demo" };
  }

  if (!userId) {
    return { kind: "deny", status: 401, reason: "Sign in to open this board" };
  }

  return { kind: "board" };
}

/** A room counts as an app board only if it was created with an owner. */
export function isAppBoard(metadata: Record<string, unknown> | null | undefined): boolean {
  const ownerId = metadata?.ownerId;
  return typeof ownerId === "string" && ownerId.length > 0;
}

/** Reads the DEMO_ENABLED env var. The demo is on unless explicitly disabled. */
export function isDemoEnabled(value: string | undefined): boolean {
  if (value === undefined) return true;
  return !["false", "0", "off", "no"].includes(value.trim().toLowerCase());
}

export const MAX_TITLE_LENGTH = 80;

/** Normalises a user-supplied board title (Liveblocks metadata values cap at 256 chars). */
export function sanitizeTitle(raw: unknown): string {
  if (typeof raw !== "string") return "Untitled board";
  const cleaned = raw.replace(/\s+/g, " ").trim().slice(0, MAX_TITLE_LENGTH).trim();
  return cleaned.length > 0 ? cleaned : "Untitled board";
}
