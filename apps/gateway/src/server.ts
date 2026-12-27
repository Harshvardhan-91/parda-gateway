import { connectDatabase, findProjectId, saveUsage } from "@parda/database";
import { createApp } from "./app.ts";
import { checksNames, detectFromSettings } from "./detection.ts";
import { createModel, createStreamModel, DEFAULT_MODEL } from "./model.ts";

const port = Number(process.env.PORT ?? 8080);
// Only this computer can connect, because API keys are optional and the demo page has none.
// Docker sets GATEWAY_HOST, and compose.yaml then opens the port for this computer only.
const host = process.env.GATEWAY_HOST ?? "127.0.0.1";
const apiKey = process.env.GEMINI_API_KEY;
const databaseUrl = process.env.DATABASE_URL;
const db = databaseUrl ? connectDatabase(databaseUrl) : undefined;
const model = process.env.GEMINI_MODEL || DEFAULT_MODEL;

const app = createApp({
  detect: detectFromSettings,
  askModel: apiKey ? createModel({ apiKey, model }) : undefined,
  streamModel: apiKey ? createStreamModel({ apiKey, model }) : undefined,
  findProject: db && ((key) => findProjectId(db, key)),
  saveUsage: db && ((usage) => saveUsage(db, usage)),
  demo: true,
});

app.listen(port, host, (error) => {
  if (error) throw error;
  console.log(`Gateway running on http://localhost:${port}`);
  console.log(apiKey ? `AI model: ${model}` : "No GEMINI_API_KEY in .env, so chat is turned off");
  console.log(db ? "API keys: needed" : "API keys: off, because DATABASE_URL is not set");
  console.log(checksNames ? "Names: checked by the Python service" : "Names: NOT checked");
});
