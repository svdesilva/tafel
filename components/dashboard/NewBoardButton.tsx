"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  BOARD_TEMPLATES,
  DEFAULT_TEMPLATE_ID,
  type BoardTemplateId,
} from "@/lib/templates";
import TemplatePreview from "./TemplatePreview";

interface NewBoardButtonProps {
  onCreate: (title: string, template: BoardTemplateId) => Promise<unknown>;
  onCreated: () => void;
}

export default function NewBoardButton({ onCreate, onCreated }: NewBoardButtonProps) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [template, setTemplate] = useState<BoardTemplateId>(DEFAULT_TEMPLATE_ID);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async () => {
    if (!title.trim()) return;
    setLoading(true);
    setError(null);
    try {
      await onCreate(title.trim(), template);
      setOpen(false);
      setTitle("");
      setTemplate(DEFAULT_TEMPLATE_ID);
      onCreated();
    } catch (error) {
      setError(
        (error as { status?: number }).status === 502
          ? "The template could not be applied. Try again, or start from a blank board."
          : "Could not create the board."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex flex-col items-center justify-center h-48 rounded-xl border-2 border-dashed border-border hover:border-primary hover:bg-accent transition-colors text-muted-foreground hover:text-primary"
      >
        <Plus className="h-8 w-8 mb-2" />
        <span className="text-sm font-medium">New Board</span>
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create a new board</DialogTitle>
            <DialogDescription>Give it a name. You can rename it later.</DialogDescription>
          </DialogHeader>
          <Input
            placeholder="Board title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleCreate()}
            autoFocus
          />

          <div
            role="radiogroup"
            aria-label="Template"
            className="grid grid-cols-3 gap-2"
          >
            {BOARD_TEMPLATES.map((t) => {
              const selected = t.id === template;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setTemplate(t.id)}
                  className={cn(
                    "flex flex-col items-start gap-2 rounded-lg border p-2 text-left transition-colors",
                    selected
                      ? "border-blue-500 bg-blue-50 ring-1 ring-blue-500"
                      : "border-neutral-200 hover:border-neutral-300 hover:bg-neutral-50"
                  )}
                >
                  <TemplatePreview template={t.id} />
                  <span className="text-sm font-medium text-neutral-800">{t.name}</span>
                  <span className="text-xs text-neutral-500 leading-snug">{t.description}</span>
                </button>
              );
            })}
          </div>

          {error && (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={loading || !title.trim()}>
              {loading ? "Creating..." : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
