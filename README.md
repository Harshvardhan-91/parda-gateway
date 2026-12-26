# parda-gateway

**A self-hosted PII masking gateway for LLM apps, built for Indian data and Hinglish text.**

parda-gateway sits between your application and an AI model. It finds personal data in each message, replaces it with placeholders, sends the safe text to the model, and puts the real values back in the reply.

![The demo page. Your side shows real values, Gemini's side shows only placeholders.](docs/demo.png)

> **Under active development.** It works from start to end, but it does not find names or addresses yet. Use made-up data only.

## Why parda-gateway

Users type PAN numbers, Aadhaar numbers and addresses into chatbots, and that text usually goes straight to an external AI provider. Simple pattern matching catches the clean cases but struggles with how people really write: mixed Hindi and English, spoken numbers and odd spacing.

parda-gateway is built for that messy input, and includes a benchmark that shows where detection works and where it fails.

## Features

- **Indian PII detection:** PAN, Aadhaar, phone numbers, UPI IDs, bank cards and email addresses
- **Checksum validation:** Verhoeff for Aadhaar and Luhn for cards, to reduce false matches
- **Messy input:** handles spaces, hyphens and dots inside numbers, and Hinglish sentences
- **Numbers in words:** understands "nau aath saat double five", "ninety eight seventy six" and digits like ९८७
- **Reversible masking:** the same value always gets the same placeholder within a conversation
- **OpenAI-style API:** send the usual `messages` and get the usual reply
- **Demo page:** shows what you typed, what the model received, what it replied and what you see

## Getting started

**Requirements:** Node.js 22.18 or newer, pnpm, and a [Gemini API key](https://aistudio.google.com/apikey).

```bash
git clone https://github.com/Harshvardhan-91/parda-gateway.git
cd parda-gateway
pnpm install
cp .env.example .env
```

Add your key to `.env` as `GEMINI_API_KEY`, then start it:

```bash
pnpm dev
```

The demo page opens on `http://localhost:3000` and the gateway runs on `http://localhost:8080`. Masking and the benchmark work without a key.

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

Gemini receives `<PAN_1>`, and the reply comes back with the real PAN in place. Streaming is not supported yet.

## How it works

```mermaid
flowchart TD
    A["Your app"] --> B["Gateway"]
    B --> N["Read number words and Hindi digits"]
    N --> C["Detect: patterns, checksums and nearby words"]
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
| Names and addresses | `Rahul Sharma, Andheri West` | 0% |
| **All** | | **74.4%** |

It also raised 50 false alarms on 200 harmless messages, such as order IDs that look like personal data.

These messages are generated, and some formats were fixed after seeing them fail here, so expect lower numbers on real messages. Run it yourself with `pnpm benchmark`. Results are saved in [`benchmark/results.json`](benchmark/results.json).

## Privacy and security

- **Local detection:** raw text is never sent to an external model for detection.
- **No PII in logs:** messages, findings and provider errors are never logged.
- **Nothing stored:** real values stay in memory for one request, then they are gone.
- **Fails closed:** if detection crashes, the request is blocked and the model receives nothing.
- **Local only for now:** there are no API keys yet, so the gateway accepts connections only from your own computer.

## Project structure

```
apps/
  gateway/        Express API
  dashboard/      Next.js demo page
packages/
  detection/      Patterns, checksums, masking and restoring
benchmark/        Message generator and scoring
```

| Command | What it does |
|---|---|
| `pnpm dev` | Starts the gateway and the demo page |
| `pnpm demo "message"` | Shows every step in the terminal |
| `pnpm test` | Runs all tests |
| `pnpm benchmark` | Runs the benchmark |
| `pnpm typecheck` | Checks types |

## Planned

- Names and addresses, using an NER model that runs locally
- Hindi number pairs, such as "atthanve chhihattar"
- Numbers split across several messages
- Streaming replies
- Encrypted storage for placeholders
- API keys, per-project policies and usage counts in the dashboard
- TypeScript SDK and Docker Compose setup

## Limitations

- Detection is not perfect, and some personal data can be missed.
- This is a privacy tool, not a guarantee of DPDP compliance.
