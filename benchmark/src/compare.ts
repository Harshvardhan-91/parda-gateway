import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createDetectWithNames, type Finding } from "@parda/detection";
import type { Message } from "./generate.ts";
import { readSections } from "./handwritten.ts";
import { isCaught, mergeOverlaps, score } from "./score.ts";

// Gives Parda and Microsoft Presidio the same exam and marks them the same way.

const { DETECTOR_URL = "http://127.0.0.1:8000" } = process.env;
const file = (name: string) => fileURLToPath(new URL(`../${name}`, import.meta.url));

function askPresidio(texts: string[]): Finding[][] {
  const run = spawnSync("uv", ["run", "--script", file("presidio.py")], {
    input: JSON.stringify(texts),
    encoding: "utf8",
    maxBuffer: 50_000_000,
    stdio: ["pipe", "pipe", "inherit"],
  });
  if (run.status !== 0) throw new Error("Presidio did not run. It needs uv: https://docs.astral.sh/uv");
  return JSON.parse(run.stdout) as Finding[][];
}

async function askParda(texts: string[]): Promise<Finding[][]> {
  const check = createDetectWithNames(DETECTOR_URL);
  const answers: Finding[][] = [];
  for (const text of texts) answers.push(await check(text));
  return answers;
}

const sections = readSections(readFileSync(file("compare-exam.txt"), "utf8"));
const messages = Object.values(sections).flat();
if (messages.length === 0) throw new Error("The exam is empty");
const texts = messages.map((message) => message.text);

const tools: Record<string, Finding[][]> = {
  parda: await askParda(texts),
  presidio: askPresidio(texts),
};

function mark(group: Message[]) {
  return Object.fromEntries(
    Object.entries(tools).map(([tool, answers]) => {
      // Two findings for the same words must not count as two false alarms.
      const byText = new Map(texts.map((text, i) => [text, mergeOverlaps(answers[i]!)]));
      const { secrets, caught, falseAlarms } = score(group, (text) => byText.get(text)!);
      return [tool, { secrets, caught, falseAlarms }];
    }),
  );
}

function byType() {
  const types = [...new Set(messages.flatMap((m) => m.labels.map((label) => label.type)))].sort();
  return Object.fromEntries(
    types.map((type) => [
      type,
      Object.fromEntries([
        ["secrets", messages.flatMap((m) => m.labels).filter((label) => label.type === type).length],
        ...Object.entries(tools).map(([tool, answers]) => [
          tool,
          messages.flatMap((m, i) => m.labels.filter((l) => l.type === type && isCaught(l, answers[i]!))).length,
        ]),
      ]),
    ]),
  );
}

const results = {
  messages: messages.length,
  total: mark(messages),
  sections: Object.fromEntries(Object.entries(sections).map(([name, group]) => [name, mark(group)])),
  types: byType(),
};

const flat = (marks: ReturnType<typeof mark>) => ({
  secrets: marks.parda!.secrets,
  "Parda caught": marks.parda!.caught,
  "Presidio caught": marks.presidio!.caught,
  "Parda false alarms": marks.parda!.falseAlarms,
  "Presidio false alarms": marks.presidio!.falseAlarms,
});

console.log(`\n${messages.length} messages\n`);
console.table({
  ...Object.fromEntries(Object.entries(results.sections).map(([name, marks]) => [name, flat(marks)])),
  TOTAL: flat(results.total),
});
console.table(results.types);
writeFileSync(file("compare-results.json"), `${JSON.stringify(results, null, 2)}\n`);

if (process.argv.includes("--show")) {
  for (const [tool, answers] of Object.entries(tools)) {
    console.log(`\n${tool}`);
    messages.forEach(({ text, labels }, i) => {
      const missed = labels.filter((label) => !isCaught(label, answers[i]!));
      const alarms = answers[i]!.filter((f) => !labels.some((l) => f.start < l.end && l.start < f.end));
      const part = ({ type, start, end }: { type: string; start: number; end: number }) =>
        `${type}:${text.slice(start, end)}`;
      if (missed.length) console.log(`  missed  ${missed.map(part).join(" | ")}   IN   ${text}`);
      if (alarms.length) console.log(`  alarm   ${alarms.map(part).join(" | ")}   IN   ${text}`);
    });
  }
}
