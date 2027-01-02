import { describe, expect, it } from "vitest";
import {
  canEditBoard,
  canViewBoard,
  resolveBoardRole,
  roomAccessForRole,
} from "@/lib/permissions";

const board = { ownerId: "user_owner" };

describe("resolveBoardRole", () => {
  it("makes the owner an owner", () => {
    expect(resolveBoardRole(board, "user_owner")).toBe("owner");
  });

  it("makes any other signed-in user a viewer", () => {
    expect(resolveBoardRole(board, "user_other")).toBe("viewer");
  });

  it("gives anonymous callers nothing", () => {
    expect(resolveBoardRole(board, null)).toBe("none");
    expect(resolveBoardRole(board, undefined)).toBe("none");
    expect(resolveBoardRole(board, "")).toBe("none");
  });

  it("gives nothing for a board that does not exist", () => {
    expect(resolveBoardRole(undefined, "user_owner")).toBe("none");
    expect(resolveBoardRole(null, "user_owner")).toBe("none");
  });
});

describe("capabilities", () => {
  it("only the owner can edit", () => {
    expect(canEditBoard("owner")).toBe(true);
    expect(canEditBoard("viewer")).toBe(false);
    expect(canEditBoard("none")).toBe(false);
  });

  it("owners and viewers can view", () => {
    expect(canViewBoard("owner")).toBe(true);
    expect(canViewBoard("viewer")).toBe(true);
    expect(canViewBoard("none")).toBe(false);
  });

  it("editing always implies viewing", () => {
    for (const role of ["owner", "viewer", "none"] as const) {
      if (canEditBoard(role)) expect(canViewBoard(role)).toBe(true);
    }
  });
});

describe("roomAccessForRole", () => {
  it("maps roles onto Liveblocks presets", () => {
    expect(roomAccessForRole("owner")).toBe("FULL_ACCESS");
    expect(roomAccessForRole("viewer")).toBe("READ_ACCESS");
  });

  it("refuses the session when there is no role", () => {
    expect(roomAccessForRole("none")).toBeNull();
  });
});
