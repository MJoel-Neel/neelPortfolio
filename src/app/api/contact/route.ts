/**
 * Point d'entrée POST du formulaire de contact. Répond TOUJOURS en JSON (ou redirige si le
 * navigateur n'a pas JavaScript). La logique est dans lib/contact-service.ts.
 */
import { NextResponse, type NextRequest } from "next/server";
import { handleContact } from "@/lib/contact-service";
import { clientIp, clientIpHash, isSameOrigin } from "@/lib/security/request";

export const dynamic = "force-dynamic";
const MAX_BODY_BYTES = 32 * 1024;

const json = (body: unknown, status: number) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request: NextRequest) {
  const wantsJson = (request.headers.get("accept") ?? "").includes("application/json");
  const fail = (status: number, code: string, message: string) => {
    if (wantsJson) return json({ status: "error", code, message }, status);
    return NextResponse.redirect(new URL(`/?contact=error#contact`, request.url), 303);
  };

  if (!isSameOrigin(request.headers)) return fail(403, "origin", "Origine de la requête refusée.");
  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > MAX_BODY_BYTES) return fail(413, "too_large", "Requête trop volumineuse.");

  const raw: Record<string, unknown> = {};
  try {
    const fd = await request.formData();
    for (const [k, v] of fd.entries()) if (typeof v === "string") raw[k] = v;
  } catch {
    return fail(400, "bad_request", "Requête illisible.");
  }

  try {
    const outcome = await handleContact(raw, { ip: clientIp(request.headers), ipHash: clientIpHash(request.headers) });
    if (wantsJson) {
      const headers: Record<string, string> = { "Cache-Control": "no-store" };
      if (outcome.status === 429 && "retryAfter" in outcome.body && outcome.body.retryAfter) headers["Retry-After"] = String(outcome.body.retryAfter);
      return NextResponse.json(outcome.body, { status: outcome.status, headers });
    }
    return NextResponse.redirect(new URL(`/?contact=${outcome.status === 200 ? "sent" : "error"}#contact`, request.url), 303);
  } catch (err) {
    console.error("[contact] erreur inattendue", err instanceof Error ? err.message : err);
    return fail(500, "internal", "Erreur interne. Veuillez m'écrire directement par e-mail.");
  }
}
