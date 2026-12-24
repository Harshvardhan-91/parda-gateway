# parda-gateway

A PII masking gateway for LLM apps. *Parda* means veil or curtain.

It sits between an application and an AI model such as Gemini. It hides personal data before the message goes out, then puts the real values back in the reply.

```
User sends:     Mera PAN ABCDE1234F hai, loan status batao
AI model sees:  Mera PAN <PAN_1> hai, loan status batao
```

> **Status:** early development. Only the project structure exists so far.

## Design rules

- Raw text never goes to an external model, not even for detection.
- Personal data is never written to logs.
- If detection fails, the request is blocked.
- Only fake data is used in tests and benchmarks.

## Structure

```
apps/gateway/         Express API
packages/detection/   Rules that find personal data
benchmark/            Measures what detection catches and misses
```

More folders will be added when a phase needs them.

## Roadmap

- [ ] Phase 1: detection rules and `POST /v1/redact`
- [ ] Phase 2: benchmark
- [ ] Phase 3: LLM proxy, encrypted placeholders and restoring
- [ ] Phase 4: local NER model and spoken numbers
- [ ] Phase 5: streaming and split messages
- [ ] Phase 6: SDK, dashboard and Docker

## Limits

This is a privacy tool, not a guarantee of DPDP compliance. Detection can miss personal data.
