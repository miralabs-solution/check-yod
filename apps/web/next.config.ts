import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@nab-toh/core", "@nab-toh/db"],
};

export default nextConfig;
