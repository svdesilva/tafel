// The dashboard's view of board storage. Two adapters, chosen by mode:
// the hosted one calls /api/boards (Liveblocks rooms, per signed-in user);
// the keyless one reads and writes this browser's storage.

import { browserKV } from "./local/browser";
import { createBoard, deleteBoard, listBoards, newId, renameBoard, saveObjects } from "./local/store";
import { DEFAULT_TEMPLATE_ID, buildTemplateObjects, type BoardTemplateId } from "./templates";

export interface BoardSummary {
  id: string;
  title: string;
  createdAt: number;
}

/** Thrown by the hosted adapter so the UI can tell a failed template seed (502) from other errors. */
export class BoardsClientError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "BoardsClientError";
  }
}

export interface BoardsClient {
  list(): Promise<BoardSummary[]>;
  create(title: string, template?: BoardTemplateId): Promise<BoardSummary>;
  remove(id: string): Promise<void>;
  /** Only the keyless adapter can rename today. */
  rename?(id: string, title: string): Promise<void>;
}

const hosted: BoardsClient = {
  async list() {
    const res = await fetch("/api/boards");
    if (!res.ok) throw new Error(`Could not load boards (${res.status})`);
    return res.json();
  },
  async create(title, template = DEFAULT_TEMPLATE_ID) {
    const res = await fetch("/api/boards", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, template }),
    });
    if (!res.ok) throw new BoardsClientError(`Could not create the board (${res.status})`, res.status);
    return res.json();
  },
  async remove(id) {
    await fetch(`/api/boards/${id}`, { method: "DELETE" });
  },
};

const local: BoardsClient = {
  async list() {
    return listBoards(browserKV());
  },
  async create(title, template = DEFAULT_TEMPLATE_ID) {
    const kv = browserKV();
    const board = createBoard(kv, title);
    // Seed the template into this browser's copy of the board, mirroring what
    // the hosted route does to the Liveblocks room.
    const objects = buildTemplateObjects(template, { createId: () => newId(), createdBy: "local" });
    if (objects.length > 0) {
      saveObjects(kv, board.id, Object.fromEntries(objects.map((obj) => [obj.id, obj])));
    }
    return board;
  },
  async remove(id) {
    deleteBoard(browserKV(), id);
  },
  async rename(id, title) {
    renameBoard(browserKV(), id, title);
  },
};

export function boardsClient(keyless: boolean): BoardsClient {
  return keyless ? local : hosted;
}
