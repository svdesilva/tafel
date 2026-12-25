import { create } from "zustand";
import type { Canvas } from "fabric";

/**
 * Bridge between the Fabric canvas (owned by `FabricCanvas`) and UI chrome
 * that lives outside it, such as the zoom controls. Only local view state
 * belongs here; shared board state stays in Liveblocks.
 */
interface CanvasStore {
  canvas: Canvas | null;
  /** Current zoom factor, mirrored from the canvas so React can render it. */
  zoom: number;
  setCanvas: (canvas: Canvas | null) => void;
  setZoom: (zoom: number) => void;
}

export const useCanvasStore = create<CanvasStore>((set) => ({
  canvas: null,
  zoom: 1,
  setCanvas: (canvas) => set({ canvas, zoom: canvas?.getZoom() ?? 1 }),
  setZoom: (zoom) => set({ zoom }),
}));
