"use client";

import { useBoardSync } from "@/lib/sync/context";

export default function LiveCursors() {
  const { others } = useBoardSync();

  return (
    <>
      {others.map((other) => {
        const cursor = other.cursor;
        if (!cursor) return null;

        return (
          <div
            key={other.id}
            data-testid="live-cursor"
            className="pointer-events-none absolute z-50"
            style={{
              left: cursor.x,
              top: cursor.y,
              transform: "translate(-2px, -2px)",
            }}
          >
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill={other.color}
              stroke="white"
              strokeWidth="1"
            >
              <path d="M5.65376 12.3673H5.46026L5.31717 12.4976L0.500002 16.8829L0.500002 1.19841L11.7841 12.3673H5.65376Z" />
            </svg>
            <div
              className="absolute left-4 top-4 text-xs font-medium text-white px-1.5 py-0.5 rounded whitespace-nowrap"
              style={{ backgroundColor: other.color }}
            >
              {other.name}
            </div>
          </div>
        );
      })}
    </>
  );
}
