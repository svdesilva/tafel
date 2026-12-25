import { beforeEach, describe, expect, it } from "vitest";
import type { Canvas } from "fabric";
import { useCanvasStore } from "@/store/useCanvasStore";

const initialState = useCanvasStore.getInitialState();

describe("useCanvasStore", () => {
  beforeEach(() => {
    useCanvasStore.setState(initialState, true);
  });

  it("starts without a canvas at 100%", () => {
    expect(useCanvasStore.getState().canvas).toBeNull();
    expect(useCanvasStore.getState().zoom).toBe(1);
  });

  it("mirrors the canvas zoom when a canvas is registered", () => {
    const fakeCanvas = { getZoom: () => 2 } as unknown as Canvas;

    useCanvasStore.getState().setCanvas(fakeCanvas);

    expect(useCanvasStore.getState().canvas).toBe(fakeCanvas);
    expect(useCanvasStore.getState().zoom).toBe(2);
  });

  it("resets zoom to 100% when the canvas is disposed", () => {
    useCanvasStore.getState().setZoom(3);
    useCanvasStore.getState().setCanvas(null);

    expect(useCanvasStore.getState().zoom).toBe(1);
  });
});
