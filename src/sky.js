// Light, sky and weather: one set of uniforms shared by the block shader, the sky
// dome, the clouds, the snowfall and the final picture.
import * as THREE from "three";

const color = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k);
const v3 = () => ({ value: new THREE.Color() });

export const light = {
  uTime: { value: 0 },
  uSunDir: { value: new THREE.Vector3(0, 1, 0) },
  uSunColor: v3(), uSkyLight: v3(), uGroundLight: v3(), uLampColor: v3(),
  uZenith: v3(), uHorizon: v3(), uGlow: v3(),
  uNight: { value: 0 },
  uFog: { value: 0.0035 },
  uWind: { value: 1 },
  uFlash: { value: new THREE.Color(0, 0, 0) }, // a firework lights up the island for a moment (src/features/fireworks.js)
  uFine: { value: 1 }, // 0: shadows from 4 places of their map instead of 25, for phones (setQuality in main.js)
  uCave: { value: 0 }, // 1 deep underground, where the distance is dark instead of bright
  uVision: { value: 0 }, // 1 with the night vision of the game
  uMedium: { value: new THREE.Vector4() }, // the eyes under water, in lava or in powder snow (src/features/inside.js): its colour, w how thick, 0 in the air
  // Under the dome of Genesis hangs a lamp of its own (src/features/genesis.js). uDome: the middle of the savanna, w: 1 once it is there;
  // uDomeLamp: where the lamp is; uCrowns: the trees that give shade, x, height, z and half their width.
  uDome: { value: new THREE.Vector4() }, uDomeLamp: { value: new THREE.Vector3(0, 1, 0) }, uDomeSun: v3(), uDomeSky: v3(),
  uCrowns: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, -1e3, 0, 0)) }
};

const DAY = {
  dir: new THREE.Vector3(0.62, 0.56, 0.72).normalize(),
  uSunColor: color(0xffeacf, 2.1), uSkyLight: color(0xb9cdea, 1.1), uGroundLight: color(0xb4bccb, 0.6), uLampColor: color(0xffc48c, 1.05),
  uZenith: color(0x3f7fcb, 0.95), uHorizon: color(0xc9def0, 1), uGlow: color(0xffd9a0, 0.9), fog: 0.0032
};
const NIGHT = {
  dir: new THREE.Vector3(-0.5, 0.62, 0.6).normalize(),
  uSunColor: color(0xa9c4ff, 0.62), uSkyLight: color(0x6f8fc4, 0.5), uGroundLight: color(0x4a5d85, 0.34), uLampColor: color(0xffbd80, 1.75),
  uZenith: color(0x0a1230, 1), uHorizon: color(0x2b4268, 1), uGlow: color(0x7fa6e8, 0.25), fog: 0.0042
};
// The sky under thunderclouds, by day and by night.
const STORM = [new THREE.Color(0x59616c), new THREE.Color(0x0a0d14)];
const COLORS = ["uSunColor", "uSkyLight", "uGroundLight", "uLampColor", "uZenith", "uHorizon", "uGlow"];

// The sky colour in a direction; also used for fog and reflections.
export const SKY_GLSL = /* glsl */`
uniform vec3 uSunDir, uSunColor, uSkyLight, uGroundLight, uLampColor, uZenith, uHorizon, uGlow, uFlash;
uniform float uTime, uNight, uFog, uCave, uVision;
uniform vec4 uMedium;
vec3 skyColor(vec3 d) {
  float h = max(1.0 - max(d.y, 0.0), 0.0); // not a hair below 0: pow() of that is no number, and the bloom makes a blot of it
  vec3 c = mix(uHorizon, uZenith, 1.0 - h * h * h);
  c = mix(c, uHorizon * vec3(0.82, 0.88, 0.96), smoothstep(0.0, -0.5, d.y));
  float s = max(dot(d, uSunDir), 0.0);
  return c + uGlow * (pow(s, 8.0) * 0.22 + pow(s, 64.0) * 0.35) + uFlash * 0.1;
}
vec3 applyFog(vec3 c, vec3 toPoint) {
  float dist = length(toPoint);
  if (uMedium.w > 0.0) return mix(c, uMedium.rgb, 1.0 - exp(-dist * uMedium.w)); // a few blocks of water, one of lava
  float f = 1.0 - exp(-pow(dist * uFog, 1.35));
  if (f < 0.004) return c; // not to be seen
  return mix(c, mix(skyColor(toPoint / max(dist, 1e-3)), mix(vec3(0.008, 0.011, 0.02), vec3(0.16, 0.18, 0.22), uVision), uCave), f);
}`;

