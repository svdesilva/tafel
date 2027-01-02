"use client";

import { useMemo } from "react";
import { ClientSideSuspense, LiveblocksProvider } from "@liveblocks/react";
import { LiveMap, LiveObject } from "@liveblocks/client";
import {
  RoomProvider,
  useCanRedo,
  useCanUndo,
  useMutation,
  useOthers,
  useRedo,
  useSelf,
  useStorage,
  useUndo,
  useUpdateMyPresence,
  type CanvasObjectLson,
} from "@/liveblocks.config";
import { BoardSyncContext, type BoardSync, type SyncObject } from "@/lib/sync/context";

type ObjectsView = NonNullable<BoardSync["objects"]>;

// Liveblocks 3.19+ returns a LiveMap from useStorage as a plain object
// ({ [id]: value }); earlier versions returned a ReadonlyMap. The board reads
// objects through forEach, so give it the same shape either way.
function asObjectsView(objects: unknown): ObjectsView | null {
  if (!objects) return null;
  if (typeof (objects as ObjectsView).forEach === "function") return objects as ObjectsView;
  const record = objects as Record<string, unknown>;
  return {
    forEach(callback) {
      for (const [id, value] of Object.entries(record)) callback(value, id);
    },
  };
}

function Bridge({ children }: { children: React.ReactNode }) {
  const rawObjects = useStorage((root) => root.objects);
  const objects = useMemo(() => asObjectsView(rawObjects), [rawObjects]);
  const updatePresence = useUpdateMyPresence();
  const others = useOthers();
  const self = useSelf();
  const undo = useUndo();
  const redo = useRedo();
  const canUndo = useCanUndo();
  const canRedo = useCanRedo();

  const addObject = useMutation(({ storage }, obj: SyncObject) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (storage.get("objects") as any).set(obj.id, new LiveObject(obj as CanvasObjectLson));
  }, []);

  const updateObject = useMutation(({ storage }, id: string, updates: Partial<SyncObject>) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const liveObj = (storage.get("objects") as any).get(id);
    if (liveObj) liveObj.update(updates);
  }, []);

  const removeObject = useMutation(({ storage }, id: string) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (storage.get("objects") as any).delete(id);
  }, []);

  const value = useMemo<BoardSync>(
    () => ({
      objects,
      addObject,
      updateObject,
      removeObject,
      setCursor: (cursor) => updatePresence({ cursor }),
      self: self
        ? {
            name: self.info?.name ?? "Anonymous",
            color: self.info?.color ?? self.presence?.color ?? "#888",
            avatar: self.info?.avatar,
          }
        : null,
      others: others.map((other) => ({
        id: String(other.connectionId),
        name: other.info?.name ?? "Anonymous",
        color: other.info?.color ?? other.presence?.color ?? "#888",
        avatar: other.info?.avatar,
        cursor: other.presence?.cursor ?? null,
      })),
      undo,
      redo,
      canUndo,
      canRedo,
      // Derived from the access the auth endpoint granted, so it cannot drift from the server.
      canWrite: self?.canWrite ?? true,
    }),
    [objects, addObject, updateObject, removeObject, updatePresence, self, others, undo, redo, canUndo, canRedo]
  );

  return <BoardSyncContext.Provider value={value}>{children}</BoardSyncContext.Provider>;
}

interface LiveblocksSyncProps {
  roomId: string;
  fallback: React.ReactNode;
  children: React.ReactNode;
}

/** Hosted adapter: a Liveblocks room, authorised by /api/liveblocks-auth. */
export default function LiveblocksSync({ roomId, fallback, children }: LiveblocksSyncProps) {
  return (
    <LiveblocksProvider authEndpoint="/api/liveblocks-auth">
      {/* Liveblocks suspense hooks cannot run during SSR, so render the room client-side only. */}
      <ClientSideSuspense fallback={fallback}>
        <RoomProvider
          id={roomId}
          initialPresence={{ cursor: null, selectedObjectId: null, name: "Anonymous", color: "#4FC3F7" }}
          initialStorage={{ objects: new LiveMap() }}
        >
          <Bridge>{children}</Bridge>
        </RoomProvider>
      </ClientSideSuspense>
    </LiveblocksProvider>
  );
}
