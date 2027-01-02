"use client";

import { useCallback } from "react";
import { Point } from "fabric";
import { Maximize, Minus, Plus } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useCanvasStore } from "@/store/useCanvasStore";
import {
  MAX_ZOOM,
  MIN_ZOOM,
  fitToContent,
  formatZoom,
  stepZoom,
  toViewportMatrix,
  unionBounds,
} from "@/lib/viewport";

const buttonClass =
  "h-8 min-w-8 px-1.5 rounded-md flex items-center justify-center text-neutral-600 hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors";

export default function ZoomControls() {
  const canvas = useCanvasStore((s) => s.canvas);
  const zoom = useCanvasStore((s) => s.zoom);
  const setZoom = useCanvasStore((s) => s.setZoom);

  /** Zoom around the centre of the viewport so the board does not drift. */
  const zoomTo = useCallback(
    (next: number) => {
      if (!canvas) return;
      const center = new Point(canvas.getWidth() / 2, canvas.getHeight() / 2);
      canvas.zoomToPoint(center, next);
      canvas.requestRenderAll();
      setZoom(canvas.getZoom());
    },
    [canvas, setZoom]
  );

  const fit = useCallback(() => {
    if (!canvas) return;
    const bounds = unionBounds(canvas.getObjects().map((obj) => obj.getBoundingRect()));
    const transform = fitToContent(bounds, {
      width: canvas.getWidth(),
      height: canvas.getHeight(),
    });
    canvas.setViewportTransform(toViewportMatrix(transform));
    canvas.requestRenderAll();
    setZoom(canvas.getZoom());
  }, [canvas, setZoom]);

  const disabled = !canvas;

  return (
    <div className="absolute bottom-4 right-4 z-10 flex items-center gap-0.5 bg-white rounded-lg shadow px-1 py-1 border">
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            onClick={() => zoomTo(stepZoom(zoom, -1))}
            disabled={disabled || zoom <= MIN_ZOOM}
            className={buttonClass}
            aria-label="Zoom out"
          >
            <Minus className="h-4 w-4" />
          </button>
        </TooltipTrigger>
        <TooltipContent side="top">Zoom out</TooltipContent>
      </Tooltip>

      <Tooltip>
        <TooltipTrigger asChild>
          <button
            onClick={() => zoomTo(1)}
            disabled={disabled}
            className={`${buttonClass} w-14 text-xs font-medium tabular-nums`}
            aria-label="Reset zoom to 100%"
          >
            {formatZoom(zoom)}
          </button>
        </TooltipTrigger>
        <TooltipContent side="top">Reset to 100%</TooltipContent>
      </Tooltip>

      <Tooltip>
        <TooltipTrigger asChild>
          <button
            onClick={() => zoomTo(stepZoom(zoom, 1))}
            disabled={disabled || zoom >= MAX_ZOOM}
            className={buttonClass}
            aria-label="Zoom in"
          >
            <Plus className="h-4 w-4" />
          </button>
        </TooltipTrigger>
        <TooltipContent side="top">Zoom in</TooltipContent>
      </Tooltip>

      <div className="h-5 w-px bg-neutral-200 mx-0.5" />

      <Tooltip>
        <TooltipTrigger asChild>
          <button
            onClick={fit}
            disabled={disabled}
            className={buttonClass}
            aria-label="Fit to content"
          >
            <Maximize className="h-4 w-4" />
          </button>
        </TooltipTrigger>
        <TooltipContent side="top">Fit to content</TooltipContent>
      </Tooltip>
    </div>
  );
}
