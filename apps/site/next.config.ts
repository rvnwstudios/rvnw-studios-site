import type { NextConfig } from "next";

// Baseline security headers, served by Next so they reach prerendered pages
// too. They used to live in netlify.toml, where the cached homepage went out
// without them. No Content-Security-Policy yet: Turnstile and Cal.com need
// verifying against one before it can be enforced.
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  images: {
    // Case study imagery is served from Sanity's asset CDN. Without this,
    // next/image rejects the host outright at render time.
    remotePatterns: [
      {
        protocol: "https",
        hostname: "cdn.sanity.io",
        pathname: "/images/**",
      },
    ],
  },
};

export default nextConfig;
