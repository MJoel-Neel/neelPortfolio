import { getEnv } from "../env";
import { hashIp } from "./tokens";

type HeaderReader = { get(name: string): string | null };

/**
 * IP du client. X-Forwarded-For n'est lu que si TRUST_PROXY=1 : sinon n'importe quel
 * visiteur pourrait forger l'en-tête pour contourner la limitation de débit.
 */
export function clientIp(headers: HeaderReader): string {
  if (getEnv().TRUST_PROXY) {
    const forwarded = headers.get("x-forwarded-for");
    if (forwarded) {
      const first = forwarded.split(",")[0]?.trim();
      if (first) return first.slice(0, 64);
    }
    const real = headers.get("x-real-ip");
    if (real) return real.trim().slice(0, 64);
  }
  return "unknown";
}

export function clientIpHash(headers: HeaderReader): string {
  return hashIp(clientIp(headers));
}

/**
 * Protection CSRF des routes d'écriture : l'en-tête Origin (ou à défaut Referer) doit
 * correspondre à l'hôte du site. Les navigateurs modernes l'envoient sur tout POST.
 */
export function isSameOrigin(headers: HeaderReader): boolean {
  const origin = headers.get("origin") ?? refererOrigin(headers.get("referer"));
  if (!origin) return false;
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    return false;
  }
  const allowed = new Set<string>();
  try {
    allowed.add(new URL(getEnv().SITE_URL).host);
  } catch {
    /* SITE_URL invalide : ignoré */
  }
  const host = (getEnv().TRUST_PROXY ? headers.get("x-forwarded-host") : null) ?? headers.get("host");
  if (host) allowed.add(host);
  return allowed.has(originHost);
}

function refererOrigin(referer: string | null): string | null {
  if (!referer) return null;
  try {
    return new URL(referer).origin;
  } catch {
    return null;
  }
}
