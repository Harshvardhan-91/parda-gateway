const GATEWAY_URL = process.env.GATEWAY_URL ?? "http://127.0.0.1:8080";

/** Passes a request to the gateway. The browser never talks to the gateway or Gemini itself. */
export async function passToGateway(request: Request, path: string): Promise<Response> {
  try {
    const response = await fetch(`${GATEWAY_URL}${path}`, {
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