// The other climate: whether a place lies in the hall of Genesis (n: the side of the face, so that the outside of a wall does not
// count), and how much of the lamp gets there past the crowns of the trees.
export const DOME_GLSL = /* glsl */`
uniform vec4 uDome, uCrowns[4];
uniform vec3 uDomeLamp, uDomeSun, uDomeSky;
bool underDome(vec3 p, vec3 n) {
  vec3 d = p + n * 0.3 - uDome.xyz;
  float r = max(max(abs(d.x), abs(d.z)), (abs(d.x) + abs(d.z) + 5.0) * 0.5);
  float up = max(d.y - 14.5, 0.0); // the glass is a ball from there on
  return uDome.w > 0.5 && r < 11.5 && d.y > -3.0 && (r < 8.6 ? r * r / 66.0 + up * up / 79.0 < 1.0 : d.y < 21.9 - r);
}
vec3 domeLight(vec3 p, vec3 n, float sky, float ao) {
  vec3 to = uDomeLamp - p;
  float lit = max(dot(n, normalize(to)), 0.0) * 0.85 + 0.15;
  for (int i = 0; i < 4; i++) {
    float up = uCrowns[i].y - p.y;
    if (up < 0.0) continue;
    vec2 q = abs(p.xz + to.xz * up / to.y - uCrowns[i].xz);
    lit *= mix(0.3, 1.0, smoothstep(-0.25, 0.25, max(max(q.x, q.y), (q.x + q.y) * 0.75) - uCrowns[i].w));
  }
  float open = smoothstep(0.1, 1.0, sky);
  return uDomeSun * lit * open * mix(0.6, 1.0, ao) + uDomeSky * (0.72 + 0.28 * n.y) * (0.25 + 0.75 * open) * mix(0.25, 1.0, ao);
}`;

// ---------- Blocks ----------

const BLOCK_VERTEX = /* glsl */`
attribute vec4 aTex, aLight, aTint;
uniform float uTime, uWind;
varying vec2 vUv;
varying vec4 vLight;
varying vec3 vTint, vWorld, vNormal;
flat varying float vLayer, vEmit, vGlass, vBlink;
#ifdef USE_INSTANCING
attribute vec2 aHere; // the light where this copy stands: sky, lamps (src/blocks.js)
#endif
#include <common>
#include <shadowmap_pars_vertex>
void main() {
  vUv = uv; vLight = aLight; vTint = aTint.rgb; vNormal = normal;
  float frames = mod(aTex.y, 256.0), ticks = max(1.0, floor(aTex.y / 256.0)); // how long a frame lasts, 20 ticks a second
  vLayer = aTex.x + floor(mod(floor(uTime * 20.0 / ticks) + 0.5, frames)); // + 0.5: without it 3 mod 3 can be 3
  vEmit = aTex.w / 15.0;
  vGlass = step(2.5, aTex.z) * step(aTex.z, 3.5);
  vBlink = aTex.z - 4.0; // strings of lights: 0..7, the rhythm of the bulb
  vec3 p = position;
  #ifdef USE_INSTANCING
  p = (instanceMatrix * vec4(p, 1.0)).xyz;
  vLight.xy = aHere;
  #endif
  #ifdef WAVES
  if (aTex.z > 0.5 && aTex.z < 2.5) {
    float top = aTex.z > 1.5 ? 1.0 - uv.y : 1.0; // plants are rooted, leaves sway as a whole
    float gust = 0.6 + 0.4 * sin(uTime * 0.35 + p.x * 0.05 + p.z * 0.04);
    p += vec3(sin(uTime * 1.9 + p.x * 0.9 + p.y * 1.7 + p.z * 0.6), sin(uTime * 1.5 + p.z * 1.1 + p.x) * 0.5,
              cos(uTime * 1.7 + p.z * 0.8 + p.y * 1.3)) * 0.035 * gust * top * uWind * aLight.x;
  }
  #endif
  #ifdef SINGLE_MAP
  // Banner cloth: free at the bottom, pushed off the wall by the wind.
  vLayer = 0.0;
  p += normal * (0.5 + 0.5 * sin(uTime * 1.3 + p.x * 0.7 + p.z * 0.9 - p.y * 1.4)) * 0.09 * (aTex.x / 255.0) * (0.3 + 0.7 * aLight.x);
  #endif
  vec4 worldPosition = modelMatrix * vec4(p, 1.0);
  vWorld = worldPosition.xyz;
  gl_Position = projectionMatrix * viewMatrix * worldPosition;
  // Models are pulled towards the eye by a few steps of the depth buffer (world.js, lean()): the same number of steps
  // is a hair near and more far away, just as the depth buffer itself gets coarser, so they win at every distance.
  gl_Position.z -= (1.0 - aTint.a) * 255.0 * 2.4e-7 * gl_Position.w;
  vec3 transformedNormal = normalize(normalMatrix * normal);
  #include <shadowmap_vertex>
}`;

