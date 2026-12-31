import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";
const s3Base = process.env.S3_PUBLIC_BASE_URL?.trim();
const s3Host = (() => {
  try {
    return s3Base ? new URL(s3Base) : null;
  } catch {
    return null;
  }
})();

// La Content-Security-Policy (avec nonce par requête) est posée par src/proxy.ts.

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ...(isProd ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }] : []),
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  experimental: {
    // Les téléversements (images 8 Mo, CV 10 Mo) passent par des Server Actions : la limite par défaut de Next.js
    // (1 Mo) les refuserait. Sur Vercel, la plateforme impose en plus 4,5 Mo par requête (voir docs/DEPLOIEMENT.md).
    serverActions: { bodySizeLimit: "11mb" },
  },
  images: {
    formats: ["image/avif", "image/webp"],
    localPatterns: [{ pathname: "/media/**" }, { pathname: "/seed/**" }],
    remotePatterns: s3Host
      ? [{ protocol: s3Host.protocol.replace(":", "") as "http" | "https", hostname: s3Host.hostname, port: s3Host.port }]
      : [],
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Le dashboard et l'API ne doivent jamais être indexés ni mis en cache.
      { source: "/admin/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }, { key: "Cache-Control", value: "no-store" }] },
      { source: "/api/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex" }, { key: "Cache-Control", value: "no-store" }] },
    ];
  },
  async rewrites() {
    return [
      // Compatibilité : l'ancienne URL du CV (diffusée sur LinkedIn, CV, etc.) reste valide.
      { source: "/assets/cv/neelCV.pdf", destination: "/cv" },
    ];
  },
};

export default nextConfig;
