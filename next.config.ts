import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // AGENTS.md is maintained by hand; stop `next dev` from adding its own blocks to it.
  agentRules: false,
  experimental: { agentUpgrade: false },
  // Training is a separate local Python project, never a deployed runtime asset.
  outputFileTracingExcludes: {
    "/*": ["./model-training/**/*"],
  },
};

export default nextConfig;