const BLOCK_FRAGMENT = /* glsl */`
precision highp sampler2DArray;
#ifdef SINGLE_MAP
uniform sampler2D uMap;
#else
uniform sampler2DArray uMap, uMore; // the pictures of the island, and those of the blocks for building by hand (src/world.js, MORE)
#endif
varying vec2 vUv;
varying vec4 vLight;
varying vec3 vTint, vWorld, vNormal;
flat varying float vLayer, vEmit, vGlass, vBlink;
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
${SKY_GLSL}
${DOME_GLSL}
uniform float uFine;
// How much of the sun gets here. Most of a phone's work for a picture was in this, so it is only asked where the sun can be.
float sunlight() {
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
  if (uFine > 0.5) return getShadowMask();
  vec3 c = vDirectionalShadowCoord[0].xyz;
  c.z += directionalLightShadows[0].shadowBias;
  if (min(min(c.x, c.y), min(1.0 - c.x, 1.0 - c.y)) < 0.0 || c.z > 1.0) return 1.0;
  vec2 size = directionalLightShadows[0].shadowMapSize, p = c.xy * size - 0.5, f = fract(p), from = (floor(p) + 0.5) / size, next = 1.0 / size;
  vec4 lit = step(c.z, vec4(unpackRGBAToDepth(texture2D(directionalShadowMap[0], from)), unpackRGBAToDepth(texture2D(directionalShadowMap[0], from + vec2(next.x, 0.0))),
    unpackRGBAToDepth(texture2D(directionalShadowMap[0], from + vec2(0.0, next.y))), unpackRGBAToDepth(texture2D(directionalShadowMap[0], from + next))));
  return mix(mix(lit.x, lit.y, f.x), mix(lit.z, lit.w, f.x), f.y);
  #else
  return 1.0;
  #endif
}
void main() {
  #ifdef SINGLE_MAP
  vec4 tex = texture2D(uMap, vUv);
  #else
  vec4 tex;
  if (vLayer < 4095.5) tex = texture(uMap, vec3(vUv, vLayer)); else tex = texture(uMore, vec3(vUv, vLayer - 4096.0));
  #endif
  #ifdef CUTOUT
  // Mipmaps thin out leaves; keep their coverage with distance.
  vec2 texel = vUv * 16.0;
  float lod = max(0.0, 0.5 * log2(max(dot(dFdx(texel), dFdx(texel)), dot(dFdy(texel), dFdy(texel)))));
  if (tex.a * (1.0 + lod * 0.28) < 0.5) discard;
  tex.a = 1.0;
  #endif
  vec3 albedo = tex.rgb * vTint;
  vec3 toPoint = vWorld - cameraPosition;
  // Clamped: at block edges multisampling reads varyings slightly outside the face.
  vec4 l = clamp(vLight, 0.0, 1.0);
  float sky = l.x, lamp = l.y, ao = l.z;

  #ifdef VANILLA
  float day = mix(1.0, 0.24, uNight);
  float level = max(max(pow(0.8, 15.0 * (1.0 - sky)) * day, pow(0.8, 15.0 * (1.0 - lamp))), 0.045);
  vec3 tone = mix(vec3(1.0), vec3(0.75, 0.82, 1.1), uNight * step(lamp, sky));
  vec3 c = albedo * level * l.w * mix(0.35, 1.0, ao) * tone;
  c = mix(c, albedo, step(0.9, vEmit));
  gl_FragColor = vec4(uMedium.w > 0.0 ? applyFog(c, toPoint) : mix(c, uHorizon, smoothstep(140.0, 420.0, length(toPoint))), tex.a);
  #else
  vec3 n = normalize(vNormal);
  if (dot(n, toPoint) > 0.0) n = -n;
  bool tropic = underDome(vWorld, n);
  float facing = tropic ? 0.0 : dot(n, uSunDir);
  #ifdef CUTOUT
  float direct = max(facing, 0.0) * 0.75 + 0.22; // thin leaves let some sun through
  #else
  float direct = max(facing, 0.0);
  #endif
  direct *= tropic ? 0.0 : smoothstep(0.15, 0.5, sky) * mix(0.6, 1.0, ao);
  if (direct > 0.0) direct *= sunlight();
  float open = pow(sky, 1.7);
  vec3 ambient = (mix(uGroundLight, uSkyLight, n.y * 0.5 + 0.5) + uFlash) * open;
  ambient *= 0.82 + 0.18 * abs(n.z) + 0.1 * max(n.y, 0.0); // the game darkens east and west sides
  float flicker = 1.0 + 0.03 * sin(uTime * 9.0 + vWorld.x) * sin(uTime * 6.3 + vWorld.z);
  vec3 lamps = uLampColor * (pow(lamp, 3.2) + 0.1 * lamp) * flicker;
  vec3 c = albedo * (uSunColor * direct + (tropic ? vec3(0.0) : ambient * mix(0.25, 1.0, ao)) + (lamps + vec3(0.02, 0.022, 0.028) + 0.75 * uVision) * mix(0.25, 1.0, ao));
  if (tropic) c += albedo * domeLight(vWorld, n, sky, ao);
  // Light sources glow by the brightness of their own texels.
  c = mix(c, albedo * (0.5 + 3.4 * dot(albedo, vec3(0.3, 0.5, 0.2))) * vec3(1.25, 1.0, 0.8), step(0.4, vEmit));
  #ifndef SINGLE_MAP
  if (vBlink > -0.5) { // three programmes, one after the other: by turns, all together, a slow wave
    float beat = uTime * 1.1, show = mod(floor(uTime / 14.0), 3.0);
    float on = show < 0.5 ? step(1.0, mod(vBlink + floor(beat), 2.0)) : show < 1.5 ? 1.0 : smoothstep(-0.35, 0.35, sin(uTime * 2.2 - vBlink * 0.785));
    c = albedo * mix(0.42, mix(3.4, 5.5, uNight), on);
  }
  #endif
  float alpha = tex.a;
  if (vGlass > 0.5) {
    vec3 view = normalize(toPoint), r = reflect(view, n);
    float fresnel = 0.04 + 0.7 * pow(max(1.0 - abs(dot(view, n)), 0.0), 5.0);
    vec3 mirror = skyColor(vec3(r.x, abs(r.y), r.z)) + uSunColor * pow(max(dot(r, uSunDir), 0.0), 220.0) * 6.0 * direct;
    c = mix(c, mirror, fresnel * open);
    alpha = mix(alpha, 1.0, fresnel * open);
    vec3 d = vWorld - uDome.xyz;
    if (uDome.w > 0.5 && !tropic && d.y > 14.4 && dot(d.xz, d.xz) < 90.0) { c += uDomeSun * 0.35 + uDomeSky * 0.5; alpha = max(alpha, 0.3); } // seen from outside it shines into the snow
  }
  gl_FragColor = vec4(applyFog(c, toPoint), alpha);
  #endif
  #include <colorspace_fragment>
}`;

