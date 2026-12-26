import { writeFileSync } from "node:fs";
import { detect } from "@parda/detection";
import { CATEGORIES, generate, type LabelType, type Message } from "./generate.ts";
import { isCaught, score, type Score } from "./score.ts";

const SEED = 2026;
const PER_CATEGORY = 200;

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

/** Counts how many secrets of each type were caught. */
function byType(messages: Message[]) {
  const counts: Partial<Record<LabelType, { secrets: number; caught: number }>> = {};
  for (const { text, labels } of messages) {
    const findings = detect(text);
    for (const label of labels) {
      const count = (counts[label.type] ??= { secrets: 0, caught: 0 });
      count.secrets += 1;
      if (isCaught(label, findings)) count.caught += 1;
    }
  }
  return Object.fromEntries(
    Object.entries(counts).map(([type, c]) => [type, { ...c, recall: percent(c.caught, c.secrets) }]),
  );
}

const messages = generate(SEED, PER_CATEGORY);
const categories = Object.fromEntries(
  CATEGORIES.map((category) => [
    category,
    toRow(score(messages.filter((m) => m.category === category), detect)),
  ]),
);
const results = {
  seed: SEED,
  messages: messages.length,
  total: toRow(score(messages, detect)),
  categories,
  types: byType(messages),
};

console.log(`\n${messages.length} messages, ${PER_CATEGORY} in each category\n`);
console.table({ ...categories, TOTAL: results.total });
console.table(results.types);

// Only counts are saved, so git shows how the marks change over time.
writeFileSync(new URL("../results.json", import.meta.url), `${JSON.stringify(results, null, 2)}\n`);
