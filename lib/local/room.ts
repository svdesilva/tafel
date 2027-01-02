// Keyless realtime: one LocalRoom per open board per tab. Canvas state is
// persisted to the browser's storage and mirrored to the other tabs/windows
// of the same browser over a BroadcastChannel, together with live cursors and
// presence. No server is involved, so nothing here crosses devices.
//
// Pure logic over injected storage, channel and clock: unit-tested with
// `node --test` (Node ships a real BroadcastChannel).

import { loadObjects, saveObjects, newId } from "./store.ts";
import type { BoardObjects, KV, StoredObject, StoredValue } from "./store.ts";

export interface ChannelLike {
  postMessage(message: unknown): void;
  close(): void;
  onmessage: ((event: { data: unknown }) => void) | null;
}

export interface Cursor {
  x: number;
  y: number;
}

export interface Peer {
  id: string;
  name: string;
  color: string;
  cursor: Cursor | null;
  seenAt: number;
}

export interface RoomSnapshot {
  objects: ReadonlyMap<string, StoredObject>;
  others: readonly Peer[];
  canUndo: boolean;
  canRedo: boolean;
}

type Message =
  | { t: "set"; from: string; id: string; value: StoredObject | null }
  | { t: "presence"; from: string; name: string; color: string; cursor: Cursor | null }
  | { t: "hello"; from: string }
  | { t: "bye"; from: string };

interface HistoryEntry {
  id: string;
  before: StoredObject | null;
  after: StoredObject | null;
  at: number;
  merge: boolean;
}

export const PEER_TIMEOUT_MS = 15_000;
export const HEARTBEAT_MS = 4_000;
/** Rapid edits to one object (typing, nudging) collapse into one undo step. */
export const MERGE_WINDOW_MS = 600;
const MAX_HISTORY = 200;

export function channelName(boardId: string): string {
  return `tafel:room:${boardId}`;
}

function isCursor(value: unknown): value is Cursor | null {
  if (value === null) return true;
  if (typeof value !== "object") return false;
  const c = value as Record<string, unknown>;
  return Number.isFinite(c.x) && Number.isFinite(c.y);
}

function parseMessage(data: unknown): Message | null {
  if (typeof data !== "object" || data === null) return null;
  const m = data as Record<string, unknown>;
  if (typeof m.from !== "string" || !m.from) return null;
  switch (m.t) {
    case "set": {
      if (typeof m.id !== "string" || !m.id) return null;
      const value = m.value as StoredObject | null;
      if (value !== null && (typeof value !== "object" || value.id !== m.id)) return null;
      return { t: "set", from: m.from, id: m.id, value };
    }
    case "presence":
      if (typeof m.name !== "string" || typeof m.color !== "string" || !isCursor(m.cursor)) return null;
      return { t: "presence", from: m.from, name: m.name, color: m.color, cursor: m.cursor };
    case "hello":
    case "bye":
      return { t: m.t, from: m.from };
    default:
      return null;
  }
}

export interface LocalRoomOptions {
  boardId: string;
  kv: KV;
  channel: ChannelLike;
  self: { name: string; color: string };
  connectionId?: string;
  now?: () => number;
}

export class LocalRoom {
  readonly connectionId: string;
  readonly self: { name: string; color: string };

  private readonly boardId: string;
  private readonly kv: KV;
  private readonly channel: ChannelLike;
  private readonly now: () => number;
  private readonly objects = new Map<string, StoredObject>();
  private readonly peers = new Map<string, Peer>();
  private readonly listeners = new Set<() => void>();
  private undoStack: HistoryEntry[] = [];
  private redoStack: HistoryEntry[] = [];
  private cursor: Cursor | null = null;
  private snapshot: RoomSnapshot;
  private closed = false;

  constructor(options: LocalRoomOptions) {
    this.boardId = options.boardId;
    this.kv = options.kv;
    this.channel = options.channel;
    this.self = options.self;
    this.connectionId = options.connectionId ?? newId(12);
    this.now = options.now ?? Date.now;

    for (const [id, value] of Object.entries(loadObjects(this.kv, this.boardId))) {
      this.objects.set(id, value);
    }
    this.snapshot = this.buildSnapshot();

    this.channel.onmessage = (event) => this.receive(event.data);
    this.post({ t: "hello", from: this.connectionId });
    this.announce();
  }

  // ---- React bindings (useSyncExternalStore) ----

