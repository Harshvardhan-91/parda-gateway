import { expect, it } from "vitest";
import { getDayStarts } from "../src/index.ts";

it("gives the midnight of each day, ending with today", () => {
  const days = getDayStarts(3);
  const today = new Date();

  expect(days).toHaveLength(3);
  expect(days.at(-1)!.toDateString()).toBe(today.toDateString());
  expect(days.every((day) => day.getHours() === 0 && day.getMinutes() === 0)).toBe(true);
  expect(new Set(days.map((day) => day.toDateString())).size).toBe(3);
});
