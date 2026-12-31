// Génère les favicons PROVISOIRES (monogramme « N. ») dans public/.
// Pour utiliser votre identité définitive : remplacez simplement les fichiers listés dans
// docs/CONFIGURATION.md (section « Favicons »), ou modifiez le SVG ci-dessous puis relancez
// `npm run assets:favicons`.
import sharp from "sharp";
import { writeFile } from "node:fs/promises";
import path from "node:path";

const pub = path.resolve("public");
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="Neel">
  <rect width="512" height="512" rx="112" fill="#111111"/>
  <path fill="#F4EDE4" d="M146 376V136h52l116 160V136h52v240h-52L198 216v160z"/>
  <circle cx="404" cy="368" r="26" fill="#D62828"/>
</svg>
`;
await writeFile(path.join(pub, "favicon.svg"), svg);

const png = (size) => sharp(Buffer.from(svg), { density: 384 }).resize(size, size).png().toBuffer();
const sizes = { "favicon-16x16.png": 16, "favicon-32x32.png": 32, "apple-touch-icon.png": 180, "android-chrome-192x192.png": 192, "android-chrome-512x512.png": 512 };
for (const [name, size] of Object.entries(sizes)) await writeFile(path.join(pub, name), await png(size));

// favicon.ico : 3 images PNG (16, 32, 48) empaquetées dans un conteneur ICO.
const icoSizes = [16, 32, 48];
const images = await Promise.all(icoSizes.map(png));
const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(images.length, 4);
let offset = 6 + 16 * images.length;
const entries = images.map((img, i) => {
  const e = Buffer.alloc(16);
  e.writeUInt8(icoSizes[i], 0); e.writeUInt8(icoSizes[i], 1); e.writeUInt8(0, 2); e.writeUInt8(0, 3);
  e.writeUInt16LE(1, 4); e.writeUInt16LE(32, 6); e.writeUInt32LE(img.length, 8); e.writeUInt32LE(offset, 12);
  offset += img.length;
  return e;
});
await writeFile(path.join(pub, "favicon.ico"), Buffer.concat([header, ...entries, ...images]));

await writeFile(
  path.join(pub, "site.webmanifest"),
  JSON.stringify(
    {
      name: "Portfolio de Neel Allohan",
      short_name: "Neel",
      description: "Portfolio de développeur web.",
      start_url: "/",
      display: "browser",
      lang: "fr",
      background_color: "#111111",
      theme_color: "#111111",
      icons: [
        { src: "/android-chrome-192x192.png", sizes: "192x192", type: "image/png" },
        { src: "/android-chrome-512x512.png", sizes: "512x512", type: "image/png" },
      ],
    },
    null,
    2,
  ) + "\n",
);
console.log("Favicons provisoires générés dans public/.");
