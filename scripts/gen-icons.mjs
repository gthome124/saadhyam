// Generates the app icons as PNG files with no image libraries.
// Design: teal background, a white progress ring (fasting) and a falling trend line (weight).
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';

const BG = [15, 118, 110];
const FG = [255, 255, 255];
const ACCENT = [253, 224, 71];

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function png(size, pixel) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = pixel(x, y);
      const o = y * (size * 4 + 1) + 1 + x * 4;
      raw[o] = r; raw[o + 1] = g; raw[o + 2] = b; raw[o + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

// Returns the colour at a point in unit coordinates (0..1), or null for transparent.
function shade(u, v, { rounded, scale }) {
  // Background: rounded square (or full square for maskable/apple icons).
  if (rounded) {
    const r = 0.2, cx = Math.min(Math.max(u, r), 1 - r), cy = Math.min(Math.max(v, r), 1 - r);
    if (Math.hypot(u - cx, v - cy) > r) return null;
  }
  // Content is drawn in a centred box shrunk by `scale` (safe zone for maskable icons).
  const x = (u - 0.5) / scale + 0.5, y = (v - 0.5) / scale + 0.5;
  const d = Math.hypot(x - 0.5, y - 0.5);
  // Ring: 300 degrees of arc, gap at the top.
  const ang = (Math.atan2(x - 0.5, -(y - 0.5)) + 2 * Math.PI) % (2 * Math.PI);
  if (Math.abs(d - 0.33) < 0.045 && ang > 0.35 && ang < 2 * Math.PI - 0.35) return FG;
  // Falling trend line with a dot at the end.
  if (Math.hypot(x - 0.66, y - 0.6) < 0.055) return ACCENT;
  const pts = [[0.34, 0.42], [0.45, 0.5], [0.54, 0.46], [0.66, 0.6]];
  for (let i = 0; i < pts.length - 1; i++) {
    if (distToSegment(x, y, ...pts[i], ...pts[i + 1]) < 0.032) return FG;
  }
  return BG;
}

function render(size, opts) {
  const S = 4;
  return png(size, (px, py) => {
    let r = 0, g = 0, b = 0, a = 0;
    for (let sy = 0; sy < S; sy++) {
      for (let sx = 0; sx < S; sx++) {
        const c = shade((px + (sx + 0.5) / S) / size, (py + (sy + 0.5) / S) / size, opts);
        if (c) { r += c[0]; g += c[1]; b += c[2]; a += 255; }
      }
    }
    const n = S * S, cov = a / 255;
    return cov ? [Math.round(r / cov), Math.round(g / cov), Math.round(b / cov), Math.round(a / n)] : [0, 0, 0, 0];
  });
}

mkdirSync('public', { recursive: true });
writeFileSync('public/icon-192.png', render(192, { rounded: true, scale: 1 }));
writeFileSync('public/icon-512.png', render(512, { rounded: true, scale: 1 }));
writeFileSync('public/icon-512-maskable.png', render(512, { rounded: false, scale: 0.8 }));
writeFileSync('public/apple-touch-icon.png', render(180, { rounded: false, scale: 0.9 }));

writeFileSync(
  'public/favicon.svg',
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <rect width="100" height="100" rx="20" fill="#0f766e"/>
  <path d="M 39.5 21 A 33 33 0 1 0 60.5 21" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round"/>
  <polyline points="34,42 45,50 54,46 66,60" fill="none" stroke="#fff" stroke-width="6.4" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="66" cy="60" r="5.5" fill="#fde047"/>
</svg>
`,
);
console.log('Icons written to public/');
