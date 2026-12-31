import { getStorage, isSafeKey } from "@/lib/storage";

export const dynamic = "force-dynamic";
const ALLOWED = /\.(webp|jpe?g|png|avif)$/i;

/** Sert les images téléversées (clés aléatoires => cache immuable). Les clés dangereuses sont refusées. */
export async function GET(_req: Request, ctx: { params: Promise<{ key: string[] }> }) {
  const { key: parts } = await ctx.params;
  const key = parts.join("/");
  if (!isSafeKey(key) || !ALLOWED.test(key)) return new Response("Introuvable", { status: 404 });
  const object = await getStorage().get(key);
  if (!object) return new Response("Introuvable", { status: 404 });
  return new Response(new Uint8Array(object.body), {
    headers: {
      "Content-Type": object.contentType,
      "Content-Length": String(object.body.length),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
