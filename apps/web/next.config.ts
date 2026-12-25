import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@depthforge/shared", "@depthforge/remotion-engine", "three"],
  reactStrictMode: true,
  images: {
    unoptimized: true,
  },
  webpack: (config) => {
    // Allow .js import specifiers inside ESM TypeScript workspace packages
    config.resolve.extensionAlias = {
      ...(config.resolve.extensionAlias ?? {}),
      ".js": [".ts", ".tsx", ".js"],
      ".jsx": [".tsx", ".jsx"],
    };
    return config;
  },
};

export default nextConfig;
