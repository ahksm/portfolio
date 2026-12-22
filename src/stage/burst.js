// The block of the loader comes apart into small cubes; they fly out, swirl and settle where his pixels are, from the head
// down, while he appears under them. One draw call. Also for whoever wants to break something else: to() takes any places.
import * as THREE from "three";

const VERTEX = /* glsl */`
uniform float uTime, uSize, uEdge;
uniform mat4 uTurn;
attribute vec3 aFrom, aTo, aColour, aFirst;
attribute vec4 aSeed;
varying vec3 vColour;
mat3 around(vec3 a, float t) { float s = sin(t), c = cos(t), k = 1.0 - c; return mat3(c + a.x * a.x * k, a.y * a.x * k + a.z * s, a.z * a.x * k - a.y * s, a.x * a.y * k - a.z * s, c + a.y * a.y * k, a.z * a.y * k + a.x * s, a.x * a.z * k + a.y * s, a.y * a.z * k - a.x * s, c + a.z * a.z * k); }
void main() {
  float late = aSeed.w * 0.42, out1 = clamp(uTime / 0.5, 0.0, 1.0), home = clamp((uTime - 0.16 - late) / 0.62, 0.0, 1.0);
  out1 = 1.0 - pow(1.0 - out1, 3.0); home = home * home * (3.0 - 2.0 * home);
  vec3 start = (uTurn * vec4(aFrom, 1.0)).xyz, way = normalize(start + aSeed.xyz - 0.5);
  vec3 at = start + way * out1 * (0.9 + aSeed.x * 1.9) + vec3(0.0, -0.5 * uTime * uTime * (1.0 - home), 0.0);
  at = mix(at, aTo, home) + cross(normalize(aTo + 0.01), vec3(0.0, 1.0, 0.0)) * sin(home * 3.14159) * (aSeed.y - 0.3) * 1.3;
  float size = mix(uSize, uEdge, home) * (1.0 - smoothstep(0.93, 1.0, home));
  mat3 spin = around(normalize(aSeed.xyz + 0.1), (1.0 - home) * out1 * (3.0 + aSeed.x * 7.0));
  vec3 turned = mix(1.0, 0.0, step(0.0001, out1)) > 0.5 ? mat3(uTurn) * position : spin * mat3(uTurn) * position;
  vec3 n = mix(1.0, 0.0, step(0.0001, out1)) > 0.5 ? mat3(uTurn) * normal : spin * mat3(uTurn) * normal;
  float light = 0.72 + 0.34 * max(0.0, dot(normalize(n), normalize(vec3(-0.4, 0.75, 0.55))));
  vColour = mix(aFirst, aColour, smoothstep(0.25, 0.8, home)) * light;
  gl_Position = projectionMatrix * viewMatrix * vec4(at + turned * size, 1.0);
}`;
const FRAGMENT = /* glsl */`
varying vec3 vColour;
void main() { gl_FragColor = vec4(vColour, 1.0);
  #include <colorspace_fragment>
}`;

// size: the edge of the block in units; side: how many cubes stand along it; turn: how the block stood when it broke
export function makeBurst({ size, side, turn, edge = 0.1 }) {
  const cells = [];
  for (let x = 0; x < side; x += 1) for (let y = 0; y < side; y += 1) for (let z = 0; z < side; z += 1) cells.push([x, y, z].map((v) => ((v + 0.5) / side - 0.5) * size));
  const count = cells.length, order = cells.map((_, i) => i).sort(() => Math.random() - 0.5);
  const cube = new THREE.BoxGeometry(1, 1, 1), geometry = new THREE.InstancedBufferGeometry();
  geometry.index = cube.index; geometry.setAttribute("position", cube.attributes.position); geometry.setAttribute("normal", cube.attributes.normal);
  const list = (name, width) => { const made = new THREE.InstancedBufferAttribute(new Float32Array(count * width), width); geometry.setAttribute(name, made); return made; };
  const from = list("aFrom", 3), to = list("aTo", 3), colour = list("aColour", 3), first = list("aFirst", 3), seed = list("aSeed", 4), white = new THREE.Color();
  cells.forEach((cell, i) => {
    from.setXYZ(i, ...cell); white.setRGB(0.95, 0.975, 0.99).multiplyScalar(0.93 + Math.random() * 0.07); first.setXYZ(i, white.r, white.g, white.b);
    seed.setXYZW(i, Math.random(), Math.random(), Math.random(), Math.random());
  });
  geometry.instanceCount = count;
  const uniforms = { uTime: { value: 0 }, uSize: { value: size / side }, uEdge: { value: edge }, uTurn: { value: turn } };
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ name: "burst", vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms }));
  mesh.frustumCulled = false; mesh.renderOrder = 6;
  return {
    mesh, count, uniforms, seconds: 1.25,
    // places: { from, colour } as figure.places(count) gives them
    to(places) {
      let top = -1e9, low = 1e9;
      for (let i = 1; i < places.from.length; i += 3) { top = Math.max(top, places.from[i]); low = Math.min(low, places.from[i]); }
      order.forEach((k, i) => {
        to.setXYZ(k, places.from[i * 3], places.from[i * 3 + 1], places.from[i * 3 + 2]); colour.setXYZ(k, places.colour[i * 3], places.colour[i * 3 + 1], places.colour[i * 3 + 2]);
        seed.setW(k, (top - places.from[i * 3 + 1]) / (top - low) * 0.85 + Math.random() * 0.15);
      });
      to.needsUpdate = colour.needsUpdate = seed.needsUpdate = true;
    },
    dispose() { geometry.dispose(); mesh.material.dispose(); cube.dispose(); }
  };
}

