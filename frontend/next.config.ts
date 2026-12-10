import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A stray package-lock.json in the home folder confuses Turbopack's root detection.
  turbopack: { root: process.cwd() },
  // The landing page is /home and the canvas editor is /workspace (atlas/platform/routes.ts). The
  // old paths redirect, temporarily, so they can still be repointed.
  async redirects() {
    return [
      { source: "/", destination: "/home", permanent: false },
      { source: "/canvas", destination: "/workspace", permanent: false },
    ];
  },
};

export default nextConfig;
