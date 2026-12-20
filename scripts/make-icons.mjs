// Génère les icônes PWA (PNG) à partir d'un SVG : node scripts/make-icons.mjs
import sharp from "sharp";
const svg = (pad) => `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
<rect width="512" height="512" fill="#0F1F3D"/>
<g transform="translate(${pad} ${pad}) scale(${(512 - 2 * pad) / 512})">
<rect x="96" y="360" width="320" height="28" rx="6" fill="#fff"/>
<rect x="128" y="232" width="40" height="112" fill="#fff"/><rect x="196" y="232" width="40" height="112" fill="#fff"/>
<rect x="276" y="232" width="40" height="112" fill="#fff"/><rect x="344" y="232" width="40" height="112" fill="#fff"/>
<path d="M96 216 L256 112 L416 216 Z" fill="#F97316"/>
<circle cx="256" cy="172" r="18" fill="#0F1F3D"/>
</g></svg>`;
for (const [name, size, pad] of [["icon-192", 192, 0], ["icon-512", 512, 0], ["icon-maskable-512", 512, 70]]) {
  await sharp(Buffer.from(svg(pad))).resize(size, size).png().toFile(`public/icons/${name}.png`);
}
console.log("icônes générées");