export function blockMaterial({ map, more, kind, single = false }) {
  const defines = {};
  if (kind === "cutout") defines.CUTOUT = "";
  if (single) defines.SINGLE_MAP = "";
  return new THREE.ShaderMaterial({
    defines, lights: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), ...light, uMap: { value: map }, ...(more ? { uMore: more } : {}) },
    vertexShader: BLOCK_VERTEX, fragmentShader: BLOCK_FRAGMENT,
    transparent: kind === "blend", depthWrite: kind !== "blend",
    side: single ? THREE.DoubleSide : THREE.FrontSide
  });
}

// Shadow pass for blocks with holes.
export function cutoutDepthMaterial(map, more) {
  return new THREE.ShaderMaterial({
    uniforms: { uMap: { value: map }, uMore: more },
    vertexShader: "attribute vec4 aTex; varying vec3 vUvw; void main() { vUvw = vec3(uv, aTex.x); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "precision highp sampler2DArray; uniform sampler2DArray uMap, uMore; varying vec3 vUvw;\n#include <packing>\nvoid main() { if ((vUvw.z < 4095.5 ? textureLod(uMap, vUvw, 0.0) : textureLod(uMore, vUvw - vec3(0.0, 0.0, 4096.0), 0.0)).a < 0.5) discard; gl_FragColor = packDepthToRGBA(gl_FragCoord.z); }"
  });
}

