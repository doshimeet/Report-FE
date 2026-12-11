import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The root launcher can run beside the frontend-only dev server.
  ...(process.env.ATLAS_LOCAL_STACK === "1" ? { distDir: ".next/atlas-local" } : {}),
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
