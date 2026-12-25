import type { PlainLsonObject } from "@liveblocks/node";
import type { CanvasObjectLson } from "@/liveblocks.config";
import { STICKY_NOTE_COLORS } from "@/lib/colors";

/**
 * Starting layouts for new boards. Builders are pure: ids, author and
 * timestamps come from the caller, so the output is deterministic and
 * testable, and the API route decides how to persist it.
 */

export type BoardTemplateId = "blank" | "kanban" | "retro";

export interface BoardTemplate {
  id: BoardTemplateId;
  name: string;
  description: string;
}

export const BOARD_TEMPLATES: readonly BoardTemplate[] = [
  { id: "blank", name: "Blank", description: "An empty canvas." },
  { id: "kanban", name: "Kanban", description: "To do, in progress, done." },
  { id: "retro", name: "Retrospective", description: "Went well, improve, actions." },
];

export const DEFAULT_TEMPLATE_ID: BoardTemplateId = "blank";

export function isBoardTemplateId(value: unknown): value is BoardTemplateId {
  return BOARD_TEMPLATES.some((t) => t.id === value);
}

export interface BuildTemplateOptions {
  /** Id factory (nanoid in production, a counter in tests). */
  createId: () => string;
  createdBy: string;
  now?: number;
}

export interface ColumnLayoutOptions {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  gap?: number;
}

/** Left-to-right column frames, used by every column-based template. */
export function layoutColumns(
  count: number,
  { x = 80, y = 80, width = 320, height = 640, gap = 24 }: ColumnLayoutOptions = {}
): { x: number; y: number; width: number; height: number }[] {
  return Array.from({ length: Math.max(0, count) }, (_, i) => ({
    x: x + i * (width + gap),
    y,
    width,
    height,
  }));
}

interface ColumnSpec {
  title: string;
  /** Sticky note colour; omitted means the column starts empty. */
  stickyColor?: string;
  stickyText?: string;
}

const COLUMN_FILL = "#ffffff";
const COLUMN_STROKE = "#e5e5e5";
const TEXT_COLOR = "#1e1e1e";
const STICKY_SIZE = 200;
const COLUMN_PADDING = 24;

function buildColumns(columns: ColumnSpec[], opts: BuildTemplateOptions): CanvasObjectLson[] {
  const createdAt = opts.now ?? Date.now();
  const frames = layoutColumns(columns.length);
  const objects: CanvasObjectLson[] = [];

  const base = (x: number, y: number, width: number, height: number) => ({
    x,
    y,
    width,
    height,
    angle: 0,
    createdBy: opts.createdBy,
    createdAt,
  });

  columns.forEach((column, i) => {
    const frame = frames[i];

    objects.push({
      ...base(frame.x, frame.y, frame.width, frame.height),
      id: opts.createId(),
      type: "rectangle",
      fill: COLUMN_FILL,
      stroke: COLUMN_STROKE,
      strokeWidth: 2,
      rx: 12,
    });

    objects.push({
      ...base(frame.x + COLUMN_PADDING, frame.y + COLUMN_PADDING, 0, 0),
      id: opts.createId(),
      type: "text",
      text: column.title,
      fontSize: 20,
      fontFamily: "sans-serif",
      fill: TEXT_COLOR,
      fontWeight: "bold",
    });

    if (column.stickyColor) {
      objects.push({
        ...base(
          frame.x + (frame.width - STICKY_SIZE) / 2,
          frame.y + COLUMN_PADDING * 3,
          STICKY_SIZE,
          STICKY_SIZE
        ),
        id: opts.createId(),
        type: "sticky-note",
        text: column.stickyText ?? "",
        backgroundColor: column.stickyColor,
        textColor: TEXT_COLOR,
        fontSize: 16,
      });
    }
  });

  return objects;
}

export function buildTemplateObjects(
  template: BoardTemplateId,
  opts: BuildTemplateOptions
): CanvasObjectLson[] {
  switch (template) {
    case "blank":
      return [];
    case "kanban":
      return buildColumns(
        [
          { title: "To do", stickyColor: STICKY_NOTE_COLORS[0], stickyText: "First task" },
          { title: "In progress" },
          { title: "Done" },
        ],
        opts
      );
    case "retro":
      return buildColumns(
        [
          { title: "What went well", stickyColor: STICKY_NOTE_COLORS[1] },
          { title: "What could improve", stickyColor: STICKY_NOTE_COLORS[3] },
          { title: "Action items", stickyColor: STICKY_NOTE_COLORS[2] },
        ],
        opts
      );
  }
}

/**
 * Shape expected by `liveblocks.initializeStorageDocument`: the same tree as
 * `RoomProvider`'s `initialStorage` (`{ objects: LiveMap<id, LiveObject> }`)
 * in Liveblocks' plain-LSON encoding.
 */
export function toInitialStorage(objects: readonly CanvasObjectLson[]): PlainLsonObject {
  return {
    liveblocksType: "LiveObject",
    data: {
      objects: {
        liveblocksType: "LiveMap",
        data: Object.fromEntries(
          objects.map((obj) => [obj.id, { liveblocksType: "LiveObject", data: obj }])
        ),
      },
    },
  };
}
