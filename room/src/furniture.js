import * as THREE from 'three';

const M = (geo, mat, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
};

const boxM = (w, h, d, mat, x, y, z) => M(new THREE.BoxGeometry(w, h, d), mat, x, y, z);

// ────────────────────────────────────────────────
// 博古架隔断：拱形月洞门 + 上方木格栅 + 层板
// ────────────────────────────────────────────────
function createPartition(mats, x, z0, z1, height) {
  const g = new THREE.Group();
  const depth = z1 - z0;
  const cz = (z0 + z1) / 2;
  const T = 0.14;
  const archW = 1.5, archR = archW / 2, springY = 1.45;

  // 带拱洞的板：在 XY 平面建形状，再绕 Y 转 90°
  const s = new THREE.Shape();
  s.moveTo(-depth / 2, 0);
  s.lineTo(depth / 2, 0);
  s.lineTo(depth / 2, height);
  s.lineTo(-depth / 2, height);
  s.lineTo(-depth / 2, 0);

  const hole = new THREE.Path();
  hole.moveTo(-archR, 0);
  hole.lineTo(-archR, springY);
  hole.absarc(0, springY, archR, Math.PI, 0, true);
  hole.lineTo(archR, 0);
  hole.lineTo(-archR, 0);
  s.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(s, { depth: T, bevelEnabled: false, curveSegments: 24 });
  geo.translate(0, 0, -T / 2);
  const panel = new THREE.Mesh(geo, mats.wood);
  panel.rotation.y = Math.PI / 2;
  panel.position.set(x, 0, cz);
  panel.castShadow = true;
  panel.receiveShadow = true;
  g.add(panel);

  // 拱边包一圈深色木条
  const trimMat = mats.woodDark;
  const arcGeo = new THREE.TorusGeometry(archR + 0.035, 0.032, 6, 40, Math.PI);
  const arc = new THREE.Mesh(arcGeo, trimMat);
  arc.rotation.y = Math.PI / 2;
  arc.position.set(x, springY, cz);
  arc.castShadow = true;
  g.add(arc);

  // 拱下的立柱
  for (const dz of [-archR, archR]) {
    g.add(boxM(T + 0.03, springY, 0.07, trimMat, x, springY / 2, cz + dz));
  }

  // 上方木格栅（吊顶格子）
  const slatMat = mats.wood;
  const gridW = depth * 0.92, gridD = 1.0;
  const gy = height - 0.06;
  for (let i = 0; i <= 6; i++) {
    const zz = cz - gridW / 2 + (i * gridW) / 6;
    g.add(boxM(0.035, 0.05, gridD, slatMat, x - 0.5, gy, zz));
  }
  for (let i = 0; i <= 5; i++) {
    const xx = x - 0.5 - gridD / 2 + (i * gridD) / 5;
    g.add(boxM(0.03, 0.045, gridW, slatMat, xx, gy - 0.06, cz));
  }

  // 隔断靠客厅一侧的层板
  const shelfMat = mats.wood;
  const shelfX = x + T / 2 + 0.17;
  const levels = [1.72, 2.02, 2.32];
  for (const y of levels) {
    g.add(boxM(0.34, 0.035, depth * 0.86, shelfMat, shelfX, y, cz));
  }
  // 层板上的杂物
  const jarMat = [mats.ceramic, mats.gold, mats.red, mats.darkMetal];
  levels.forEach((y, li) => {
    const n = 3 + li;
    for (let i = 0; i < n; i++) {
      const jz = cz - depth * 0.36 + (i * depth * 0.72) / Math.max(1, n - 1);
      const r = 0.05 + Math.random() * 0.035;
      const hh = 0.1 + Math.random() * 0.14;
      const jar = M(new THREE.CylinderGeometry(r, r * 0.92, hh, 12), jarMat[(i + li) % jarMat.length], shelfX, y + 0.02 + hh / 2, jz);
      g.add(jar);
    }
  });

  // 下面的矮柜
  g.add(boxM(0.42, 0.86, depth * 0.9, mats.wood, x + T / 2 + 0.2, 0.43, cz));
  g.add(boxM(0.46, 0.04, depth * 0.94, mats.woodDark, x + T / 2 + 0.2, 0.88, cz));

  return g;
}

