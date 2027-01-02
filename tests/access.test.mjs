// Unit tests for the guest and board access rules used by /api/liveblocks-auth.
// Run with `npm test` (Node 22+ strips the TypeScript types natively).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DEMO_ROOM_ID,
  DEMO_ROOM_PREFIX,
  decideRoomAccess,
  isAppBoard,
  isDemoEnabled,
  isValidRoomId,
  sanitizeTitle,
} from "../lib/access.ts";

const on = { demoEnabled: true };

test("guests can join the demo room", () => {
  assert.deepEqual(decideRoomAccess({ room: DEMO_ROOM_ID, userId: null, ...on }), { kind: "demo" });
});

test("signed-in users can join the demo room too", () => {
  assert.deepEqual(decideRoomAccess({ room: DEMO_ROOM_ID, userId: "user_1", ...on }), { kind: "demo" });
});

test("guests cannot join a real board", () => {
  const d = decideRoomAccess({ room: "V1StGXR8_Z5jdHi6B-myT", userId: null, ...on });
  assert.equal(d.kind, "deny");
  assert.equal(d.status, 401);
});

test("guests cannot mint new demo rooms (room count is capped)", () => {
  for (const room of [`${DEMO_ROOM_PREFIX}other`, `${DEMO_ROOM_PREFIX}playground2`, DEMO_ROOM_PREFIX]) {
    const d = decideRoomAccess({ room, userId: null, ...on });
    assert.equal(d.kind, "deny", room);
    assert.equal(d.status, 403, room);
  }
});

test("wildcards and odd characters are rejected before anything else", () => {
  for (const room of ["*", `${DEMO_ROOM_PREFIX}*`, "tafel-demo*", "a b", "", "x".repeat(129), 42, null, undefined, {}]) {
    for (const userId of [null, "user_1"]) {
      const d = decideRoomAccess({ room, userId, ...on });
      assert.equal(d.kind, "deny", String(room));
      assert.equal(d.status, 400, String(room));
    }
  }
});

test("signed-in users get a board decision that still needs a lookup", () => {
  assert.deepEqual(decideRoomAccess({ room: "V1StGXR8_Z5jdHi6B-myT", userId: "user_1", ...on }), { kind: "board" });
});

test("demo can be switched off", () => {
  for (const userId of [null, "user_1"]) {
    const d = decideRoomAccess({ room: DEMO_ROOM_ID, userId, demoEnabled: false });
    assert.equal(d.kind, "deny");
    assert.equal(d.status, 403);
  }
  // Switching the demo off does not affect boards.
  assert.equal(decideRoomAccess({ room: "abc", userId: "user_1", demoEnabled: false }).kind, "board");
});

test("nanoid board IDs are valid room IDs and never demo rooms", () => {
  assert.ok(isValidRoomId("V1StGXR8_Z5jdHi6B-myT"));
  assert.ok(!"V1StGXR8_Z5jdHi6B-myT".startsWith(DEMO_ROOM_PREFIX));
  // nanoid's alphabet has no ':', so generated board IDs can never carry the demo prefix.
  assert.ok(DEMO_ROOM_PREFIX.includes(":"));
});

test("only rooms with an owner count as app boards", () => {
  assert.equal(isAppBoard({ ownerId: "user_1", title: "x" }), true);
  assert.equal(isAppBoard({ title: "x" }), false);
  assert.equal(isAppBoard({ ownerId: "" }), false);
  assert.equal(isAppBoard({ ownerId: ["user_1"] }), false);
  assert.equal(isAppBoard(undefined), false);
  assert.equal(isAppBoard(null), false);
});

test("DEMO_ENABLED defaults to on and accepts common off values", () => {
  assert.equal(isDemoEnabled(undefined), true);
  assert.equal(isDemoEnabled("true"), true);
  assert.equal(isDemoEnabled(""), true);
  for (const v of ["false", "FALSE", "0", "off", " no "]) assert.equal(isDemoEnabled(v), false, v);
});

test("titles are trimmed, collapsed and capped", () => {
  assert.equal(sanitizeTitle("  Sprint   planning \n"), "Sprint planning");
  assert.equal(sanitizeTitle(""), "Untitled board");
  assert.equal(sanitizeTitle("   "), "Untitled board");
  assert.equal(sanitizeTitle(undefined), "Untitled board");
  assert.equal(sanitizeTitle({ evil: true }), "Untitled board");
  assert.equal(sanitizeTitle("a".repeat(500)).length, 80);
});
