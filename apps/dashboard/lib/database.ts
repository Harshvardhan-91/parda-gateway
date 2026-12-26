import { connectDatabase, type Database } from "@parda/database";

// "next dev" loads this file again after every change, so the connection is kept outside it.
const store = globalThis as { pardaDatabase?: Database };

export function getDatabase(): Database | undefined {
  const url = process.env.DATABASE_URL;
  if (!url) return undefined;
  return (store.pardaDatabase ??= connectDatabase(url));
}
