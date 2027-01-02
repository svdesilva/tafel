import { describe, expect, it } from "vitest";
import {
  BOARD_TEMPLATES,
  buildTemplateObjects,
  isBoardTemplateId,
  layoutColumns,
  toInitialStorage,
} from "@/lib/templates";

function sequentialIds() {
  let n = 0;
  return () => `obj_${++n}`;
}

const opts = { createId: sequentialIds(), createdBy: "user_1", now: 1_700_000_000_000 };

describe("isBoardTemplateId", () => {
  it("accepts every registered template and nothing else", () => {
    for (const t of BOARD_TEMPLATES) expect(isBoardTemplateId(t.id)).toBe(true);
    expect(isBoardTemplateId("swimlanes")).toBe(false);
    expect(isBoardTemplateId(undefined)).toBe(false);
    expect(isBoardTemplateId(42)).toBe(false);
  });
});

describe("layoutColumns", () => {
  it("places columns left to right with a gap", () => {
    const frames = layoutColumns(3, { x: 10, y: 20, width: 100, height: 50, gap: 5 });

    expect(frames).toEqual([
      { x: 10, y: 20, width: 100, height: 50 },
      { x: 115, y: 20, width: 100, height: 50 },
      { x: 220, y: 20, width: 100, height: 50 },
    ]);
  });

  it("returns nothing for zero or negative counts", () => {
    expect(layoutColumns(0)).toEqual([]);
    expect(layoutColumns(-2)).toEqual([]);
  });
});

describe("buildTemplateObjects", () => {
  it("builds nothing for a blank board", () => {
    expect(buildTemplateObjects("blank", { ...opts, createId: sequentialIds() })).toEqual([]);
  });

  it("is deterministic given the same ids and timestamp", () => {
    const a = buildTemplateObjects("kanban", { ...opts, createId: sequentialIds() });
    const b = buildTemplateObjects("kanban", { ...opts, createId: sequentialIds() });

    expect(a).toEqual(b);
  });

  it("gives every object a unique id and stamps author + time", () => {
    const objects = buildTemplateObjects("retro", { ...opts, createId: sequentialIds() });

    expect(new Set(objects.map((o) => o.id)).size).toBe(objects.length);
    for (const o of objects) {
      expect(o.createdBy).toBe("user_1");
      expect(o.createdAt).toBe(opts.now);
      expect(o.angle).toBe(0);
    }
  });

  it("builds a kanban with three titled columns", () => {
    const objects = buildTemplateObjects("kanban", { ...opts, createId: sequentialIds() });
    const titles = objects.filter((o) => o.type === "text").map((o) => o.text);

    expect(objects.filter((o) => o.type === "rectangle")).toHaveLength(3);
    expect(titles).toEqual(["To do", "In progress", "Done"]);
  });

  it("keeps column titles and stickies inside their column frame", () => {
    const objects = buildTemplateObjects("retro", { ...opts, createId: sequentialIds() });
    const columns = objects.filter((o) => o.type === "rectangle");
    const contents = objects.filter((o) => o.type !== "rectangle");

    for (const item of contents) {
      const inside = columns.some(
        (c) =>
          item.x >= c.x &&
          item.y >= c.y &&
          item.x + item.width <= c.x + c.width &&
          item.y + item.height <= c.y + c.height
      );
      expect(inside, `${item.type} at (${item.x}, ${item.y}) should sit inside a column`).toBe(true);
    }
  });

  it("only uses fields the canvas serializer knows how to restore", () => {
    const objects = buildTemplateObjects("retro", { ...opts, createId: sequentialIds() });

    for (const o of objects) {
      for (const value of Object.values(o)) {
        expect(["string", "number"]).toContain(typeof value);
      }
    }
  });
});

describe("toInitialStorage", () => {
  it("encodes the objects map in Liveblocks' plain-LSON format", () => {
    const objects = buildTemplateObjects("kanban", { ...opts, createId: sequentialIds() });
    const storage = toInitialStorage(objects);

    expect(storage.liveblocksType).toBe("LiveObject");
    const map = storage.data.objects as { liveblocksType: string; data: Record<string, unknown> };
    expect(map.liveblocksType).toBe("LiveMap");
    expect(Object.keys(map.data)).toEqual(objects.map((o) => o.id));
    expect(map.data[objects[0].id]).toEqual({ liveblocksType: "LiveObject", data: objects[0] });
  });

  it("produces an empty map for a blank board", () => {
    const storage = toInitialStorage([]);
    expect(storage.data.objects).toEqual({ liveblocksType: "LiveMap", data: {} });
  });
});
