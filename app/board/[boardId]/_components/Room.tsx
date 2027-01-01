"use client";

import { ClientSideSuspense, LiveblocksProvider } from "@liveblocks/react";
import { LiveMap } from "@liveblocks/client";
import { RoomProvider } from "@/liveblocks.config";
import Canvas from "./Canvas";
import Toolbar from "./Toolbar";
import Info from "./Info";
import Participants from "./Participants";

interface RoomProps {
  /** Liveblocks room ID: a board ID, or the demo room ID. */
  roomId: string;
  /** Demo mode: guest-friendly header, no board lookup. */
  demo?: boolean;
}

function BoardRoom({ roomId, demo }: RoomProps) {
  return (
    <RoomProvider
      id={roomId}
      initialPresence={{
        cursor: null,
        selectedObjectId: null,
        name: "Anonymous",
        color: "#4FC3F7",
      }}
      initialStorage={{
        objects: new LiveMap(),
      }}
    >
      <div className="relative w-full h-screen overflow-hidden bg-neutral-100">
        <Info boardId={roomId} demo={demo} />
        <Participants />
        <Toolbar />
        <Canvas />
      </div>
    </RoomProvider>
  );
}

export default function Room({ roomId, demo = false }: RoomProps) {
  return (
    <LiveblocksProvider authEndpoint="/api/liveblocks-auth">
      {/* Liveblocks suspense hooks cannot run during SSR, so render the room client-side only. */}
      <ClientSideSuspense
        fallback={
          <div
            role="status"
            className="w-full h-screen flex items-center justify-center bg-neutral-100 text-neutral-500"
          >
            {demo ? "Joining the demo board..." : "Connecting to board..."}
          </div>
        }
      >
        <BoardRoom roomId={roomId} demo={demo} />
      </ClientSideSuspense>
    </LiveblocksProvider>
  );
}