  getSnapshot = (): RoomSnapshot => this.snapshot;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };

  // ---- Canvas document ----

  add = (object: StoredObject): void => {
    this.commit(object.id, { ...object }, false);
  };

  update = (id: string, updates: Record<string, StoredValue>): void => {
    const current = this.objects.get(id);
    if (!current) return;
    this.commit(id, { ...current, ...updates, id }, true);
  };

  remove = (id: string): void => {
    if (!this.objects.has(id)) return;
    this.commit(id, null, false);
  };

  undo = (): void => {
    const entry = this.undoStack.pop();
    if (!entry) return;
    this.redoStack.push(entry);
    this.apply(entry.id, entry.before, true);
  };

  redo = (): void => {
    const entry = this.redoStack.pop();
    if (!entry) return;
    entry.merge = false;
    this.undoStack.push(entry);
    this.apply(entry.id, entry.after, true);
  };

  // ---- Presence ----

  setCursor = (cursor: Cursor | null): void => {
    this.cursor = cursor;
    this.announce();
  };

  /** Call on a timer: re-announces this tab and forgets tabs that went quiet. */
  heartbeat = (): void => {
    this.announce();
    const cutoff = this.now() - PEER_TIMEOUT_MS;
    let pruned = false;
    for (const [id, peer] of this.peers) {
      if (peer.seenAt < cutoff) {
        this.peers.delete(id);
        pruned = true;
      }
    }
    if (pruned) this.emit();
  };

  close = (): void => {
    if (this.closed) return;
    this.post({ t: "bye", from: this.connectionId });
    this.closed = true;
    this.channel.onmessage = null;
    this.channel.close();
    this.listeners.clear();
  };

  // ---- Internals ----

  private commit(id: string, after: StoredObject | null, mergeable: boolean): void {
    const before = this.objects.get(id) ?? null;
    const at = this.now();
    const last = this.undoStack[this.undoStack.length - 1];
    if (mergeable && last && last.merge && last.id === id && at - last.at <= MERGE_WINDOW_MS) {
      last.after = after;
      last.at = at;
    } else {
      this.undoStack.push({ id, before, after, at, merge: mergeable });
      if (this.undoStack.length > MAX_HISTORY) this.undoStack.shift();
    }
    this.redoStack = [];
    this.apply(id, after, true);
  }

  private apply(id: string, value: StoredObject | null, local: boolean): void {
    if (value === null) this.objects.delete(id);
    else this.objects.set(id, value);

    if (local) {
      this.persist();
      this.post({ t: "set", from: this.connectionId, id, value });
    }
    this.emit();
  }

  private persist(): void {
    const plain: BoardObjects = {};
    for (const [id, value] of this.objects) plain[id] = value;
    try {
      saveObjects(this.kv, this.boardId, plain);
    } catch {
      // Storage full or unavailable: the board keeps working for this session.
    }
  }

  private receive(data: unknown): void {
    if (this.closed) return;
    const message = parseMessage(data);
    if (!message || message.from === this.connectionId) return;

    switch (message.t) {
      case "set":
        this.apply(message.id, message.value, false);
        return;
      case "hello":
        this.announce();
        return;
      case "presence":
        this.peers.set(message.from, {
          id: message.from,
          name: message.name,
          color: message.color,
          cursor: message.cursor,
          seenAt: this.now(),
        });
        this.emit();
        return;
      case "bye":
        if (this.peers.delete(message.from)) this.emit();
        return;
    }
  }

  private announce(): void {
    this.post({
      t: "presence",
      from: this.connectionId,
      name: this.self.name,
      color: this.self.color,
      cursor: this.cursor,
    });
  }

  private post(message: Message): void {
    if (this.closed) return;
    try {
      this.channel.postMessage(message);
    } catch {
      // A closed or unsupported channel only costs cross-tab sync.
    }
  }

  private buildSnapshot(): RoomSnapshot {
    return {
      objects: new Map(this.objects),
      others: [...this.peers.values()].sort((a, b) => a.id.localeCompare(b.id)),
      canUndo: this.undoStack.length > 0,
      canRedo: this.redoStack.length > 0,
    };
  }

  private emit(): void {
    this.snapshot = this.buildSnapshot();
    for (const listener of [...this.listeners]) listener();
  }
}

/** Stand-in when BroadcastChannel is unavailable: the board still works in one tab. */
export function nullChannel(): ChannelLike {
  return { postMessage: () => {}, close: () => {}, onmessage: null };
}
