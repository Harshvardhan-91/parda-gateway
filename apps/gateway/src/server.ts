import { createApp } from "./app.ts";

const port = Number(process.env.PORT ?? 8080);

// Only this computer can connect, because there are no API keys yet.
createApp().listen(port, "127.0.0.1", (error) => {
  if (error) throw error;
  console.log(`Gateway running on http://localhost:${port}`);
});
