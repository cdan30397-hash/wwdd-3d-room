import * as THREE from 'three';

// ── 全部贴图都在 canvas 上画出来，不依赖外部资源 ──
function canvas(size = 512) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return c;
}

function finish(c, repeat = 1, srgb = true) {
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = 8;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function noise(ctx, size, amount, alpha) {
  const img = ctx.getImageData(0, 0, size, size);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * amount;
    d[i] += n;
    d[i + 1] += n;
    d[i + 2] += n;
    if (alpha !== undefined) d[i + 3] = alpha;
  }
  ctx.putImageData(img, 0, 0);
}

// 米白地砖：4×4 块，缝是灰的，每块颜色略有差异
export function tileTexture() {
  const S = 1024, n = 4, step = S / n;
  const c = canvas(S);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#b9b3a6';
  ctx.fillRect(0, 0, S, S);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const v = 232 + (Math.random() - 0.5) * 14;
      ctx.fillStyle = `rgb(${v},${v - 4},${v - 12})`;
      ctx.fillRect(x * step + 3, y * step + 3, step - 6, step - 6);
      // 砖面的一点斑驳
      for (let k = 0; k < 26; k++) {
        ctx.fillStyle = `rgba(120,112,100,${0.02 + Math.random() * 0.03})`;
        const r = 6 + Math.random() * 26;
        ctx.beginPath();
        ctx.arc(x * step + Math.random() * step, y * step + Math.random() * step, r, 0, 6.283);
        ctx.fill();
      }
    }
  }
  noise(ctx, S, 8);
  return finish(c, 4);
}

// 木纹：柚木偏橙 / 酸枝偏红
export function woodTexture(base = '#a8703a', dark = '#6e4220', contrast = 1) {
  const S = 512;
  const c = canvas(S);
  const ctx = c.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 220; i++) {
    const y = Math.random() * S;
    const h = 0.6 + Math.random() * 2.4;
    ctx.strokeStyle = i % 3 === 0 ? dark : `rgba(80,46,20,${0.12 + Math.random() * 0.22})`;
    ctx.globalAlpha = 0.25 + Math.random() * 0.5 * contrast;
    ctx.lineWidth = h;
    ctx.beginPath();
    for (let x = 0; x <= S; x += 16) {
      const yy = y + Math.sin((x / S) * 6.283 * (1 + (i % 5)) + i) * (2 + (i % 7));
      if (x === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  noise(ctx, S, 10);
  return finish(c, 1);
}

// 白墙：发黄、有水渍和裂纹
export function plasterTexture(tint = '#e9e6dc') {
  const S = 512;
  const c = canvas(S);
  const ctx = c.getContext('2d');
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 60; i++) {
    const x = Math.random() * S, y = Math.random() * S;
    const r = 20 + Math.random() * 110;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const a = 0.02 + Math.random() * 0.05;
    g.addColorStop(0, `rgba(150,138,112,${a})`);
    g.addColorStop(1, 'rgba(150,138,112,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // 几条细裂纹
  for (let i = 0; i < 6; i++) {
    ctx.strokeStyle = 'rgba(120,112,96,0.12)';
    ctx.lineWidth = 0.8 + Math.random();
    ctx.beginPath();
    let x = Math.random() * S, y = Math.random() * S;
    ctx.moveTo(x, y);
    for (let k = 0; k < 12; k++) {
      x += (Math.random() - 0.5) * 46;
      y += (Math.random() - 0.5) * 46;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  noise(ctx, S, 6);
  return finish(c, 2);
}

// 半墙瓷砖：白瓷砖，缝是深灰
export function wallTileTexture() {
  const S = 512, n = 5, step = S / n;
  const c = canvas(S);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#8d8a84';
  ctx.fillRect(0, 0, S, S);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const v = 238 + (Math.random() - 0.5) * 8;
      ctx.fillStyle = `rgb(${v},${v},${v - 4})`;
      ctx.fillRect(x * step + 2, y * step + 2, step - 4, step - 4);
      const g = ctx.createLinearGradient(x * step, y * step, x * step + step, y * step + step);
      g.addColorStop(0, 'rgba(255,255,255,0.5)');
      g.addColorStop(1, 'rgba(190,190,190,0.25)');
      ctx.fillStyle = g;
      ctx.fillRect(x * step + 2, y * step + 2, step - 4, step - 4);
    }
  }
  noise(ctx, S, 5);
  return finish(c, 3);
}

// 大理石桌面
export function marbleTexture() {
  const S = 512;
  const c = canvas(S);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#d8d5cf';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 26; i++) {
    ctx.strokeStyle = `rgba(${60 + Math.random() * 40},${60 + Math.random() * 40},${70 + Math.random() * 40},${0.12 + Math.random() * 0.3})`;
    ctx.lineWidth = 0.5 + Math.random() * 2.6;
    ctx.beginPath();
    let x = -20, y = Math.random() * S;
    ctx.moveTo(x, y);
    while (x < S + 20) {
      x += 12 + Math.random() * 30;
      y += (Math.random() - 0.45) * 26;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  noise(ctx, S, 12);
  return finish(c, 1);
}

// 窗外的夜色/白天天空，作为玻璃反射用的小贴图
export function softGradient(a = '#0a0f1a', b = '#2b3a52') {
  const S = 128;
  const c = canvas(S);
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, S);
  g.addColorStop(0, a);
  g.addColorStop(0.62, b);
  g.addColorStop(1, '#0a0d12');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  return finish(c, 1);
}

export function makeMaterials() {
  const wood = woodTexture('#a06a34', '#6b3f1c');
  const woodDark = woodTexture('#7a3a22', '#4a1f10');
  const plaster = plasterTexture();
  const wallTile = wallTileTexture();
  const tile = tileTexture();
  const marble = marbleTexture();

  return {
    floor: new THREE.MeshStandardMaterial({ map: tile, roughness: 0.36, metalness: 0.02, color: 0xffffff }),
    wall: new THREE.MeshStandardMaterial({ map: plaster, roughness: 0.94, metalness: 0 }),
    wallTile: new THREE.MeshStandardMaterial({ map: wallTile, color: 0xd9d3c7, roughness: 0.34, metalness: 0.02 }),
    ceiling: new THREE.MeshStandardMaterial({ map: plaster, roughness: 0.97, color: 0xf2efe6 }),
    wood: new THREE.MeshStandardMaterial({ map: wood, roughness: 0.52, metalness: 0 }),
    woodDark: new THREE.MeshStandardMaterial({ map: woodDark, roughness: 0.44, metalness: 0.02 }),
    marble: new THREE.MeshStandardMaterial({ map: marble, roughness: 0.18, metalness: 0.05 }),
    metal: new THREE.MeshStandardMaterial({ color: 0xb9bcc0, roughness: 0.42, metalness: 0.85 }),
    darkMetal: new THREE.MeshStandardMaterial({ color: 0x4a4a4c, roughness: 0.6, metalness: 0.6 }),
    ceramic: new THREE.MeshStandardMaterial({ color: 0xf3f1ea, roughness: 0.22, metalness: 0 }),
    red: new THREE.MeshStandardMaterial({ color: 0x7a1a14, roughness: 0.55 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xb8923c, roughness: 0.35, metalness: 0.8 }),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0xdfe9ef, roughness: 0.06, metalness: 0, transmission: 0.92,
      thickness: 0.02, ior: 1.5, transparent: true, opacity: 0.42, side: THREE.DoubleSide,
    }),
  };
}
