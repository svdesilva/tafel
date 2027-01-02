import { describe, expect, it } from "vitest";
import {
  MAX_SHOWN_PARTICIPANTS,
  participantInitial,
  summarizeParticipants,
  type Participant,
} from "@/lib/participants";

function participant(key: string, isSelf = false): Participant {
  return { key, name: `User ${key}`, color: "#000000", isSelf };
}

describe("summarizeParticipants", () => {
  it("shows everyone and no overflow when under the cap", () => {
    const list = [participant("self", true), participant("1"), participant("2")];
    const { shown, overflow } = summarizeParticipants(list);

    expect(shown).toHaveLength(3);
    expect(overflow).toBe(0);
  });

  it("caps the list and counts the rest", () => {
    const list = [
      participant("self", true),
      ...Array.from({ length: 6 }, (_, i) => participant(String(i))),
    ];
    const { shown, overflow } = summarizeParticipants(list);

    expect(shown).toHaveLength(MAX_SHOWN_PARTICIPANTS);
    expect(overflow).toBe(7 - MAX_SHOWN_PARTICIPANTS);
  });

  it("always places the current user first, even if listed later", () => {
    const list = [participant("1"), participant("2"), participant("self", true)];
    const { shown } = summarizeParticipants(list, 2);

    expect(shown.map((p) => p.key)).toEqual(["self", "1"]);
  });

  it("handles an empty room", () => {
    expect(summarizeParticipants([])).toEqual({ shown: [], overflow: 0 });
  });
});

describe("participantInitial", () => {
  it("uppercases the first character and falls back to ?", () => {
    expect(participantInitial("sandesh")).toBe("S");
    expect(participantInitial("  ada")).toBe("A");
    expect(participantInitial("")).toBe("?");
    expect(participantInitial("   ")).toBe("?");
  });
});
