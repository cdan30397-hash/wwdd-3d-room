import * as THREE from 'three';
import { heightAt, TERRAIN } from './terrain.js';
import { smoothstep } from './noise.js';

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function slopeAt(x, z) {
  const e = 0.6;
  const h = heightAt(x, z);
  const hx = heightAt(x + e, z);
  const hz = heightAt(x, z + e);
  return Math.max(Math.abs(hx - h) / e, Math.abs(hz - h) / e);
}

export function createVegetation() {
  const rand = rng(2026);
  const S = TERRAIN.size;
  const half = S / 2 - 2.5;

  const trees = [];
  const rocks = [];

  let guard = 0;
  while (trees.length < 190 && guard++ < 8000) {
    const x = (rand() * 2 - 1) * half;
    const z = (rand() * 2 - 1) * half;
    const y = heightAt(x, z);
    if (y < TERRAIN.waterY + 0.7) continue;
    if (slopeAt(x, z) > 1.35) continue;
    // 高处少树，湖边多树
    if (y > 9.5 && rand() > 0.25) continue;
    const conifer = y > 4.5 ? rand() < 0.85 : rand() < 0.35;
    trees.push({
      x, y, z,
      conifer,
      s: 0.7 + rand() * 0.75,
      rot: rand() * Math.PI * 2,
      tint: 0.86 + rand() * 0.28,
      phase: rand() * 6.28,
    });
  }

  guard = 0;
  while (rocks.length < 240 && guard++ < 8000) {
    const x = (rand() * 2 - 1) * half;
    const z = (rand() * 2 - 1) * half;
    const y = heightAt(x, z);
    if (y < TERRAIN.waterY - 0.2) continue;
    rocks.push({
      x, y, z,
      s: 0.18 + Math.pow(rand(), 2.2) * 1.5,
      rot: rand() * 6.28,
      tint: 0.85 + rand() * 0.3,
    });
  }

  const trunkGeo = new THREE.CylinderGeometry(0.052, 0.085, 1, 5);
  trunkGeo.translate(0, 0.5, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#5a4433', roughness: 0.95, metalness: 0 });

  const coneGeo = new THREE.ConeGeometry(0.52, 1, 7);
  coneGeo.translate(0, 0.5, 0);
  const coneMat = new THREE.MeshStandardMaterial({ color: '#2f5a33', roughness: 0.9, metalness: 0 });

  const blobGeo = new THREE.IcosahedronGeometry(0.6, 0);
  blobGeo.translate(0, 0.62, 0);
  const blobMat = new THREE.MeshStandardMaterial({ color: '#4d7f36', roughness: 0.92, metalness: 0 });

  const rockGeo = new THREE.DodecahedronGeometry(0.5, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: '#8d8579', roughness: 1, metalness: 0, flatShading: true });

  const mk = (geo, mat, n) => {
    const m = new THREE.InstancedMesh(geo, mat, n);
    m.castShadow = true;
    m.receiveShadow = true;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    return m;
  };

  const conifers = trees.filter((t) => t.conifer);
  const broadleaf = trees.filter((t) => !t.conifer);

  const trunks = mk(trunkGeo, trunkMat, trees.length);
  const cones = mk(coneGeo, coneMat, conifers.length);
  const blobs = mk(blobGeo, blobMat, broadleaf.length);
  const stones = mk(rockGeo, rockMat, rocks.length);

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  const col = new THREE.Color();

  // 树干位置与各树叶的基础高度（相对树干）
  trees.forEach((t, i) => {
    const h = t.conifer ? 3.1 * t.s : 2.2 * t.s;
    t.trunkH = h;
    euler.set(0, t.rot, 0);
    q.setFromEuler(euler);
    pos.set(t.x, t.y, t.z);
    scl.set(t.s, h, t.s);
    m4.compose(pos, q, scl);
    trunks.setMatrixAt(i, m4);
    col.setScalar(t.tint);
    trunks.setColorAt(i, col);
  });

  conifers.forEach((t, i) => {
    euler.set(0, t.rot, 0);
    q.setFromEuler(euler);
    pos.set(t.x, t.y + t.trunkH * 0.18, t.z);
    scl.set(t.s * 1.05, t.trunkH * 1.05, t.s * 1.05);
    m4.compose(pos, q, scl);
    cones.setMatrixAt(i, m4);
    col.setScalar(t.tint);
    cones.setColorAt(i, col);
  });

  let lastWinter = -1;
  function updateBroadleaf(winter, leafColor) {
    // 冬天落叶：缩到极小而不是隐藏，避免阴影/图元跳变
    const k = 1 - winter * 0.94;
    if (Math.abs(winter - lastWinter) < 0.004) return;
    lastWinter = winter;
    broadleaf.forEach((t, i) => {
      euler.set(0, t.rot, 0);
      q.setFromEuler(euler);
      pos.set(t.x, t.y + t.trunkH * 0.42, t.z);
      const s = t.s * (0.9 + 0.15 * Math.sin(t.phase)) * k;
      scl.set(s * 1.5, s * 1.7, s * 1.5);
      m4.compose(pos, q, scl);
      blobs.setMatrixAt(i, m4);
    });
    blobs.instanceMatrix.needsUpdate = true;
  }

  rocks.forEach((r, i) => {
    euler.set(r.rot * 0.4, r.rot, r.rot * 0.7);
    q.setFromEuler(euler);
    pos.set(r.x, r.y + r.s * 0.18, r.z);
    scl.set(r.s, r.s * 0.8, r.s);
    m4.compose(pos, q, scl);
    stones.setMatrixAt(i, m4);
    col.setScalar(r.tint);
    stones.setColorAt(i, col);
  });

  const group = new THREE.Group();
  group.add(trunks, cones, blobs, stones);

  return {
    group,
    update(d) {
      const winter = d.weights[3];
      const autumn = d.weights[2];
      const spring = d.weights[0];

      // 叶色：整体跟着季节走，秋季额外偏红
      // 针叶树常绿，只随季节轻微偏移；阔叶树吃满季节色
      const coniferBase = new THREE.Color('#2c5133');
      coneMat.color.copy(coniferBase).lerp(d.look.leaf, 0.22 + 0.18 * autumn);
      blobMat.color.copy(d.look.leaf).lerp(d.look.accent, 0.18 + 0.34 * autumn);
      blobMat.color.offsetHSL(0, 0.02 * spring, 0);

      updateBroadleaf(winter, d.look.leaf);
    },
  };
}
