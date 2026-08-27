/**
 * O manifest e um arquivo estatico em public/, entao ele nao conhece o
 * basePath sozinho. Este script escreve public/manifest.json ja com o
 * prefixo certo (vazio em <usuario>.github.io, '/repo' num repo de
 * projeto). Roda no prebuild.
 */
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "manifest.json");

const manifest = {
  name: "Gastos de la Casa",
  short_name: "Gastos",
  description: "Los gastos compartidos de la casa, sin discusiones.",
  lang: "es-MX",
  dir: "ltr",
  display: "standalone",
  orientation: "portrait",
  start_url: `${basePath}/`,
  scope: `${basePath}/`,
  id: `${basePath}/`,
  theme_color: "#4f46e5",
  background_color: "#f6f6f7",
  icons: [
    {
      src: `${basePath}/icon-192.png`,
      sizes: "192x192",
      type: "image/png",
      purpose: "any",
    },
    {
      src: `${basePath}/icon-512.png`,
      sizes: "512x512",
      type: "image/png",
      purpose: "any",
    },
    {
      src: `${basePath}/icon-512-maskable.png`,
      sizes: "512x512",
      type: "image/png",
      purpose: "maskable",
    },
  ],
};

writeFileSync(OUT, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`manifest gerado com basePath "${basePath || "(raiz)"}"`);
