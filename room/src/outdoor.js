import * as THREE from 'three';

// ────────────────────────────────────────────────
// 窗外：握手楼、天空、路灯、树、雨
// ────────────────────────────────────────────────

const skyVert = /* glsl */`
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const skyFrag = /* glsl */`
  precision highp float;
  varying vec3 vDir;
  uniform vec3 uZenith, uHorizon, uSunDir, uSunColor, uGlowColor;
  uniform float uNight, uGolden, uCloud, uTime;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  void main() {
    vec3 d = normalize(vDir);
    float h = clamp(d.y, -0.2, 1.0);
    float t = pow(clamp(h * 0.5 + 0.5, 0.0, 1.0), 0.8);
    vec3 col = mix(uHorizon, uZenith, smoothstep(0.05, 0.6, t));
    col = mix(col, uHorizon * 0.5, smoothstep(0.42, 0.0, t));

    // 太阳
    float sd = max(dot(d, normalize(uSunDir)), 0.0);
    float disc = smoothstep(0.9995, 0.99975, sd);
    float glow = pow(sd, 150.0) * 0.5 + pow(sd, 8.0) * 0.12;
    col += uSunColor * (disc * 4.0 + glow) * (1.0 - uNight) * (1.0 - uCloud * 0.8);

    // 云：低对比的脏色块
    if (uCloud > 0.01) {
      float n = hash(floor(d * 60.0)) * 0.5 + hash(floor(d * 210.0)) * 0.5;
      float band = smoothstep(0.0, 0.22, d.y) * smoothstep(1.0, 0.35, d.y);
      col = mix(col, vec3(0.42, 0.44, 0.47) * (0.45 + 0.55 * (1.0 - uNight)), uCloud * band * (0.55 + 0.45 * n));
    }

    // 星星
    if (uNight > 0.05 && d.y > 0.02) {
      vec3 g = floor(d * 300.0);
      float r = hash(g);
      float star = smoothstep(0.9968, 1.0, r) * smoothstep(0.0, 0.3, d.y);
      col += vec3(0.8, 0.86, 1.0) * star * uNight * (1.0 - uCloud) * 1.6;
    }

    // 城市低空辉光
    col += uGlowColor * pow(1.0 - abs(d.y), 12.0) * uNight * 0.55;

    gl_FragColor = vec4(col, 1.0);
  }
