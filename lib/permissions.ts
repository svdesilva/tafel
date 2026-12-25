/**
 * Board permission model (see docs/board-permissions.md).
 *
 * The rules live here as pure functions so the Liveblocks auth endpoint, the
 * REST routes and the UI all derive access from the same place. Enforcement
 * happens server-side; the client only uses the result to adapt the UI.
 */

export type BoardRole = "owner" | "viewer" | "none";

/** Liveblocks permission presets, by name so this module stays dependency-free. */
export type RoomAccess = "FULL_ACCESS" | "READ_ACCESS";

export interface BoardLike {
  ownerId: string;
}

/**
 * - the owner edits
 * - any other signed-in user who knows the (unguessable) board id can view
 * - a missing board or an anonymous caller gets nothing
 */
export function resolveBoardRole(
  board: BoardLike | null | undefined,
  userId: string | null | undefined
): BoardRole {
  if (!board || !userId) return "none";
  return board.ownerId === userId ? "owner" : "viewer";
}

export function canEditBoard(role: BoardRole): boolean {
  return role === "owner";
}

export function canViewBoard(role: BoardRole): boolean {
  return role === "owner" || role === "viewer";
}

/** Permission preset to grant on the room, or `null` to refuse the session. */
export function roomAccessForRole(role: BoardRole): RoomAccess | null {
  switch (role) {
    case "owner":
      return "FULL_ACCESS";
    case "viewer":
      return "READ_ACCESS";
    case "none":
      return null;
  }
}
