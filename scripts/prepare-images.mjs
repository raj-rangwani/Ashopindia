// Cuts every site photo out of the client's screenshots in assets/originals. Usage: node scripts/prepare-images.mjs
import sharp from "sharp";
import fs from "node:fs";

const src = (n) => `assets/originals/${n}.png`;
const out = "public/images";
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(`${out}/products`, { recursive: true });
const jpg = { quality: 86, mozjpeg: true };

/* Large banners: paint over the slider arrows and logo with the background beside them, then trim menu and dots. */
async function banner(from, to, patches) {
  const { width, height } = await sharp(src(from)).metadata();
  const layers = [];
  patches = [...patches, [0, 108, 250, 60, 260, 0]]; // logo, bottom-left corner of which dips into the crop
  for (const [left, top, w, h, dx, dy] of patches) {
    const piece = await sharp(src(from)).extract({ left: left + dx, top: top + dy, width: w, height: h }).removeAlpha().png().toBuffer();
    const soft = Buffer.from(
      `<svg width="${w}" height="${h}"><defs><filter id="f"><feGaussianBlur stdDeviation="5"/></filter></defs><rect x="8" y="8" width="${w - 16}" height="${h - 16}" filter="url(#f)" fill="#fff"/></svg>`,
    );
    const faded = await sharp(piece).ensureAlpha().composite([{ input: soft, blend: "dest-in" }]).png().toBuffer();
    layers.push({ input: faded, left, top });
  }
  const clean = await sharp(src(from)).composite(layers).png().toBuffer();
  await sharp(clean).extract({ left: 0, top: 112, width, height: height - 112 - 48 }).jpeg(jpg).toFile(`${out}/${to}.jpg`);
}
const arrows = (lx, rx, y) => [[lx - 30, y - 36, 60, 72, 0, -90], [rx - 30, y - 36, 60, 72, 0, -90]];
await banner("hero-orange-tag", "denim-tag", arrows(117, 1673, 436));
await banner("hero-two-buttons", "buttons", arrows(118, 1676, 446));
await banner("hero-black-tags", "black-tags", [...arrows(125, 1682, 447)]);
await banner("hero-metal-badges", "metal-id", [...arrows(131, 1688, 446)]);
await banner("hero-tag-collection", "tags-dark", [...arrows(124, 1683, 455)]);

/* Product photos: one file for every full tile in the grid screenshots. */
const grids = {
  tags: [["grid-tags-1", [0, 348, 704, 1061], [[204, 207], [431, 207]]], ["grid-tags-2", [181, 537, 893, 1250], [[63, 207]]], ["grid-tags-2", [181, 537, 893], [[290, 196]]]],
  "pu-label": [["grid-pu-labels", [61, 417, 773, 1130], [[184, 207], [411, 207], [638, 170]]]],
  buttons: [["grid-buttons", [36, 392, 748, 1105], [[164, 207], [391, 207]]]],
  "metal-id": [["grid-metal-id", [6, 362, 718], [[189, 207]]]],
  zippers: [["grid-zippers", [5, 361, 717], [[168, 207]]]],
};
for (const [name, sheets] of Object.entries(grids)) {
  let n = 0;
  for (const [from, xs, rows] of sheets) {
    for (const [top, height] of rows) {
      for (const left of xs) {
        await sharp(src(from)).extract({ left: left + 4, top: top + 3, width: 311, height: height - 6 })
          .resize(640, 416, { fit: "cover", kernel: "lanczos3" }).sharpen({ sigma: 0.6 }).jpeg(jpg).toFile(`${out}/products/${name}-${++n}.jpg`);
      }
    }
  }
  console.log(name, n);
}

/* The logo, lifted off a banner: pixels close to the background colour become transparent. */
const { data, info } = await sharp(src("hero-black-tags")).extract({ left: 20, top: 0, width: 200, height: 150 })
  .resize(800, 600, { kernel: "lanczos3" }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const bg = [data[0], data[1], data[2]];
const rgba = Buffer.alloc(info.width * info.height * 4);
for (let i = 0; i < info.width * info.height; i++) {
  const p = [data[i * 3], data[i * 3 + 1], data[i * 3 + 2]];
  const d = Math.hypot(p[0] - bg[0], p[1] - bg[1], p[2] - bg[2]);
  const a = Math.min(Math.max((d - 28) / 40, 0), 1);
  for (let c = 0; c < 3; c++) rgba[i * 4 + c] = a ? Math.min(Math.max((p[c] - bg[c] * (1 - a)) / a, 0), 255) : 0;
  rgba[i * 4 + 3] = Math.round(a * 255);
}
const logo = await sharp(rgba, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer();
const trimmed = await sharp(logo).trim().png().toBuffer();
await sharp(trimmed).png().toFile(`${out}/logo.png`);
const { width, height } = await sharp(trimmed).metadata();
const top = await sharp(trimmed).extract({ left: 0, top: 0, width, height: Math.round(height * 0.66) }).png().toBuffer();
const mark = await sharp(top).trim().png().toBuffer();
await sharp(mark).resize({ height: 240 }).png().toFile(`${out}/mark.png`);
await sharp(mark).resize(192, 192, { fit: "contain", background: "#faf7f0" }).flatten({ background: "#faf7f0" }).png().toFile("src/app/icon.png");

// The stand-in picture for products without a photo.
await import("./default-image.mjs");
