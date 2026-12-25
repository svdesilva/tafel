"use client";

import { Eye } from "lucide-react";

/**
 * Shown in place of the toolbar for participants whose Liveblocks session is
 * read-only (see docs/board-permissions.md). Purely informational: the server
 * already refuses storage writes for these sessions.
 */
export default function ReadOnlyBanner() {
  return (
    <div
      role="status"
      className="absolute left-1/2 top-4 z-10 -translate-x-1/2 flex items-center gap-2 bg-white rounded-full shadow border px-3 py-1.5 text-sm text-neutral-600"
    >
      <Eye className="h-4 w-4 text-neutral-400" />
      <span>
        <span className="font-medium text-neutral-800">View only</span>
        <span className="hidden sm:inline"> — only the board owner can edit</span>
      </span>
    </div>
  );
}
