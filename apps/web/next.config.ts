import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@check-yod/core", "@check-yod/db"],
};

export default nextConfig;
