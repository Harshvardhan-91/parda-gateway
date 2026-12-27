import { describe, expect, it } from "vitest";
import { detect, redact } from "../src/index.ts";

// All numbers here are fake. 98 76 54 32 10 is "atthanve chhihattar chauvan battis das".

const mask = (text: string) => redact(text, detect(text));

describe("Hindi number pairs", () => {
  it.each([
    "atthanve chhihattar chauvan battis das",
    "अट्ठानवे छिहत्तर चौवन बत्तीस दस",
    "atthanve, chhihattar, chauvan, battis, das",
    "98 chhihattar 54 battis das",
  ])("%s", (phone) => {
    expect(mask(`mera number ${phone} hai`)).toBe("mera number <PHONE_1> hai");
  });

  it("does not hide a single pair", () => {
    expect(mask("das rupaye")).toBe("das rupaye");
    expect(mask("atthanve log aaye")).toBe("atthanve log aaye");
  });
});
