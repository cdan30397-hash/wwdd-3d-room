import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// 移轴 + 暗角 + 轻微颗粒：微缩感主要来自这里
const TiltShiftShader = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(1, 1) },
    uFocus: { value: 0.52 },
    uAmount: { value: 1.0 },
    uRadius: { value: 0.16 },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */`
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uFocus, uAmount, uRadius;

    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      float d = abs(vUv.y - uFocus);
      float blur = smoothstep(uRadius, uRadius + 0.42, d) * uAmount;
      if (blur > 0.001) {
        vec2 px = (blur * 2.6) / uResolution;
        vec4 sum = base;
        sum += texture2D(tDiffuse, vUv + vec2( px.x,  0.0));
        sum += texture2D(tDiffuse, vUv + vec2(-px.x,  0.0));
        sum += texture2D(tDiffuse, vUv + vec2( 0.0,  px.y));
        sum += texture2D(tDiffuse, vUv + vec2( 0.0, -px.y));
        sum += texture2D(tDiffuse, vUv + vec2( px.x,  px.y) * 0.7);
        sum += texture2D(tDiffuse, vUv + vec2(-px.x,  px.y) * 0.7);
        sum += texture2D(tDiffuse, vUv + vec2( px.x, -px.y) * 0.7);
        sum += texture2D(tDiffuse, vUv + vec2(-px.x, -px.y) * 0.7);
        base = sum / 9.0;
      }
      // 暗角 + 轻微提对比/饱和度，抵消降采样后的发灰
      vec2 q = vUv - 0.5;
      float vig = smoothstep(0.92, 0.28, length(q * vec2(1.12, 1.0)));
      base.rgb *= mix(0.72, 1.0, vig);
      float lum = dot(base.rgb, vec3(0.2126, 0.7152, 0.0722));
      base.rgb = mix(vec3(lum), base.rgb, 1.06);
      gl_FragColor = base;
    }
  `,
};

export function createPost(renderer, scene, camera) {
  const size = renderer.getSize(new THREE.Vector2());
  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(size.x, size.y);

  const renderPass = new RenderPass(scene, camera);
  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.16, 0.6, 0.95);
  const tilt = new ShaderPass(TiltShiftShader);
  const output = new OutputPass();

  composer.addPass(renderPass);
  composer.addPass(bloom);
  composer.addPass(tilt);
  composer.addPass(output);

  return {
    composer,
    bloom,
    tilt,
    setSize(w, h) {
      composer.setSize(w, h);
      bloom.setSize(w, h);
      tilt.uniforms.uResolution.value.set(w * renderer.getPixelRatio(), h * renderer.getPixelRatio());
    },
    update(d) {
      bloom.strength = 0.10 + 0.24 * d.night + 0.10 * d.golden;
      tilt.uniforms.uAmount.value = 0.85;
    },
  };
}
