import { nanoid } from "nanoid";
import { LiveblocksError, type RoomData } from "@liveblocks/node";
import { getLiveblocks } from "./liveblocks";
import { isAppBoard } from "./access";

// Boards are stored as Liveblocks rooms with `title` and `ownerId` metadata.
// This replaces the old `data/boards.json` file, which cannot persist on
// serverless hosts such as Netlify (read-only, per-instance filesystem).

export interface Board {
  id: string;
  title: string;
  ownerId: string;
  createdAt: number;
}

function toBoard(room: RoomData): Board | null {
  if (!isAppBoard(room.metadata)) return null;
  const title = room.metadata.title;
  return {
    id: room.id,
    title: typeof title === "string" ? title : "Untitled board",
    ownerId: room.metadata.ownerId as string,
    createdAt: new Date(room.createdAt).getTime(),
  };
}

export async function listBoards(ownerId: string): Promise<Board[]> {
  const page = await getLiveblocks().getRooms({
    query: { metadata: { ownerId } },
    limit: 100,
  });
  return page.data
    .map(toBoard)
    .filter((b): b is Board => b !== null)
    .sort((a, b) => b.createdAt - a.createdAt);
}

export async function createBoard(ownerId: string, title: string): Promise<Board> {
  const room = await getLiveblocks().createRoom(nanoid(), {
    // Access is granted per session by /api/liveblocks-auth, not by room defaults.
    defaultAccesses: [],
    metadata: { ownerId, title },
  });
  const board = toBoard(room);
  if (!board) throw new Error("Created room is missing board metadata");
  return board;
}

/** Returns the board, or null when the room does not exist or is not an app board. */
export async function getBoard(boardId: string): Promise<Board | null> {
  try {
    return toBoard(await getLiveblocks().getRoom(boardId));
  } catch (error) {
    if (error instanceof LiveblocksError && error.status === 404) return null;
    throw error;
  }
}

export async function deleteBoard(boardId: string): Promise<void> {
  await getLiveblocks().deleteRoom(boardId);
}
