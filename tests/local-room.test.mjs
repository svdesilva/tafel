import { test } from "node:test";
import assert from "node:assert/strict";
import { LocalRoom, MERGE_WINDOW_MS, PEER_TIMEOUT_MS, channelName, nullChannel } from "../lib/local/room.ts";
import { loadObjects, memoryKV } from "../lib/local/store.ts";

// Node's BroadcastChannel delivers asynchronously, like the browser's.
const flush = () => new Promise((resolve) => setTimeout(resolve, 25));

function rect(id, extra = {}) {
  return { id, type: "rectangle", x: 0, y: 0, width: 10, height: 10, angle: 0, ...extra };
}

/** Two "tabs" of one browser: shared storage, one BroadcastChannel each. */
function twoTabs(t, boardId = "b1") {
  const kv = memoryKV();
  const clock = { t: 1_000_000 };
  const open = (name) =>
    new LocalRoom({
      boardId,
      kv,
      channel: new BroadcastChannel(channelName(boardId)),
      self: { name, color: "#F06292" },
      now: () => clock.t,
    });
  const a = open("Quiet Heron (guest)");
  const b = open("Bold Otter (guest)");
  t.after(() => {
    a.close();
    b.close();
  });
  return { a, b, kv, clock, open };
}

test("edits in one tab appear in the other and are persisted", async (t) => {
  const { a, b, kv } = twoTabs(t);
  a.add(rect("r1"));
  await flush();
  assert.deepEqual(b.getSnapshot().objects.get("r1"), rect("r1"));

  b.update("r1", { x: 40, y: 50 });
  await flush();
  assert.equal(a.getSnapshot().objects.get("r1").x, 40);
  assert.equal(loadObjects(kv, "b1").r1.y, 50);

  a.remove("r1");
  await flush();
  assert.equal(b.getSnapshot().objects.size, 0);
  assert.deepEqual(loadObjects(kv, "b1"), {});
});

test("a tab opened later loads the saved board", async (t) => {
  const { a, open } = twoTabs(t);
  a.add(rect("r1"));
  a.add(rect("r2", { x: 5 }));
  const late = open("Late Wren (guest)");
  t.after(() => late.close());
  assert.deepEqual([...late.getSnapshot().objects.keys()].sort(), ["r1", "r2"]);
});

test("rooms for different boards do not leak into each other", async (t) => {
  const { a } = twoTabs(t, "b1");
  const other = twoTabs(t, "b2");
  a.add(rect("r1"));
  await flush();
  assert.equal(other.a.getSnapshot().objects.size, 0);
  assert.equal(other.a.getSnapshot().others.length, 1);
});

test("undo and redo are per tab and sync to the other tab", async (t) => {
  const { a, b } = twoTabs(t);
  assert.equal(a.getSnapshot().canUndo, false);
  a.add(rect("r1"));
  a.update("r1", { x: 99 });
  assert.equal(a.getSnapshot().canUndo, true);

  a.undo();
  await flush();
  assert.equal(b.getSnapshot().objects.get("r1").x, 0);
  assert.equal(a.getSnapshot().canRedo, true);
  assert.equal(b.getSnapshot().canUndo, false, "the other tab has nothing of its own to undo");

  a.undo();
  await flush();
  assert.equal(b.getSnapshot().objects.has("r1"), false);
  assert.equal(a.getSnapshot().canUndo, false);

  a.redo();
  a.redo();
  await flush();
  assert.equal(b.getSnapshot().objects.get("r1").x, 99);
  assert.equal(a.getSnapshot().canRedo, false);

  a.undo();
  a.add(rect("r2"));
  assert.equal(a.getSnapshot().canRedo, false, "a new edit clears redo");
});

test("undoing a delete restores the object", async (t) => {
  const { a, b } = twoTabs(t);
  a.add(rect("r1", { fill: "#FDE047" }));
  a.remove("r1");
  a.undo();
  await flush();
  assert.equal(b.getSnapshot().objects.get("r1").fill, "#FDE047");
});

