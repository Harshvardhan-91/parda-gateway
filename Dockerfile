# Two images: "gateway" (also creates the tables) and "dashboard". compose.yaml builds both.

FROM node:22-slim AS base
WORKDIR /app
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0 NEXT_TELEMETRY_DISABLED=1
# Prisma needs OpenSSL to create the tables.
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
RUN corepack enable
# Only the files that decide what gets installed, so a code change doesn't install everything again.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/gateway/package.json apps/gateway/
COPY apps/dashboard/package.json apps/dashboard/
COPY packages/detection/package.json packages/detection/
COPY packages/database/package.json packages/database/prisma.config.ts packages/database/
COPY packages/database/prisma packages/database/prisma

FROM base AS gateway
RUN pnpm install --frozen-lockfile --prod --filter "@parda/gateway..."
COPY packages packages
COPY apps/gateway apps/gateway
ENV NODE_ENV=production GATEWAY_HOST=0.0.0.0
USER node
CMD ["node", "apps/gateway/src/server.ts"]

FROM base AS dashboard-build
RUN pnpm install --frozen-lockfile --filter "@parda/dashboard..."
COPY packages packages
COPY apps/dashboard apps/dashboard
RUN STANDALONE=1 pnpm --filter @parda/dashboard build

FROM node:22-slim AS dashboard
WORKDIR /app
COPY --from=dashboard-build /app/apps/dashboard/.next/standalone ./
COPY --from=dashboard-build /app/apps/dashboard/.next/static apps/dashboard/.next/static
COPY --from=dashboard-build /app/apps/dashboard/public apps/dashboard/public
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
USER node
CMD ["node", "apps/dashboard/server.js"]
