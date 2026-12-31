import { NextResponse, type NextRequest } from "next/server";

/**
 * Proxy Next.js (anciennement « middleware »). Deux rôles :
 *
 * 1. CSP À NONCE : un nonce aléatoire est généré pour CHAQUE requête et inséré dans la politique
 *    Content-Security-Policy. Seuls les scripts portant ce nonce s'exécutent : aucun `'unsafe-inline'`
 *    pour les scripts (une injection de balise <script> par un attaquant serait bloquée).
 *    Toutes les pages sont rendues dynamiquement, ce qui rend possible l'usage d'un nonce par requête.
 *    Next.js lit la politique dans les en-têtes de la requête pour poser lui-même le nonce sur ses scripts.
 *
 * 2. Premier filtre « optimiste » de /admin : sans cookie de session, redirection vers la connexion.
 *    La vraie vérification (session en base, expiration, CSRF) est refaite côté serveur dans chaque
 *    page et chaque action : ce filtre seul n'est jamais considéré comme une protection suffisante.
 *    Les pages /admin/login/* (connexion, code MFA, oubli, réinitialisation) restent accessibles sans session.
 */
const SESSION_COOKIES = ["__Host-neel_session", "neel_session"];
const isProd = process.env.NODE_ENV === "production";

function s3Origin(): string {
  try {
    const base = process.env.S3_PUBLIC_BASE_URL?.trim();
    return base ? ` ${new URL(base).origin}` : "";
  } catch {
    return "";
  }
}

/** Construit la politique CSP pour un nonce donné. */
export function buildCsp(nonce: string): string {
  return [
    "default-src 'self'",
    // 'strict-dynamic' : les scripts chargés par un script de confiance (nonce) sont autorisés ;
    // l'hôte Turnstile reste listé pour les navigateurs qui ne gèrent pas 'strict-dynamic'.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' https://challenges.cloudflare.com${isProd ? "" : " 'unsafe-eval'"}`,
    // Styles : les attributs style="" de React exigent 'unsafe-inline' (risque faible : pas d'exécution de code).
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob:${s3Origin()}`,
    "font-src 'self'",
    "connect-src 'self'",
    "frame-src https://challenges.cloudflare.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(isProd ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/admin") && !pathname.startsWith("/admin/login")) {
    if (!SESSION_COOKIES.some((n) => request.cookies.has(n))) {
      const url = request.nextUrl.clone();
      url.pathname = "/admin/login";
      url.search = "";
      return NextResponse.redirect(url);
    }
  }

  const nonce = btoa(crypto.randomUUID());
  const csp = buildCsp(nonce);
  const headers = new Headers(request.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", csp);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

// Toutes les pages et routes, sauf les fichiers statiques (pas de HTML à protéger, et on évite le surcoût).
export const config = {
  matcher: [{ source: "/((?!_next/static|_next/image|icons/|seed/|.*\\.(?:png|svg|ico|webp|jpg|jpeg|avif|xml|txt|webmanifest|pdf)$).*)" }],
};