test("rapid edits to one object merge into a single undo step", (t) => {
  const { a, clock } = twoTabs(t);
  a.add({ id: "t1", type: "text", text: "" });
  clock.t += 5_000;
  for (const text of ["h", "he", "hey"]) {
    a.update("t1", { text });
    clock.t += 100;
  }
  clock.t += MERGE_WINDOW_MS + 1;
  a.update("t1", { text: "hey!" });

  a.undo();
  assert.equal(a.getSnapshot().objects.get("t1").text, "hey");
  a.undo();
  assert.equal(a.getSnapshot().objects.get("t1").text, "");
  a.undo();
  assert.equal(a.getSnapshot().objects.has("t1"), false);
});

test("updates and removes of unknown objects are ignored", (t) => {
  const { a } = twoTabs(t);
  a.update("nope", { x: 1 });
  a.remove("nope");
  assert.equal(a.getSnapshot().canUndo, false);
  assert.equal(a.getSnapshot().objects.size, 0);
});

test("presence: tabs see each other, cursors move, closing says goodbye", async (t) => {
  const { a, b } = twoTabs(t);
  await flush();
  assert.deepEqual(a.getSnapshot().others.map((p) => p.name), ["Bold Otter (guest)"]);
  assert.deepEqual(b.getSnapshot().others.map((p) => p.name), ["Quiet Heron (guest)"]);

  a.setCursor({ x: 12, y: 34 });
  await flush();
  assert.deepEqual(b.getSnapshot().others[0].cursor, { x: 12, y: 34 });
  a.setCursor(null);
  await flush();
  assert.equal(b.getSnapshot().others[0].cursor, null);

  b.close();
  await flush();
  assert.equal(a.getSnapshot().others.length, 0);
});

test("tabs that go quiet are dropped on the next heartbeat", async (t) => {
  const { a, b, clock } = twoTabs(t);
  await flush();
  assert.equal(a.getSnapshot().others.length, 1);
  clock.t += PEER_TIMEOUT_MS + 1;
  a.heartbeat();
  assert.equal(a.getSnapshot().others.length, 0);
  b.heartbeat();
  await flush();
  assert.equal(a.getSnapshot().others.length, 1, "a heartbeat brings the tab back");
});

test("malformed or foreign messages are ignored", async (t) => {
  const { a } = twoTabs(t);
  const rogue = new BroadcastChannel(channelName("b1"));
  t.after(() => rogue.close());
  for (const bad of [null, "hi", 7, {}, { t: "set" }, { t: "set", from: "x", id: "a", value: { id: "b" } },
    { t: "presence", from: "x", name: 1, color: "#fff", cursor: null },
    { t: "presence", from: "x", name: "n", color: "#fff", cursor: { x: "1", y: 2 } },
    { t: "wipe", from: "x" }]) {
    rogue.postMessage(bad);
  }
  await flush();
  assert.equal(a.getSnapshot().objects.size, 0);
  assert.equal(a.getSnapshot().others.length, 1);
});

test("subscribers are notified and snapshots are immutable between changes", async (t) => {
  const { a } = twoTabs(t);
  let calls = 0;
  const unsubscribe = a.subscribe(() => calls++);
  const before = a.getSnapshot();
  assert.equal(a.getSnapshot(), before);
  a.add(rect("r1"));
  assert.equal(calls, 1);
  assert.notEqual(a.getSnapshot(), before);
  assert.equal(before.objects.size, 0);
  unsubscribe();
  a.add(rect("r2"));
  assert.equal(calls, 1);
});

test("without BroadcastChannel a board still works in one tab", () => {
  const kv = memoryKV();
  const room = new LocalRoom({ boardId: "solo", kv, channel: nullChannel(), self: { name: "Solo", color: "#000" } });
  room.add(rect("r1"));
  room.close();
  room.add(rect("r2"));
  assert.deepEqual(Object.keys(loadObjects(kv, "solo")).sort(), ["r1", "r2"]);
});