// ────────────────────────────────────────────────
// 酸枝板条沙发：底座 + 板条座面 + 靠背 + 扶手
// ────────────────────────────────────────────────
function createSofa(mats, len = 2.05, depth = 0.62) {
  const g = new THREE.Group();
  const wood = mats.woodDark;
  const seatY = 0.4;

  // 底框
  g.add(boxM(depth, 0.07, len, wood, 0, seatY - 0.045, 0));
  for (const zz of [-len / 2 + 0.05, len / 2 - 0.05]) {
    for (const xx of [-depth / 2 + 0.05, depth / 2 - 0.05]) {
      g.add(boxM(0.07, seatY - 0.07, 0.07, wood, xx, (seatY - 0.07) / 2, zz));
    }
  }

  // 座面板条（沿长度方向）
  const n = 11;
  for (let i = 0; i < n; i++) {
    const xx = -depth / 2 + 0.09 + (i * (depth - 0.18)) / (n - 1);
    g.add(boxM(0.035, 0.022, len - 0.12, wood, xx, seatY, 0));
  }
  // 座面外框
  g.add(boxM(depth, 0.05, 0.06, wood, 0, seatY + 0.01, -len / 2 + 0.03));
  g.add(boxM(depth, 0.05, 0.06, wood, 0, seatY + 0.01, len / 2 - 0.03));

  // 靠背：竖板条 + 上横梁
  const backX = depth / 2 - 0.06;
  const backH = 0.52;
  const nb = 13;
  for (let i = 0; i < nb; i++) {
    const zz = -len / 2 + 0.08 + (i * (len - 0.16)) / (nb - 1);
    const slat = boxM(0.032, backH, 0.045, wood, backX, seatY + backH / 2 + 0.02, zz);
    slat.rotation.z = 0.06;
    g.add(slat);
  }
  g.add(boxM(0.09, 0.09, len, wood, backX, seatY + backH + 0.05, 0));
  // 靠背下横梁
  g.add(boxM(0.06, 0.06, len, wood, backX, seatY + 0.06, 0));

  // 扶手（两端）
  for (const zz of [-len / 2 + 0.04, len / 2 - 0.04]) {
    g.add(boxM(depth, 0.07, 0.08, wood, 0, seatY + 0.36, zz));
    g.add(boxM(0.07, 0.36, 0.08, wood, depth / 2 - 0.06, seatY + 0.18, zz));
    g.add(boxM(0.07, 0.36, 0.08, wood, -depth / 2 + 0.07, seatY + 0.18, zz));
  }

  return g;
}

// ────────────────────────────────────────────────
// 茶几：深木弯框 + 玻璃面 + 下层板
// ────────────────────────────────────────────────
function createCoffeeTable(mats, w = 0.95, d = 0.62, h = 0.46) {
  const g = new THREE.Group();
  const wood = mats.woodDark;
  g.add(boxM(w, 0.05, d, wood, 0, h, 0));
  const glass = new THREE.Mesh(new THREE.BoxGeometry(w - 0.08, 0.012, d - 0.08), mats.glass);
  glass.position.y = h + 0.035;
  g.add(glass);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      g.add(boxM(0.05, h, 0.05, wood, (sx * (w - 0.1)) / 2, h / 2, (sz * (d - 0.1)) / 2));
    }
  }
  // 下层的格栅板
  for (let i = 0; i < 7; i++) {
    const zz = -d / 2 + 0.08 + (i * (d - 0.16)) / 6;
    g.add(boxM(w - 0.14, 0.018, 0.03, wood, 0, 0.12, zz));
  }
  g.add(boxM(w - 0.1, 0.03, 0.03, wood, 0, 0.12, -d / 2 + 0.05));
  g.add(boxM(w - 0.1, 0.03, 0.03, wood, 0, 0.12, d / 2 - 0.05));
  return g;
}

