import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  // Allow the Arena sandbox preview domain + local tooling to load dev
  // resources (scripts/HMR)
  allowedDevOrigins: ["*.e2b.app", "localhost", "127.0.0.1", "localhost:3000", "127.0.0.1:3000"],
};

export default nextConfig;
