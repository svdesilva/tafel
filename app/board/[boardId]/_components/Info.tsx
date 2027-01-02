"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { browserKV } from "@/lib/local/browser";
import { BOARDS_KEY, MAX_TITLE_LENGTH, getBoard, renameBoard } from "@/lib/local/store";
import { reportError } from "@/lib/report-error";

interface InfoProps {
  boardId: string;
  demo?: boolean;
  keyless?: boolean;
}

function HostedTitle({ boardId }: { boardId: string }) {
  const [title, setTitle] = useState("Loading...");

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const res = await fetch(`/api/boards/${boardId}`);
        if (!res.ok) {
          // 401/403 means the session or ownership check failed, not the board lookup.
          const kind = res.status === 401 || res.status === 403 ? "auth" : "board-load";
          reportError(kind, `GET /api/boards/${boardId} responded ${res.status}`, {
            boardId,
            status: res.status,
          });
          if (!cancelled) setTitle("Untitled board");
          return;
        }
        const board = await res.json();
        if (!cancelled) setTitle(board?.title ?? "Untitled board");
      } catch (error) {
        reportError("board-load", error, { boardId, status: null });
        if (!cancelled) setTitle("Untitled board");
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [boardId]);

  return <span data-board-title={title} className="text-sm font-medium truncate max-w-[200px]">{title}</span>;
}

/** Keyless: the title lives in this browser and can be renamed in place. */
function LocalTitle({ boardId }: { boardId: string }) {
  const [title, setTitle] = useState("");

  useEffect(() => {
    const read = () => setTitle(getBoard(browserKV(), boardId)?.title ?? "Untitled board");
    read();
    // Renames made in another tab arrive as a storage event.
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === BOARDS_KEY) read();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [boardId]);

  useEffect(() => {
    if (title) document.title = `${title} · Tafel`;
  }, [title]);

  const commit = (value: string) => {
    const board = renameBoard(browserKV(), boardId, value);
    setTitle(board?.title ?? (value.trim() || "Untitled board"));
  };

  return (
    <input
      aria-label="Board title"
      data-board-title={title}
      className="w-40 sm:w-52 truncate rounded bg-transparent px-1 py-0.5 text-sm font-medium outline-none hover:bg-muted focus:bg-muted focus:ring-2 focus:ring-ring"
      value={title}
      maxLength={MAX_TITLE_LENGTH}
      onChange={(e) => setTitle(e.target.value)}
      onBlur={(e) => commit(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        e.stopPropagation();
      }}
    />
  );
}

export default function Info({ boardId, demo = false, keyless = false }: InfoProps) {
  const hostedDemo = demo && !keyless;
  const home = demo ? "/" : "/dashboard";

  return (
    <div className="absolute top-4 left-4 z-10 flex items-center gap-2 glass sm px-3 py-2 max-w-[calc(100vw-9rem)]">
      <Button variant="ghost" size="icon" asChild>
        <Link href={home} aria-label={demo ? "Back to home" : "Back to my boards"}>
          <ArrowLeft className="h-4 w-4" />
        </Link>
      </Button>
      <div className="h-5 w-px bg-border" />
      {hostedDemo ? (
        <>
          <span className="text-sm font-medium truncate">Demo board</span>
          <span className="hidden sm:inline text-xs text-muted-foreground truncate">
            Public and shared with every visitor. It may be wiped at any time.
          </span>
          <Link
            href="/sign-up"
            className="ml-1 shrink-0 text-xs font-medium text-primary hover:underline"
          >
            Sign up to save boards
          </Link>
        </>
      ) : keyless ? (
        <>
          <LocalTitle boardId={boardId} />
          <span
            className="hidden md:inline text-xs text-muted-foreground truncate"
            title="This board is stored in this browser only. It syncs live between tabs and windows of this browser, not across devices."
          >
            Saved in this browser. Open a second window to see it sync.
          </span>
          {demo ? (
            <Link href="/dashboard" className="ml-1 shrink-0 text-xs font-medium text-primary hover:underline">
              My boards
            </Link>
          ) : null}
        </>
      ) : (
        <HostedTitle boardId={boardId} />
      )}
    </div>
  );
}
