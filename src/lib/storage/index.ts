/**
 * Stockage de fichiers abstrait : disque local ou S3/R2. Les clés sont validées (aucune
 * traversée de chemin possible).
 */
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { getEnv } from "../env";

export type StoredObject = { body: Buffer; contentType: string };

export interface StorageDriver {
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  get(key: string): Promise<StoredObject | null>;
  delete(key: string): Promise<void>;
}

const KEY_RE = /^[a-z0-9][a-z0-9/_.-]{0,200}$/i;

/** Refuse toute clé pouvant sortir du dossier de stockage (.., chemins absolus, barres inverses). */
export function isSafeKey(key: string): boolean {
  if (!KEY_RE.test(key)) return false;
  if (key.includes("..") || key.includes("//") || key.endsWith("/")) return false;
  return true;
}

export function newKey(prefix: string, ext: string): string {
  const id = randomBytes(12).toString("hex");
  const d = new Date();
  return `${prefix}/${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${id}.${ext}`;
}

const MIME_BY_EXT: Record<string, string> = {
  webp: "image/webp",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  avif: "image/avif",
  pdf: "application/pdf",
};

export function mimeFromKey(key: string): string {
  const ext = key.split(".").pop()?.toLowerCase() ?? "";
  return MIME_BY_EXT[ext] ?? "application/octet-stream";
}

/* ---------------------------- Disque local ---------------------------- */
export class LocalDriver implements StorageDriver {
  constructor(private root: string) {}

  private resolve(key: string): string {
    if (!isSafeKey(key)) throw new Error("Clé de stockage invalide");
    const full = path.resolve(this.root, key);
    if (!full.startsWith(path.resolve(this.root) + path.sep)) throw new Error("Clé de stockage invalide");
    return full;
  }

  async put(key: string, body: Buffer) {
    const full = this.resolve(key);
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, body);
  }

  async get(key: string): Promise<StoredObject | null> {
    try {
      const full = this.resolve(key);
      await stat(full);
      return { body: await readFile(full), contentType: mimeFromKey(key) };
    } catch {
      return null;
    }
  }

  async delete(key: string) {
    await rm(this.resolve(key), { force: true });
  }
}

/* ---------------------------- S3 / Cloudflare R2 ---------------------------- */
export class S3Driver implements StorageDriver {
  private clientPromise: Promise<import("@aws-sdk/client-s3").S3Client> | null = null;

  private async client() {
    this.clientPromise ??= import("@aws-sdk/client-s3").then(({ S3Client }) => {
      const env = getEnv();
      if (!env.S3_BUCKET || !env.S3_ACCESS_KEY_ID || !env.S3_SECRET_ACCESS_KEY) {
        throw new Error("S3_BUCKET, S3_ACCESS_KEY_ID et S3_SECRET_ACCESS_KEY sont requis avec STORAGE_DRIVER=s3");
      }
      return new S3Client({
        region: env.S3_REGION,
        endpoint: env.S3_ENDPOINT,
        forcePathStyle: Boolean(env.S3_ENDPOINT),
        credentials: { accessKeyId: env.S3_ACCESS_KEY_ID, secretAccessKey: env.S3_SECRET_ACCESS_KEY },
      });
    });
    return this.clientPromise;
  }

  async put(key: string, body: Buffer, contentType: string) {
    if (!isSafeKey(key)) throw new Error("Clé de stockage invalide");
    const { PutObjectCommand } = await import("@aws-sdk/client-s3");
    await (await this.client()).send(
      new PutObjectCommand({ Bucket: getEnv().S3_BUCKET, Key: key, Body: body, ContentType: contentType }),
    );
  }

  async get(key: string): Promise<StoredObject | null> {
    if (!isSafeKey(key)) return null;
    const { GetObjectCommand } = await import("@aws-sdk/client-s3");
    try {
      const res = await (await this.client()).send(new GetObjectCommand({ Bucket: getEnv().S3_BUCKET, Key: key }));
      if (!res.Body) return null;
      return { body: Buffer.from(await res.Body.transformToByteArray()), contentType: res.ContentType ?? mimeFromKey(key) };
    } catch (err) {
      if ((err as { name?: string }).name === "NoSuchKey") return null;
      throw err;
    }
  }

  async delete(key: string) {
    if (!isSafeKey(key)) return;
    const { DeleteObjectCommand } = await import("@aws-sdk/client-s3");
    await (await this.client()).send(new DeleteObjectCommand({ Bucket: getEnv().S3_BUCKET, Key: key }));
  }
}

let driver: StorageDriver | null = null;
export function getStorage(): StorageDriver {
  if (driver) return driver;
  const env = getEnv();
  driver = env.STORAGE_DRIVER === "s3" ? new S3Driver() : new LocalDriver(path.resolve(/*turbopackIgnore: true*/ process.cwd(), env.UPLOAD_DIR));
  return driver;
}

export function setStorageForTests(d: StorageDriver | null) {
  driver = d;
}

/** URL publique d'un objet : bucket public si configuré, sinon route applicative /media/... */
export function publicUrlFor(key: string): string {
  const base = getEnv().S3_PUBLIC_BASE_URL;
  if (getEnv().STORAGE_DRIVER === "s3" && base) return `${base.replace(/\/+$/, "")}/${key}`;
  return `/media/${key}`;
}
