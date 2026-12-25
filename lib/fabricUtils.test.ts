import { describe, expect, it } from "vitest";
import {
  buildArrowPath,
  cloneCanvasObject,
  getDeserializedFabricArgs,
  serializeFabricObject,
} from "@/lib/fabricUtils";
import type {
  ArrowObject,
  CircleObject,
  RectObject,
  StickyNoteObject,
} from "@/types/canvas";

const base = {
  id: "obj_1",
  createdBy: "user_1",
  createdAt: 1_700_000_000_000,
  angle: 0,
};

describe("buildArrowPath", () => {
  it("draws the shaft from start to end followed by two head strokes", () => {
    const path = buildArrowPath(0, 0, 100, 0);
    const segments = path.split(" M ");

    expect(path.startsWith("M 0 0 L 100 0")).toBe(true);
    // shaft + two arrow-head strokes
    expect(segments).toHaveLength(3);
  });

  it("points the arrow head back towards the start of the line", () => {
    const path = buildArrowPath(0, 0, 100, 0);
    const headPoints = [...path.matchAll(/M 100 0 L (-?[\d.]+) (-?[\d.]+)/g)].map(
      (m) => ({ x: Number(m[1]), y: Number(m[2]) })
    );

    expect(headPoints).toHaveLength(2);
    for (const p of headPoints) {
      // Both head strokes end behind the tip (x < 100) and are symmetric around the shaft.
      expect(p.x).toBeLessThan(100);
      expect(p.x).toBeGreaterThan(80);
    }
    expect(headPoints[0].y).toBeCloseTo(-headPoints[1].y, 6);
  });
});

describe("serializeFabricObject", () => {
  it("bakes scale into width/height for rectangles", () => {
    const serialized = serializeFabricObject(
      {
        left: 10,
        top: 20,
        width: 100,
        height: 50,
        scaleX: 2,
        scaleY: 0.5,
        angle: 15,
        fill: "#ffffff",
        stroke: "#000000",
        strokeWidth: 3,
        rx: 4,
      },
      "rectangle"
    );

    expect(serialized).toEqual({
      x: 10,
      y: 20,
      width: 200,
      height: 25,
      angle: 15,
      fill: "#ffffff",
      stroke: "#000000",
      strokeWidth: 3,
      rx: 4,
    });
  });

  it("scales the radius of circles", () => {
    const serialized = serializeFabricObject(
      { left: 0, top: 0, width: 80, height: 80, radius: 40, scaleX: 1.5, scaleY: 1.5 },
      "circle"
    );

    expect(serialized).toMatchObject({ radius: 60, width: 120, height: 120 });
  });

  it("falls back to sensible defaults when fabric properties are missing", () => {
    const serialized = serializeFabricObject({}, "rectangle");

    expect(serialized).toEqual({
      x: 0,
      y: 0,
      width: 0,
      height: 0,
      angle: 0,
      fill: "transparent",
      stroke: "#1e1e1e",
      strokeWidth: 2,
      rx: 0,
    });
  });

  it("reads sticky note text and colors from the group's children", () => {
    const group = {
      left: 5,
      top: 6,
      width: 200,
      height: 200,
      getObjects: () => [
        { type: "rect", fill: "#bbf7d0" },
        { type: "textbox", text: "hello", fill: "#111111", fontSize: 18 },
      ],
    };

    expect(serializeFabricObject(group, "sticky-note")).toMatchObject({
      text: "hello",
      backgroundColor: "#bbf7d0",
      textColor: "#111111",
      fontSize: 18,
    });
  });

  it("uses the stored arrow endpoints when present and position otherwise", () => {
    const withData = serializeFabricObject(
      { left: 1, top: 2, _arrowData: { x1: 10, y1: 20, x2: 30, y2: 40 } },
      "arrow"
    );
    expect(withData).toMatchObject({ x1: 10, y1: 20, x2: 30, y2: 40 });

    const withoutData = serializeFabricObject({ left: 1, top: 2 }, "arrow");
    expect(withoutData).toMatchObject({ x1: 1, y1: 2, x2: 101, y2: 2 });
  });

  it("serializes free-hand paths as JSON so they survive Liveblocks storage", () => {
    const pathCommands = [["M", 0, 0], ["L", 10, 10]];
    const serialized = serializeFabricObject({ path: pathCommands }, "path");

    expect(serialized).toMatchObject({ path: JSON.stringify(pathCommands) });
    expect(serializeFabricObject({}, "path")).toMatchObject({ path: "" });
  });

  it("returns only geometry for unknown types", () => {
    expect(serializeFabricObject({ left: 1, top: 2 }, "unknown")).toEqual({
      x: 1,
      y: 2,
      width: 0,
      height: 0,
      angle: 0,
    });
  });
});

