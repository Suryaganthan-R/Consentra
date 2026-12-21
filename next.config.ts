import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";
import { STATIC_SECURITY_HEADERS } from "./src/lib/security-headers";

const config: NextConfig = {
  poweredByHeader: false,
  // Stops `next dev` writing its own instruction files into the repository.
  agentRules: false,
  experimental: { agentUpgrade: false },
  reactStrictMode: true,
  serverExternalPackages: ["postgres"],
  async headers() {
    return [{ source: "/(.*)", headers: STATIC_SECURITY_HEADERS }];
  },
};

export default withSentryConfig(config, {
  silent: true,
  telemetry: false,
  sourcemaps: { disable: !process.env.SENTRY_AUTH_TOKEN },
});
