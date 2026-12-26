const GATEWAY_URL = process.env.GATEWAY_URL ?? "http://127.0.0.1:8080";

/** Passes the message to the gateway. The browser never talks to the gateway or Gemini itself. */
export async function POST(request: Request): Promise<Response> {
  try {
    const response = await fetch(`${GATEWAY_URL}/demo/chat`, {
      method: "POST",
      headers: { "Content-Type": request.headers.get("content-type") ?? "" },
      body: await request.text(),
    });
    return Response.json(await response.json(), { status: response.status });
  } catch {
    // The error is not logged, because it could contain the user's text.
    return Response.json({ error: "gateway_offline" }, { status: 503 });
  }
}
