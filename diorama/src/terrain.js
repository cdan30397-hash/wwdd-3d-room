import * as THREE from 'three';
import { makeNoise2D, makeFbm, clamp, smoothstep } from './noise.js';

export const TERRAIN = {
  size: 64,
  res: 200,
  baseY: -9.5,      // 底座切块的底面
  waterY: -0.55,
};

const noise = makeNoise2D(17);
const fbm1 = makeFbm(noise, 4, 2.05, 0.5);
const fbm2 = makeFbm(makeNoise2D(41), 3, 2.1, 0.5);

export function heightAt(x, z) {
  const S = TERRAIN.size;
  const nx = x / S, nz = z / S;
  const r = Math.hypot(nx, nz) * 2;

  let h = fbm1(nx * 3.1 + 5.13, nz * 3.1 - 3.77) * 7.4
        + fbm2(nx * 8.4 - 2.03, nz * 8.4 + 6.11) * 1.9
        + 4.8;

  // 边缘跌落，形成切块悬崖
  const edge = smoothstep(0.74, 1.04, r);
  h = h * (1 - edge * 0.88) - edge * 1.6;

  // 湖盆
  const bx = x + 9.5, bz = z - 4.5;
  const basin = Math.exp(-(bx * bx + bz * bz) / (2 * 11.5 * 11.5));
  h -= basin * 9.2;

  // 一座主峰，给个视觉焦点
  const px = x - 11, pz = z + 9;
  h += Math.exp(-(px * px + pz * pz) / (2 * 9.5 * 9.5)) * 7.5;

  return h;
}

// 地形材质：不动 PBR/阴影，只在与季节相关的地方做注入
function patchTerrainMaterial(mat, uniforms) {
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWPosT;
        varying vec3 vWNrmT;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vWPosT = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vWNrmT = normalize(mat3(modelMatrix) * objectNormal);`);

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWPosT;
        varying vec3 vWNrmT;
        uniform float uSnow;
        uniform float uWet;
        uniform vec3  uSnowColor;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float upN = clamp(vWNrmT.y, 0.0, 1.0);
        // 朝上的面 + 海拔越高，雪越厚
        float snowMask = smoothstep(0.42, 0.9, upN) * smoothstep(-0.8, 3.2, vWPosT.y);
        float snowAmt = clamp(uSnow * snowMask, 0.0, 1.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, uSnowColor, snowAmt);
        // 雨后地面压暗
        diffuseColor.rgb *= mix(1.0, 0.72, uWet);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, mix(0.42, 0.16, snowAmt), clamp(snowAmt + uWet * 0.8, 0.0, 1.0));`);
  };
  mat.customProgramCacheKey = () => 'terrain-seasonal';
}

