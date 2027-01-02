import { describe, expect, it } from "vitest";
import {
  MAX_ZOOM,
  MIN_ZOOM,
  clampZoom,
  fitToContent,
  formatZoom,
  stepZoom,
  toViewportMatrix,
  unionBounds,
  zoomAroundPoint,
} from "@/lib/viewport";

const viewport = { width: 1000, height: 800 };

describe("clampZoom", () => {
  it("keeps values inside the allowed range", () => {
    expect(clampZoom(0.5)).toBe(0.5);
    expect(clampZoom(0.001)).toBe(MIN_ZOOM);
    expect(clampZoom(50)).toBe(MAX_ZOOM);
  });

  it("falls back to 100% for non-finite input", () => {
    expect(clampZoom(NaN)).toBe(1);
    expect(clampZoom(Infinity)).toBe(1);
  });
});

describe("stepZoom", () => {
  it("is symmetric: stepping in then out returns to the start", () => {
    expect(stepZoom(stepZoom(1, 1), -1)).toBe(1);
  });

  it("does not step past the limits", () => {
    expect(stepZoom(MAX_ZOOM, 1)).toBe(MAX_ZOOM);
    expect(stepZoom(MIN_ZOOM, -1)).toBe(MIN_ZOOM);
  });

  it("stays on stable values after many steps", () => {
    let zoom = 1;
    for (let i = 0; i < 5; i++) zoom = stepZoom(zoom, 1);
    for (let i = 0; i < 5; i++) zoom = stepZoom(zoom, -1);
    expect(zoom).toBe(1);
  });
});

describe("formatZoom", () => {
  it("renders a rounded percentage", () => {
    expect(formatZoom(1)).toBe("100%");
    expect(formatZoom(0.333)).toBe("33%");
    expect(formatZoom(1.256)).toBe("126%");
  });
});

describe("unionBounds", () => {
  it("returns null for an empty board", () => {
    expect(unionBounds([])).toBeNull();
  });

  it("wraps every rect, including ones at negative coordinates", () => {
    const bounds = unionBounds([
      { left: -100, top: 50, width: 20, height: 20 },
      { left: 300, top: -40, width: 100, height: 10 },
    ]);

    expect(bounds).toEqual({ left: -100, top: -40, width: 500, height: 110 });
  });

  it("ignores rects with non-finite geometry instead of poisoning the result", () => {
    const bounds = unionBounds([
      { left: 0, top: 0, width: 10, height: 10 },
      { left: NaN, top: 0, width: 10, height: 10 },
    ]);

    expect(bounds).toEqual({ left: 0, top: 0, width: 10, height: 10 });
  });
});

describe("fitToContent", () => {
  it("resets to 100% at the origin when there is no content", () => {
    expect(fitToContent(null, viewport)).toEqual({ zoom: 1, x: 0, y: 0 });
  });

  it("picks the limiting axis and centres the content", () => {
    // 2000 wide content in a 1000 wide viewport with 0 padding -> zoom 0.5 (width-limited).
    const t = fitToContent({ left: 0, top: 0, width: 2000, height: 400 }, viewport, { padding: 0 });

    expect(t.zoom).toBe(0.5);
    expect(t.x).toBe(0);
    // 400 * 0.5 = 200 tall, centred in 800 -> 300 offset.
    expect(t.y).toBe(300);
  });

  it("accounts for padding and content offset", () => {
    const t = fitToContent({ left: 100, top: 100, width: 100, height: 100 }, viewport, {
      padding: 50,
      maxZoom: 100,
    });

    // Height-limited: (800 - 100) / 100 = 7.
    expect(t.zoom).toBe(7);
    // Content's top-left should land at (viewport - content*zoom) / 2.
    expect(t.x + 100 * t.zoom).toBe((1000 - 700) / 2);
    expect(t.y + 100 * t.zoom).toBe((800 - 700) / 2);
  });

  it("never exceeds the maximum zoom for tiny content", () => {
    const t = fitToContent({ left: 0, top: 0, width: 2, height: 2 }, viewport);
    expect(t.zoom).toBe(MAX_ZOOM);
  });

  it("handles zero-area content without producing Infinity", () => {
    const t = fitToContent({ left: 10, top: 10, width: 0, height: 0 }, viewport);
    expect(Number.isFinite(t.zoom)).toBe(true);
    expect(Number.isFinite(t.x)).toBe(true);
    expect(Number.isFinite(t.y)).toBe(true);
  });
});

describe("zoomAroundPoint", () => {
  it("keeps the scene point under the anchor fixed", () => {
    const current = { zoom: 1, x: 100, y: 50 };
    const anchor = { x: 400, y: 300 };
    // Scene point under the anchor before zooming.
    const sceneX = (anchor.x - current.x) / current.zoom;
    const sceneY = (anchor.y - current.y) / current.zoom;

    const next = zoomAroundPoint(current, anchor, 2);

    expect(next.zoom).toBe(2);
    expect(sceneX * next.zoom + next.x).toBeCloseTo(anchor.x, 6);
    expect(sceneY * next.zoom + next.y).toBeCloseTo(anchor.y, 6);
  });

  it("is a no-op when the zoom does not change", () => {
    const current = { zoom: 1.5, x: -20, y: 30 };
    expect(zoomAroundPoint(current, { x: 0, y: 0 }, 1.5)).toEqual(current);
  });
});

describe("toViewportMatrix", () => {
  it("produces Fabric's [a, b, c, d, e, f] layout", () => {
    expect(toViewportMatrix({ zoom: 2, x: 10, y: -5 })).toEqual([2, 0, 0, 2, 10, -5]);
  });
});