// ────────────────────────────────────────────────
// 神台：红底金边 + 烛台 + 香炉
// ────────────────────────────────────────────────
function createAltar(mats) {
  const g = new THREE.Group();
  const W = 0.92, H = 1.32, D = 0.34;
  const wood = mats.woodDark;

  g.add(boxM(D, H, W, wood, 0, H / 2, 0));
  // 红底背板 + 金框
  g.add(boxM(0.03, H * 0.82, W * 0.9, mats.red, -D / 2 - 0.015, H * 0.56, 0));
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.05, H * 0.86, W * 0.94), mats.gold);
  frame.position.set(-D / 2 - 0.005, H * 0.56, 0);
  g.add(frame);
  g.add(boxM(0.055, H * 0.82, W * 0.9, mats.red, -D / 2 - 0.03, H * 0.56, 0));

  // 台面
  g.add(boxM(D + 0.1, 0.05, W + 0.06, wood, 0, H * 0.87, 0));

  // 香炉
  const censer = M(new THREE.CylinderGeometry(0.075, 0.06, 0.09, 16), mats.gold, 0, H * 0.87 + 0.07, 0);
  g.add(censer);
  for (let i = 0; i < 3; i++) {
    const inc = M(new THREE.CylinderGeometry(0.004, 0.004, 0.17, 4), mats.darkMetal, (i - 1) * 0.02, H * 0.87 + 0.2, 0);
    g.add(inc);
  }

  // 两侧烛台 + 火苗
  const flames = [];
  for (const zz of [-W * 0.32, W * 0.32]) {
    g.add(M(new THREE.CylinderGeometry(0.035, 0.05, 0.03, 12), mats.gold, 0, H * 0.9, zz));
    const candle = M(new THREE.CylinderGeometry(0.018, 0.018, 0.14, 10), mats.red, 0, H * 0.9 + 0.08, zz);
    g.add(candle);
    const flame = new THREE.Mesh(
      new THREE.SphereGeometry(0.016, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffb45a })
    );
    flame.scale.set(1, 1.9, 1);
    flame.position.set(0, H * 0.9 + 0.17, zz);
    g.add(flame);
    flames.push(flame);
  }

  // 供果盘
  g.add(M(new THREE.CylinderGeometry(0.09, 0.07, 0.03, 16), mats.ceramic, 0, H * 0.9, 0));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * 6.283;
    const fruit = M(new THREE.SphereGeometry(0.032, 10, 10), mats.red, Math.cos(a) * 0.04, H * 0.925, Math.sin(a) * 0.04);
    g.add(fruit);
  }

  return { group: g, flames, center: new THREE.Vector3(-D / 2 - 0.2, H * 0.95, 0) };
}

// ────────────────────────────────────────────────
// 吊扇 / 落地扇 / 杂物
// ────────────────────────────────────────────────
function createCeilingFan(mats) {
  const g = new THREE.Group();
  g.add(M(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 12), mats.darkMetal, 0, -0.02, 0));
  g.add(M(new THREE.CylinderGeometry(0.025, 0.025, 0.22, 8), mats.darkMetal, 0, -0.13, 0));
  const hub = new THREE.Group();
  hub.position.y = -0.26;
  hub.add(M(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 16), mats.darkMetal));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * 6.283;
    const blade = boxM(0.62, 0.012, 0.16, mats.ceramic, 0.36, 0, 0);
    blade.position.set(Math.cos(a) * 0.36, 0, Math.sin(a) * 0.36);
    blade.rotation.y = -a;
    blade.rotation.x = 0.06;
    hub.add(blade);
  }
  g.add(hub);
  return { group: g, hub };
}

