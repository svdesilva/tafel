import { test } from "node:test";
import assert from "node:assert/strict";
import {
  BOARDS_KEY,
  boardDocKey,
  cleanTitle,
  createBoard,
  deleteBoard,
  getBoard,
  isValidBoardId,
  listBoards,
  loadObjects,
  memoryKV,
  newId,
  renameBoard,
  saveObjects,
} from "../lib/local/store.ts";
import { resolveMode } from "../lib/mode.ts";

test("keyless is the default; hosted needs both keys", () => {
  assert.equal(resolveMode({}), "keyless");
  assert.equal(resolveMode({ NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: "pk_test_x" }), "keyless");
  assert.equal(resolveMode({ LIVEBLOCKS_SECRET_KEY: "sk_dev_x" }), "keyless");
  assert.equal(resolveMode({ NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: " ", LIVEBLOCKS_SECRET_KEY: "sk_dev_x" }), "keyless");
  assert.equal(
    resolveMode({ NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: "pk_test_x", LIVEBLOCKS_SECRET_KEY: "sk_dev_x" }),
    "hosted"
  );
});

test("create, list, rename and delete boards", () => {
  const kv = memoryKV();
  assert.deepEqual(listBoards(kv), []);

  const a = createBoard(kv, "  Q3   planning ", { now: 1000 });
  const b = createBoard(kv, "Retro", { now: 2000 });
  assert.equal(a.title, "Q3 planning");
  assert.ok(isValidBoardId(a.id));
  assert.notEqual(a.id, b.id);
  assert.deepEqual(listBoards(kv).map((x) => x.title), ["Retro", "Q3 planning"]);

  const renamed = renameBoard(kv, a.id, "Q4 planning", 3000);
  assert.equal(renamed.title, "Q4 planning");
  assert.equal(getBoard(kv, a.id).updatedAt, 3000);
  assert.equal(getBoard(kv, a.id).createdAt, 1000);
  assert.equal(renameBoard(kv, "missing", "x"), null);

  saveObjects(kv, a.id, { o1: { id: "o1", type: "rectangle", x: 1 } });
  assert.equal(deleteBoard(kv, a.id), true);
  assert.equal(getBoard(kv, a.id), null);
  assert.equal(kv.getItem(boardDocKey(a.id)), null);
  assert.equal(deleteBoard(kv, a.id), false);
  assert.deepEqual(listBoards(kv).map((x) => x.id), [b.id]);
});

test("titles are trimmed, capped and never empty", () => {
  assert.equal(cleanTitle(""), "Untitled board");
  assert.equal(cleanTitle(undefined), "Untitled board");
  assert.equal(cleanTitle(42), "Untitled board");
  assert.equal(cleanTitle("x".repeat(500)).length, 80);
});

test("creating with a fixed id is idempotent and ids are validated", () => {
  const kv = memoryKV();
  const first = createBoard(kv, "Scratch", { id: "scratch", now: 1 });
  const again = createBoard(kv, "Other", { id: "scratch", now: 2 });
  assert.deepEqual(again, first);
  assert.equal(listBoards(kv).length, 1);
  assert.throws(() => createBoard(kv, "Bad", { id: "../etc" }));
  for (const bad of ["", "a b", "x".repeat(65), null, 7]) assert.equal(isValidBoardId(bad), false);
  const ids = new Set(Array.from({ length: 300 }, () => newId()));
  assert.equal(ids.size, 300);
});

test("corrupt storage reads as empty instead of throwing", () => {
  const kv = memoryKV();
  kv.setItem(BOARDS_KEY, "{not json");
  assert.deepEqual(listBoards(kv), []);
  kv.setItem(BOARDS_KEY, JSON.stringify([{ id: "ok", title: "Fine", createdAt: 5 }, { id: 3 }, "junk", null]));
  assert.deepEqual(listBoards(kv).map((b) => b.id), ["ok"]);
  kv.setItem(boardDocKey("ok"), "[]");
  assert.deepEqual(loadObjects(kv, "ok"), {});
  kv.setItem(boardDocKey("ok"), JSON.stringify({ objects: { a: { id: "a", type: "text" }, b: { id: "zzz" }, c: 4 } }));
  assert.deepEqual(Object.keys(loadObjects(kv, "ok")), ["a"]);
});

test("canvas objects round-trip per board", () => {
  const kv = memoryKV();
  const objects = { o1: { id: "o1", type: "circle", x: 10, y: 20, fill: "transparent" } };
  saveObjects(kv, "b1", objects);
  assert.deepEqual(loadObjects(kv, "b1"), objects);
  assert.deepEqual(loadObjects(kv, "b2"), {});
});
