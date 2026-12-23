import type { NextConfig } from "next";

// Scripts and styles stay 'unsafe-inline' because pages are prerendered and
// cannot carry a per-request nonce. React needs eval in development only.
const scriptSrc = [
  "'self'",
  "'unsafe-inline'",
  "'wasm-unsafe-eval'",
  ...(process.env.NODE_ENV === "development" ? ["'unsafe-eval'"] : []),
  // Vercel's comment toolbar on preview deployments.
  ...(process.env.VERCEL_ENV === "preview" ? ["https://vercel.live"] : []),
].join(" ");

const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src ${scriptSrc}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' https://*.mapbox.com",
  "worker-src 'self' blob:",
  "child-src 'self' blob:",
  ...(process.env.VERCEL_ENV === "preview"
    ? ["frame-src https://vercel.live"]
    : []),
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: contentSecurityPolicy },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
