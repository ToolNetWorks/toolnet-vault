import { build } from "esbuild";
import sharp from "sharp";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";

await mkdir("public", { recursive: true });
const icon = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#171717"/>
  <g fill="none" stroke="#eeeeee" stroke-width="15"
     stroke-linecap="round" stroke-linejoin="round">
    <rect x="114" y="114" width="284" height="284" rx="32"/>
    <rect x="144" y="144" width="224" height="224" rx="18"/>
    <circle cx="256" cy="256" r="55"/>
    <circle cx="256" cy="256" r="14"/>
    <path d="M256 201v41 M256 270v41 M201 256h41 M270 256h41"/>
    <path d="M368 188h30 M368 324h30"/>
  </g>
</svg>`;

const iconBuffer = Buffer.from(icon);
for (const size of [180, 192, 512]) {
  await sharp(iconBuffer).resize(size, size).png()
    .toFile(`public/vault-icon-${size}.png`);
}
await sharp(iconBuffer).resize(410, 410)
  .extend({ top: 51, bottom: 51, left: 51, right: 51, background: "#171717" })
  .png().toFile("public/vault-maskable-512.png");

await build({
  entryPoints: ["src/pwa/offline.ts"],
  outfile: "public/vault-offline.js",
  bundle: true,
  minify: true,
  platform: "browser",
  target: "es2020",
  format: "iife",
  sourcemap: false,
  legalComments: "inline",
});

const files = [
  "public/vault-offline.html",
  "public/vault-offline.css",
  "public/vault-offline.js",
  "public/vault-icon-192.png",
  "src/pwa/service-worker.txt",
];
const hash = createHash("sha256");
for (const file of files) hash.update(await readFile(file));
const version = hash.digest("hex").slice(0, 16);
const template = await readFile("src/pwa/service-worker.txt", "utf8");
await writeFile("public/vault-sw.js", template.replace("__BUILD_VERSION__", version));
console.log(`SUCCESS: PWA build ${version}`);
console.log("SUCCESS: Icons and offline assets ready");
