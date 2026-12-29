import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  // The local data file is never part of a deployment.
  outputFileTracingExcludes: { "/**": ["./data/**"] },
  // WebP only: AVIF files are slightly smaller but take several times longer to make.
  images: { formats: ["image/webp"], minimumCacheTTL: 2_592_000 },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
};

export default config;
