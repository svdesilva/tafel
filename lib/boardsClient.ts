// The dashboard's view of board storage. Two adapters, chosen by mode:
// the hosted one calls /api/boards (Liveblocks rooms, per signed-in user);
// the keyless one reads and writes this browser's storage.

import { browserKV } from "./local/browser";
import { createBoard, deleteBoard, listBoards, renameBoard } from "./local/store";

export interface BoardSummary {
  id: string;
  title: string;
  createdAt: number;
}

export interface BoardsClient {
  list(): Promise<BoardSummary[]>;
  create(title: string): Promise<BoardSummary>;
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
  async create(title) {
    const res = await fetch("/api/boards", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
    if (!res.ok) throw new Error(`Could not create the board (${res.status})`);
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
  async create(title) {
    return createBoard(browserKV(), title);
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
