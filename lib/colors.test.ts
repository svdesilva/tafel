import { describe, expect, it } from "vitest";
import { STICKY_NOTE_COLORS, getUserColor } from "@/lib/colors";

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

describe("getUserColor", () => {
  it("is deterministic for the same user id", () => {
    expect(getUserColor("user_abc")).toBe(getUserColor("user_abc"));
  });

  it("always returns a valid hex color, including for an empty id", () => {
    for (const id of ["", "a", "user_2abc", "user_zzzzzzzzzzzzzzzzzzzzzzzzzz"]) {
      expect(getUserColor(id)).toMatch(HEX_COLOR);
    }
  });

  it("spreads different ids across more than one color", () => {
    const ids = Array.from({ length: 50 }, (_, i) => `user_${i}`);
    const distinct = new Set(ids.map(getUserColor));

    expect(distinct.size).toBeGreaterThan(1);
  });
});

describe("STICKY_NOTE_COLORS", () => {
  it("contains only unique hex colors", () => {
    expect(new Set(STICKY_NOTE_COLORS).size).toBe(STICKY_NOTE_COLORS.length);
    for (const color of STICKY_NOTE_COLORS) {
      expect(color).toMatch(HEX_COLOR);
    }
  });
});
