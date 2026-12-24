# parda-gateway

**A self-hosted PII masking gateway for LLM apps, built for Indian data and Hinglish text.**

parda-gateway sits between your application and an AI model. It finds personal data in each message, replaces it with placeholders, sends the safe text to the model, and puts the real values back in the reply.

```
User sends:      Mera PAN ABCDE1234F hai, call me on 98765 43210
Model receives:  Mera PAN <PAN_1> hai, call me on <PHONE_1>
Model replies:   <PHONE_1> par call karenge
User sees:       98765 43210 par call karenge
```

## Why parda-gateway

Users type PAN numbers, Aadhaar numbers and addresses into chatbots, and that text usually goes straight to an external AI provider. Simple pattern matching catches the clean cases but struggles with how people really write: mixed Hindi and English, spoken numbers, odd spacing, and numbers split across messages.

parda-gateway is designed for that messy input, and includes a benchmark that shows where detection works and where it fails.

## Features

- **Indian PII detection:** PAN, Aadhaar, phone numbers, UPI IDs, bank cards and email addresses
- **Checksum validation:** Verhoeff for Aadhaar and Luhn for cards, to reduce false matches
- **Names and addresses:** found by an NER model that runs locally
- **Hinglish and spoken numbers:** understands input such as "nau aath saat double five" and Devanagari digits
- **Split message detection:** tracks numbers spread across several messages in a session
- **Reversible masking:** the same value always gets the same placeholder within a session
- **Streaming support:** restores placeholders even when they arrive in pieces
- **OpenAI-style API:** works as a proxy in front of your LLM provider
- **Per-project policies:** mask, block or allow each data type
- **Dashboard:** playground, policies, API keys, usage and benchmark results
- **TypeScript SDK:** add masking to an app in a few lines

## How it works

```mermaid
flowchart TD
    A["Your app"] --> B["Gateway: API key, rate limit, policy"]
    B --> C["Normalise digits, number words and spacing"]
    C --> D["Detect: rules, checksums and local NER model"]
    D --> E["Mask, block or allow"]
    E --> F["LLM provider"]
    E --> G[("Redis: encrypted placeholders")]
    F --> H["Restore real values"]
    G --> H
    H --> A
```

## Tech stack

| Part | Technology |
|---|---|
| Gateway | Node.js, TypeScript, Express |
| NER service | Python, FastAPI |
| Database | PostgreSQL, Prisma |
| Placeholders and rate limits | Redis |
| Background jobs | BullMQ |
| Dashboard | Next.js |
| Testing | Vitest, pytest, k6 |
| Packaging | Docker Compose |

## Getting started

**Requirements:** Docker and Docker Compose.

```bash
git clone https://github.com/Harshvardhan-91/parda-gateway.git
cd parda-gateway
cp .env.example .env
docker compose up
```

Add your LLM provider key and an encryption key to `.env` before starting. The gateway runs on `http://localhost:8080` and the dashboard on `http://localhost:3000`.

## Usage

### Mask text

```bash
curl -X POST http://localhost:8080/v1/redact \
  -H "Authorization: Bearer $SHIELD_KEY" \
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

### Chat through the SDK

```ts
const shield = new Shield({ apiKey: process.env.SHIELD_KEY });

const reply = await shield.chat({
  sessionId: "user-42",
  messages: [{ role: "user", content: text }],
});
```

## API

| Endpoint | Purpose |
|---|---|
| `POST /v1/redact` | Return masked text and findings |
| `POST /v1/chat/completions` | OpenAI-style proxy with masking and restoring |
| `GET /v1/events` | Usage and detection counts |
| `PUT /v1/policies/:id` | Change the rules for a project |

## Privacy and security

- **Self-hosted:** runs on your own infrastructure, so no extra third party sees your data.
- **Local detection:** raw text is never sent to an external model for detection.
- **No PII in logs:** only counts, types and latency are recorded.
- **Encrypted placeholders:** real values are stored with AES-256-GCM and expire automatically.
- **Project isolation:** one project can never read another project's values.
- **Fails closed:** if detection crashes or times out, the request is blocked.

## Benchmark

The benchmark uses synthetic messages with labelled positions. It reports precision, recall and added latency for each category:

| Category | Example |
|---|---|
| Clean | `My PAN is ABCDE1234F` |
| Hinglish | `mera number 98765 43210 hai` |
| Typos and spacing | `ABCDE 1234 F` |
| Spoken numbers | `nau aath saat double five` |
| Split messages | A number sent in two parts |
| Lookalikes | Order IDs and invoice numbers |

The same dataset is run against other tools, including Microsoft Presidio. A separate test set is never used for tuning.

## Project structure

```
apps/
  gateway/        Express API
  dashboard/      Next.js dashboard
packages/
  detection/      Rules and checksums
  sdk/            TypeScript SDK
  shared/         Shared types and schemas
services/
  detector/       Python NER service
benchmark/        Dataset generator and runner
docs/             Architecture, decisions and threat model
```

## Limitations

- Detection is not perfect, and some personal data can be missed.
- When a number is split across messages, the first part may reach the model before the full number is recognised. A strict policy can mask long digit fragments as a precaution.
- This is a privacy tool, not a guarantee of DPDP compliance.
