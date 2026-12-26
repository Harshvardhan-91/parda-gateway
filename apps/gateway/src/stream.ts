import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { createRestorer, type Vault } from "@parda/detection";
import type { Response } from "express";
import type { ModelPiece } from "./model.ts";
import { markFailed } from "./usage.ts";

/**
 * Sends the AI's reply piece by piece, in the same format as OpenAI, with the real values put
 * back. If the user closes the connection, the AI is stopped too.
 */
export async function sendStream(
  res: Response,
  ask: (signal: AbortSignal) => AsyncIterable<ModelPiece>,
  vault: Vault,
): Promise<void> {
  const closed = new AbortController();
  res.on("close", () => closed.abort());

  const id = `chatcmpl-${randomUUID()}`;
  const created = Math.floor(Date.now() / 1000);

  const write = async (data: string) => {
    // Wait when the user's connection is slow, so pieces don't pile up in memory.
    if (!res.write(`data: ${data}\n\n`)) await once(res, "drain", { signal: closed.signal });
  };
  const send = (delta: { role?: "assistant"; content?: string }, finishReason: string | null = null) =>
    write(
      JSON.stringify({
        id,
        object: "chat.completion.chunk",
        created,
        choices: [{ index: 0, delta, finish_reason: finishReason }],
      }),
    );

  // The status can't change after the first piece is sent, so nothing is sent until the AI answers.
  const start = async () => {
    if (res.headersSent) return;
    res.set({ "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache" });
    await send({ role: "assistant", content: "" });
  };

  const restorer = createRestorer(vault);
  let finishReason = "stop";
  try {
    for await (const piece of ask(closed.signal)) {
      if (piece.finishReason) finishReason = piece.finishReason;
      if (!piece.content) continue;
      await start();
      const text = restorer.push(piece.content);
      if (text) await send({ content: text });
    }
    if (!res.headersSent) throw new Error("Model returned no text");

    const rest = restorer.end();
    if (rest) await send({ content: rest });
    await send({}, finishReason);
    await write("[DONE]");
    res.end();
  } catch {
    if (closed.signal.aborted) return;
    if (!res.headersSent) {
      res.status(502).json({ error: "model_failed" });
      return;
    }
    markFailed(res);
    // Without [DONE], the app knows that the reply is not complete.
    res.end(`data: ${JSON.stringify({ error: { message: "model_failed" } })}\n\n`);
  }
}
