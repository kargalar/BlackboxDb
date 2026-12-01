import assert from "node:assert/strict";
import test from "node:test";
import { normalizeConcertSetlist, readConcertSetlist } from "./concertSetlist";

test("normalizeConcertSetlist trims titles, assigns 1-based order, and skips blank rows", () => {
  const result = normalizeConcertSetlist([
    { order: 9, title: "  Opening Song ", note: "  Acoustic  ", isEncore: false },
    { title: "   " },
    { order: 2, title: "Final Song", note: "", isEncore: true },
  ]);

  assert.deepEqual(result, [
    { order: 1, title: "Opening Song", note: "Acoustic" },
    { order: 2, title: "Final Song", isEncore: true },
  ]);
});

test("normalizeConcertSetlist throws in strict mode for non-empty rows missing a title", () => {
  assert.throws(() => normalizeConcertSetlist([{ title: "  ", isEncore: true }], true));
  assert.throws(() => normalizeConcertSetlist("not-an-array", true));
});

test("readConcertSetlist returns null for non-array values", () => {
  assert.equal(readConcertSetlist(null), null);
  assert.equal(readConcertSetlist(undefined), null);
  assert.deepEqual(readConcertSetlist([{ title: "Song 1" }]), [{ order: 1, title: "Song 1" }]);
});
