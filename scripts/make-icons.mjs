// Génère les icônes PWA (PNG) à partir du blason de Téhini : node scripts/make-icons.mjs
import sharp from "sharp";
const logo = "public/logo-tehini.png";
for (const [name, size, pad] of [["icon-192", 192, 14], ["icon-512", 512, 36], ["icon-maskable-512", 512, 110]]) {
  const inner = size - 2 * pad;
  const img = await sharp(logo).resize(inner, inner, { fit: "contain", background: "#ffffff00" }).png().toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background: "#ffffff" } }).composite([{ input: img, gravity: "centre" }]).png().toFile(`public/icons/${name}.png`);
}
console.log("icônes générées");
