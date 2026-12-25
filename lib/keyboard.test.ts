import { describe, expect, it } from "vitest";
import {
  SHORTCUTS,
  detectPlatform,
  formatKeys,
  isEditableTarget,
  normalizeKey,
  resolveShortcut,
  type ShortcutKeyEvent,
} from "@/lib/keyboard";

function key(
  k: string,
  mods: Partial<Omit<ShortcutKeyEvent, "key">> = {}
): ShortcutKeyEvent {
  return { key: k, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...mods };
}

describe("resolveShortcut", () => {
  it("maps single letters to tools regardless of platform", () => {
    const expected = {
      v: "select",
      s: "sticky-note",
      r: "rectangle",
      c: "circle",
      a: "arrow",
      p: "pen",
      t: "text",
    } as const;

    for (const [letter, tool] of Object.entries(expected)) {
      expect(resolveShortcut(key(letter), "mac")).toEqual({ type: "set-tool", tool });
      expect(resolveShortcut(key(letter), "other")).toEqual({ type: "set-tool", tool });
    }
  });

  it("does not treat shifted or modified letters as tool shortcuts", () => {
    expect(resolveShortcut(key("R", { shiftKey: true }))).toBeNull();
    expect(resolveShortcut(key("r", { ctrlKey: true }), "other")).toBeNull();
    expect(resolveShortcut(key("r", { metaKey: true }), "mac")).toBeNull();
    expect(resolveShortcut(key("r", { altKey: true }))).toBeNull();
  });

  it("uses Cmd on mac and Ctrl elsewhere for undo/redo/duplicate", () => {
    expect(resolveShortcut(key("z", { metaKey: true }), "mac")).toEqual({ type: "undo" });
    expect(resolveShortcut(key("z", { ctrlKey: true }), "other")).toEqual({ type: "undo" });
    // The wrong modifier for the platform must not match.
    expect(resolveShortcut(key("z", { ctrlKey: true }), "mac")).toBeNull();
    expect(resolveShortcut(key("z", { metaKey: true }), "other")).toBeNull();

    expect(resolveShortcut(key("Z", { metaKey: true, shiftKey: true }), "mac")).toEqual({ type: "redo" });
    expect(resolveShortcut(key("Z", { ctrlKey: true, shiftKey: true }), "other")).toEqual({ type: "redo" });
    expect(resolveShortcut(key("y", { ctrlKey: true }), "other")).toEqual({ type: "redo" });

    expect(resolveShortcut(key("d", { metaKey: true }), "mac")).toEqual({ type: "duplicate" });
    expect(resolveShortcut(key("d", { ctrlKey: true }), "other")).toEqual({ type: "duplicate" });
  });

  it("maps Delete and Backspace to delete, Escape to escape, ? to help", () => {
    expect(resolveShortcut(key("Delete"))).toEqual({ type: "delete" });
    expect(resolveShortcut(key("Backspace"))).toEqual({ type: "delete" });
    expect(resolveShortcut(key("Escape"))).toEqual({ type: "escape" });
    expect(resolveShortcut(key("?", { shiftKey: true }))).toEqual({ type: "toggle-help" });
    expect(resolveShortcut(key("?"))).toEqual({ type: "toggle-help" });
  });

  it("returns null for unbound keys", () => {
    for (const k of ["x", "Enter", "ArrowLeft", "F1", " "]) {
      expect(resolveShortcut(key(k))).toBeNull();
    }
  });

  it("has a resolvable chord for every actionable binding in the help table", () => {
    for (const binding of SHORTCUTS) {
      if (!binding.action) continue;
      const token = binding.keys.find((t) => t !== "Mod" && t !== "Shift")!;
      // Turn the display token back into what KeyboardEvent.key would report.
      const eventKey = token === "Esc" ? "Escape" : token.length === 1 ? token.toLowerCase() : token;
      const event = key(eventKey, {
        ctrlKey: binding.keys.includes("Mod"),
        shiftKey: binding.keys.includes("Shift"),
      });
      expect(resolveShortcut(event, "other")).toEqual(binding.action);
    }
  });
});

describe("normalizeKey", () => {
  it("uppercases letters and renames special keys", () => {
    expect(normalizeKey("r")).toBe("R");
    expect(normalizeKey("Escape")).toBe("Esc");
    expect(normalizeKey(" ")).toBe("Space");
    expect(normalizeKey("Backspace")).toBe("Backspace");
  });
});

describe("isEditableTarget", () => {
  it("is true for form fields and contenteditable, false otherwise", () => {
    expect(isEditableTarget({ tagName: "INPUT" })).toBe(true);
    expect(isEditableTarget({ tagName: "textarea" })).toBe(true);
    expect(isEditableTarget({ tagName: "SELECT" })).toBe(true);
    expect(isEditableTarget({ tagName: "DIV", isContentEditable: true })).toBe(true);
    expect(isEditableTarget({ tagName: "DIV" })).toBe(false);
    expect(isEditableTarget({ tagName: "BODY" })).toBe(false);
    expect(isEditableTarget(null)).toBe(false);
  });
});

describe("detectPlatform / formatKeys", () => {
  it("detects Apple platforms from navigator hints", () => {
    expect(detectPlatform({ platform: "MacIntel" })).toBe("mac");
    expect(detectPlatform({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS)" })).toBe("mac");
    expect(detectPlatform({ platform: "Win32" })).toBe("other");
    expect(detectPlatform(null)).toBe("other");
  });

  it("renders platform-appropriate labels", () => {
    expect(formatKeys(["Mod", "Shift", "Z"], "mac")).toEqual(["⌘", "⇧", "Z"]);
    expect(formatKeys(["Mod", "Shift", "Z"], "other")).toEqual(["Ctrl", "Shift", "Z"]);
    expect(formatKeys(["Delete"], "mac")).toEqual(["⌫"]);
    expect(formatKeys(["Delete"], "other")).toEqual(["Delete"]);
  });
});
