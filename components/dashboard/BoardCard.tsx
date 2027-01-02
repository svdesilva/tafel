"use client";

import Link from "next/link";
import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MAX_TITLE_LENGTH } from "@/lib/local/store";

interface Board {
  id: string;
  title: string;
  createdAt: number;
}

interface BoardCardProps {
  board: Board;
  onDelete: (id: string) => void;
  onRename?: (id: string, title: string) => void;
}

export default function BoardCard({ board, onDelete, onRename }: BoardCardProps) {
  const [draft, setDraft] = useState<string | null>(null);

  const commit = () => {
    if (draft !== null && draft.trim() && draft.trim() !== board.title) onRename?.(board.id, draft);
    setDraft(null);
  };

  return (
    <div
      data-testid="board-card"
      className="group relative flex flex-col h-48 glass sm transition-colors hover:border-primary/60 overflow-hidden"
    >
      <Link
        href={`/board/${board.id}`}
        aria-label={`Open ${board.title}`}
        className="flex-1 flex items-center justify-center bg-muted hover:bg-accent transition-colors"
      >
        <svg width="60" height="60" viewBox="0 0 60 60" fill="none" aria-hidden="true">
          <rect x="8" y="8" width="20" height="20" rx="3" fill="#bfdbfe" />
          <rect x="32" y="8" width="20" height="20" rx="3" fill="#bbf7d0" />
          <rect x="8" y="32" width="20" height="20" rx="3" fill="#fef08a" />
          <rect x="32" y="32" width="20" height="20" rx="3" fill="#fecaca" />
        </svg>
      </Link>
      <div className="flex items-center justify-between gap-1 p-3 border-t">
        <div className="min-w-0 flex-1">
          {draft !== null ? (
            <input
              autoFocus
              aria-label="Board title"
              className="w-full rounded border px-1 py-0.5 text-sm font-medium outline-none focus:ring-2 focus:ring-ring"
              value={draft}
              maxLength={MAX_TITLE_LENGTH}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={commit}
              onKeyDown={(e) => {
                if (e.key === "Enter") commit();
                if (e.key === "Escape") setDraft(null);
              }}
            />
          ) : (
            <p className="font-medium text-sm truncate">{board.title}</p>
          )}
          <p className="text-xs text-muted-foreground">
            {new Date(board.createdAt).toLocaleDateString()}
          </p>
        </div>
        {onRename ? (
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Rename ${board.title}`}
            className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity text-muted-foreground"
            onClick={() => setDraft(board.title)}
          >
            <Pencil className="h-4 w-4" />
          </Button>
        ) : null}
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Delete ${board.title}`}
          className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity text-destructive hover:bg-destructive/10"
          onClick={(e) => {
            e.preventDefault();
            onDelete(board.id);
          }}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
