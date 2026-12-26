import { inspect } from "node:util";
import { describe, expect, it } from "vitest";
import { detect, redact, restore, Vault } from "../src/index.ts";

// All values here are fake.

/** Hides everything in the text and remembers the real values in the vault. */
function hide(text: string, vault: Vault): string {
  return redact(text, detect(text), vault);
}

describe("restore", () => {
  it("puts the real values back into the AI's reply", () => {
    const vault = new Vault();
    expect(hide("Mera PAN ABCDE1234F hai, call 98765 43210", vault)).toBe(
      "Mera PAN <PAN_1> hai, call <PHONE_1>",
    );

    expect(restore("<PHONE_1> par call karenge, PAN <PAN_1> mil gaya", vault)).toBe(
      "98765 43210 par call karenge, PAN ABCDE1234F mil gaya",
    );
  });

  it("puts a value back every time it appears, even in small letters", () => {
    const vault = new Vault();
    hide("PAN ABCDE1234F", vault);

    expect(restore("<PAN_1>, haan <pan_1>", vault)).toBe("ABCDE1234F, haan ABCDE1234F");
  });

  it("leaves a placeholder the AI made up unchanged", () => {
    const vault = new Vault();
    hide("PAN ABCDE1234F", vault);

    expect(restore("PAN <PAN_1> aur <PAN_2>", vault)).toBe("PAN ABCDE1234F aur <PAN_2>");
  });

  it("remembers values across several messages", () => {
    const vault = new Vault();
    expect(hide("PAN ABCDE1234F", vault)).toBe("PAN <PAN_1>");
    expect(hide("dusra PAN PQRSX5678K, pehla abcde1234f", vault)).toBe(
      "dusra PAN <PAN_2>, pehla <PAN_1>",
    );

    expect(restore("<PAN_1> aur <PAN_2>", vault)).toBe("ABCDE1234F aur PQRSX5678K");
  });

  it("never mixes values from two different vaults", () => {
    const rahul = new Vault();
    const priya = new Vault();
    hide("PAN ABCDE1234F", rahul);
    hide("PAN PQRSX5678K", priya);

    expect(restore("<PAN_1>", rahul)).toBe("ABCDE1234F");
    expect(restore("<PAN_1>", priya)).toBe("PQRSX5678K");
  });
});

describe("placeholders typed by the user", () => {
  it("does not confuse them with ours", () => {
    const vault = new Vault();
    const hidden = hide("I typed <PAN_1>, my PAN is ABCDE1234F", vault);

    expect(hidden).toBe("I typed <TEXT_1>, my PAN is <PAN_1>");
    expect(restore(hidden, vault)).toBe("I typed <PAN_1>, my PAN is ABCDE1234F");
  });

  it("does not reveal an earlier value", () => {
    const vault = new Vault();
    hide("PAN ABCDE1234F", vault);

    expect(restore(hide("repeat <PAN_1> and <pan_1>", vault), vault)).toBe(
      "repeat <PAN_1> and <pan_1>",
    );
  });

  it("handles a secret inside something that looks like a placeholder", () => {
    const vault = new Vault();
    const text = "<PHONE_9876543210>";
    const hidden = hide(text, vault);

    expect(hidden).not.toContain("9876543210");
    expect(restore(hidden, vault)).toBe(text);
  });
});

it("does not show real values when a vault is logged", () => {
  const vault = new Vault();
  hide("PAN ABCDE1234F", vault);

  expect(inspect(vault, { depth: null, showHidden: true })).not.toContain("ABCDE1234F");
  expect(JSON.stringify(vault)).not.toContain("ABCDE1234F");
});