describe("getDeserializedFabricArgs", () => {
  it("maps rectangles to fabric rects with symmetric corner radii", () => {
    const rect: RectObject = {
      ...base,
      type: "rectangle",
      x: 1,
      y: 2,
      width: 30,
      height: 40,
      fill: "#fff",
      stroke: "#000",
      strokeWidth: 2,
      rx: 6,
    };

    const args = getDeserializedFabricArgs(rect);
    expect(args.type).toBe("rect");
    expect(args.options).toMatchObject({ left: 1, top: 2, width: 30, height: 40, rx: 6, ry: 6 });
  });

  it("rebuilds the arrow path from its endpoints", () => {
    const arrow: ArrowObject = {
      ...base,
      type: "arrow",
      x: 0,
      y: 0,
      width: 0,
      height: 0,
      stroke: "#000",
      strokeWidth: 2,
      x1: 0,
      y1: 0,
      x2: 50,
      y2: 50,
    };

    const args = getDeserializedFabricArgs(arrow);
    expect(args.type).toBe("path");
    expect(args.options.pathData).toBe(buildArrowPath(0, 0, 50, 50));
    expect(args.options.arrowData).toEqual({ x1: 0, y1: 0, x2: 50, y2: 50 });
    expect(args.options.fill).toBe("transparent");
  });

  it("round-trips sticky notes through serialize and deserialize", () => {
    const note: StickyNoteObject = {
      ...base,
      type: "sticky-note",
      x: 100,
      y: 120,
      width: 200,
      height: 200,
      text: "todo",
      backgroundColor: "#fef08a",
      textColor: "#1e1e1e",
      fontSize: 16,
    };

    const { options } = getDeserializedFabricArgs(note);
    const group = {
      left: options.left,
      top: options.top,
      width: options.width,
      height: options.height,
      getObjects: () => [
        { type: "rect", fill: options.backgroundColor },
        { type: "textbox", text: options.text, fill: options.textColor, fontSize: options.fontSize },
      ],
    };

    expect(serializeFabricObject(group, "sticky-note")).toEqual({
      x: 100,
      y: 120,
      width: 200,
      height: 200,
      angle: 0,
      text: "todo",
      backgroundColor: "#fef08a",
      textColor: "#1e1e1e",
      fontSize: 16,
    });
  });

  it("round-trips circles without drifting the radius", () => {
    const circle: CircleObject = {
      ...base,
      type: "circle",
      x: 10,
      y: 10,
      width: 50,
      height: 50,
      fill: "transparent",
      stroke: "#000",
      strokeWidth: 1,
      radius: 25,
    };

    const { options } = getDeserializedFabricArgs(circle);
    const reserialized = serializeFabricObject(
      { ...options, width: 50, height: 50, scaleX: 1, scaleY: 1 },
      "circle"
    );

    expect(reserialized).toMatchObject({ x: 10, y: 10, radius: 25, strokeWidth: 1 });
  });
});

describe("cloneCanvasObject", () => {
  it("copies the object with a new id, offset position and timestamp", () => {
    const rect: RectObject = {
      ...base,
      type: "rectangle",
      x: 10,
      y: 20,
      width: 30,
      height: 40,
      fill: "#fff",
      stroke: "#000",
      strokeWidth: 2,
      rx: 6,
    };

    const copy = cloneCanvasObject(rect, { id: "obj_2", createdAt: 42 });

    expect(copy).toEqual({ ...rect, id: "obj_2", x: 30, y: 40, createdAt: 42 });
    expect(rect.id).toBe("obj_1");
  });

  it("shifts arrow endpoints together with the position", () => {
    const arrow: ArrowObject = {
      ...base,
      type: "arrow",
      x: 0,
      y: 0,
      width: 0,
      height: 0,
      stroke: "#000",
      strokeWidth: 2,
      x1: 0,
      y1: 0,
      x2: 50,
      y2: 50,
    };

    expect(cloneCanvasObject(arrow, { id: "obj_2", dx: 5, dy: -5 })).toMatchObject({
      x: 5,
      y: -5,
      x1: 5,
      y1: -5,
      x2: 55,
      y2: 45,
    });
  });
});
