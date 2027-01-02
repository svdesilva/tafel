// Keyless board storage: boards and their canvas documents live in the
// browser (localStorage). Pure logic over a tiny key-value interface, so it is
// unit-tested with `node --test` and no DOM.

export interface KV {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface LocalBoard {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
}

export type StoredValue = string | number | boolean | null | undefined;
export type StoredObject = { [key: string]: StoredValue; id: string; type: string };
export type BoardObjects = Record<string, StoredObject>;

export const BOARDS_KEY = "tafel:boards";
export const GUEST_KEY = "tafel:guest";
export const SCRATCH_BOARD_ID = "scratch";
export const MAX_TITLE_LENGTH = 80;

const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const ID_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

export function isValidBoardId(id: unknown): id is string {
  return typeof id === "string" && ID_PATTERN.test(id);
}

export function boardDocKey(id: string): string {
  return `tafel:board:${id}`;
}

export function newId(length = 16): string {
  const bytes = new Uint8Array(length);
  globalThis.crypto.getRandomValues(bytes);
  let out = "";
  for (const b of bytes) out += ID_ALPHABET[b % ID_ALPHABET.length];
  return out;
}

export function cleanTitle(title: unknown): string {
  const text = typeof title === "string" ? title.replace(/\s+/g, " ").trim() : "";
  return (text || "Untitled board").slice(0, MAX_TITLE_LENGTH);
}

function readJson(kv: KV, key: string): unknown {
  try {
    const raw = kv.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null; // Corrupt or unavailable storage reads as empty.
  }
}

function isBoard(value: unknown): value is LocalBoard {
  if (typeof value !== "object" || value === null) return false;
  const b = value as Record<string, unknown>;
  return isValidBoardId(b.id) && typeof b.title === "string" && typeof b.createdAt === "number";
}

/** Boards in this browser, newest first. */
export function listBoards(kv: KV): LocalBoard[] {
  const raw = readJson(kv, BOARDS_KEY);
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(isBoard)
    .map((b) => ({ ...b, updatedAt: typeof b.updatedAt === "number" ? b.updatedAt : b.createdAt }))
    .sort((a, b) => b.createdAt - a.createdAt);
}

function writeBoards(kv: KV, boards: LocalBoard[]): void {
  kv.setItem(BOARDS_KEY, JSON.stringify(boards));
}

export function getBoard(kv: KV, id: string): LocalBoard | null {
  return listBoards(kv).find((b) => b.id === id) ?? null;
}

export function createBoard(
  kv: KV,
  title: unknown,
  options: { id?: string; now?: number } = {}
): LocalBoard {
  const id = options.id ?? newId();
  if (!isValidBoardId(id)) throw new Error("Invalid board id");
  const existing = getBoard(kv, id);
  if (existing) return existing;
  const now = options.now ?? Date.now();
  const board: LocalBoard = { id, title: cleanTitle(title), createdAt: now, updatedAt: now };
  writeBoards(kv, [board, ...listBoards(kv)]);
  return board;
}

export function renameBoard(kv: KV, id: string, title: unknown, now = Date.now()): LocalBoard | null {
  const boards = listBoards(kv);
  const board = boards.find((b) => b.id === id);
  if (!board) return null;
  board.title = cleanTitle(title);
  board.updatedAt = now;
  writeBoards(kv, boards);
  return board;
}

/** Removes the board and its canvas document. Returns false when it did not exist. */
export function deleteBoard(kv: KV, id: string): boolean {
  const boards = listBoards(kv);
  const rest = boards.filter((b) => b.id !== id);
  kv.removeItem(boardDocKey(id));
  if (rest.length === boards.length) return false;
  writeBoards(kv, rest);
  return true;
}

export function loadObjects(kv: KV, id: string): BoardObjects {
  const raw = readJson(kv, boardDocKey(id));
  const objects = (raw as { objects?: unknown } | null)?.objects;
  if (typeof objects !== "object" || objects === null || Array.isArray(objects)) return {};
  const out: BoardObjects = {};
  for (const [key, value] of Object.entries(objects as Record<string, unknown>)) {
    if (typeof value === "object" && value !== null && (value as StoredObject).id === key) {
      out[key] = value as StoredObject;
    }
  }
  return out;
}

export function saveObjects(kv: KV, id: string, objects: BoardObjects): void {
  kv.setItem(boardDocKey(id), JSON.stringify({ v: 1, objects }));
}

/** In-memory KV, used when localStorage is unavailable (private mode) and in tests. */
export function memoryKV(): KV {
  const map = new Map<string, string>();
  return {
    getItem: (key) => (map.has(key) ? map.get(key)! : null),
    setItem: (key, value) => void map.set(key, value),
    removeItem: (key) => void map.delete(key),
  };
}
