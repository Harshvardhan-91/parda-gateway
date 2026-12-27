import { existsSync } from "node:fs";
import type { NextConfig } from "next";

// The gateway and the dashboard share one .env, in the main folder.
const envFile = "../../.env";
if (existsSync(envFile)) process.loadEnvFile(envFile);

const config: NextConfig = {
  // Docker needs only the files that the page really uses.
  output: process.env.STANDALONE ? "standalone" : undefined,
  poweredByHeader: false,
  devIndicators: false,
  // "next dev" would print what is sent to the server, and that can be private.
  logging: { serverFunctions: false },
  transpilePackages: ["@parda/database"],
  serverExternalPackages: ["@prisma/client", "@prisma/adapter-pg", "pg"],
  // These two stop "next dev" from creating an AGENTS.md file.
  agentRules: false,
  experimental: { agentUpgrade: false },
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
        { key: "X-Content-Type-Options", value: "nosniff" },
      ],
    },
  ],
};

export default config;
