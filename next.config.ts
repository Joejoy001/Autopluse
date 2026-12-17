import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  // Allow the Arena sandbox preview domain to load dev resources (scripts/HMR)
  allowedDevOrigins: ["*.e2b.app"],
};

export default nextConfig;
