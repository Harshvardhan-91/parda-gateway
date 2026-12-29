# parda-gateway

[![Tests](https://github.com/Harshvardhan-91/parda-gateway/actions/workflows/tests.yml/badge.svg)](https://github.com/Harshvardhan-91/parda-gateway/actions/workflows/tests.yml)

**A self-hosted PII masking gateway for LLM apps, built for Indian data and Hinglish text.**

parda-gateway sits between your application and an AI model. It finds personal data in each message, replaces it with placeholders, sends the safe text to the model, and puts the real values back in the reply.

![The same chat twice. On the left you see the real values. On the right Gemini sees only placeholders.](docs/demo.png)

> **Under active development.** It works from start to end, but it can miss some names and addresses. Use made-up data only.

## Why parda-gateway

Users type PAN numbers, Aadhaar numbers and addresses into chatbots, and that text usually goes straight to an external AI provider. Simple pattern matching catches the clean cases but struggles with how people really write: mixed Hindi and English, spoken numbers and odd spacing.

parda-gateway is built for that messy input, and includes a benchmark that shows where detection works and where it fails.

## Features

- **Indian PII detection:** PAN, Aadhaar, phone numbers, UPI IDs, bank cards and email addresses
- **Names:** found by a small AI model that runs on your own machine, in English, Hinglish and Hindi
- **Remembers names in a chat:** once "Rahul Sharma" is found, "rahul" is hidden in every message too
- **Addresses:** found by adding up clues, such as "flat 302", "Laxmi Nagar", a city and a PIN code
- **Checksum validation:** Verhoeff for Aadhaar and Luhn for cards, to reduce false matches
- **Messy input:** handles spaces and symbols inside numbers, such as `98765 / 43210`, invisible characters, and Hinglish sentences
- **Numbers in words:** understands "nau aath saat double five", "ninety eight seventy six", Hindi pairs such as "atthanve chhihattar", and digits like ९८७
- **Said aloud:** hides an email or UPI ID written as words, such as "ritu dot sharma at gmail dot com"
- **Numbers split across messages:** "mera number 98765" and then "43210" are joined, and both parts are hidden
- **Reversible masking:** the same value always gets the same placeholder within a conversation
- **OpenAI-style API:** send the usual `messages` and get the usual reply
- **Streaming replies:** the reply can arrive piece by piece, with the real values already in place
- **API keys:** give each app its own key, and turn it off at any time
- **Rules for each app:** on the dashboard, choose which types an app hides. The others reach the AI
- **SDK:** use the gateway from Node.js in a few lines. The docs site in `apps/docs` explains how
- **Usage counts:** see how many requests each app made and how many values were hidden, without saving any message
- **Dashboard:** see charts of requests and hidden values, and make or turn off keys, behind a password
- **One command to start:** Docker runs every part, and the part that reads raw messages has no internet access
- **Demo page:** a chat with one switch, "You see" and "Gemini sees". Personal data turns yellow while you type

## Getting started

You need a [Gemini API key](https://aistudio.google.com/apikey) and about 1.2 GB of free memory.

```bash
git clone https://github.com/Harshvardhan-91/parda-gateway.git
cd parda-gateway
cp .env.example .env
```

Add your key to `.env` as `GEMINI_API_KEY`. For the dashboard, also add an `ADMIN_PASSWORD` of at least 12 characters.

### With Docker

This needs only [Docker](https://docs.docker.com/get-docker/), and about 5 GB of disk space:

```bash
docker compose up
```

The first start builds everything and takes a few minutes. Later starts take about 20 seconds. Then open:

- `http://localhost:3000` for the demo page
- `http://localhost:3000/docs` for the SDK docs
- `http://localhost:3000/dashboard/keys` to make an API key
- `http://localhost:8080` is the gateway for your apps. It always needs a key here.

Stop it with `Ctrl+C`. After you change the code or pull a new version, use `docker compose up --build`.

### Without Docker

This is better for changing the code. It needs Node.js 22.18 or newer, pnpm, and [uv](https://docs.astral.sh/uv/) for the Python service:

```bash
pnpm install
pnpm dev
```

The demo page opens on `http://localhost:3000` and the gateway runs on `http://localhost:8080`. Masking and the benchmark work without a key.

The first start downloads the Python tools (about 1.2 GB on disk) and the model (about 300 MB). After that, the model takes about 20 seconds to load, and messages are blocked until it is ready.

To run without Python, use `pnpm dev:no-names`. Names then reach the AI model.

### API keys

With `docker compose up`, keys are already on, so make one on the [dashboard](#dashboard). With `pnpm dev`, keys are optional, and need [Docker](https://docs.docker.com/get-docker/) for the PostgreSQL database.

1. Add the `DATABASE_URL` line from `.env.example` to your `.env`.
2. Start the database and create its tables with `pnpm db`.
3. Make a key with `pnpm keys create "My app"`, or on the Keys page of the [dashboard](#dashboard). It is shown only once.

Restart `pnpm dev`. Every request to `/v1` now needs the key:

```bash
curl -X POST http://localhost:8080/v1/redact \
  -H "Authorization: Bearer parda_your_key" \
  -H "Content-Type: application/json" \
  -d '{"text": "Mera PAN ABCDE1234F hai"}'
```

With the OpenAI library, pass the key as `apiKey`. The demo page works without a key.

See what each app did today with `pnpm usage`, or in the last 7 days with `pnpm usage 7`:

```
Bank chatbot: 2 requests, 0 failed
  Hidden: 1 ADDRESS, 1 PAN, 1 PHONE
```

### Dashboard

Add an `ADMIN_PASSWORD` of at least 12 characters to your `.env`, restart, and open `http://localhost:3000/dashboard`. With `pnpm dev`, it also needs the database from the step above.

The Usage page shows charts, and the Keys page makes keys and turns them off. A key that is off can't be turned on again. The Rules page chooses which types each app hides. By default every type is hidden.

![The dashboard, with made-up numbers.](docs/dashboard.png)

## Usage

### Mask text

```bash
curl -X POST http://localhost:8080/v1/redact \
  -H "Content-Type: application/json" \
  -d '{"text": "Mera PAN ABCDE1234F hai, call me on 98765 43210"}'
```

```json
{
  "text": "Mera PAN <PAN_1> hai, call me on <PHONE_1>",
  "findings": [
    { "type": "PAN", "start": 9, "end": 19, "score": 0.9 },
    { "type": "PHONE", "start": 36, "end": 47, "score": 0.9 }
  ]
}
```

Findings contain positions only, never the detected values.

### Chat

```bash
curl -X POST http://localhost:8080/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{"messages": [{"role": "user", "content": "Mera PAN ABCDE1234F hai. Ek line me confirm karo."}]}'
```

Gemini receives `<PAN_1>`, and the reply comes back with the real PAN in place.

Add `"stream": true` to get the reply piece by piece. The format is the same as OpenAI's, so its library works too:

```js
import OpenAI from "openai";

const client = new OpenAI({ baseURL: "http://localhost:8080/v1", apiKey: "parda_your_key" });
const stream = await client.chat.completions.create({
  model: "not-used", // The gateway uses GEMINI_MODEL from .env
  messages: [{ role: "user", content: "Mera PAN ABCDE1234F hai. Confirm karo." }],
  stream: true,
});
for await (const chunk of stream) process.stdout.write(chunk.choices[0]?.delta?.content ?? "");
```

### SDK

The [SDK](packages/sdk/README.md) does the same in fewer lines, and has no dependencies. Install it with `npm install @parda/sdk`. It needs Node.js 22 or newer. The public docs live in [`apps/docs`](apps/docs).

```js
import { Parda } from "@parda/sdk";

const parda = new Parda({ apiKey: "parda_your_key" });
const { text } = await parda.chat("Mera PAN ABCDE1234F hai. Confirm karo.");
```

## How it works

```mermaid
flowchart TD
    A["Your app"] --> B["Gateway"]
    B --> N["Read number words and Hindi digits"]
    N --> C["Rules: patterns, checksums and nearby words"]
    B --> P["Python service: local model finds names"]
    P --> D
    C --> D["Replace each value with a placeholder"]
    D -->|"safe text"| E["Gemini"]
    D -->|"real values"| F[("Vault, in memory")]
    E --> G["Put the real values back"]
    F --> G
    G --> A
```

## Benchmark

The benchmark creates 1,200 made-up messages containing 1,204 pieces of personal data. A value counts as caught only if every character of it is hidden.

| Category | Example | Caught |
|---|---|---|
| Clean | `My PAN is ABCDE1234F` | 100% |
| Hinglish | `mera number 98765 43210 hai` | 100% |
| Typos and spacing | `ABCDE 1234 F` | 95% |
| Numbers in words | `nau aath saat double five` | 100% |
| Names | `Main Rahul Sharma bol raha hoon` | 100% |
| Addresses | `House 12, Civil Lines, Agra` | 100% |
| **All** | | **99.2%** |

The generated names and addresses are easy, so there is also a harder [hand-written exam](benchmark/names-exam.txt) with lowercase names, Hindi script and words that only look like names. There it caught 29 of 30 names and all 16 addresses, with 1 false alarm. The names model and the address rules were tuned while looking at this exam.

New addresses are harder. On 16 made-up addresses the rules had not seen before, 14 were fully hidden.

The main benchmark also raised 7 false alarms on 200 harmless messages. All 7 are order or reference numbers that pass the check digit of an Aadhaar or card number by luck.

Harmless numbers are harder in real chats. On a test of 40 harmless messages and 60 tricky ones that the rules had not seen before, 28 harmless values were still hidden, and 59 of 61 real values were caught. The 2 misses were numbers joined to a word, such as `aadhaar234567890124`, and are fixed now.

These messages are generated, and some formats were fixed after seeing them fail here, so expect lower numbers on real messages. To run it yourself, start the names service with `pnpm detector`, then run `pnpm benchmark` in another terminal. Results are saved in [`benchmark/results.json`](benchmark/results.json).

### Compared with Microsoft Presidio

[Presidio](https://github.com/microsoft/presidio) is a well-known open-source tool for the same job. Both tools got the same [160 made-up messages](benchmark/compare-exam.txt) with 166 pieces of personal data. An AI agent wrote them without seeing the rules of Parda or knowing which tools would be compared. This is the first run, and nothing was changed after it.

| | Parda | Presidio |
|---|---|---|
| All 166 values | **154 (93%)** | 107 (64%) |
| Only the 136 values of types that both support | **128 (94%)** | 107 (79%) |
| False alarms | **6** | 156 |

| Messages | Values | Parda | Presidio |
|---|---|---|---|
| English | 49 | 49 | 39 |
| Hinglish | 47 | 46 | 36 |
| Messy | 31 | 25 | 18 |
| Spoken numbers | 18 | 13 | 3 |
| Hindi | 21 | 21 | 11 |

To read this fairly:

- Presidio had its large English model, its Aadhaar and PAN checks turned on, and phone numbers set to India. All its results were counted, also those it was not sure about.
- Its English model reads Hinglish words as names, which causes most of its false alarms. Another 21 are city names, because places are the closest thing it has to an address.
- It has no check for UPI IDs or full addresses, so the second row leaves those out.
- Presidio covers many more countries and types of data, and can be extended with your own checks. Parda is only for Indian data.

Run it with `pnpm compare` while `pnpm detector` is running. Results are saved in [`benchmark/compare-results.json`](benchmark/compare-results.json).

## Privacy and security

- **Local detection:** raw text is never sent to an external model for detection.
- **No internet for the names service:** in Docker, the service that reads raw messages can't reach the internet. Usage reports from its libraries are turned off too.
- **No PII in logs:** messages, findings and provider errors are never logged.
- **Messages are not stored:** real values stay in memory for one request, then they are gone. With API keys on, only counts are saved, such as `{"PAN": 1}`.
- **Fails closed:** if detection crashes or the Python service is not running, the request is blocked and the model receives nothing.
- **Keys are stored as hashes:** someone who reads the database can't get a working key from it. If a key can't be checked, the request is blocked.
- **Local only for now:** the gateway accepts connections only from your own computer.
- **The demo page has no login:** it uses your Gemini key without asking for an API key, up to 20 messages a minute. If you open the gateway to other computers with `GATEWAY_HOST`, the demo turns off unless you set `DEMO=on`. Docker sets `DEMO=on`, because its ports are only for your own computer, so set `DEMO=off` before you change them.

## Project structure

```
apps/
  gateway/        Express API
  dashboard/      Next.js demo page and dashboard
  docs/           Public docs site for the SDK
packages/
  detection/      Patterns, checksums, masking and restoring
  database/       PostgreSQL tables, API keys and usage counts
  sdk/            Client for Node.js apps
services/
  detector/       Python service that finds names
benchmark/        Message generator and scoring
```

| Command | What it does |
|---|---|
| `docker compose up` | Starts everything in Docker |
| `pnpm dev` | Starts the gateway, the demo page and the Python service |
| `pnpm dev:no-names` | The same without the Python service |
| `pnpm demo "message"` | Shows every step in the terminal. Needs `pnpm dev` running |
| `pnpm db` | Starts the database and creates its tables |
| `pnpm keys` | Makes, lists and turns off API keys |
| `pnpm usage` | Shows what each app did today |
| `pnpm test` | Runs all tests. The database tests need `DATABASE_URL` |
| `pnpm detector` | Starts only the Python service |
| `pnpm benchmark` | Runs the benchmark. Needs the Python service running |
| `pnpm compare` | Compares Parda with Microsoft Presidio. Needs the Python service running |
| `pnpm --filter @parda/docs dev` | Starts the public docs site on `http://localhost:3002` |
| `pnpm typecheck` | Checks types |

To put the docs on Vercel, import this repository and set the root directory to `apps/docs`. The gateway itself stays on your own machine.

## Planned

- Encrypted storage for placeholders

## Limitations

- **Only the types listed under Features are hidden.** Passwords, OTPs, bank account numbers, IFSC codes, dates of birth, passport numbers, voter IDs, driving licences and vehicle numbers all reach the AI model.
- Detection is not perfect, and some personal data can be missed, such as names in lowercase.
- Some harmless numbers are still hidden. An order ID that looks like a phone number is let through only when a clear label such as `order id` is right before it. This is on purpose, because a leak is worse than a false alarm.
- Names that are also normal words, such as "asha" or "suraj", are remembered only when they start with a capital letter.
- Addresses without clear clues can be missed or only partly hidden, such as "near Dadar station, Mumbai".
- An email said with a domain that is not a well-known mailbox, such as "ravi at mycompany dot com", is hidden only when the name itself contains "dot" or "underscore".
- The first part of a split number reaches the model before the second part is sent. After that, all parts are hidden.
- Names of famous people are hidden too, so the model can't answer questions about them.
- Someone who tries hard can still write a number in a way that is not found, such as with letters between the digits.
- This is a privacy tool, not a guarantee of DPDP compliance.

## License

[MIT](LICENSE)
