import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';

RectAreaLightUniformsLib.init();

// 光束：从窗口射进来的一条体积光（假的，但便宜）
const shaftVert = /* glsl */`
  varying vec2 vUv;
  varying vec3 vLocal;
  void main() {
    vUv = uv;
    vLocal = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const shaftFrag = /* glsl */`
  precision highp float;
  varying vec2 vUv;
  varying vec3 vLocal;
  uniform vec3 uColor;
  uniform float uOpacity, uTime;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }

  void main() {
    // 沿光柱方向的衰减
    float along = clamp(vUv.y, 0.0, 1.0);
    float fade = smoothstep(0.0, 0.25, along) * smoothstep(1.0, 0.55, along);
    // 横向边缘柔化
    float edge = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
    // 一点点空气中的浮尘扰动
    float n = noise(vec2(vUv.x * 6.0, vUv.y * 3.0 - uTime * 0.06));
    float a = uOpacity * fade * edge * (0.55 + 0.65 * n);
    gl_FragColor = vec4(uColor * a, a);
  }
`;

function createShaft(color) {
  const geo = new THREE.PlaneGeometry(1, 1, 1, 1);
  const mat = new THREE.ShaderMaterial({
    vertexShader: shaftVert,
    fragmentShader: shaftFrag,
    uniforms: {
      uColor: { value: color.clone() },
      uOpacity: { value: 0 },
      uTime: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return { mesh, mat };
}

export function createLights(scene, shell, candleWorld = []) {
  const group = new THREE.Group();

  // ── 太阳：从窗外斜射进来，投影落在砖地上 ──
  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -7; sc.right = 7; sc.top = 7; sc.bottom = -7; sc.near = 0.5; sc.far = 40;
  sc.updateProjectionMatrix();
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 2;
  scene.add(sun);
  scene.add(sun.target);

  // ── 天空填充：半球光，颜色跟着窗外天色 ──
  const hemi = new THREE.HemisphereLight(0xbfd0e0, 0x4a443c, 0.6);
  scene.add(hemi);

  // ── 窗口面光源：柔和地把天光灌进来 ──
  const winRects = shell.windows.map((w) => {
    const rl = new THREE.RectAreaLight(0xbdd2e6, 1, w.w, w.h);
    rl.position.set(w.x, w.y, w.z + 0.12);
    rl.lookAt(w.x, w.y, w.z + 4);
    scene.add(rl);
    return rl;
  });

  // ── 室内：荧光灯管 ──
  const tubeMat = new THREE.MeshBasicMaterial({ color: 0xfff3df });
  const tube = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.055, 0.11), tubeMat);
  tube.position.set(0.55, 2.92, 1.45);
  scene.add(tube);
  const tubeLight = new THREE.RectAreaLight(0xfff0d8, 0, 1.15, 0.4);
  tubeLight.position.set(0.55, 2.86, 1.45);
  tubeLight.lookAt(0.55, 0, 1.45);
  scene.add(tubeLight);

  // ── 神台烛光 ──
  const candles = [];
  for (const p of candleWorld.length ? candleWorld : [new THREE.Vector3(3.0, 1.45, 2.3), new THREE.Vector3(3.0, 1.45, 2.9)]) {
    const pl = new THREE.PointLight(0xffa24a, 0.35, 3.2, 2);
    pl.position.copy(p);
    candles.push(pl);
    scene.add(pl);
  }

  // ── 闪电（暴雨时）──
  const flashLight = new THREE.PointLight(0xcfe0ff, 0, 30, 1.2);
  flashLight.position.set(0, 5, -8);
  scene.add(flashLight);

  // ── 体积光柱 ×2 ──
  const shafts = shell.windows.map((w) => {
    const s = createShaft(new THREE.Color('#ffd9a8'));
    s.mesh.position.set(w.x, w.y, w.z);
    s.mesh.scale.set(w.w * 0.94, w.h * 0.94, 1);
    scene.add(s.mesh);
    return { ...s, win: w };
  });

  let flashTimer = 2 + Math.random() * 4;
  let flash = 0;

  const tmp = new THREE.Vector3();
  const down = new THREE.Vector3();

  return {
    group,
    sun, hemi, tubeLight, tubeMat, winRects, candles, flashLight, shafts,
    update(d, time, dt) {
      // 太阳：沿 -dir 方向照进窗户
      const dir = d.dir;
      sun.position.copy(dir).multiplyScalar(11).add(new THREE.Vector3(0, 0, -1.2));
      sun.target.position.set(0, 0.9, 0.6);
      sun.target.updateMatrixWorld();
      sun.color.copy(d.sunColor);
      sun.intensity = d.sunIntensity * 0.38;
      sun.castShadow = d.sunIntensity > 0.25;

      hemi.color.copy(d.sky);
      hemi.groundColor.setHex(0xc0a98f);
      hemi.intensity = 0.30 + 0.85 * d.day + 0.05 * d.night;

      // 窗口面光源：白天是天空，夜里只剩一点街灯月色
      for (const rl of winRects) {
        rl.color.copy(d.night > 0.5 ? new THREE.Color('#8ea2c4') : d.sky);
        rl.intensity = 1.05 * d.skyLight * (1 - 0.25 * d.rain) * (1 - 0.82 * d.night) + 0.16 * d.night;
      }

      // 室内灯：天色暗下来才开
      const lampOn = THREE.MathUtils.clamp((0.30 - d.el) * 7, 0, 1);
      tubeLight.intensity = lampOn * lampOn * 3.0;
      tubeMat.color.setRGB(1, 0.95 - 0.03 * lampOn, 0.87);
      tubeMat.color.multiplyScalar(0.25 + 0.95 * lampOn);

      // 烛光抖动
      candles.forEach((c, i) => {
        const f = 0.8 + 0.2 * Math.sin(time * (7 + i * 0.7) + i * 2.1) + 0.1 * Math.sin(time * 23 + i);
        c.intensity = (0.22 + 0.55 * d.night) * f;
      });

      // 闪电
      if (d.rain > 0.55) {
        flashTimer -= dt;
        if (flashTimer <= 0) {
          flash = 1;
          flashTimer = 2.5 + Math.random() * 6;
        }
      }
      flash = Math.max(0, flash - dt * 3.2);
      const flick = flash > 0 ? Math.pow(flash, 2) * (0.6 + 0.4 * Math.sin(time * 60)) : 0;
      flashLight.intensity = flick * 22;
      if (flick > 0.01) hemi.intensity += flick * 1.6;

      // 光柱：只有太阳低、且从窗口方向射进来时才明显
      const facing = THREE.MathUtils.clamp(-dir.z, 0, 1);   // 太阳在窗外那侧
      const lowSun = THREE.MathUtils.clamp(1.15 - d.el * 1.1, 0, 1);
      for (const s of shafts) {
        s.mat.uniforms.uOpacity.value = 0.32 * facing * lowSun * (1 - d.cloud * 0.85) * (d.sunIntensity / 3.4);
        s.mat.uniforms.uTime.value = time;
        s.mat.uniforms.uColor.value.copy(d.sunColor);

        // 把光柱从窗口沿 -dir 拉出去
        tmp.copy(dir).multiplyScalar(-1);
        const center = new THREE.Vector3(s.win.x, s.win.y, s.win.z).add(tmp.clone().multiplyScalar(0.9));
        s.mesh.position.copy(center);
        s.mesh.lookAt(s.win.x + tmp.x, s.win.y + tmp.y, s.win.z + tmp.z);
        s.mesh.rotateZ(0);
        const len = 1.9;
        s.mesh.scale.set(s.win.w * 0.95, len, 1);
        s.mesh.visible = s.mat.uniforms.uOpacity.value > 0.004;
      }
    },
  };
}
