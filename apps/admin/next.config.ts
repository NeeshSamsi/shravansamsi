import type { NextConfig } from "next"
import { PHASE_DEVELOPMENT_SERVER } from "next/constants"

const config: NextConfig = {
  // These read their own files, so they have to stay outside the bundle.
  serverExternalPackages: ["pdfkit", "@electric-sql/pglite"],
  outputFileTracingIncludes: { "/api/**": ["./assets/fonts/*.ttf"] },
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "same-origin" },
        ],
      },
    ]
  },
}

/** Without any settings of its own, `pnpm dev` uses the test sign-in. env.ts decides whether that is allowed. */
export default function nextConfig(phase: string) {
  const { DATABASE_URL, GOOGLE_CLIENT_ID, VERCEL } = process.env
  if (phase === PHASE_DEVELOPMENT_SERVER && !DATABASE_URL && !GOOGLE_CLIENT_ID && !VERCEL) {
    process.env.AUTH_TEST_MODE ??= "1"
  }
  return config
}
