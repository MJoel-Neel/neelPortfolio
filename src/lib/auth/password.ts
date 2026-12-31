import { randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";

// Paramètres scrypt (OWASP : N=2^17 recommandé en haute sécurité ; 2^15 est un bon compromis
// pour un hébergement modeste). Ils sont stockés dans le hachage, donc modifiables plus tard.
const N = 2 ** 15;
const R = 8;
const P = 1;
const KEYLEN = 64;
const MAXMEM = 128 * N * R * 2;

function scrypt(password: string, salt: Buffer, n: number, r: number, p: number, keylen: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCb(password.normalize("NFKC"), salt, keylen, { N: n, r, p, maxmem: MAXMEM * 2 }, (err, key) =>
      err ? reject(err) : resolve(key),
    );
  });
}

/** Format : scrypt$N$r$p$sel(base64url)$clé(base64url) */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, N, R, P, KEYLEN);
  return ["scrypt", N, R, P, salt.toString("base64url"), key.toString("base64url")].join("$");
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const [, n, r, p, saltB64, keyB64] = parts;
  const expected = Buffer.from(keyB64, "base64url");
  try {
    const actual = await scrypt(password, Buffer.from(saltB64, "base64url"), Number(n), Number(r), Number(p), expected.length);
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

// Hachage factice : vérifié quand l'e-mail est inconnu pour garder un temps de réponse comparable.
let dummyHash: Promise<string> | null = null;
export function getDummyHash(): Promise<string> {
  dummyHash ??= hashPassword(randomBytes(12).toString("hex"));
  return dummyHash;
}

export function validatePasswordStrength(password: string): string | null {
  if (password.length < 12) return "Le mot de passe doit contenir au moins 12 caractères.";
  if (password.length > 200) return "Le mot de passe est trop long (200 caractères maximum).";
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) => re.test(password)).length;
  if (classes < 3) return "Utilisez au moins 3 types de caractères (minuscules, majuscules, chiffres, symboles).";
  return null;
}