// ---------- Sky dome, sun, moon, stars, aurora ----------

function skyDome(sunTexture, moonTexture) {
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.ShaderMaterial({
    uniforms: { ...light, uSunMap: { value: sunTexture }, uMoonMap: { value: moonTexture } },
    side: THREE.BackSide, depthWrite: false, depthTest: true,
    vertexShader: "varying vec3 vDir; void main() { vDir = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }",
    fragmentShader: /* glsl */`
      uniform sampler2D uSunMap, uMoonMap;
      varying vec3 vDir;
      #include <common>
      ${SKY_GLSL}
      float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(vec3(i, 1.0)), hash(vec3(i + vec2(1, 0), 1.0)), f.x), mix(hash(vec3(i + vec2(0, 1), 1.0)), hash(vec3(i + vec2(1, 1), 1.0)), f.x), f.y); }
      void main() {
        vec3 d = normalize(vDir);
        vec3 c = skyColor(d);
        if (uMedium.w > 0.0) { // from under water there is no sky, only the water
          gl_FragColor = vec4(uMedium.rgb, 1.0);
          #include <colorspace_fragment>
          return;
        }
        if (uNight > 0.01 && d.y > -0.1) {
          vec3 cell = floor(d * 150.0);
          float star = step(0.9975, hash(cell)) * (0.5 + 0.5 * sin(uTime * 2.0 + hash(cell + 3.0) * 40.0));
          c += star * uNight * smoothstep(0.0, 0.25, d.y) * 1.3;
          #ifndef VANILLA
          // Aurora: curtains of light marched along the view ray.
          vec3 aurora = vec3(0.0);
          float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453); // hides the steps
          if (d.y > 0.1) for (int i = 0; i < 10; i++) {
            float k = (float(i) + grain) / 10.0;
            vec2 p = d.xz / d.y * (1.0 + k * 0.45);
            float wave = noise(vec2(p.x * 1.1 + uTime * 0.03, p.y * 0.35 + 7.0)) * 1.4;
            float band = pow(1.0 - abs(fract(p.y * 0.28 + wave * 0.9) - 0.5) * 2.0, 14.0);
            aurora += mix(vec3(0.1, 0.95, 0.5), vec3(0.5, 0.2, 0.9), k) * band * (1.0 - k);
          }
          c += aurora * 0.3 * uNight * smoothstep(0.1, 0.5, d.y);
          #endif
        }
        // Square sun and moon, as in the game.
        vec3 u = normalize(cross(vec3(0.0, 1.0, 0.0), uSunDir)), v = cross(uSunDir, u);
        float size = mix(0.15, 0.1, uNight);
        if (dot(d, uSunDir) > 0.0) {
          vec2 q = vec2(dot(d, u), dot(d, v)) / size * 0.5 + 0.5;
          if (all(greaterThan(q, vec2(0.0))) && all(lessThan(q, vec2(1.0)))) {
            vec3 disc = mix(texture2D(uSunMap, q).rgb * 5.0, texture2D(uMoonMap, vec2(q.x * 0.25, 0.5 + q.y * 0.5)).rgb * 1.6, step(0.5, uNight));
            c += disc * smoothstep(0.0, 0.06, uSunDir.y);
          }
        }
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`
  }));
  dome.frustumCulled = false;
  dome.renderOrder = 1; // after the blocks, so hidden sky costs nothing
  return dome;
}

