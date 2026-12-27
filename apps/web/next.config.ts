import { existsSync } from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

const root = path.join(process.cwd(), "../..");

// One .env for the whole repository; variables already set in the environment win.
const envFile = path.join(root, ".env");
if (existsSync(envFile)) process.loadEnvFile(envFile);

const config: NextConfig = {
  // Only the Docker image needs the standalone server.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  outputFileTracingRoot: root,
  turbopack: { root },
  // 90 keeps the text in the home page's screenshots sharp.
  images: { qualities: [75, 90] },
  poweredByHeader: false,
  devIndicators: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
};

export default config;
