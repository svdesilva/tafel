"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import BoardCard from "./BoardCard";
import NewBoardButton from "./NewBoardButton";
import EmptyBoards from "./EmptyBoards";
import { boardsClient, type BoardSummary } from "@/lib/boardsClient";
import { BOARDS_KEY } from "@/lib/local/store";

export default function BoardList({ keyless = false }: { keyless?: boolean }) {
  const client = useMemo(() => boardsClient(keyless), [keyless]);
  const [boards, setBoards] = useState<BoardSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchBoards = useCallback(async () => {
    try {
      setBoards(await client.list());
    } catch {
      setBoards([]);
    } finally {
      setLoading(false);
    }
  }, [client]);

  useEffect(() => {
    fetchBoards();
  }, [fetchBoards]);

  // Keyless: boards created, renamed or deleted in another tab show up here too.
  useEffect(() => {
    if (!keyless) return;
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === BOARDS_KEY) fetchBoards();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [keyless, fetchBoards]);

  const handleDelete = async (id: string) => {
    await client.remove(id);
    setBoards((prev) => prev.filter((b) => b.id !== id));
  };

  const rename = client.rename;
  const handleRename = rename
    ? async (id: string, title: string) => {
        await rename(id, title);
        await fetchBoards();
      }
    : undefined;

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-48 rounded-xl bg-border animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
      <NewBoardButton onCreate={client.create} onCreated={fetchBoards} />
      {boards.length === 0 ? (
        <EmptyBoards />
      ) : (
        boards.map((board) => (
          <BoardCard key={board.id} board={board} onDelete={handleDelete} onRename={handleRename} />
        ))
      )}
    </div>
  );
}
