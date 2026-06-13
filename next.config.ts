import type { NextConfig } from "next";

// Validate environment variables at build/start time (throws early on misconfig).
// Skipped automatically during the Docker build stage via SKIP_ENV_VALIDATION=1.
import "./src/env";

const nextConfig: NextConfig = {
  // Produce a minimal, self-contained server for the Docker production image.
  output: "standalone",
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    remotePatterns: [
      // OAuth provider avatars
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
      { protocol: "https", hostname: "avatars.githubusercontent.com" },
    ],
  },
};

export default nextConfig;
