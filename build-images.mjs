// Build-time image optimizer: splash.png → og:image JPEG, icon.png → PWA icons.
// Usage: node build-images.mjs   (sources in ~/Downloads, output in ./img/)
import sharp from "sharp";
import { readFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname } from "node:path";

const SRC = "/Users/jhobbs/Downloads";
const OUTDIR = dirname(fileURLToPath(import.meta.url)) + "/img";
mkdirSync(OUTDIR, { recursive: true });
const OUT = (f) => `${OUTDIR}/${f}`;

// og:image — canonical 1200x630 JPEG (best crawler compatibility)
await sharp(`${SRC}/splash.png`)
  .resize(1200, 630, { fit: "cover" })
  .jpeg({ quality: 82, mozjpeg: true, progressive: true })
  .toFile(OUT("og-image.jpg"));

// PWA icons — truecolor PNG (icon has smooth gradients; palette would band)
const pngOpts = { compressionLevel: 9, effort: 10, adaptiveFiltering: true };
for (const [file, size] of [["icon-512.png", 512], ["icon-192.png", 192], ["apple-touch-icon.png", 180], ["favicon.png", 64]]) {
  await sharp(`${SRC}/icon.png`).resize(size).png(pngOpts).toFile(OUT(file));
}

// Sample the icon's background color for the manifest theme/background
const { data, info } = await sharp(`${SRC}/icon.png`)
  .extract({ left: 10, top: 10, width: 1, height: 1 })
  .raw().toBuffer({ resolveWithObject: true });
const hex = "#" + Buffer.from(data.slice(0, info.channels)).toString("hex").slice(0, 6);

for (const f of ["og-image.jpg", "icon-512.png", "icon-192.png", "apple-touch-icon.png", "favicon.png"]) {
  const kb = (readFileSync(OUT(f)).length / 1024).toFixed(1);
  console.log(`${f}: ${kb} KB`);
}
console.log(`corner color: ${hex}`);