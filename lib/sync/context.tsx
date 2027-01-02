"use client";

import { createContext, useContext } from "react";

/** A canvas object as stored by either backend: a flat JSON record. */
export type SyncObject = {
  [key: string]: string | number | boolean | null | undefined;
  id: string;
  type: string;
};

export interface SyncUser {
  id: string;
  name: string;
  color: string;
  avatar?: string;
  cursor: { x: number; y: number } | null;
}

/**
 * Everything the board UI needs from a realtime backend. Two adapters provide
 * it: LocalSync (browser storage + BroadcastChannel, no keys) and
 * LiveblocksSync (Liveblocks rooms, cross-device).
 */
export interface BoardSync {
  objects: { forEach(callback: (value: unknown, id: string) => void): void } | null;
  addObject(object: SyncObject): void;
  updateObject(id: string, updates: Partial<SyncObject>): void;
  removeObject(id: string): void;
  setCursor(cursor: { x: number; y: number } | null): void;
  self: { name: string; color: string; avatar?: string } | null;
  others: readonly SyncUser[];
  undo(): void;
  redo(): void;
  canUndo: boolean;
  canRedo: boolean;
  /**
   * False for read-only sessions (docs/board-permissions.md). The backend
   * refuses writes either way; the UI uses this to stop offering them.
   */
  canWrite: boolean;
}

export const BoardSyncContext = createContext<BoardSync | null>(null);

export function useBoardSync(): BoardSync {
  const value = useContext(BoardSyncContext);
  if (!value) throw new Error("useBoardSync must be used inside a sync provider");
  return value;
}
