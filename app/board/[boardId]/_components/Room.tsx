"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState } from "react";
import { browserKV } from "@/lib/local/browser";
import { SCRATCH_BOARD_ID, createBoard, getBoard, isValidBoardId } from "@/lib/local/store";
import Canvas from "./Canvas";
import ZoomControls from "./ZoomControls";
import Toolbar from "./Toolbar";
import Info from "./Info";
import Participants from "./Participants";
import RoomErrorReporter from "./RoomErrorReporter";

interface RoomProps {
  /** Board ID (or the demo room ID in hosted mode). */
  roomId: string;
  /** Demo mode: guest-friendly header, no board lookup. */
  demo?: boolean;
  /** Keyless mode: the board lives in this browser; no Clerk or Liveblocks. */
  keyless?: boolean;
}

function Status({ children }: { children: React.ReactNode }) {
  return (
    <div role="status" className="sds-light w-full h-screen flex items-center justify-center bg-background text-muted-foreground">
      {children}
    </div>
  );
}

// Each adapter is its own chunk, so a keyless visitor never downloads Liveblocks.
const LocalSync = dynamic(() => import("@/components/sync/LocalSync"), {
  ssr: false,
  loading: () => <Status>Opening board...</Status>,
});
const LiveblocksSync = dynamic(() => import("@/components/sync/LiveblocksSync"), {
  ssr: false,
  loading: () => <Status>Connecting to board...</Status>,
});

function Board({ roomId, demo, keyless }: RoomProps) {
  return (
    <div className="sds-light relative w-full h-screen overflow-hidden bg-background">
      <Info boardId={roomId} demo={demo} keyless={keyless} />
      <Participants />
      <Toolbar />
      <Canvas />
      <ZoomControls />
    </div>
  );
}

/** Keyless: make sure the board exists in this browser before opening it. */
function LocalBoard({ roomId, demo }: RoomProps) {
  const [state, setState] = useState<"checking" | "ready" | "missing">("checking");

  useEffect(() => {
    const kv = browserKV();
    let found = isValidBoardId(roomId) && getBoard(kv, roomId) !== null;
    if (!found && demo) {
      try {
        createBoard(kv, "Scratch board", { id: roomId });
        found = true;
      } catch {
        found = true; // Storage is unavailable: the board still works for this visit.
      }
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState(found ? "ready" : "missing");
  }, [roomId, demo]);

  if (state === "checking") return <Status>Opening board...</Status>;

  if (state === "missing") {
    return (
      <main className="flex h-screen flex-col items-center justify-center gap-3 bg-background p-6 text-center">
        <h1 className="text-xl font-semibold">This board is not in this browser</h1>
        <p className="max-w-md text-muted-foreground">
          Boards here are saved in the browser that created them, so a board link does not open on another
          device or browser.
        </p>
        <Link href="/dashboard" className="text-primary underline underline-offset-4">
          Go to my boards
        </Link>
      </main>
    );
  }

  return (
    <LocalSync boardId={roomId} fallback={<Status>Opening board...</Status>}>
      <Board roomId={roomId} demo={demo} keyless />
    </LocalSync>
  );
}

export default function Room({ roomId, demo = false, keyless = false }: RoomProps) {
  if (keyless) return <LocalBoard roomId={demo ? SCRATCH_BOARD_ID : roomId} demo={demo} />;

  return (
    <LiveblocksSync
      roomId={roomId}
      fallback={<Status>{demo ? "Joining the demo board..." : "Connecting to board..."}</Status>}
    >
      {/* Headless: must render inside the Liveblocks RoomProvider that LiveblocksSync sets up. */}
      <RoomErrorReporter boardId={roomId} />
      <Board roomId={roomId} demo={demo} />
    </LiveblocksSync>
  );
}
