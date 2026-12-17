import * as THREE from 'three';

// 房间尺寸（米）：X 宽 6.4，Z 深 6.0，高 3.0；窗户在南侧（-Z）
export const ROOM = { w: 6.4, d: 6.0, h: 3.0, wall: 0.16 };

const WIN = {
  y0: 1.02, y1: 2.30,
  w: 1.8,
  centers: [-1.65, 1.25], // 两扇窗的 x 中心
};

const box = (w, h, d, mat, x, y, z) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
};

export function createShell(mats) {
  const g = new THREE.Group();
  const { w, d, h, wall } = ROOM;

  // ── 地面 ──
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mats.floor);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  mats.floor.map.repeat.set(w / 1.5, d / 1.5);
  g.add(floor);

  // ── 天花 ──
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mats.ceiling);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.y = h;
  ceil.receiveShadow = true;
  g.add(ceil);

  // ── 南墙（窗户）──
  const zS = -d / 2;
  const winW = WIN.w, winH = WIN.y1 - WIN.y0;
  const cL = WIN.centers[0], cR = WIN.centers[1];
  const gapL = cL - winW / 2, gapR = cL + winW / 2;
  const gapR2 = cR - winW / 2, gapR3 = cR + winW / 2;

  g.add(box(w, WIN.y0, wall, mats.wallTile, 0, WIN.y0 / 2, zS));               // 窗下矮墙
  g.add(box(w, h - WIN.y1, wall, mats.wall, 0, (h + WIN.y1) / 2, zS));         // 窗上
  g.add(box(gapR2 - gapR, winH, wall, mats.wall, (gapR + gapR2) / 2, (WIN.y0 + WIN.y1) / 2, zS)); // 两窗之间
  g.add(box(gapL - (-w / 2), winH, wall, mats.wall, (-w / 2 + gapL) / 2, (WIN.y0 + WIN.y1) / 2, zS)); // 左垛
  g.add(box(w / 2 - gapR3, winH, wall, mats.wall, (gapR3 + w / 2) / 2, (WIN.y0 + WIN.y1) / 2, zS));   // 右垛

  // 窗台石
  for (const c of WIN.centers) {
    g.add(box(winW + 0.12, 0.05, 0.26, mats.marble, c, WIN.y0 + 0.01, zS + 0.06));
  }

  // ── 北墙（留门洞，走廊能看见纵深）──
  const zN = d / 2;
  const dx0 = -1.05, dx1 = -0.15, dh = 2.12;
  g.add(box(dx0 + w / 2, h, wall, mats.wall, (-w / 2 + dx0) / 2, h / 2, zN + wall / 2));
  g.add(box(w / 2 - dx1, h, wall, mats.wall, (dx1 + w / 2) / 2, h / 2, zN + wall / 2));
  g.add(box(dx1 - dx0, h - dh, wall, mats.wall, (dx0 + dx1) / 2, (h + dh) / 2, zN + wall / 2));

  // 门套 + 背后的走廊（一点纵深）
  const jamb = mats.woodDark;
  g.add(box(0.08, dh + 0.08, wall + 0.05, jamb, dx0 - 0.04, (dh + 0.08) / 2, zN));
  g.add(box(0.08, dh + 0.08, wall + 0.05, jamb, dx1 + 0.04, (dh + 0.08) / 2, zN));
  g.add(box(dx1 - dx0 + 0.16, 0.08, wall + 0.05, jamb, (dx0 + dx1) / 2, dh + 0.04, zN));
  const corridor = new THREE.Mesh(
    new THREE.BoxGeometry(dx1 - dx0, dh, 1.6),
    new THREE.MeshStandardMaterial({ color: 0x14130f, roughness: 1, side: THREE.BackSide })
  );
  corridor.position.set((dx0 + dx1) / 2, dh / 2, zN + 0.8);
  g.add(corridor);

  // ── 东西墙 ──
  const wallL = box(wall, h, d, mats.wall, -w / 2, h / 2, 0);
  const wallR = box(wall, h, d, mats.wall, w / 2, h / 2, 0);
  g.add(wallL, wallR);

  // ── 踢脚线 ──
  const skirtMat = new THREE.MeshStandardMaterial({ color: 0x2b2a28, roughness: 0.7 });
  const skirtH = 0.1;
  g.add(box(w, skirtH, 0.03, skirtMat, 0, skirtH / 2, zN - wall / 2 - 0.016));
  g.add(box(w, skirtH, 0.03, skirtMat, 0, skirtH / 2, zS + wall / 2 + 0.016));
  g.add(box(0.03, skirtH, d, skirtMat, -w / 2 + wall / 2 + 0.016, skirtH / 2, 0));
  g.add(box(0.03, skirtH, d, skirtMat, w / 2 - wall / 2 - 0.016, skirtH / 2, 0));

  // ── 窗：铝框 + 中挺 + 玻璃 + 防盗网 ──
  const windows = [];
  for (const c of WIN.centers) {
    const wg = new THREE.Group();
    wg.position.set(c, (WIN.y0 + WIN.y1) / 2, zS + wall / 2);

    const fw = 0.06;
    const frameMat = mats.metal;
    const addBar = (bw, bh, bd, x, y) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), frameMat);
      m.position.set(x, y, 0);
      m.castShadow = true;
      m.receiveShadow = true;
      wg.add(m);
    };
    addBar(winW, fw, 0.08, 0, winH / 2 - fw / 2);
    addBar(winW, fw, 0.08, 0, -winH / 2 + fw / 2);
    addBar(fw, winH, 0.08, -winW / 2 + fw / 2, 0);
    addBar(fw, winH, 0.08, winW / 2 - fw / 2, 0);
    addBar(0.045, winH, 0.06, 0.0, 0);      // 中挺

    // 玻璃（不投影，否则室内会全黑）
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(winW - 0.1, winH - 0.1), mats.glass);
    glass.receiveShadow = true;
    glass.castShadow = false;
    wg.add(glass);

    // 防盗网：细圆钢横竖条
    const barMat = mats.darkMetal;
    const barGeo = new THREE.CylinderGeometry(0.011, 0.011, winW - 0.06, 6);
    barGeo.rotateZ(Math.PI / 2);
    for (let i = 0; i < 8; i++) {
      const y = -winH / 2 + 0.1 + (i * (winH - 0.2)) / 7;
      const m = new THREE.Mesh(barGeo, barMat);
      m.position.set(0, y, 0.07);
      m.castShadow = true;
      wg.add(m);
    }
    const vGeo = new THREE.CylinderGeometry(0.011, 0.011, winH - 0.04, 6);
    for (let i = 0; i < 3; i++) {
      const x = -winW / 2 + 0.12 + (i * (winW - 0.24)) / 2;
      const m = new THREE.Mesh(vGeo, barMat);
      m.position.set(x, 0, 0.07);
      m.castShadow = true;
      wg.add(m);
    }

    g.add(wg);
    windows.push({
      x: c,
      y: (WIN.y0 + WIN.y1) / 2,
      z: zS,
      w: winW,
      h: winH,
      group: wg,
      glass,
    });
  }

  return {
    group: g,
    floor,
    ceiling: ceil,
    windows,
    door: { x: (dx0 + dx1) / 2, y: dh / 2, z: zN, w: dx1 - dx0, h: dh },
  };
}
