import type { ToolType } from "@/types/canvas";

/**
 * Keyboard shortcut map for the board.
 *
 * One table drives both behaviour (`resolveShortcut`) and the help overlay,
 * so the two cannot drift apart. Entries without an `action` are display-only
 * (mouse gestures worth listing next to the keys).
 */

export type ShortcutAction =
  | { type: "set-tool"; tool: ToolType }
  | { type: "delete" }
  | { type: "undo" }
  | { type: "redo" }
  | { type: "duplicate" }
  | { type: "escape" }
  | { type: "toggle-help" };

/** A key name as shown in the help ("Z", "Esc", "?"), or the modifiers "Mod" (Cmd on macOS, Ctrl elsewhere) and "Shift". */
export type KeyToken = string;

export interface ShortcutBinding {
  keys: KeyToken[];
  description: string;
  group: "Tools" | "Editing" | "Canvas" | "Help";
  action?: ShortcutAction;
  /** Alternative chords that trigger the same action but are not listed in the help. */
  aliases?: KeyToken[][];
}

export const SHORTCUTS: readonly ShortcutBinding[] = [
  { keys: ["V"], description: "Select", group: "Tools", action: { type: "set-tool", tool: "select" } },
  { keys: ["S"], description: "Sticky note", group: "Tools", action: { type: "set-tool", tool: "sticky-note" } },
  { keys: ["R"], description: "Rectangle", group: "Tools", action: { type: "set-tool", tool: "rectangle" } },
  { keys: ["C"], description: "Circle", group: "Tools", action: { type: "set-tool", tool: "circle" } },
  { keys: ["A"], description: "Arrow", group: "Tools", action: { type: "set-tool", tool: "arrow" } },
  { keys: ["P"], description: "Pen", group: "Tools", action: { type: "set-tool", tool: "pen" } },
  { keys: ["T"], description: "Text", group: "Tools", action: { type: "set-tool", tool: "text" } },

  { keys: ["Mod", "Z"], description: "Undo", group: "Editing", action: { type: "undo" } },
  {
    keys: ["Mod", "Shift", "Z"],
    description: "Redo",
    group: "Editing",
    action: { type: "redo" },
    aliases: [["Mod", "Y"]],
  },
  { keys: ["Mod", "D"], description: "Duplicate selection", group: "Editing", action: { type: "duplicate" } },
  {
    keys: ["Delete"],
    description: "Delete selection",
    group: "Editing",
    action: { type: "delete" },
    aliases: [["Backspace"]],
  },
  { keys: ["Esc"], description: "Deselect and return to Select", group: "Editing", action: { type: "escape" } },

  { keys: ["Space", "Drag"], description: "Pan", group: "Canvas" },
  { keys: ["Scroll"], description: "Zoom", group: "Canvas" },
  { keys: ["Double-click"], description: "Edit sticky note text", group: "Canvas" },

  { keys: ["?"], description: "Toggle this help", group: "Help", action: { type: "toggle-help" } },
];

/** Structural subset of `KeyboardEvent`, so resolution is testable without a DOM. */
export interface ShortcutKeyEvent {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}

export type Platform = "mac" | "other";

const KEY_NAMES: Record<string, string> = {
  Escape: "Esc",
  " ": "Space",
};

/** Normalise `KeyboardEvent.key` into the token vocabulary used by `SHORTCUTS`. */
export function normalizeKey(key: string): string {
  if (key in KEY_NAMES) return KEY_NAMES[key];
  return key.length === 1 ? key.toUpperCase() : key;
}

function chordMatches(chord: KeyToken[], event: ShortcutKeyEvent, platform: Platform): boolean {
  const wantsMod = chord.includes("Mod");
  const wantsShift = chord.includes("Shift");
  const key = chord.find((token) => token !== "Mod" && token !== "Shift");
  if (!key) return false;

  const hasMod = platform === "mac" ? event.metaKey : event.ctrlKey;
  // The other modifier must not be held either (Ctrl+Z on a Mac is not undo).
  const hasOtherMod = platform === "mac" ? event.ctrlKey : event.metaKey;
  if (hasMod !== wantsMod || hasOtherMod) return false;

  // "?" already encodes Shift on most layouts; do not require it twice.
  const shiftRelevant = key !== "?";
  if (shiftRelevant && event.shiftKey !== wantsShift) return false;

  return normalizeKey(event.key) === key;
}

/**
 * Returns the action bound to a key event, or `null` when nothing matches.
 * Alt/Option chords are reserved for the OS and never match.
 */
export function resolveShortcut(
  event: ShortcutKeyEvent,
  platform: Platform = "other"
): ShortcutAction | null {
  if (event.altKey) return null;

  for (const binding of SHORTCUTS) {
    if (!binding.action) continue;
    const chords = [binding.keys, ...(binding.aliases ?? [])];
    if (chords.some((chord) => chordMatches(chord, event, platform))) {
      return binding.action;
    }
  }
  return null;
}

/** Elements where typing must never be hijacked by single-letter shortcuts. */
export function isEditableTarget(target: unknown): boolean {
  if (!target || typeof target !== "object") return false;
  const el = target as { tagName?: string; isContentEditable?: boolean };
  const tag = el.tagName?.toUpperCase();
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    el.isContentEditable === true
  );
}

export function detectPlatform(nav?: { platform?: string; userAgent?: string } | null): Platform {
  const hint = `${nav?.platform ?? ""} ${nav?.userAgent ?? ""}`;
  return /mac|iphone|ipad|ipod/i.test(hint) ? "mac" : "other";
}

const MAC_LABELS: Record<string, string> = { Mod: "⌘", Shift: "⇧", Delete: "⌫", Esc: "Esc" };
const OTHER_LABELS: Record<string, string> = { Mod: "Ctrl", Shift: "Shift" };

/** Human-readable key labels for the help overlay, e.g. ["⌘", "Z"] or ["Ctrl", "Z"]. */
export function formatKeys(keys: KeyToken[], platform: Platform): string[] {
  const labels = platform === "mac" ? MAC_LABELS : OTHER_LABELS;
  return keys.map((token) => labels[token] ?? token);
}
