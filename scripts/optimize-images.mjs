// Convertit les images d'origine (legacy/assets/image) en WebP optimisés dans public/seed.
// Les originaux (3 à 5 Mo chacun) ne sont pas servis : on obtient < 1 Mo au total.
import sharp from "sharp";
import { mkdir, readdir } from "node:fs/promises";
import path from "node:path";

const src = path.resolve("legacy/assets/image");
const out = path.resolve("public/seed");
await mkdir(path.join(out, "projets"), { recursive: true });

const jobs = [
  { from: "hero.jpg", to: "hero.webp", width: 900 },
  { from: "me1.png", to: "about.webp", width: 800 },
];
for (const f of await readdir(path.join(src, "projet"))) {
  if (/\.png$/i.test(f)) jobs.push({ from: `projet/${f}`, to: `projets/${f.replace(/\.png$/i, ".webp")}`, width: 1200 });
}

let total = 0;
for (const j of jobs) {
  const info = await sharp(path.join(src, j.from))
    .rotate()
    .resize({ width: j.width, withoutEnlargement: true })
    .webp({ quality: 78 })
    .toFile(path.join(out, j.to));
  total += info.size;
  console.log(j.to.padEnd(24), `${info.width}x${info.height}`, `${(info.size / 1024).toFixed(0)} Ko`);
}
console.log(`Total : ${(total / 1024).toFixed(0)} Ko`);
