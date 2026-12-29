# Parda Gateway docs

This is the public documentation site for Parda Gateway. It explains how to run the gateway, call it from the SDK, and see what is hidden.

The gateway itself is not deployed here. It stays on your own computer or server.

## Run it locally

From the main folder of the repository:

```bash
pnpm install
pnpm --filter @parda/docs dev
```

Then open `http://localhost:3002`.

## Put it on Vercel

1. Import the GitHub repository in Vercel.
2. Set **Root Directory** to `apps/docs`.
3. Turn on **Include source files outside of the Root Directory**.
4. Leave the framework as Next.js.
5. Deploy.

Vercel needs the files outside `apps/docs` because this app is part of a pnpm workspace, and the lockfile lives in the main folder.
