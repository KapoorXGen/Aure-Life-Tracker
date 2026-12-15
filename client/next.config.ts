import type { NextConfig } from "next";

const apiServerUrl = process.env.API_SERVER_ORIGIN;

if (process.env.VERCEL && !apiServerUrl) {
  throw new Error(
    "API_SERVER_ORIGIN must be set in the Vercel client project.",
  );
}

const apiServerOrigin = apiServerUrl ? new URL(apiServerUrl).origin : null;

const nextConfig: NextConfig = {
  experimental: {
    agentUpgrade: "security",
  },
  turbopack: {
    root: process.cwd(),
  },
  async rewrites() {
    if (!apiServerOrigin) {
      return [];
    }

    return [
      {
        source: "/api/:path*",
        destination: `${apiServerOrigin}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
