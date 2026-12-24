import { describe, expect, it } from "vitest";
import { detectPan } from "../src/index.ts";

// All PANs here are fake.

/** Returns the pieces of text the detector found. */
function found(text: string): string[] {
  return detectPan(text).map((f) => text.slice(f.start, f.end));
}

describe("detectPan finds", () => {
  it("a PAN and its exact position", () => {
    expect(detectPan("Mera PAN ABCDE1234F hai")).toEqual([
      { type: "PAN", start: 9, end: 19, score: 0.9 },
    ]);
  });

  it("a PAN in small letters", () => {
    expect(found("mera pan abcde1234f hai")).toEqual(["abcde1234f"]);
  });

  it("two PANs, in order", () => {
    expect(found("ABCDE1234F aur PQRSX5678K")).toEqual(["ABCDE1234F", "PQRSX5678K"]);
  });

  it.each(["PAN:ABCDE1234F", "(ABCDE1234F)", "ABCDE1234F.", "PAN_ABCDE1234F", "मेरा पैन ABCDE1234F है"])(
    "a PAN next to other characters: %s",
    (text) => {
      expect(found(text)).toEqual(["ABCDE1234F"]);
    },
  );

  it.todo("a PAN with spaces: ABCDE 1234 F");
});

describe("detectPan ignores", () => {
  it.each([
    ["empty text", ""],
    ["normal text", "loan status batao"],
    ["an order ID", "Order ABCD12345"],
    ["too few digits", "ABCDE123F"],
    ["a longer code", "XXABCDE1234F99"],
  ])("%s", (_name, text) => {
    expect(detectPan(text)).toEqual([]);
  });
});

it("never includes the PAN itself in the result", () => {
  expect(JSON.stringify(detectPan("Mera PAN ABCDE1234F hai"))).not.toContain("ABCDE1234F");
});
