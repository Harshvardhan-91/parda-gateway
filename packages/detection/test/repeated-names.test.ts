import { describe, expect, it } from "vitest";
import { detect, findRepeatedNames, redact, restore, Vault } from "../src/index.ts";

// All names here are made up. "[Asha Rao]" marks a name that the model found.

/** Hides a whole chat and returns the hidden messages and the vault. */
function hideChat(marked: string[]) {
  const texts = marked.map((text) => text.replace(/[[\]]/g, ""));
  const findings = marked.map((text, i) => {
    let marks = 0;
    const names = [...text.matchAll(/\[(.+?)\]/g)].map((match) => {
      const start = match.index - marks;
      marks += 2;
      return { type: "NAME" as const, start, end: start + match[1]!.length, score: 0.9 };
    });
    return [...detect(texts[i]!), ...names].sort((a, b) => a.start - b.start);
  });
  const vault = new Vault();
  const all = findRepeatedNames(texts, findings);
  return { hidden: texts.map((text, i) => redact(text, all[i]!, vault)), vault };
}

const hide = (...marked: string[]) => hideChat(marked).hidden;

describe("a name found once is hidden in the whole chat", () => {
  it.each([
    ["the first name alone", "rahul ka loan pass hua?", "<NAME_1> ka loan pass hua?"],
    ["the surname alone", "Mr Sharma ko call karo", "Mr <NAME_1> ko call karo"],
    ["the full name in small letters", "rahul sharma kaun hai", "<NAME_1> kaun hai"],
    ["the name in capital letters", "RAHUL", "<NAME_1>"],
    ["the name with 's", "what is Rahul's EMI?", "what is <NAME_1>'s EMI?"],
    ["the name in a list", "Rahul, Sharma", "<NAME_1>, <NAME_1>"],
  ])("%s", (_name, later, expected) => {
    expect(hide("Main [Rahul Sharma] hoon", later)).toEqual(["Main <NAME_1> hoon", expected]);
  });

  it("also in messages that came before, and in the same message", () => {
    expect(hide("rahul here", "ok", "[Rahul Sharma] hoon, rahul bulao")).toEqual([
      "<NAME_1> here",
      "ok",
      "<NAME_2> hoon, <NAME_1> bulao",
    ]);
  });

  it("in Hindi script", () => {
    expect(hide("मैं [रोहित शर्मा] हूँ", "रोहित का लोन")).toEqual(["मैं <NAME_1> हूँ", "<NAME_1> का लोन"]);
  });
});

describe("does not hide", () => {
  it.each([
    ["part of a longer word", "[Ravi Rao]", "raviwar ko raone aana"],
    ["short words and initials", "[S K Rao]", "s k ok"],
    ["normal words", "[Will Smith]", "will you send it?"],
    ["names that are also words, in small letters", "[Asha Bill]", "asha hai bill kam aayega"],
    ["words the model added to a name by mistake", "[arjun ka number] do", "phone number kya hai"],
    ["titles", "[Dr Shri Ravi]", "shri ganesh, dr kaun hai"],
  ])("%s", (_name, first, later) => {
    expect(hide(first, later)[1]).toBe(later);
  });

  it("anything when no name was found", () => {
    expect(hide("hello", "PAN ABCDE1234F")).toEqual(["hello", "PAN <PAN_1>"]);
  });
});

it("hides a name that is also a word when it has a capital letter", () => {
  expect(hide("[Asha Rao]", "Asha ka loan")).toEqual(["<NAME_1>", "<NAME_1> ka loan"]);
});

describe("two people", () => {
  it("each keep their own placeholder", () => {
    expect(hide("[Rahul Sharma] aur [Priya Verma]", "priya ne rahul ko bola")).toEqual([
      "<NAME_1> aur <NAME_2>",
      "<NAME_2> ne <NAME_1> ko bola",
    ]);
  });

  it("with the same surname are not mixed up", () => {
    expect(hide("[Rahul Sharma] aur [Priya Sharma]", "sharma ji, priya")).toEqual([
      "<NAME_1> aur <NAME_2>",
      "<NAME_3> ji, <NAME_2>",
    ]);
  });

  it("next to each other are hidden separately", () => {
    expect(hide("[Rahul Sharma] aur [Priya Verma]", "rahul priya")[1]).toBe("<NAME_1> <NAME_2>");
  });
});

it("lets other types win when a name is inside them", () => {
  expect(hide("[Rahul Sharma]", "rahul@okaxis, rahul")).toEqual(["<NAME_1>", "<UPI_1>, <NAME_1>"]);
});

it("puts the full name back in the reply", () => {
  const { vault } = hideChat(["[Rahul Sharma] hoon", "rahul ka loan?"]);
  expect(restore("<NAME_1> ka loan pass ho gaya", vault)).toBe("Rahul Sharma ka loan pass ho gaya");
});

it("stays fast with many names", () => {
  const names = Array.from({ length: 3000 }, (_, i) => `[Rahul${i} Sharma]`).join(", ");
  const start = performance.now();
  hide(names, "sharma ".repeat(10_000), "rahul5 ".repeat(10_000));
  expect(performance.now() - start).toBeLessThan(2000);
});
