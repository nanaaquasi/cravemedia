import type { NextConfig } from "next";
import { withSerwist } from "@serwist/turbopack";

/** Allow next/image for Supabase Storage (profile avatars, etc.) */
function supabaseImagePattern(): {
  protocol: "https";
  hostname: string;
  pathname: string;
} | null {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!raw) return null;
  try {
    const host = new URL(raw).hostname;
    if (!host) return null;
    return {
      protocol: "https",
      hostname: host,
      pathname: "/storage/v1/object/**",
    };
  } catch {
    return null;
  }
}

const supabaseStorageImagePattern = supabaseImagePattern();

// Next injects inline hydration scripts and the app uses inline styles.
// Do not forward browser reports (which can contain private URLs) to third parties.
const contentPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'self'",
  "script-src 'self' 'unsafe-inline' https://va.vercel-scripts.com https://vercel.live",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  "img-src 'self' data: blob: https:",
  "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://vitals.vercel-insights.com",
  "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com",
  "worker-src 'self' blob:",
  "report-uri /api/csp-report",
].join("; ");

const securityHeaders = [
  { key: process.env.NODE_ENV === "development" ? "Content-Security-Policy-Report-Only" : "Content-Security-Policy", value: contentPolicy },
  { key: "X-DNS-Prefetch-Control", value: "on" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
];

// Production and the reviewed preview share defaults. Set any flag to 0
// before a rebuild to roll back that feature independently.
const reviewedRelease =
  process.env.VERCEL_ENV === "production" ||
  (process.env.VERCEL_ENV === "preview" &&
    process.env.VERCEL_GIT_COMMIT_REF === "preview/craveo-phase-f");
const releaseFlag = (value?: string) => value === "0" ? "0" : "1";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  ...(reviewedRelease && {
    env: {
      NEXT_PUBLIC_LATE_NIGHT: releaseFlag(process.env.NEXT_PUBLIC_LATE_NIGHT),
      NEXT_PUBLIC_ACCOUNT_EDIT: releaseFlag(process.env.NEXT_PUBLIC_ACCOUNT_EDIT),
      NEXT_PUBLIC_TRACKING_EDIT: releaseFlag(process.env.NEXT_PUBLIC_TRACKING_EDIT),
      NEXT_PUBLIC_DISCOVERY_EDIT: releaseFlag(process.env.NEXT_PUBLIC_DISCOVERY_EDIT),
      NEXT_PUBLIC_ASK_EDIT: releaseFlag(process.env.NEXT_PUBLIC_ASK_EDIT),
      NEXT_PUBLIC_TRACKING: releaseFlag(process.env.NEXT_PUBLIC_TRACKING),
      NEXT_PUBLIC_MADE_FOR_YOU: releaseFlag(process.env.NEXT_PUBLIC_MADE_FOR_YOU),
      NEXT_PUBLIC_CHALLENGES: releaseFlag(process.env.NEXT_PUBLIC_CHALLENGES),
      ...(process.env.VERCEL_ENV === "production" && {
        NEXT_PUBLIC_IDENTITY: releaseFlag(process.env.NEXT_PUBLIC_IDENTITY),
      }),
    },
  }),
  async headers() {
    return [
      {
        source: "/api/:path(auth|account|lists|favorites|follow|recommend|refine|calendar|discover|user)/:rest*",
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      },
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
  images: {
    remotePatterns: [
      ...(supabaseStorageImagePattern ? [supabaseStorageImagePattern] : []),
      {
        protocol: "https",
        hostname: "image.tmdb.org",
        pathname: "/t/p/**",
      },
      {
        protocol: "https",
        hostname: "books.google.com",
        pathname: "/books/**",
      },
      {
        protocol: "https",
        hostname: "covers.openlibrary.org",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
      },
      {
        protocol: "https",
        hostname: "s4.anilist.co",
      },
    ],
  },
};

export default withSerwist(nextConfig);
