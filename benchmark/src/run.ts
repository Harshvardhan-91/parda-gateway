import { writeFileSync } from "node:fs";
import { createDetectWithNames, detect, type Finding } from "@parda/detection";
import { CATEGORIES, generate, type LabelType, type Message } from "./generate.ts";
import { readHandwritten } from "./handwritten.ts";
import { isCaught, score, type Score } from "./score.ts";

const SEED = 2026;
const PER_CATEGORY = 200;

const { DETECTOR_URL = "http://127.0.0.1:8000", NAME_DETECTION } = process.env;
const checksNames = NAME_DETECTION !== "off";

const percent = (part: number, whole: number) =>
  whole === 0 ? "-" : `${((part / whole) * 100).toFixed(1)}%`;

function toRow({ secrets, caught, findings, falseAlarms }: Score) {
  return {
    secrets,
    caught,
    missed: secrets - caught,
    recall: percent(caught, secrets),
    falseAlarms,
    precision: percent(findings - falseAlarms, findings),
  };
}

/** Checks every message once and remembers the answers, because the names model is slow. */
async function checkAll(messages: Message[]): Promise<(text: string) => Finding[]> {
  const check = checksNames ? createDetectWithNames(DETECTOR_URL) : detect;
  const answers = new Map<string, Finding[]>();
  for (const { text } of messages) {
    if (!answers.has(text)) answers.set(text, await check(text));
  }
  return (text) => answers.get(text)!;
}

/** Counts how many secrets of each type were caught. */
function byType(messages: Message[], answer: (text: string) => Finding[]) {
  const counts: Partial<Record<LabelType, { secrets: number; caught: number }>> = {};
  for (const { text, labels } of messages) {
    for (const label of labels) {
      const count = (counts[label.type] ??= { secrets: 0, caught: 0 });
      count.secrets += 1;
      if (isCaught(label, answer(text))) count.caught += 1;
    }
  }
  return Object.fromEntries(
    Object.entries(counts).map(([type, c]) => [type, { ...c, recall: percent(c.caught, c.secrets) }]),
  );
}

if (checksNames) {
  const isRunning = await fetch(`${DETECTOR_URL}/health`).then((r) => r.ok, () => false);
  if (!isRunning) {
    console.error("\nThe names service is not running. Start it in another terminal: pnpm detector");
    console.error("To test only the rules: NAME_DETECTION=off pnpm benchmark\n");
    process.exit(1);
  }
  console.log("\nChecking names with the model. This takes about two minutes.");
}

const messages = generate(SEED, PER_CATEGORY);
const handwritten = readHandwritten();
const answer = await checkAll([...messages, ...handwritten]);

const results = {
  seed: SEED,
  messages: messages.length,
  total: toRow(score(messages, answer)),
  categories: Object.fromEntries(
    CATEGORIES.map((category) => [
      category,
      toRow(score(messages.filter((m) => m.category === category), answer)),
    ]),
  ),
  types: byType(messages, answer),
  // Harder, and not part of the total, so the total can be compared with older results.
  handwritten: {
    messages: handwritten.length,
    ...toRow(score(handwritten, answer)),
    types: byType(handwritten, answer),
  },
};

console.log(`\n${messages.length} messages, ${PER_CATEGORY} in each category\n`);
console.table({ ...results.categories, TOTAL: results.total });
console.table(results.types);
console.log(`\nHand-written exam, ${handwritten.length} messages\n`);
console.table(results.handwritten.types);
console.log(`False alarms: ${results.handwritten.falseAlarms}\n`);

if (checksNames) {
  // Only counts are saved, so git shows how the marks change over time.
  writeFileSync(new URL("../results.json", import.meta.url), `${JSON.stringify(results, null, 2)}\n`);
} else {
  console.log("Names were not checked, so these results are not saved.\n");
}
