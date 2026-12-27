# @parda/sdk

Use [Parda Gateway](https://github.com/Harshvardhan-91/parda-gateway) from your Node.js app. It hides personal data before a message reaches the AI, and puts it back in the reply.

```bash
npm install @parda/sdk
```

It needs Node.js 22 or newer, and it has no other dependencies.

```js
import { Parda } from "@parda/sdk";

const parda = new Parda({ apiKey: process.env.PARDA_API_KEY });

const { text } = await parda.chat("Mera PAN ABCDE1234F hai. Confirm karo.");
```

| Method | What it gives back |
|---|---|
| `redact(text)` | `{ text, findings }`: the safe text, and where the data was. No AI is used |
| `chat(messages)` | `{ text, finishReason }`: the reply, with the real values |
| `stream(messages)` | The reply piece by piece, for `for await` |

`messages` can be one text, or a whole conversation such as `[{ role: "user", content: "hi" }]`. The gateway doesn't remember old messages, so send the whole conversation each time.

```js
for await (const piece of parda.stream("Ek chhoti kavita likho")) process.stdout.write(piece);
```

## Options

- `apiKey`: make one on the Keys page of the dashboard. Use it only on a server, because in a browser everyone could read it.
- `url`: where the gateway runs. The default is `http://localhost:8080`.

To stop a slow request, pass a signal: `parda.chat("hi", { signal: AbortSignal.timeout(30_000) })`.

## Errors

Every problem with the gateway is a `PardaError` with a `code`, and a `status` if the gateway answered. It never contains the message, so it is safe to log.

| Code | What it means |
|---|---|
| `gateway_offline` | The gateway is not running, or the `url` is wrong |
| `invalid_api_key` | The key is missing, wrong or turned off |
| `detection_failed` | Personal data could not be checked, so nothing was sent to the AI |
| `model_not_configured` | The gateway has no `GEMINI_API_KEY` |
| `model_failed` | The AI did not answer |
| `reply_incomplete` | The connection was cut before the reply ended |
