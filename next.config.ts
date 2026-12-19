import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // This project is its own workspace root even if a parent folder has a lockfile.
  turbopack: { root: __dirname },
  // Hide the floating Next.js dev badge.
  devIndicators: false,
  // Product photos are served from Cloudinary in production.
  images: {
    remotePatterns: [{ protocol: "https", hostname: "res.cloudinary.com" }],
  },
};

export default nextConfig;
