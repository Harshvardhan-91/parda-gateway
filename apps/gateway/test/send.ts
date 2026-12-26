import type { RequestListener } from "node:http";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

/** Runs a server on a free port while `use` is working, then stops it. */
export async function withServer<T>(app: RequestListener, use: (url: string) => Promise<T>): Promise<T> {
  const server = createServer(app).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  try {
    return await use(`http://127.0.0.1:${(server.address() as AddressInfo).port}`);
  } finally {
    server.close();
  }
}

/** Sends one JSON request to the app and returns the reply. */
export function send(app: RequestListener, path: string, body: string) {
  return withServer(app, async (url) => {
    const response = await fetch(url + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    });
    return { status: response.status, body: await response.text() };
  });
}
