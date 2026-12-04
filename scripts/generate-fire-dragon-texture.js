import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const size = 128;
const palette = {
  shadow: [35, 29, 31],
  dark: [75, 38, 35],
  red: [142, 47, 34],
  ember: [220,  seventy = 70, 38],
  gold: [255, 177, 57],
  cream: [255, 220, 132],
  belly: [107, 47, 38]
};

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const name = Buffer.from(type);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([name, data])));
  return Buffer.concat([length, name, data, checksum]);
}

function pixel(x, y) {
  // The atlas uses a consistent pixel-scale pattern so all UV islands read as
  // dark scales with warm highlights, like the fire-dragon reference.
  const tileX = x % 8;
  const tileY = (y + (Math.floor(x / 8) % 2) * 3) % 8;
  const belly = y >= 88 && y <= 111;
  let color = belly ? palette.belly : palette.dark;

  if (tileX === 0 || tileY === 0) color = palette.shadow;
  else if (tileX === 2 && tileY === 2) color = belly ? palette.red : palette.red;
  else if (tileX === 3 && tileY === 2) color = palette.ember;
  else if ((x * 13 + y * 7) % 97 === 0) color = palette.gold;

  // Ember ridges and small glowing flecks add readable fire accents without
  // turning the whole texture into a flat orange block.
  const ridge = y >= 16 && y <= 31 && ((x + Math.floor(y / 3) * 5) % 24 < 3);
  const fleck = (x * 17 + y * 29) % 173 === 0;
  if (ridge) color = (y + x) % 3 === 0 ? palette.cream : palette.gold;
  if (fleck) color = palette.gold;
  return color;
}

const rows = [];
for (let y = 0; y < size; y++) {
  const row = Buffer.alloc(1 + size * 4);
  row[0] = 0;
  for (let x = 0; x < size; x++) {
    const [red, green, blue] = pixel(x, y);
    const offset = 1 + x * 4;
    row[offset] = red;
    row[offset + 1] = green;
    row[offset + 2] = blue;
    row[offset + 3] = 255;
  }
  rows.push(row);
}

const header = Buffer.alloc(13);
header.writeUInt32BE(size, 0);
header.writeUInt32BE(size, 4);
header[8] = 8;
header[9] = 6;
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", header),
  chunk("IDAT", deflateSync(Buffer.concat(rows))),
  chunk("IEND", Buffer.alloc(0))
]);

const output = path.join(root, "bedrock/resource_pack/textures/entity/dragon_fire.png");
await mkdir(path.dirname(output), { recursive: true });
await writeFile(output, png);
console.log(`Generated ${output} (${size}x${size})`);