// ---------- Clouds: the game's cloud map as 12x4x12 boxes ----------

const CLOUD = 12, REGION = 64;
function cloudLayer(map, y, offset, opacity) {
  const at = (x, z) => map[(((z + offset) % 256) * 256 + ((x + offset) % 256)) * 4 + 3] > 0;
  const pos = [], cell = [], normal = [], index = [];
  const face = (x, z, corners, n) => {
    const v = pos.length / 3;
    for (const c of corners) { pos.push((x + c[0]) * CLOUD, c[1] * 4, (z + c[2]) * CLOUD); cell.push(x * CLOUD); normal.push(...n); }
    index.push(v, v + 1, v + 2, v, v + 2, v + 3);
  };
  for (let x = 0; x < REGION; x += 1) for (let z = 0; z < REGION; z += 1) {
    if (!at(x, z)) continue;
    face(x, z, [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]], [0, 1, 0]);
    face(x, z, [[0, 0, 1], [0, 0, 0], [1, 0, 0], [1, 0, 1]], [0, -1, 0]);
    if (!at(x, z + REGION * 4 - 1)) face(x, z, [[1, 1, 0], [1, 0, 0], [0, 0, 0], [0, 1, 0]], [0, 0, -1]);
    if (!at(x, z + 1)) face(x, z, [[0, 1, 1], [0, 0, 1], [1, 0, 1], [1, 1, 1]], [0, 0, 1]);
    if (!at(x + REGION * 4 - 1, z)) face(x, z, [[0, 1, 0], [0, 0, 0], [0, 0, 1], [0, 1, 1]], [-1, 0, 0]);
    if (!at(x + 1, z)) face(x, z, [[1, 1, 1], [1, 0, 1], [1, 0, 0], [1, 1, 0]], [1, 0, 0]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aCell", new THREE.Float32BufferAttribute(cell, 1));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  g.setIndex(index);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...light, uOpacity: { value: opacity }, uY: { value: y } },
    transparent: true, depthWrite: true,
    vertexShader: /* glsl */`
      attribute float aCell; uniform float uTime, uY; varying vec3 vWorld, vNormal;
      void main() {
        float w = ${(REGION * CLOUD).toFixed(1)};
        vec3 p = position;
        p.x += mod(aCell + uTime * 0.7, w) - aCell - w * 0.5; // each box wraps around on its own
        p.z -= w * 0.5; p.y += uY;
        vWorld = p; vNormal = normal;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform float uOpacity; varying vec3 vWorld, vNormal;
      #include <common>
      ${SKY_GLSL}
      void main() {
        vec3 to = vWorld - cameraPosition; float dist = length(to);
        vec3 c = uSkyLight * 0.75 + uGroundLight * 0.25 + uSunColor * (0.16 + 0.2 * max(dot(vNormal, uSunDir), 0.0));
        c *= 0.86 + 0.14 * vNormal.y;
        float fade = 1.0 - smoothstep(160.0, 340.0, dist);
        if (fade < 0.01 || uMedium.w > 0.0) discard;
        gl_FragColor = vec4(mix(skyColor(to / dist), c, fade), uOpacity * fade);
        #include <colorspace_fragment>
      }`
  }));
  mesh.frustumCulled = false;
  return mesh;
}

