// 生成可平铺的无缝贴图（纯 Node，不依赖图像库）
import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';

const OUT = 'viewer/tex';
fs.mkdirSync(OUT, { recursive: true });

// ── PNG 编码 ──
const crcTable = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();
const crc32 = (buf) => {
  let c = -1;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
};
function writePNG(file, w, h, rgb) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3);
  }
  fs.writeFileSync(file, Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]));
}

// ── 可平铺噪声 ──
const perm = (() => {
  let seed = 1337;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const p = Array.from({ length: 512 }, (_, i) => i);
  for (let i = 511; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  return p;
})();
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const hash2 = (x, y, P) => {
  const xi = ((x % P) + P) % P, yi = ((y % P) + P) % P;
  return perm[(perm[xi & 255] + (yi & 255)) & 255] / 255;
};
function vnoise(x, y, P) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const fx = fade(x - xi), fy = fade(y - yi);
  const a = hash2(xi, yi, P), b = hash2(xi + 1, yi, P);
  const c = hash2(xi, yi + 1, P), d = hash2(xi + 1, yi + 1, P);
  return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
}
function fbm(x, y, P, oct = 4, gain = 0.5) {
  let s = 0, amp = 1, norm = 0, f = 1;
  for (let i = 0; i < oct; i++) {
    s += amp * vnoise(x * f, y * f, P * f);
    norm += amp; amp *= gain; f *= 2;
  }
  return s / norm;
}
const clamp = (v) => Math.max(0, Math.min(255, v));
const lerp = (a, b, t) => a + (b - a) * t;

const S = 512;

// ── 柚木（暖黄，细长直纹）──
{
  const buf = Buffer.alloc(S * S * 3);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S * 6, v = y / S * 6;
    const warp = fbm(u * 2, v * 0.35, 4, 4) * 1.8;
    const grain = Math.sin((v * 26 + warp * 9) * Math.PI) * 0.5 + 0.5;
    const fine = fbm(u * 18, v * 3.2, 8, 3) * 0.35;
    const t = Math.min(1, grain * 0.55 + fine * 0.45);
    const r = lerp(170, 208, t), g = lerp(132, 170, t), b = lerp(96, 128, t);
    const i = (y * S + x) * 3;
    buf[i] = clamp(r); buf[i + 1] = clamp(g); buf[i + 2] = clamp(b);
  }
  writePNG(path.join(OUT, 'wood_teak.png'), S, S, buf);
}

// ── 酸枝（深红木，纹路更密）──
{
  const buf = Buffer.alloc(S * S * 3);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S * 6, v = y / S * 6;
    const warp = fbm(u * 1.6, v * 0.3, 4, 5) * 2.4;
    const grain = Math.sin((v * 34 + warp * 11) * Math.PI) * 0.5 + 0.5;
    const fine = fbm(u * 22, v * 4, 8, 3);
    const t = Math.min(1, grain * 0.5 + fine * 0.5);
    const r = lerp(62, 116, t), g = lerp(22, 48, t), b = lerp(20, 40, t);
    const i = (y * S + x) * 3;
    buf[i] = clamp(r); buf[i + 1] = clamp(g); buf[i + 2] = clamp(b);
  }
  writePNG(path.join(OUT, 'wood_rose.png'), S, S, buf);
}

// ── 地砖（4×4 米白砖 + 深缝）──
{
  const N = 4, buf = Buffer.alloc(S * S * 3);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const tx = x / S * N, ty = y / S * N;
    const fx = tx - Math.floor(tx), fy = ty - Math.floor(ty);
    const edge = Math.min(fx, fy, 1 - fx, 1 - fy);
    const grout = edge < 0.008 ? 1 : 0;
    const id = hash2(Math.floor(tx), Math.floor(ty), 97);
    const spec = fbm(x / S * 14, y / S * 14, 14, 4) * 0.18;
    const base = 196 + id * 12 - 6 + (spec - 0.09) * 30;
    const r = grout ? 138 : base + 6;
    const g = grout ? 132 : base;
    const b = grout ? 124 : base - 12;
    const i = (y * S + x) * 3;
    buf[i] = clamp(r); buf[i + 1] = clamp(g); buf[i + 2] = clamp(b);
  }
  writePNG(path.join(OUT, 'tile_floor.png'), S, S, buf);
}

// ── 白墙（泛黄 + 水渍 + 细颗粒）──
{
  const buf = Buffer.alloc(S * S * 3);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S;
    const low = fbm(u * 5, v * 5, 5, 5);
    const stain = Math.max(0, fbm(u * 3 + 11, v * 3 + 7, 3, 4) - 0.52) * 2.6;
    const grit = fbm(u * 90, v * 90, 90, 2) * 0.08;
    const base = 236 - low * 16 - stain * 26 + (grit - 0.04) * 30;
    const i = (y * S + x) * 3;
    buf[i] = clamp(base + 2); buf[i + 1] = clamp(base); buf[i + 2] = clamp(base - 8);
  }
  writePNG(path.join(OUT, 'wall_plaster.png'), S, S, buf);
}

// ── 外墙白瓷砖（8×8 小砖）──
{
  const N = 8, buf = Buffer.alloc(S * S * 3);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const tx = x / S * N, ty = y / S * N;
    const fx = tx - Math.floor(tx), fy = ty - Math.floor(ty);
    const edge = Math.min(fx, fy, 1 - fx, 1 - fy);
    const grout = edge < 0.02;
    const id = hash2(Math.floor(tx) * 3, Math.floor(ty) * 5, 61);
    const base = 226 + id * 14;
    const r = grout ? 176 : base + 2, g = grout ? 174 : base, b = grout ? 168 : base - 6;
    const i = (y * S + x) * 3;
    buf[i] = clamp(r); buf[i + 1] = clamp(g); buf[i + 2] = clamp(b);
  }
  writePNG(path.join(OUT, 'wall_tile.png'), S, S, buf);
}

// ── 大理石（圆桌 / 茶几台面）──
{
  const buf = Buffer.alloc(S * S * 3);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S * 4, v = y / S * 4;
    const turb = fbm(u * 2.2, v * 2.2, 3, 5);
    const vein = Math.abs(Math.sin((u * 3.2 + turb * 4.5) * Math.PI));
    const fine = fbm(u * 20, v * 20, 20, 3);
    const t = Math.pow(1 - vein, 6) * 0.85 + fine * 0.2;
    const base = 214 - t * 120;
    const i = (y * S + x) * 3;
    buf[i] = clamp(base + 4); buf[i + 1] = clamp(base + 6); buf[i + 2] = clamp(base + 10);
  }
  writePNG(path.join(OUT, 'marble.png'), S, S, buf);
}

console.log('textures written to', OUT, fs.readdirSync(OUT).join(', '));
