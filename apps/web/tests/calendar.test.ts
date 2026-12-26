import assert from "node:assert/strict";
import { test } from "node:test";
import { addMonths, dayKey, defaultTime, monthGrid, toValue } from "../lib/calendar.ts";

test("month grid has six full weeks starting on Sunday", () => {
  const days = monthGrid(2027, 1);
  assert.equal(days.length, 42);
  assert.equal(days[0]!.getDay(), 0);
  assert.equal(days.filter((d) => d.getMonth() === 1).length, 28);
});

test("month steps clamp to the end of shorter months", () => {
  assert.equal(dayKey(addMonths(new Date(2027, 0, 31), 1)), "2027-02-28");
  assert.equal(dayKey(addMonths(new Date(2026, 11, 15), 1)), "2027-01-15");
});

test("proposed time is in the future today and 09:00 on other days", () => {
  const now = new Date(2026, 11, 26, 14, 2);
  assert.equal(toValue(defaultTime(now, now)), "2026-12-26T14:15");
  assert.equal(toValue(defaultTime(new Date(2026, 11, 27), now)), "2026-12-27T09:00");
  const late = new Date(2026, 11, 26, 23, 58);
  assert.equal(toValue(defaultTime(late, late)), "2026-12-26T23:55");
});
