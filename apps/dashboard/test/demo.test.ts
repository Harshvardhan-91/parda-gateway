import { describe as group, expect, it } from "vitest";
import { describe, keepMarks, SAMPLE, type Segment } from "../lib/demo";

// All personal data here is made up.

const CHECKED: Segment[] = [
  { text: "PAN " },
  { text: "ABCDE1234F", type: "PAN" },
  { text: " phone " },
  { text: "98765 43210", type: "PHONE" },
];
const TEXT = "PAN ABCDE1234F phone 98765 43210";
const marked = (segments: Segment[]) => segments.filter(({ type }) => type).map(({ text }) => text);

group("keepMarks", () => {
  it("keeps the marks while more text is typed", () => {
    const marks = keepMarks(`${TEXT} hai`, CHECKED);
    expect(marked(marks)).toEqual(["ABCDE1234F", "98765 43210"]);
    expect(marks.at(-1)).toEqual({ text: " hai" });
  });

  it("removes the marks from the place where the text changed", () => {
    expect(marked(keepMarks("PAN ABCDE1234F fone 98765 43210", CHECKED))).toEqual(["ABCDE1234F"]);
    expect(marked(keepMarks("PAN ABCDE1234", CHECKED))).toEqual([]);
  });

  it.each(["", "x", TEXT, `${TEXT}\n`, "PAN ", "PAN ABCDE1234F fone"])("never changes the text %j", (text) => {
    const marks = keepMarks(text, CHECKED);
    expect(marks.map((segment) => segment.text).join("")).toBe(text);
  });
});

group("describe", () => {
  it("counts each hidden value once, in the whole chat", () => {
    expect(describe(SAMPLE)).toBe("2 details hidden from Gemini: PAN, phone number.");
  });

  it("says when nothing was hidden", () => {
    const text = [{ text: "hi" }];
    expect(describe([{ role: "user", you: text, gemini: text }])).toMatch(/^No personal data/);
  });
});

it("the example never shows a real value on Gemini's side", () => {
  const real = SAMPLE.flatMap(({ you }) => marked(you));
  expect(real).toHaveLength(4);
  for (const value of real) expect(JSON.stringify(SAMPLE.map(({ gemini }) => gemini))).not.toContain(value);
});
