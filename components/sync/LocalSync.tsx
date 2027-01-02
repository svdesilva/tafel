"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { throttle } from "lodash";
import { BoardSyncContext, type BoardSync, type SyncObject } from "@/lib/sync/context";
import { browserKV, getGuest } from "@/lib/local/browser";
import {
  HEARTBEAT_MS,
  LocalRoom,
  channelName,
  nullChannel,
  type ChannelLike,
  type RoomSnapshot,
} from "@/lib/local/room";
import type { StoredObject, StoredValue } from "@/lib/local/store";

const EMPTY: RoomSnapshot = { objects: new Map(), others: [], canUndo: false, canRedo: false };

function openChannel(boardId: string): ChannelLike {
  if (typeof BroadcastChannel === "undefined") return nullChannel();
  return new BroadcastChannel(channelName(boardId)) as unknown as ChannelLike;
}

function Connected({ room, children }: { room: LocalRoom; children: React.ReactNode }) {
  const snapshot = useSyncExternalStore(room.subscribe, room.getSnapshot, () => EMPTY);

  // Stable for the lifetime of the room: the canvas wires its handlers up once.
  const actions = useMemo(
    () => ({
      addObject: (object: SyncObject) => room.add(object as StoredObject),
      updateObject: (id: string, updates: Partial<SyncObject>) =>
        room.update(id, updates as Record<string, StoredValue>),
      removeObject: room.remove,
      setCursor: throttle(room.setCursor, 30),
      undo: room.undo,
      redo: room.redo,
      self: room.self,
      // Keyless boards live in this browser, so the visitor always owns them.
      canWrite: true,
    }),
    [room]
  );

  const value = useMemo<BoardSync>(
    () => ({
      ...actions,
      objects: snapshot.objects,
      others: snapshot.others,
      canUndo: snapshot.canUndo,
      canRedo: snapshot.canRedo,
    }),
    [actions, snapshot]
  );

  return <BoardSyncContext.Provider value={value}>{children}</BoardSyncContext.Provider>;
}

interface LocalSyncProps {
  boardId: string;
  fallback: React.ReactNode;
  children: React.ReactNode;
}

/** Keyless adapter: this browser's storage, synced across its tabs and windows. */
export default function LocalSync({ boardId, fallback, children }: LocalSyncProps) {
  const [room, setRoom] = useState<LocalRoom | null>(null);

  useEffect(() => {
    const kv = browserKV();
    const guest = getGuest(kv);
    const next = new LocalRoom({
      boardId,
      kv,
      channel: openChannel(boardId),
      self: { name: guest.name, color: guest.color },
    });
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRoom(next);

    const timer = window.setInterval(next.heartbeat, HEARTBEAT_MS);
    // Tell the other tabs straight away when this one goes, instead of waiting for the timeout.
    const onHide = () => next.close();
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload();
    };
    window.addEventListener("pagehide", onHide);
    window.addEventListener("pageshow", onShow);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener("pagehide", onHide);
      window.removeEventListener("pageshow", onShow);
      next.close();
      setRoom(null);
    };
  }, [boardId]);

  if (!room) return <>{fallback}</>;
  return <Connected room={room}>{children}</Connected>;
}
