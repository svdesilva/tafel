"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { reportError } from "@/lib/report-error";

interface InfoProps {
  boardId: string;
}

export default function Info({ boardId }: InfoProps) {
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
          if (!cancelled) setTitle("Untitled");
          return;
        }
        const board = await res.json();
        if (!cancelled) setTitle(board.title ?? "Untitled");
      } catch (error) {
        reportError("board-load", error, { boardId, status: null });
        if (!cancelled) setTitle("Untitled");
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [boardId]);

  return (
    <div className="absolute top-4 left-4 z-10 flex items-center gap-2 bg-white rounded-lg shadow px-3 py-2">
      <Button variant="ghost" size="icon" asChild>
        <Link href="/dashboard">
          <ArrowLeft className="h-4 w-4" />
        </Link>
      </Button>
      <div className="h-5 w-px bg-neutral-200" />
      <span className="text-sm font-medium truncate max-w-[200px]">{title}</span>
    </div>
  );
}