function createFloorFan(mats) {
  const g = new THREE.Group();
  g.add(M(new THREE.CylinderGeometry(0.17, 0.19, 0.04, 18), mats.ceramic, 0, 0.02, 0));
  g.add(M(new THREE.CylinderGeometry(0.018, 0.018, 1.0, 8), mats.ceramic, 0, 0.52, 0));
  const head = new THREE.Group();
  head.position.y = 1.05;
  head.add(M(new THREE.CylinderGeometry(0.035, 0.035, 0.12, 10), mats.ceramic, 0, 0, -0.05));
  const cage = M(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 20, 1, true), mats.ceramic, 0, 0, 0.08);
  cage.material = mats.ceramic.clone();
  cage.material.side = THREE.DoubleSide;
  cage.material.transparent = true;
  cage.material.opacity = 0.35;
  head.add(cage);
  const blades = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const b = boxM(0.16, 0.002, 0.02, mats.ceramic, 0.0, 0, 0);
    b.position.set(Math.cos((i / 3) * 6.283) * 0.08, Math.sin((i / 3) * 6.283) * 0.08, 0.08);
    b.rotation.z = (i / 3) * 6.283;
    blades.add(b);
  }
  head.add(blades);
  g.add(head);
  return { group: g, head, blades };
}

function createProps(mats) {
  const g = new THREE.Group();
  // 矿泉水瓶
  const bottle = M(new THREE.CylinderGeometry(0.032, 0.032, 0.2, 12), mats.ceramic, 0, 0.1, 0);
  bottle.material = mats.ceramic.clone();
  bottle.material.transparent = true;
  bottle.material.opacity = 0.5;
  g.add(bottle);
  // 红色塑料袋
  const bag = M(new THREE.SphereGeometry(0.16, 12, 10), mats.red, 0, 0.13, 0);
  bag.scale.set(1, 0.85, 0.9);
  g.add(bag);
  // 矮红塑料凳
  const stool = new THREE.Group();
  stool.add(boxM(0.24, 0.03, 0.22, mats.red, 0, 0.22, 0));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      stool.add(boxM(0.03, 0.22, 0.03, mats.red, sx * 0.09, 0.11, sz * 0.08));
    }
  }
  g.add(stool);
  return g;
}

export function createFurniture(mats, shell) {
  const g = new THREE.Group();
  const { w, d } = { w: 6.4, d: 6.0 };

  // 隔断：x = -1.6，沿 Z 从 -2.4 到 0.5
  const partition = createPartition(mats, -1.6, -2.45, 0.55, 3.0);
  g.add(partition);

  // 长沙发：靠东墙，面朝 -X
  const sofa = createSofa(mats, 2.1, 0.64);
  sofa.position.set(w / 2 - 0.55, 0, -0.75);
  sofa.rotation.y = -Math.PI / 2;
  g.add(sofa);

  // 单人沙发（靠窗一侧，面朝 +Z）
  const sofa2 = createSofa(mats, 1.0, 0.62);
  sofa2.position.set(-0.35, 0, -1.35);
  sofa2.rotation.y = Math.PI;
  g.add(sofa2);

  // 茶几
  const table = createCoffeeTable(mats, 1.0, 0.62, 0.46);
  table.position.set(0.25, 0, 0.25);
  g.add(table);

  // 神台：东墙靠北，面朝 -X
  const altar = createAltar(mats);
  altar.group.position.set(w / 2 - 0.19, 0, 1.85);
  altar.group.rotation.y = -Math.PI / 2;
  g.add(altar.group);

  // 吊扇
  const fan = createCeilingFan(mats);
  fan.group.position.set(0.15, 2.98, 0.35);
  g.add(fan.group);

  // 落地扇：隔断旁
  const ffan = createFloorFan(mats);
  ffan.group.position.set(-1.15, 0, -1.55);
  ffan.group.rotation.y = -0.9;
  g.add(ffan.group);

  // 杂物
  const props = createProps(mats);
  props.position.set(1.55, 0.44, 0.55);
  g.add(props);

  // 神台上的烛光位置（世界坐标）
  altar.group.updateMatrixWorld(true);
  const candleWorld = altar.flames.map((f) => {
    const p = new THREE.Vector3();
    f.getWorldPosition(p);
    return p;
  });

  return { group: g, fan, ffan, altar, candleWorld, partition, sofa, table };
}
