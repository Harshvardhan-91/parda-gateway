import { describe, expect, it } from "vitest";
import { fill, generate } from "../src/generate.ts";
import { readHandwritten, readLine } from "../src/handwritten.ts";
import { isCaught, score } from "../src/score.ts";

describe("the question paper", () => {
  it("marks exactly where each secret is", () => {
    const message = fill("clean", "PAN {PAN}, call {PHONE}.", {
      PAN: "ABCDE1234F",
      PHONE: "98765 43210",
    });

    expect(message.text).toBe("PAN ABCDE1234F, call 98765 43210.");
    expect(message.labels.map((l) => [l.type, message.text.slice(l.start, l.end)])).toEqual([
      ["PAN", "ABCDE1234F"],
      ["PHONE", "98765 43210"],
    ]);
  });

  it("is the same every time for the same seed", () => {
    expect(generate(1, 20)).toEqual(generate(1, 20));
    expect(generate(1, 20)).not.toEqual(generate(2, 20));
  });

  it("has secrets in every message except lookalikes", () => {
    for (const message of generate(1, 50)) {
      expect(message.labels.length > 0).toBe(message.category !== "lookalike");
      expect(message.text).not.toMatch(/[{}]/);
    }
  });
});

describe("the hand-written exam", () => {
  it("marks exactly where each secret is", () => {
    const { text, labels } = readLine("{NAME:Asha Rao}, {ADDRESS:22 MG Road, Pune} se");

    expect(text).toBe("Asha Rao, 22 MG Road, Pune se");
    expect(labels.map((l) => [l.type, text.slice(l.start, l.end)])).toEqual([
      ["NAME", "Asha Rao"],
      ["ADDRESS", "22 MG Road, Pune"],
    ]);
  });

  it("has no marks left in the text", () => {
    for (const { text } of readHandwritten()) expect(text).not.toMatch(/[{}#]/);
  });
});

describe("the marking", () => {
  const label = { type: "PHONE" as const, start: 5, end: 15 };
  const finding = (start: number, end: number) => ({ type: "PHONE" as const, start, end, score: 0.9 });

  it("counts a secret as caught only when all of it is hidden", () => {
    expect(isCaught(label, [finding(5, 15)])).toBe(true);
    expect(isCaught(label, [finding(0, 20)])).toBe(true);
    expect(isCaught(label, [finding(5, 14)])).toBe(false);
    expect(isCaught(label, [finding(6, 15)])).toBe(false);
    expect(isCaught(label, [])).toBe(false);
  });

  it("counts caught secrets and false alarms", () => {
    const message = { category: "clean" as const, text: "x".repeat(40), labels: [label] };

    expect(score([message], () => [finding(5, 15), finding(20, 30)])).toEqual({
      secrets: 1,
      caught: 1,
      findings: 2,
      falseAlarms: 1,
    });
  });
});
