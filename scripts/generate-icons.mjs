/**
 * Gera os icones do PWA sem dependencia externa: escreve PNG na mao
 * (IHDR + IDAT deflate + IEND). Sao placeholders — trocar pela arte
 * final e so rodar `node scripts/generate-icons.mjs` de novo com
 * outro desenho, ou substituir os arquivos em public/.
 */
import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "public");

const BG = [79, 70, 229, 255]; // #4f46e5, mesmo primary do app
const FG = [255, 255, 255, 255];

// Glifo "$" em 7x13
const GLYPH = [
  "...X...",
  "...X...",
  ".XXXXX.",
  "X..X..X",
  "X..X...",
  "X..X...",
  ".XXXXX.",
  "...X..X",
  "...X..X",
  "X..X..X",
  ".XXXXX.",
  "...X...",
  "...X...",
];

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

function encodePng(size, pixels) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // filter none
    pixels.copy(raw, rowStart + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function drawIcon(size, { rounded, glyphRatio }) {
  const px = Buffer.alloc(size * size * 4);
  const radius = rounded ? size * 0.22 : 0;

  const set = (x, y, color) => {
    const i = (y * size + x) * 4;
    px[i] = color[0];
    px[i + 1] = color[1];
    px[i + 2] = color[2];
    px[i + 3] = color[3];
  };

  const insideRounded = (x, y) => {
    if (!rounded) return true;
    const cx = Math.min(Math.max(x + 0.5, radius), size - radius);
    const cy = Math.min(Math.max(y + 0.5, radius), size - radius);
    const dx = x + 0.5 - cx;
    const dy = y + 0.5 - cy;
    return dx * dx + dy * dy <= radius * radius;
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      set(x, y, insideRounded(x, y) ? BG : [0, 0, 0, 0]);
    }
  }

  const unit = Math.max(1, Math.floor((size * glyphRatio) / GLYPH.length));
  const glyphW = GLYPH[0].length * unit;
  const glyphH = GLYPH.length * unit;
  const offsetX = Math.round((size - glyphW) / 2);
  const offsetY = Math.round((size - glyphH) / 2);

  GLYPH.forEach((row, gy) => {
    [...row].forEach((cell, gx) => {
      if (cell !== "X") return;
      for (let dy = 0; dy < unit; dy++) {
        for (let dx = 0; dx < unit; dx++) {
          set(offsetX + gx * unit + dx, offsetY + gy * unit + dy, FG);
        }
      }
    });
  });

  return encodePng(size, px);
}

mkdirSync(OUT_DIR, { recursive: true });

const icons = [
  ["icon-192.png", 192, { rounded: true, glyphRatio: 0.55 }],
  ["icon-512.png", 512, { rounded: true, glyphRatio: 0.55 }],
  // Maskable: fundo ate a borda e glifo dentro da safe zone (80%)
  ["icon-512-maskable.png", 512, { rounded: false, glyphRatio: 0.4 }],
  // Apple nao aceita transparencia: quadrado cheio
  ["apple-touch-icon.png", 180, { rounded: false, glyphRatio: 0.55 }],
];

for (const [name, size, options] of icons) {
  writeFileSync(join(OUT_DIR, name), drawIcon(size, options));
  console.log(`gerado public/${name} (${size}x${size})`);
}
