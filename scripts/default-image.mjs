// The picture shown for a product that has no photo of its own, made from the client's mark.
// Usage: node scripts/default-image.mjs
import sharp from "sharp";

const W = 800, H = 600;
const background = Buffer.from(`<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="navy" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#2f4b7c"/><stop offset="0.55" stop-color="#17233a"/><stop offset="1" stop-color="#0e1729"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.42" r="0.45">
      <stop offset="0" stop-color="#d2a80c" stop-opacity="0.45"/><stop offset="1" stop-color="#d2a80c" stop-opacity="0"/>
    </radialGradient>
    <pattern id="weave" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(25)">
      <rect width="2" height="9" fill="#fff" opacity="0.035"/>
    </pattern>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#navy)"/>
  <rect width="${W}" height="${H}" fill="url(#weave)"/>
  <rect width="${W}" height="${H}" fill="url(#glow)"/>
  <rect x="30" y="30" width="${W - 60}" height="${H - 60}" rx="26" fill="none" stroke="#d2a80c" stroke-width="3" stroke-dasharray="14 10" opacity="0.75"/>
  <circle cx="400" cy="262" r="136" fill="#faf7f0"/>
  <circle cx="400" cy="262" r="150" fill="none" stroke="#d2a80c" stroke-width="3"/>
  <text x="400" y="474" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="36" letter-spacing="9" fill="#faf7f0">ACCESSORIES</text>
  <text x="400" y="516" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="24" letter-spacing="16" fill="#d2a80c">SHOP</text>
</svg>`);

const mark = await sharp("public/images/mark.png").resize({ width: 180 }).png().toBuffer();
const { height } = await sharp(mark).metadata();
await sharp(background)
  .composite([{ input: mark, left: 310, top: Math.round(262 - height / 2) }])
  .jpeg({ quality: 86, mozjpeg: true })
  .toFile("public/images/default-product.jpg");
console.log("public/images/default-product.jpg");