// He bursts: pieces of ice fly from where his pixels are, turn, fall and are gone. places: as figure.places(count) gives them.
const SHARD = /* glsl */`
uniform float uTime, uSize;
attribute vec3 aFrom, aColour;
attribute vec4 aSeed;
varying vec3 vColour;
mat3 around(vec3 a, float t) { float s = sin(t), c = cos(t), k = 1.0 - c; return mat3(c + a.x * a.x * k, a.y * a.x * k + a.z * s, a.z * a.x * k - a.y * s, a.x * a.y * k - a.z * s, c + a.y * a.y * k, a.z * a.y * k + a.x * s, a.x * a.z * k + a.y * s, a.y * a.z * k - a.x * s, c + a.z * a.z * k); }
void main() {
  vec3 way = normalize(vec3(aFrom.xy, aFrom.z * 0.6 + 0.25) + (aSeed.xyz - 0.5) * 1.1);
  float air = 1.0 - exp(-uTime * 3.2);
  vec3 at = aFrom + way * air * (0.6 + aSeed.w * 2.4) + vec3(0.0, 0.5 * air - 2.3 * uTime * uTime, 0.0);
  float size = uSize * (0.6 + aSeed.x * 1.5) * (1.0 - smoothstep(0.75, 1.5, uTime + aSeed.y * 0.3));
  mat3 spin = around(normalize(aSeed.zxy - 0.45), uTime * (3.0 + aSeed.w * 9.0) + aSeed.x * 6.0);
  vec3 n = spin * normal; vec3 v = normalize(cameraPosition - at);
  float shine = pow(max(0.0, dot(normalize(vec3(-0.42, 0.72, 0.62) + v), n)), 24.0);
  vColour = aColour * (0.62 + 0.5 * max(0.0, dot(n, normalize(vec3(-0.4, 0.75, 0.55))))) + shine;
  gl_Position = projectionMatrix * viewMatrix * vec4(at + spin * (position * vec3(1.0, 0.45 + aSeed.z, 0.3 + aSeed.w * 0.4)) * size, 1.0);
}`;
export function makeShatter({ places, tint, size = 0.13 }) { // tint: the colour of the pieces
  const count = places.from.length / 3, cube = new THREE.BoxGeometry(1, 1, 1), geometry = new THREE.InstancedBufferGeometry(), light = new THREE.Color(tint);
  geometry.index = cube.index; geometry.setAttribute("position", cube.attributes.position); geometry.setAttribute("normal", cube.attributes.normal);
  const colour = new Float32Array(count * 3), seed = new Float32Array(count * 4).map(() => Math.random());
  for (let i = 0; i < count; i += 1) { const k = 0.7 + Math.random() * 0.5; colour.set([light.r * k, light.g * k, light.b * k], i * 3); }
  geometry.setAttribute("aFrom", new THREE.InstancedBufferAttribute(places.from, 3)); geometry.setAttribute("aColour", new THREE.InstancedBufferAttribute(colour, 3)); geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seed, 4));
  geometry.instanceCount = count;
  const uniforms = { uTime: { value: 0 }, uSize: { value: size } };
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ name: "shatter", vertexShader: SHARD, fragmentShader: FRAGMENT, uniforms }));
  mesh.frustumCulled = false; mesh.renderOrder = 6;
  return { mesh, uniforms, seconds: 1.5, dispose() { geometry.dispose(); mesh.material.dispose(); cube.dispose(); } };
}
