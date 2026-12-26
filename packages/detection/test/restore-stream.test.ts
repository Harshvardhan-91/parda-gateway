import { describe, expect, it } from "vitest";
import { createRestorer, detect, redact, restore, Vault } from "../src/index.ts";

// All values here are fake.

function makeVault() {
  const vault = new Vault();
  const text = "PAN ABCDE1234F, call 98765 43210";
  redact(text, detect(text), vault);
  return vault;
}

/** Sends the pieces one by one and returns what the user sees after each one. */
function show(pieces: string[], vault = makeVault()): string[] {
  const restorer = createRestorer(vault);
  return [...pieces.map((piece) => restorer.push(piece)), restorer.end()];
}

describe("createRestorer", () => {
  it("waits for the rest of a placeholder", () => {
    expect(show(["Call <PHO", "NE_", "1", "> now"])).toEqual(["Call ", "", "", "98765 43210 now", ""]);
  });

  it("shows normal text at once", () => {
    expect(show(["Hello ", "ji"])).toEqual(["Hello ", "ji", ""]);
  });

  it("gives the same result wherever the text is cut", () => {
    const vault = makeVault();
    const text = "PAN <PAN_1>, <pan_1> aur <<PHONE_1>>. <PAN_9> a < b <br> <b>x</b> <PAN_";
    const expected = restore(text, vault);

    for (let first = 0; first <= text.length; first += 1) {
      for (let second = first; second <= text.length; second += 1) {
        const pieces = [text.slice(0, first), text.slice(first, second), text.slice(second)];
        expect(show(pieces, vault).join("")).toBe(expected);
      }
    }
    expect(show([...text], vault).join("")).toBe(expected);
  });

  it("does not wait when the text can't be a placeholder", () => {
    expect(show(["5 < 6", " <3", " <b>"])).toEqual(["5 < 6", " <3", " <b>", ""]);
  });

  it("does not wait forever for a very long word", () => {
    expect(show(["<", "a".repeat(100)])).toEqual(["", `<${"a".repeat(100)}`, ""]);
  });

  it("shows an unfinished placeholder at the end", () => {
    expect(show(["PAN <PAN_1"])).toEqual(["PAN ", "<PAN_1"]);
  });
});