// ---------- Snowfall: the game's falling sheets, cut off by roofs ----------

function snowfall(texture) {
  const R = 10;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.NearestFilter;
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const cells = [];
  for (let x = -R; x <= R; x += 1) for (let z = -R; z <= R; z += 1) if (Math.hypot(x, z) <= R + 0.5) cells.push(x, z);
  g.setAttribute("aCell", new THREE.InstancedBufferAttribute(new Float32Array(cells), 2));
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...light, uMap: { value: texture }, uHeights: { value: null }, uArea: { value: new THREE.Vector4() }, uAmount: { value: 0 } }, // 0 a few flakes, 1 as thick as in the game
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute vec2 aCell; uniform sampler2D uHeights; uniform vec4 uArea; uniform float uTime, uAmount;
      varying vec2 vUv; varying float vAlpha;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main() {
        vec2 cell = floor(cameraPosition.xz + 0.5) + aCell;
        vec2 t = cell - uArea.xy;
        float top = all(greaterThanEqual(t, vec2(0.0))) && all(lessThan(t, uArea.zw)) ? texelFetch(uHeights, ivec2(t), 0).r : -1000.0;
        float y0 = max(top, cameraPosition.y - 11.0), y1 = cameraPosition.y + 11.0;
        vec2 to = cell - cameraPosition.xz; float dist = length(to);
        vec2 side = dist > 0.01 ? vec2(-to.y, to.x) / dist : vec2(1.0, 0.0);
        float r = hash(cell), y = mix(y0, max(y0, y1), position.y);
        vUv = vec2(position.x + r * 4.0 + sin(uTime * 0.3 + r * 6.0) * 0.3, y * 0.25 + r * 7.0 + uTime * (0.22 + 0.1 * r) * mix(0.6, 1.0, uAmount));
        vAlpha = (1.0 - dist * dist / ${((R + 0.5) ** 2).toFixed(1)}) * 0.75 * step(y0, y1) * mix(smoothstep(2.0, 4.5, dist) * step(fract(r * 37.0), 0.22), smoothstep(0.6, 2.0, dist), uAmount);
        gl_Position = projectionMatrix * viewMatrix * vec4(cell.x + side.x * position.x, y, cell.y + side.y * position.x, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uMap; uniform vec3 uSkyLight, uSunColor; varying vec2 vUv; varying float vAlpha;
      void main() {
        vec4 t = texture2D(uMap, vUv);
        if (t.a * vAlpha < 0.02) discard;
        gl_FragColor = vec4(t.rgb * (uSkyLight * 0.9 + uSunColor * 0.2 + 0.05), t.a * vAlpha);
        #include <colorspace_fragment>
      }`
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return mesh;
}

// ---------- Everything together ----------

export async function createSky({ scene, sun, hemiLight, texturesBase, image }) {
  const [clouds, sunMap, moonMap, snowMap] = await Promise.all([
    image(`${texturesBase}/${"environment/clouds"}.png`),
    ...["environment/sun", "environment/moon_phases", "environment/snow"].map((p) => new THREE.TextureLoader().loadAsync(`${texturesBase}/${p}.png`))
  ]);
  for (const t of [sunMap, moonMap, snowMap]) { t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; }
  const map = clouds.getContext("2d").getImageData(0, 0, 256, 256).data;
  const dome = skyDome(sunMap, moonMap);
  const layers = [cloudLayer(map, 96, 20, 0.85), cloudLayer(map, -44, 130, 0.9)];
  const snow = snowfall(snowMap);
  scene.add(dome, ...layers, snow);

  let blend = 0, target = 0, onShadows = () => {};
  let clock = null; // ticks of the day, 0..24000 as in the game; null: simply day or night
  let storm = 0; // 0..1, thunderclouds
  let mist = 0; // 0..1, fog as thick as in old horror stories (src/features/herobrine.js)
  const ORANGE = new THREE.Color(0xf08a4b), aimed = new THREE.Vector3(), dir = new THREE.Vector3(), grey = new THREE.Color();
  const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // Shadows are drawn again only once the sun has moved by more than a degree.
  const aim = (to) => {
    light.uSunDir.value.copy(to);
    if (aimed.dot(to) > 0.99985) return;
    aimed.copy(to);
    onShadows();
  };
  const apply = () => {
    // k: how much night; power: of the sun or the moon; dusk: how orange the horizon is.
    let k = blend * blend * (3 - 2 * blend), power = Math.abs(1 - 2 * k), dusk = 1 - power;
    dir.copy((k >= 0.5 ? NIGHT : DAY).dir);
    if (clock !== null) {
      // The angle of the game's sun: it rises in the east and hurries a little at noon.
      const part = (clock / 24000 + 0.75) % 1, angle = (part + (0.5 - Math.cos(part * Math.PI) / 2 - part) / 3) * Math.PI * 2, height = Math.cos(angle);
      k = 1 - smooth(-0.2, 0.14, height);
      const side = k >= 0.5 ? -1 : 1;
      dir.set(-Math.sin(angle) * side, Math.max(0.06, height * side), 0.36).normalize();
      power = smooth(0.02, 0.3, Math.abs(height + 0.03)); dusk = 1 - smooth(0, 0.42, Math.abs(height));
    }
    for (const name of COLORS) light[name].value.lerpColors(DAY[name], NIGHT[name], k);
    // Dusk: the old light fades out, the new one fades in from its own side.
    light.uSunColor.value.copy(k < 0.5 ? DAY.uSunColor : NIGHT.uSunColor).multiplyScalar(power * (1 - storm * 0.88));
    light.uHorizon.value.lerp(ORANGE, dusk * 0.55);
    light.uNight.value = k;
    light.uFog.value = DAY.fog + (NIGHT.fog - DAY.fog) * k + storm * 0.0035 + mist * 0.026;
    if (storm) {
      grey.lerpColors(STORM[0], STORM[1], k);
      light.uHorizon.value.lerp(grey, storm * 0.85); light.uZenith.value.lerp(grey, storm * 0.92);
      light.uSkyLight.value.multiplyScalar(1 - storm * 0.5); light.uGroundLight.value.multiplyScalar(1 - storm * 0.4); light.uGlow.value.multiplyScalar(1 - storm);
    }
    sun.color.copy(light.uSunColor.value);
    hemiLight.color.copy(light.uSkyLight.value);
    hemiLight.groundColor.copy(light.uGroundLight.value);
    aim(dir);
  };
  return {
    dome, clouds: layers, snow,
    setHeights({ data, width, depth, x, z }) {
      const t = new THREE.DataTexture(data, width, depth, THREE.RedFormat, THREE.FloatType);
      t.needsUpdate = true;
      snow.material.uniforms.uHeights.value = t;
      snow.material.uniforms.uArea.value.set(x, z, width, depth);
    },
    setNight(night, instantly) { target = night ? 1 : 0; if (instantly || clock !== null) blend = target; clock = null; apply(); },
    // Puts the sun where it stands at a time of the game's day: 0 sunrise, 6000 noon, 12000 sunset, 18000 midnight.
    setClock(ticks) { clock = ((ticks % 24000) + 24000) % 24000; apply(); },
    setStorm(amount) { storm = amount; apply(); },
    setMist(amount) { mist = amount; apply(); },
    onShadowsNeeded(fn) { onShadows = fn; },
    // openness: how much sky the eye gets, 0..1
    update(delta, openness = 1) {
      light.uTime.value += delta;
      light.uCave.value += (1 - Math.min(1, openness * 2.5) - light.uCave.value) * Math.min(1, delta * 2.5);
      if (blend === target) return;
      blend = target > blend ? Math.min(target, blend + delta / 2.4) : Math.max(target, blend - delta / 2.4);
      apply();
    }
  };
}