`;

function createSky() {
  const mat = new THREE.ShaderMaterial({
    vertexShader: skyVert,
    fragmentShader: skyFrag,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uZenith: { value: new THREE.Color('#3f74b0') },
      uHorizon: { value: new THREE.Color('#cbdce8') },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) },
      uSunColor: { value: new THREE.Color('#fff2dc') },
      uGlowColor: { value: new THREE.Color('#7a5a3a') },
      uNight: { value: 0 },
      uGolden: { value: 0 },
      uCloud: { value: 0 },
      uTime: { value: 0 },
    },
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(90, 40, 24), mat);
  mesh.frustumCulled = false;
  return { mesh, mat };
}

function createBuilding(mats, opts) {
  const { x, z, w, h, d, color, rot = 0 } = opts;
  const g = new THREE.Group();
  const wall = new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0 });
  g.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wall));

  // 窗洞：贴一排小窗
  const winMat = new THREE.MeshStandardMaterial({
    color: 0x1a1c1f, roughness: 0.35, metalness: 0.1,
    emissive: new THREE.Color(0xffca7a), emissiveIntensity: 0,
  });
  const cols = Math.max(3, Math.floor(w / 1.5));
  const rows = Math.max(3, Math.floor(h / 1.9));
  const ww = w / cols * 0.52, wh = h / rows * 0.42;
  const geo = new THREE.BoxGeometry(ww, wh, 0.08);
  const wins = new THREE.InstancedMesh(geo, winMat, cols * rows);
  const m4 = new THREE.Matrix4();
  let i = 0;
  const litFlags = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const px = -w / 2 + (c + 0.5) * (w / cols);
      const py = -h / 2 + (r + 0.6) * (h / rows);
      m4.makeTranslation(px, py, d / 2 + 0.05);
      wins.setMatrixAt(i++, m4);
      litFlags.push(Math.random());
    }
  }
  wins.instanceMatrix.needsUpdate = true;
  g.add(wins);

  // 空调外机、防盗网之类的碎块
  const junkMat = new THREE.MeshStandardMaterial({ color: 0x9a9a96, roughness: 0.8 });
  for (let k = 0; k < 10; k++) {
    const bx = (Math.random() - 0.5) * (w - 1);
    const by = (Math.random() - 0.5) * (h - 2);
    const bxm = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.5, 0.35), junkMat);
    bxm.position.set(bx, by, d / 2 + 0.2);
    g.add(bxm);
  }

  g.position.set(x, h / 2 - 0.2, z);
  g.rotation.y = rot;
  return { group: g, winMat, litFlags };
}

function createTree() {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3a2a, roughness: 1 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2c4a25, roughness: 0.95, flatShading: true });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 3.2, 7), trunkMat);
  trunk.position.y = 1.6;
  g.add(trunk);
  for (let i = 0; i < 5; i++) {
    const r = 0.9 + Math.random() * 0.7;
    const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), leafMat);
    blob.position.set((Math.random() - 0.5) * 1.8, 2.6 + Math.random() * 1.4, (Math.random() - 0.5) * 1.8);
    blob.scale.y = 0.8;
    g.add(blob);
  }
  return g;
}

export function createOutdoor(mats) {
  const g = new THREE.Group();
  const sky = createSky();
  g.add(sky.mesh);

  // 地面（院子 / 巷子）
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x4d4a44, roughness: 0.85 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.02;
  ground.receiveShadow = true;
  g.add(ground);

  // 对面握手楼：很近，抬头几乎看不到天
  const b1 = createBuilding(mats, { x: 2.5, z: -12.5, w: 15, h: 8.5, d: 5, color: 0x9c9488 });
  const b2 = createBuilding(mats, { x: -9.5, z: -5.5, w: 8, h: 9, d: 4, color: 0x8d8b83, rot: 0.22 });
  const b3 = createBuilding(mats, { x: 10.5, z: -6.0, w: 9, h: 11, d: 4, color: 0xa39a8c, rot: -0.16 });
  g.add(b1.group, b2.group, b3.group);

  // 巷道里的一盏路灯
  const lampGroup = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x4a4a48, roughness: 0.7, metalness: 0.4 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 4.6, 8), poleMat);
  pole.position.y = 2.3;
  lampGroup.add(pole);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 0.06), poleMat);
  arm.position.set(0.3, 4.55, 0);
  lampGroup.add(arm);
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xffc070 })
  );
  bulb.position.set(0.62, 4.5, 0);
  lampGroup.add(bulb);
  lampGroup.position.set(-3.6, 0, -5.4);
  g.add(lampGroup);

  // 树
  const t1 = createTree();
  t1.position.set(3.6, 0, -6.6);
  t1.scale.setScalar(1.15);
  g.add(t1);
  const t2 = createTree();
  t2.position.set(-4.6, 0, -8.2);
  t2.scale.setScalar(0.9);
  g.add(t2);

  // ── 雨：窗外的一层竖线 ──
  const RAIN_N = 900;
  const rainGeo = new THREE.BufferGeometry();
  const pos = new Float32Array(RAIN_N * 6);
  const vel = new Float32Array(RAIN_N);
  const area = { x: 16, y: 11, z: 9, z0: -13, z1: -3.4 };
  for (let i = 0; i < RAIN_N; i++) {
    const x = (Math.random() - 0.5) * area.x;
    const y = Math.random() * area.y;
    const z = area.z0 + Math.random() * (area.z1 - area.z0);
    pos[i * 6 + 0] = x;
    pos[i * 6 + 1] = y;
    pos[i * 6 + 2] = z;
    pos[i * 6 + 3] = x + 0.02;
    pos[i * 6 + 4] = y - 0.5;
    pos[i * 6 + 5] = z;
    vel[i] = 8 + Math.random() * 9;
  }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const rainMat = new THREE.LineBasicMaterial({ color: 0xaebfd0, transparent: true, opacity: 0.0 });
  const rain = new THREE.LineSegments(rainGeo, rainMat);
  rain.frustumCulled = false;
  g.add(rain);

  // 天空的太阳位置交给 update
  const sunDir = new THREE.Vector3();

  return {
    group: g,
    sky,
    lampBulb: bulb,
    buildings: [b1, b2, b3],
    update(d, time) {
      sunDir.copy(d.dir);
      const u = sky.mat.uniforms;
      u.uZenith.value.copy(d.sky);
      u.uHorizon.value.copy(d.skyHorizon);
      u.uSunDir.value.copy(sunDir);
      u.uSunColor.value.copy(d.sunColor);
      u.uNight.value = d.night;
      u.uGolden.value = d.golden;
      u.uCloud.value = d.cloud;
      u.uTime.value = time;

      // 对面楼的窗：夜里陆续亮/灭
      for (const b of this.buildings) {
        b.winMat.emissiveIntensity = d.night * 0.9 + d.cloud * 0.05;
      }
      // 路灯：晚上亮
      bulb.material.color.setRGB(1, 0.72 + 0.1 * Math.sin(time * 3.1), 0.42);
      bulb.visible = d.night > 0.05;

      // 雨
      rainMat.opacity = 0.06 + 0.5 * d.rain;
      if (d.rain > 0.01) {
        const p = rainGeo.attributes.position;
        const a = p.array;
        for (let i = 0; i < RAIN_N; i++) {
          const dy = vel[i] * 0.016 * (0.6 + d.rain);
          a[i * 6 + 1] -= dy;
          a[i * 6 + 4] -= dy;
          if (a[i * 6 + 4] < -0.2) {
            const x = (Math.random() - 0.5) * area.x;
            const z = area.z0 + Math.random() * (area.z1 - area.z0);
            a[i * 6 + 0] = x; a[i * 6 + 1] = area.y * 0.9; a[i * 6 + 2] = z;
            a[i * 6 + 3] = x + 0.02; a[i * 6 + 4] = area.y * 0.9 - 0.5; a[i * 6 + 5] = z;
          }
        }
        p.needsUpdate = true;
      }
      groundMat.roughness = 0.85 - 0.5 * d.wet;
      groundMat.color.setHex(0x4d4a44).multiplyScalar(1 - 0.25 * d.wet);
    },
  };
}
