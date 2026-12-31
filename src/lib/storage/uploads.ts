/**
 * Traitement des téléversements : images décodées et ré-encodées en WebP (EXIF retiré, 1600 px
 * max) ; CV : signature PDF vérifiée, un seul CV actif.
 */
import sharp from "sharp";
import { getDb } from "../db";
import { cvFiles, media } from "../db/schema";
import { eq } from "drizzle-orm";
import { getStorage, newKey, publicUrlFor } from "./index";

export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export const MAX_PDF_BYTES = 10 * 1024 * 1024;
const MAX_PIXELS = 40_000_000;

export class UploadError extends Error {}

/**
 * Traite une image téléversée : le contenu est décodé (donc réellement une image), les métadonnées
 * EXIF sont retirées, l'image est réduite à 1600 px de large et convertie en WebP.
 * Le type annoncé par le navigateur et l'extension du fichier ne sont jamais utilisés comme preuve.
 */
export async function processImage(input: Buffer) {
  if (input.length === 0) throw new UploadError("Fichier vide.");
  if (input.length > MAX_IMAGE_BYTES) throw new UploadError("Image trop lourde (8 Mo maximum).");
  let meta: Awaited<ReturnType<ReturnType<typeof sharp>["metadata"]>>;
  try {
    meta = await sharp(input, { limitInputPixels: MAX_PIXELS }).metadata();
  } catch {
    throw new UploadError("Fichier image illisible ou corrompu.");
  }
  if (!meta.format || !["jpeg", "png", "webp", "avif"].includes(meta.format)) {
    throw new UploadError("Format non pris en charge (JPEG, PNG, WebP ou AVIF).");
  }
  const { data, info } = await sharp(input, { limitInputPixels: MAX_PIXELS })
    .rotate()
    .resize({ width: 1600, withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

export async function saveImage(file: File, alt: string) {
  const buf = Buffer.from(await file.arrayBuffer());
  const { data, width, height } = await processImage(buf);
  const key = newKey("images", "webp");
  await getStorage().put(key, data, "image/webp");
  const [row] = await getDb()
    .insert(media)
    .values({ url: publicUrlFor(key), storageKey: key, mime: "image/webp", width, height, bytes: data.length, alt })
    .returning();
  return row;
}

export function isPdf(buf: Buffer): boolean {
  return buf.length > 8 && buf.subarray(0, 5).toString("latin1") === "%PDF-";
}

/** Téléverse un nouveau CV et le rend actif (l'ancien reste archivé). */
export async function saveCv(file: File, note: string) {
  const buf = Buffer.from(await file.arrayBuffer());
  if (buf.length === 0) throw new UploadError("Fichier vide.");
  if (buf.length > MAX_PDF_BYTES) throw new UploadError("PDF trop lourd (10 Mo maximum).");
  if (!isPdf(buf)) throw new UploadError("Le fichier n'est pas un PDF valide.");
  const key = newKey("cv", "pdf");
  await getStorage().put(key, buf, "application/pdf");
  const db = getDb();
  return db.transaction(async (tx) => {
    await tx.update(cvFiles).set({ isActive: false }).where(eq(cvFiles.isActive, true));
    const safeName = file.name.replace(/[^\p{L}\p{N}._ -]/gu, "").slice(0, 120) || "cv.pdf";
    const [row] = await tx
      .insert(cvFiles)
      .values({ storageKey: key, filename: safeName, bytes: buf.length, note, isActive: true })
      .returning();
    return row;
  });
}
