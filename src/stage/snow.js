// Snow at every depth, square as in the game: small and clear behind him, big and out of focus near the glass. It sinks
// slowly; turning the wheel makes him fall faster than the snow, and it streams up past him. One draw call.
import * as THREE from "three";

const VERTEX = /* glsl */`
uniform float uFell, uTime, uTall, uHigh, uShare;
attribute vec4 aSeed;
varying float vBlur, vShow;
void main() {
  float depth = mix(-6.0, 7.4, aSeed.z * aSeed.z * 0.55 + aSeed.w * 0.45), away = cameraPosition.z - depth;
  float high = away * uTall, wide = high * uHigh;
  float y = fract(aSeed.y + uFell * (0.03 + 0.05 * aSeed.w)) - 0.5;
  vec3 at = vec3((aSeed.x - 0.5) * wide * 1.15 + sin(uTime * (0.3 + aSeed.w * 0.5) + aSeed.x * 40.0) * 0.16, y * high * 1.2, depth);
  vBlur = clamp(abs(depth - 0.5) / 7.0, 0.0, 1.0); vBlur *= step(0.0, depth);
  vShow = step(aSeed.x * 0.5 + aSeed.w * 0.5, uShare);
  gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
  gl_PointSize = max(1.5, (0.02 + 0.026 * aSeed.w + vBlur * vBlur * 0.06) * uPixels / (away * uTall));
}`;
const FRAGMENT = /* glsl */`
uniform vec3 uFlake;
uniform float uFade;
varying float vBlur, vShow;
void main() {
  if (vShow < 0.5) discard;
  vec2 p = abs(gl_PointCoord - 0.5) * 2.0;
  float soft = 0.06 + vBlur * 0.8, a = (1.0 - smoothstep(1.0 - soft, 1.0, p.x)) * (1.0 - smoothstep(1.0 - soft, 1.0, p.y));
  gl_FragColor = vec4(uFlake, a * mix(0.62, 0.16, vBlur) * uFade);
  #include <colorspace_fragment>
}`;

export function makeSnow({ phone }) {
  const COUNT = phone ? 110 : 210, seeds = new Float32Array(COUNT * 4).map(() => Math.random());
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3));
  geometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 4));
  const uniforms = { uFell: { value: 0 }, uTime: { value: 0 }, uTall: { value: 0.6 }, uHigh: { value: 1.78 }, uPixels: { value: 800 }, uFlake: { value: null }, uFade: { value: 0 }, uShare: { value: 1 } };
  const mesh = new THREE.Points(geometry, new THREE.ShaderMaterial({ name: "snow", vertexShader: `uniform float uPixels;\n${VERTEX}`, fragmentShader: FRAGMENT, uniforms, transparent: true, depthWrite: false }));
  mesh.frustumCulled = false; mesh.renderOrder = 8;
  let fell = 0;
  return {
    mesh, uniforms,
    frame(dt, { palette, time, speed, zero, calm }) {
      if (!calm) fell += dt * (-0.55 * (1 - zero * 0.85) + speed * 2.6);
      uniforms.uFell.value = fell; uniforms.uTime.value = time; uniforms.uFlake.value = palette.flake; uniforms.uShare.value = palette.flakes;
      uniforms.uFade.value = Math.min(1, uniforms.uFade.value + dt * 0.8);
    },
    dispose() { geometry.dispose(); mesh.material.dispose(); }
  };
}
