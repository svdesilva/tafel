"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

interface InfoProps {
  boardId: string;
  demo?: boolean;
}

function BoardTitle({ boardId }: { boardId: string }) {
  const [title, setTitle] = useState("Loading...");

  useEffect(() => {
    fetch(`/api/boards/${boardId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((b) => setTitle(b?.title ?? "Untitled board"))
      .catch(() => setTitle("Untitled board"));
  }, [boardId]);

  return <span className="text-sm font-medium truncate max-w-[200px]">{title}</span>;
}

export default function Info({ boardId, demo = false }: InfoProps) {
  return (
    <div className="absolute top-4 left-4 z-10 flex items-center gap-2 bg-white rounded-lg shadow px-3 py-2 max-w-[calc(100vw-9rem)]">
      <Button variant="ghost" size="icon" asChild>
        <Link href={demo ? "/" : "/dashboard"} aria-label={demo ? "Back to home" : "Back to dashboard"}>
          <ArrowLeft className="h-4 w-4" />
        </Link>
      </Button>
      <div className="h-5 w-px bg-neutral-200" />
      {demo ? (
        <>
          <span className="text-sm font-medium truncate">Demo board</span>
          <span className="hidden sm:inline text-xs text-neutral-500 truncate">
            Public and shared with every visitor. It may be wiped at any time.
          </span>
          <Link
            href="/sign-up"
            className="ml-1 shrink-0 text-xs font-medium text-sky-700 hover:underline"
          >
            Sign up to save boards
          </Link>
        </>
      ) : (
        <BoardTitle boardId={boardId} />
      )}
    </div>
  );
}
