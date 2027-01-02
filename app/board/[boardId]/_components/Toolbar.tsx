"use client";

import {
  MousePointer2,
  StickyNote,
  Square,
  Circle,
  MoveRight,
  Pencil,
  Type,
  Undo2,
  Redo2,
  Download,
} from "lucide-react";
import { useEffect } from "react";
import { useToolStore } from "@/store/useToolStore";
import type { ToolType } from "@/types/canvas";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useBoardSync } from "@/lib/sync/context";
import { EXPORT_PNG_EVENT } from "@/lib/events";
import { cn } from "@/lib/utils";
import ReadOnlyBanner from "./ReadOnlyBanner";

const TOOLS: { type: ToolType; icon: React.ReactNode; label: string }[] = [
  { type: "select", icon: <MousePointer2 className="h-5 w-5" />, label: "Select (V)" },
  { type: "sticky-note", icon: <StickyNote className="h-5 w-5" />, label: "Sticky Note (S)" },
  { type: "rectangle", icon: <Square className="h-5 w-5" />, label: "Rectangle (R)" },
  { type: "circle", icon: <Circle className="h-5 w-5" />, label: "Circle (C)" },
  { type: "arrow", icon: <MoveRight className="h-5 w-5" />, label: "Arrow (A)" },
  { type: "pen", icon: <Pencil className="h-5 w-5" />, label: "Pen (P)" },
  { type: "text", icon: <Type className="h-5 w-5" />, label: "Text (T)" },
];

const STROKE_COLORS = [
  "#111827",
  "#6B7280",
  "#EF4444",
  "#F97316",
  "#EAB308",
  "#22C55E",
  "#3B82F6",
  "#8B5CF6",
];

const FILL_COLORS = [
  "transparent",
  "#FDE047",
  "#A7F3D0",
  "#BFDBFE",
  "#FECACA",
  "#E9D5FF",
  "#FDBA74",
];

const STROKE_WIDTHS = [1, 2, 4, 8];

export default function Toolbar() {
  const {
    activeTool,
    strokeColor,
    fillColor,
    strokeWidth,
    setActiveTool,
    setStrokeColor,
    setFillColor,
    setStrokeWidth,
  } = useToolStore();
  // canWrite is derived from the access the auth endpoint granted, so it cannot drift from the server.
  const { undo, redo, canUndo, canRedo, canWrite } = useBoardSync();

  // Ctrl/Cmd+Z undoes, Ctrl/Cmd+Shift+Z or Ctrl+Y redoes (not while typing in a field).
  useEffect(() => {
    if (!canWrite) return;
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const el = document.activeElement;
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) return;
      const key = e.key.toLowerCase();
      if (key === "z" && !e.shiftKey) { e.preventDefault(); undo(); }
      else if (key === "y" || (key === "z" && e.shiftKey)) { e.preventDefault(); redo(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo, canWrite]);

  const exportPng = () =>
    window.dispatchEvent(
      new CustomEvent(EXPORT_PNG_EVENT, {
        detail: { title: document.querySelector<HTMLElement>("[data-board-title]")?.dataset.boardTitle },
      })
    );

  if (!canWrite) return <ReadOnlyBanner />;

  return (
    <div className="absolute left-4 top-20 z-10 flex flex-col gap-3 glass sm px-3 py-3">
      <div className="grid grid-cols-3 gap-1 justify-items-center">
        {TOOLS.map((tool) => (
          <Tooltip key={tool.type}>
            <TooltipTrigger asChild>
              <button
                onClick={() => setActiveTool(tool.type)}
                aria-label={tool.label}
                aria-pressed={activeTool === tool.type}
                className={cn(
                  "p-2 rounded-lg transition-colors",
                  activeTool === tool.type
                    ? "bg-accent text-primary"
                    : "text-muted-foreground hover:bg-muted"
                )}
              >
                {tool.icon}
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">{tool.label}</TooltipContent>
          </Tooltip>
        ))}
      </div>

      <div className="h-px w-full bg-border" />

      <div className="flex flex-col gap-2">
        <span className="text-[10px] uppercase tracking-wide text-muted-foreground">Stroke</span>
        <div className="grid grid-cols-4 gap-1">
          {STROKE_COLORS.map((color) => (
            <button
              key={color}
              onClick={() => setStrokeColor(color)}
              className={cn(
                "h-5 w-5 rounded border",
                strokeColor === color ? "ring-2 ring-primary ring-offset-1 ring-offset-transparent" : "border-border"
              )}
              style={{ backgroundColor: color }}
              aria-label={`Stroke ${color}`}
            />
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-[10px] uppercase tracking-wide text-muted-foreground">Fill</span>
        <div className="grid grid-cols-4 gap-1">
          {FILL_COLORS.map((color) => (
            <button
              key={color}
              onClick={() => setFillColor(color)}
              className={cn(
                "h-5 w-5 rounded border",
                fillColor === color ? "ring-2 ring-primary ring-offset-1 ring-offset-transparent" : "border-border"
              )}
              style={{
                backgroundColor: color === "transparent" ? "white" : color,
              }}
              aria-label={color === "transparent" ? "No fill" : `Fill ${color}`}
            >
              {color === "transparent" ? (
                <span className="block h-full w-full bg-[linear-gradient(135deg,transparent_45%,#ef4444_45%,#ef4444_55%,transparent_55%)]" />
              ) : null}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-[10px] uppercase tracking-wide text-muted-foreground">Stroke width</span>
        <div className="flex items-center gap-1">
          {STROKE_WIDTHS.map((width) => (
            <button
              key={width}
              onClick={() => setStrokeWidth(width)}
              className={cn(
                "h-6 w-6 rounded border flex items-center justify-center",
                strokeWidth === width
                  ? "border-primary text-primary"
                  : "border-border text-muted-foreground"
              )}
              aria-label={`Stroke width ${width}`}
            >
              <span
                className="block rounded-full bg-current"
                style={{ width: Math.max(2, width), height: Math.max(2, width) }}
              />
            </button>
          ))}
        </div>
      </div>

      <div className="h-px w-full bg-border" />

      <div className="flex items-center gap-1">
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              onClick={undo}
              disabled={!canUndo}
              aria-label="Undo"
              className="p-2 rounded-lg text-muted-foreground hover:bg-muted disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <Undo2 className="h-5 w-5" />
            </button>
          </TooltipTrigger>
          <TooltipContent side="right">Undo (Ctrl+Z)</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <button
              onClick={redo}
              disabled={!canRedo}
              aria-label="Redo"
              className="p-2 rounded-lg text-muted-foreground hover:bg-muted disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <Redo2 className="h-5 w-5" />
            </button>
          </TooltipTrigger>
          <TooltipContent side="right">Redo (Ctrl+Y)</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <button
              onClick={exportPng}
              aria-label="Export PNG"
              className="p-2 rounded-lg text-muted-foreground hover:bg-muted transition-colors"
            >
              <Download className="h-5 w-5" />
            </button>
          </TooltipTrigger>
          <TooltipContent side="right">Export the board as a PNG</TooltipContent>
        </Tooltip>
      </div>
    </div>
  );
}
