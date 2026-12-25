import fs from "fs/promises";
import path from "path";

/**
 * Server-only access to the JSON-file board index used by the API routes.
 * This is a stand-in for a real database; keeping the read/write pair in one
 * place means the auth endpoint and the REST routes agree on the schema.
 */

export interface Board {
  id: string;
  title: string;
  ownerId: string;
  createdAt: number;
}

const DB_PATH = path.join(process.cwd(), "data", "boards.json");

export async function readBoards(): Promise<Board[]> {
  try {
    const raw = await fs.readFile(DB_PATH, "utf-8");
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export async function writeBoards(boards: Board[]): Promise<void> {
  await fs.mkdir(path.dirname(DB_PATH), { recursive: true });
  await fs.writeFile(DB_PATH, JSON.stringify(boards, null, 2));
}

export async function findBoard(boardId: string): Promise<Board | undefined> {
  const boards = await readBoards();
  return boards.find((b) => b.id === boardId);
}
