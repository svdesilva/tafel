import { test } from "node:test";
import assert from "node:assert/strict";
import { USER_COLORS, colorFor, guestIdentity, isValidGuestId, newGuestId } from "../lib/identity.ts";

test("new guest IDs are valid, random and cannot look like Clerk user IDs", () => {
  const ids = new Set();
  for (let i = 0; i < 500; i++) {
    const id = newGuestId();
    assert.ok(isValidGuestId(id), id);
    assert.ok(!id.startsWith("user_"));
    ids.add(id);
  }
  assert.equal(ids.size, 500);
});

test("tampered guest cookies are rejected", () => {
  for (const bad of ["", "guest_", "guest_short", "user_2abcdefghijklmnop", "guest_aaaaaaaaaaaaaaa*", "guest_aaaaaaaaaaaaaaaaa", undefined, null, 7]) {
    assert.equal(isValidGuestId(bad), false, String(bad));
  }
});

test("guest identity is deterministic and labelled as a guest", () => {
  const id = "guest_AbCdEfGhIjKlMnOp";
  assert.deepEqual(guestIdentity(id), guestIdentity(id));
  assert.match(guestIdentity(id).name, /^[A-Z][a-z]+ [A-Z][a-z]+ \(guest\)$/);
  assert.ok(USER_COLORS.includes(guestIdentity(id).color));
});

test("colours always come from the palette", () => {
  for (const id of ["", "a", "user_39sZ", "guest_zzzzzzzzzzzzzzzz", "x".repeat(1000)]) {
    assert.ok(USER_COLORS.includes(colorFor(id)), id);
  }
});
