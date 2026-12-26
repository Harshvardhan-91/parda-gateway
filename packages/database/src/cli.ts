import { connectDatabase, createApiKey, getUsage, listApiKeys, revokeApiKey } from "./index.ts";

const HELP = `Usage:
  pnpm keys create "My app"   Makes a new key for an app
  pnpm keys list              Shows all keys
  pnpm keys revoke 1          Turns off the key with this id
  pnpm usage                  Shows what each app did today
  pnpm usage 7                Shows the last 7 days`;

const [group, ...args] = process.argv.slice(2);
const command = group === "usage" ? "usage" : args[0];
const value = (group === "usage" ? args[0] : args[1]) ?? "";
const url = process.env.DATABASE_URL;

function stop(message: string): never {
  console.error(message);
  process.exit(1);
}

if (!url) stop("Add DATABASE_URL to .env first. You can copy it from .env.example.");
const db = connectDatabase(url);

try {
  if (command === "create" && value.trim()) {
    const { id, key } = await createApiKey(db, value);
    console.log(`Key ${id} for "${value.trim()}":\n\n  ${key}\n\nCopy it now. It can't be shown again.`);
  } else if (command === "list") {
    const keys = await listApiKeys(db);
    if (keys.length === 0) console.log('No keys yet. Make one with: pnpm keys create "My app"');
    for (const { id, hint, createdAt, revokedAt, project } of keys) {
      const status = revokedAt ? "off" : "on ";
      console.log(`${id}  ${status}  ...${hint}  ${createdAt.toISOString().slice(0, 10)}  ${project.name}`);
    }
  } else if (command === "revoke" && /^[0-9]{1,9}$/.test(value)) {
    if (!(await revokeApiKey(db, Number(value)))) stop(`There is no working key with id ${value}.`);
    console.log(`Key ${value} is off now.`);
  } else if (command === "usage" && /^(?:[1-9][0-9]{0,2})?$/.test(value)) {
    const days = Number(value || 1);
    // Whole days on this computer's clock, so "today" starts at midnight.
    const since = new Date();
    since.setHours(0, 0, 0, 0);
    since.setDate(since.getDate() - (days - 1));

    const projects = await getUsage(db, since);
    console.log(days === 1 ? "Today\n" : `Last ${days} days\n`);
    if (projects.length === 0) console.log("No requests yet.");
    for (const { name, requests, failed, hidden } of projects) {
      const types = Object.entries(hidden).map(([type, count]) => `${count} ${type}`);
      console.log(`${name}: ${requests} requests, ${failed} failed`);
      console.log(`  Hidden: ${types.join(", ") || "nothing"}`);
    }
  } else {
    stop(HELP);
  }
} catch (error) {
  const { code } = error as { code?: string };
  if (code === "P2021") stop("The tables are missing. Run: pnpm db");
  stop(`The database did not answer (${code ?? "unknown error"}). Start it with: pnpm db`);
} finally {
  await db.$disconnect();
}
