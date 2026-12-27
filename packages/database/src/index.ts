import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/client.ts";

export { createApiKey, findProject, findProjectId, listApiKeys, listProjects, revokeApiKey, setHiddenTypes } from "./keys.ts";
export {
  getDailyUsage,
  getDayStarts,
  getUsage,
  saveUsage,
  type DayUsage,
  type ProjectUsage,
  type Usage,
} from "./usage.ts";

export type Database = PrismaClient;

const TIMEOUT_MS = 5000;

/** Connects when the first query is sent, not before. */
export function connectDatabase(url: string): Database {
  const adapter = new PrismaPg({
    connectionString: url,
    connectionTimeoutMillis: TIMEOUT_MS,
    query_timeout: TIMEOUT_MS,
  });
  return new PrismaClient({ adapter });
}
