import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The live-mode tests run a second dev server beside the usual one, so it builds into its own
  // folder (playwright.live.config.ts). Unset, it is the default .next.
  // It keeps no build cache on disk: that was some 400 MB for each run.
  ...(process.env.NEXT_DIST_DIR
    ? { distDir: process.env.NEXT_DIST_DIR, experimental: { turbopackFileSystemCacheForDev: false } }
    : {}),
  // A stray package-lock.json in the home folder confuses Turbopack's root detection.
  turbopack: { root: process.cwd() },
  // The landing page is /home and the canvas editor is /workspace (development-dataworkbench/platform/routes.ts). The
  // old paths redirect, temporarily, so they can still be repointed.
  async redirects() {
    return [
      { source: "/", destination: "/home", permanent: false },
      { source: "/canvas", destination: "/workspace", permanent: false },
    ];
  },
};

export default nextConfig;
