"use client";

import { useErrorListener, useLostConnectionListener } from "@/liveblocks.config";
import { classifyLiveblocksError, reportError } from "@/lib/report-error";

interface RoomErrorReporterProps {
  boardId: string;
}

/**
 * Headless: subscribes to Liveblocks room errors and long-lived connection
 * loss and forwards them to the structured error reporter. Must render
 * inside `RoomProvider`.
 */
export default function RoomErrorReporter({ boardId }: RoomErrorReporterProps) {
  useErrorListener((error) => {
    const { kind, context } = classifyLiveblocksError(error);
    reportError(kind, error, { ...context, boardId });
  });

  useLostConnectionListener((event) => {
    // "restored" is the happy path; only the two degraded states are signal.
    if (event === "restored") return;
    reportError("sync", `Connection ${event}`, { event, boardId });
  });

  return null;
}
