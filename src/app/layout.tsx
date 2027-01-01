/**
 * Gabarit racine : polices auto-hébergées, métadonnées SEO issues des paramètres du site,
 * script anti-flash du thème (avec nonce CSP), lien d'évitement « Aller au contenu ».
 */
import { headers } from "next/headers";
import type { Metadata, Viewport } from "next";
import "@fontsource-variable/fraunces";
import "@fontsource-variable/dm-sans";
import "./globals.css";
import { getSite } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite();
  return {
    metadataBase: new URL(site.siteUrl),
    title: { default: `${site.name} — ${site.headline}`, template: `%s | ${site.name}` },
    description: site.description,
    applicationName: site.name,
    authors: [{ name: site.name }],
    alternates: { canonical: "/" },
    openGraph: {
      type: "website",
      locale: "fr_FR",
      siteName: site.name,
      title: `${site.name} — ${site.headline}`,
      description: site.description,
      url: "/",
    },
    twitter: { card: "summary_large_image", title: `${site.name} — ${site.headline}`, description: site.description },
    icons: {
      icon: [
        { url: "/favicon.svg", type: "image/svg+xml" },
        { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
        { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
        { url: "/favicon.ico", sizes: "any" },
      ],
      apple: "/apple-touch-icon.png",
    },
    manifest: "/site.webmanifest",
    robots: { index: true, follow: true },
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0b1a1d" },
    { media: "(prefers-color-scheme: light)", color: "#f5f7f7" },
  ],
  width: "device-width",
  initialScale: 1,
};

// Appliqué avant le premier rendu pour éviter le « flash » de thème (classe « dark » sur <html>, convention shadcn/tweakcn).
const themeScript = `(function(){try{var t=localStorage.getItem('theme');if(t!=='light'&&t!=='dark'){t=window.matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';}document.documentElement.classList.toggle('dark',t==='dark');}catch(e){document.documentElement.classList.add('dark');}})();`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Nonce de la CSP (posé par src/proxy.ts) : autorise ce script inline précis, et lui seul.
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang="fr" className="dark" suppressHydrationWarning>
      <head>
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen">
        <a
          href="#contenu"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
        >
          Aller au contenu
        </a>
        {children}
      </body>
    </html>
  );
}
