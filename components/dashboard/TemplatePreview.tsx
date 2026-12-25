import type { BoardTemplateId } from "@/lib/templates";
import { STICKY_NOTE_COLORS } from "@/lib/colors";

interface TemplatePreviewProps {
  template: BoardTemplateId;
}

/** Tiny schematic of each template, in the same style as the board card thumbnail. */
export default function TemplatePreview({ template }: TemplatePreviewProps) {
  const columns = [0, 1, 2];

  return (
    <svg
      width="100%"
      viewBox="0 0 96 56"
      fill="none"
      className="rounded-md bg-neutral-100"
      aria-hidden="true"
    >
      {template !== "blank" &&
        columns.map((i) => (
          <rect
            key={i}
            x={6 + i * 29}
            y={6}
            width={26}
            height={44}
            rx={3}
            fill="#ffffff"
            stroke="#e5e5e5"
          />
        ))}
      {template === "kanban" && (
        <rect x={11} y={18} width={16} height={16} rx={2} fill={STICKY_NOTE_COLORS[0]} />
      )}
      {template === "retro" &&
        [STICKY_NOTE_COLORS[1], STICKY_NOTE_COLORS[3], STICKY_NOTE_COLORS[2]].map((color, i) => (
          <rect key={color} x={11 + i * 29} y={18} width={16} height={16} rx={2} fill={color} />
        ))}
    </svg>
  );
}