export function createTerrain() {
  const S = TERRAIN.size, N = TERRAIN.res;
  const step = S / N;
  const count = (N + 1) * (N + 1);

  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const mixW = new Float32Array(count * 3); // grass / rock / sand 的基础配比
  const heights = new Float32Array(count);

  for (let iz = 0; iz <= N; iz++) {
    for (let ix = 0; ix <= N; ix++) {
      const i = iz * (N + 1) + ix;
      const x = -S / 2 + ix * step;
      const z = -S / 2 + iz * step;
      const y = heightAt(x, z);
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      heights[i] = y;
    }
  }

  const indices = [];
  for (let iz = 0; iz < N; iz++) {
    for (let ix = 0; ix < N; ix++) {
      const a = iz * (N + 1) + ix;
      const b = a + 1;
      const c = a + (N + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const nrm = geo.attributes.normal.array;

  // 按坡度与海拔分类，存配比，季节只改颜色不改几何
  for (let i = 0; i < count; i++) {
    const y = heights[i];
    const upY = Math.abs(nrm[i * 3 + 1]);
    const slope = 1 - upY;

    const rock = smoothstep(0.42, 0.86, slope);
    // 只有紧贴水面的那一圈是沙岸
    const sand = (1 - smoothstep(-0.70, -0.30, y)) * smoothstep(0.5, 0.92, upY);
    const grass = clamp(1 - rock - sand, 0, 1);

    mixW[i * 3] = grass;
    mixW[i * 3 + 1] = rock;
    mixW[i * 3 + 2] = sand;
  }

  const uniforms = {
    uSnow: { value: 0 },
    uWet: { value: 0 },
    uSnowColor: { value: new THREE.Color('#eef3f8') },
  };

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.95,
    metalness: 0.0,
    flatShading: false,
  });
  patchTerrainMaterial(mat, uniforms);

  const ground = new THREE.Mesh(geo, mat);
  ground.castShadow = true;
  ground.receiveShadow = true;

  // ── 侧壁：切块断面，按高度分层，像地质剖面 ──
  const rim = [];
  const pushRim = (ix, iz) => {
    const x = -S / 2 + ix * step, z = -S / 2 + iz * step;
    rim.push([x, heights[iz * (N + 1) + ix], z]);
  };
  for (let ix = 0; ix <= N; ix++) pushRim(ix, 0);
  for (let iz = 1; iz <= N; iz++) pushRim(N, iz);
  for (let ix = N - 1; ix >= 0; ix--) pushRim(ix, N);
  for (let iz = N - 1; iz >= 1; iz--) pushRim(0, iz);

  const rn = rim.length;
  const sPos = new Float32Array(rn * 2 * 3);
  const sCol = new Float32Array(rn * 2 * 3);

  const strata = ['#3b322c', '#4a3d33', '#5a4a3c', '#6a5745', '#7b644d'];
  const bottom = TERRAIN.baseY;

  for (let i = 0; i < rn; i++) {
    const [x, y, z] = rim[i];
    sPos[i * 6 + 0] = x; sPos[i * 6 + 1] = y; sPos[i * 6 + 2] = z;
    sPos[i * 6 + 3] = x; sPos[i * 6 + 4] = bottom; sPos[i * 6 + 5] = z;
  }
  for (let i = 0; i < rn; i++) {
    const y = rim[i][1];
    for (let k = 0; k < 2; k++) {
      const yy = k === 0 ? y : bottom;
      const t = clamp((yy - bottom) / Math.max(4, y - bottom), 0, 1);
      const idx = clamp(Math.floor(t * (strata.length - 1)), 0, strata.length - 1);
      const c = new THREE.Color(strata[idx]);
      const jitter = 0.9 + 0.2 * ((i * 37) % 11) / 11;
      sCol[(i * 2 + k) * 3 + 0] = c.r * jitter;
      sCol[(i * 2 + k) * 3 + 1] = c.g * jitter;
      sCol[(i * 2 + k) * 3 + 2] = c.b * jitter;
    }
  }

  const sIdx = [];
  for (let i = 0; i < rn - 1; i++) {
    const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
    sIdx.push(a, b, c, c, b, d);
  }

  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  sGeo.setAttribute('color', new THREE.BufferAttribute(sCol, 3));
  sGeo.setIndex(sIdx);
  sGeo.computeVertexNormals();

  const sMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 1.0,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  const sides = new THREE.Mesh(sGeo, sMat);
  sides.castShadow = false;
  sides.receiveShadow = true;

  // ── 水面 ──
  const waterGeo = new THREE.CircleGeometry(17.5, 96);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color('#17323a') },
      uSky: { value: new THREE.Color('#cfd9e2') },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) },
      uSunColor: { value: new THREE.Color('#fff0d6') },
      uNight: { value: 0 },
    },
    vertexShader: /* glsl */`
      varying vec3 vW;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */`
      precision highp float;
      varying vec3 vW;
      uniform float uTime, uNight;
      uniform vec3 uDeep, uSky, uSunDir, uSunColor;
      void main() {
        vec3 V = normalize(cameraPosition - vW);
        float fres = pow(1.0 - clamp(V.y, 0.0, 1.0), 3.0);
        vec3 col = mix(uDeep, uSky, clamp(fres * 1.25, 0.0, 1.0));
        // 涟漪法线
        float r = sin(vW.x * 0.9 + uTime * 1.1) * cos(vW.z * 1.1 - uTime * 0.8);
        vec3 N = normalize(vec3(r * 0.05, 1.0, r * 0.05));
        vec3 H = normalize(normalize(uSunDir) + V);
        float spec = pow(max(dot(N, H), 0.0), 220.0);
        col += uSunColor * spec * (1.4 - uNight * 1.2);
        col += uDeep * 0.4;
        col *= mix(1.0, 0.28, uNight);
        gl_FragColor = vec4(col, 0.92);
      }`,
  });
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.position.set(-9.5, TERRAIN.waterY, 4.5);
  water.receiveShadow = false;

  const group = new THREE.Group();
  group.add(ground, sides, water);

  const grassCol = new THREE.Color('#6f9a46');
  const rockCol = new THREE.Color('#8b8175');
  const sandCol = new THREE.Color('#c9b994');

  function setSeason(look) {
    const colAttr = geo.attributes.color;
    const arr = colAttr.array;
    const gr = look.grass.r, gg = look.grass.g, gb = look.grass.b;
    const rr = rockCol.r, rg = rockCol.g, rb = rockCol.b;
    const sr = sandCol.r, sg = sandCol.g, sb = sandCol.b;
    for (let i = 0; i < count; i++) {
      const g = mixW[i * 3], r = mixW[i * 3 + 1], s = mixW[i * 3 + 2];
      arr[i * 3] = gr * g + rr * r + sr * s;
      arr[i * 3 + 1] = gg * g + rg * r + sg * s;
      arr[i * 3 + 2] = gb * g + rb * r + sb * s;
    }
    colAttr.needsUpdate = true;
  }
  setSeason({ grass: grassCol });

  return {
    group, ground, sides, water,
    uniforms,
    setSeason,
    update(d, time) {
      uniforms.uSnow.value = d.snow;
      waterMat.uniforms.uTime.value = time;
      waterMat.uniforms.uSky.value.copy(d.horizon);
      waterMat.uniforms.uSunDir.value.copy(d.dir);
      waterMat.uniforms.uSunColor.value.copy(d.sunColor);
      waterMat.uniforms.uNight.value = d.night;
    },
  };
}
