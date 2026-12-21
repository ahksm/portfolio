// The small moving things that belong to blocks: flames on wicks and torches, bubbles in
// their columns, smoke over campfires, steam over a hot spring. One draw call for all of them; the shader moves them.
import * as THREE from "three";
import { SKY_GLSL, light } from "./sky.js";

const SMOKE = 12; // frames of one puff
const TILES = ["particle/flame", "particle/soul_fire_flame", "particle/bubble", ...Array.from({ length: SMOKE }, (_, i) => `particle/big_smoke_${i}`)];

export async function createEffects({ effects, texturesBase, image }) {
  const sheet = document.createElement("canvas");
  sheet.width = TILES.length * 16; sheet.height = 16;
  const pen = sheet.getContext("2d");
  pen.imageSmoothingEnabled = false;
  await Promise.all(TILES.map(async (name, i) => {
    const picture = await image(`${texturesBase}/${name}.png`).catch(() => null);
    if (picture) pen.drawImage(picture, i * 16, 0, 16, 16);
  }));
  const map = new THREE.CanvasTexture(sheet);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = map.minFilter = THREE.NearestFilter;
  map.generateMipmaps = false;

  const at = [], kind = []; // kind: tile, size, seed, direction
  for (const [x, y, z, size, soul] of effects.flames) { at.push(x, y, z); kind.push(soul, size, Math.random(), 0); }
  for (const [x, y, z, way] of effects.bubbles) for (let i = 0; i < 4; i += 1) { at.push(x + (Math.random() - 0.5) * 0.8, y - 0.5, z + (Math.random() - 0.5) * 0.8); kind.push(2, 0.07 + Math.random() * 0.07, Math.random(), way); }
  for (const [x, y, z] of effects.smoke) for (let i = 0; i < 9; i += 1) { at.push(x + (Math.random() - 0.5) * 0.3, y, z + (Math.random() - 0.5) * 0.3); kind.push(3, 0.5, i / 9, 1); }
  for (const [x, y, z] of effects.steam) for (let i = 0; i < 2; i += 1) { at.push(x + Math.random() - 0.5, y + 0.4, z + Math.random() - 0.5); kind.push(3, 0.45 + Math.random() * 0.35, Math.random(), 2); }

  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute("aAt", new THREE.InstancedBufferAttribute(new Float32Array(at), 3));
  g.setAttribute("aKind", new THREE.InstancedBufferAttribute(new Float32Array(kind), 4));
  g.instanceCount = at.length / 3;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...light, uMap: { value: map } }, transparent: true, depthWrite: false,
    vertexShader: /* glsl */`
      attribute vec3 aAt; attribute vec4 aKind; uniform float uTime;
      varying vec2 vUv; varying vec3 vWorld; varying vec2 vLook; // brightness, opacity
      void main() {
        vec3 at = aAt; float size = aKind.y, tile = aKind.x; vLook = vec2(1.0);
        if (tile < 1.5) { // a flame dances a little and never quite goes out
          float t = uTime * (7.0 + aKind.z * 3.0) + aKind.z * 40.0;
          size *= 0.9 + 0.12 * sin(t) + 0.06 * sin(t * 2.7);
          vLook.x = 2.6;
        } else if (tile < 2.5) { // bubbles run through their block, the next one takes over
          at.y += aKind.w > 0.0 ? fract(aKind.z + uTime * (1.6 + aKind.z)) : 1.0 - fract(aKind.z + uTime * 0.9);
          vLook.y = 0.9;
        } else if (aKind.w > 1.5) { // steam hangs over warm water, wanders off and is gone
          float life = fract(uTime * 0.09 + aKind.z);
          at += vec3(sin(aKind.z * 40.0 + life * 2.5) * 0.35 + life * 0.5, 0.1 + life * 2.4, cos(aKind.z * 60.0 + life * 2.0) * 0.35);
          tile += min(8.0, floor(life * 9.0)); size *= 1.2 + life * 1.5;
          vLook = vec2(-1.0, 0.24 * sin(3.1416 * sqrt(life)) * smoothstep(0.8, 4.0, distance(at, cameraPosition)));
        } else { // smoke rises, grows and thins out
          float life = fract(uTime * 0.14 + aKind.z);
          at += vec3(sin(aKind.z * 40.0 + life * 2.0) * 0.25 + life * 0.8, 0.3 + life * 5.5, cos(aKind.z * 60.0) * 0.2 * life);
          tile += min(11.0, floor(life * 12.0)); size *= 1.0 + life * 1.6;
          vLook = vec2(0.55, 0.5 * (1.0 - life));
        }
        if (distance(at, cameraPosition) > 70.0) size = 0.0;
        vUv = vec2((tile + clamp(position.x + 0.5, 0.01, 0.99)) / ${TILES.length.toFixed(1)}, position.y + 0.5);
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(0.0, 1.0, 0.0);
        vWorld = at + (right * position.x + up * position.y) * size;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uMap; varying vec2 vUv; varying vec3 vWorld; varying vec2 vLook;
      ${SKY_GLSL}
      void main() {
        vec4 t = texture2D(uMap, vUv);
        if (t.a < 0.1) discard;
        vec3 c = (vLook.x < 0.0 ? vec3(0.5 + t.r * 0.3) : t.rgb) * (vLook.x > 1.5 ? vec3(vLook.x) : (uSkyLight + uGroundLight + uSunColor * 0.2) * abs(vLook.x) * 2.0);
        gl_FragColor = vec4(applyFog(c, vWorld - cameraPosition), t.a * vLook.y);
        #include <colorspace_fragment>
      }`
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  return mesh;
}
