// What is behind everything: the paper with a cold breath in it, the grid on the inside of a drum far around, the stars of
// the End. One triangle over the whole window; the drum is worked out for every ray, so it has no ends and no corners. A new
// world comes from the top behind a line of pixels, at the same time as he changes.
import * as THREE from "three";

const VERTEX = /* glsl */`
uniform mat4 uBack;
varying vec3 vWay;
varying float vHigh;
void main() {
  vHigh = position.y;
  vec4 far = uBack * vec4(position.xy, 1.0, 1.0);
  vWay = far.xyz / far.w - cameraPosition;
  gl_Position = vec4(position.xy, 1.0, 1.0);
}`;
const FRAGMENT = /* glsl */`
uniform vec3 uPaper, uBreath, uGrid, uWasPaper, uWasBreath, uWasGrid;
uniform float uStars, uWasStars, uLine, uCell, uTime, uTurn, uPixel;
varying vec3 vWay;
varying float vHigh;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec3 way = normalize(vWay), at = cameraPosition;
  const float R = 18.0;
  float a = dot(way.xz, way.xz), b = dot(at.xz, way.xz), c = dot(at.xz, at.xz) - R * R;
  vec3 hit = at + way * ((-b + sqrt(b * b - a * c)) / a);
  float turn = atan(hit.x, -hit.z);
  vec2 cell = vec2(turn * 30.0 / 6.2831853 + uTurn * 0.05, hit.y / 3.7 - uTurn * 0.06);
  vec2 wide = fwidth(cell) * uPixel, line = 1.0 - smoothstep(wide * 0.35, wide * 1.25, abs(fract(cell - 0.5) - 0.5));
  // The breath: two slow clouds, stronger towards the feet of the window.
  vec2 drift = vec2(hit.x * 0.11, hit.y * 0.16);
  float cloud = soft(drift + vec2(uTime * 0.02, -uTime * 0.03)) * 0.6 + soft(drift * 2.1 - vec2(uTime * 0.03, uTime * 0.02)) * 0.4;
  float low = smoothstep(9.0, -13.0, hit.y), side = smoothstep(4.0, 20.0, abs(hit.x));
  vec3 paper = uPaper, breath = uBreath, grid = uGrid;
  float stars = uStars, spark = 0.0;
  if (uLine > -1.2) { // below the line it is still the world before
    vec2 square = floor(gl_FragCoord.xy / uCell);
    float over = vHigh + (hash(vec2(floor(square.x / (1.0 + 3.0 * hash(vec2(square.y, 3.0)))), square.y)) - 0.5) * 0.34 - uLine;
    if (over < 0.0) { paper = uWasPaper; breath = uWasBreath; grid = uWasGrid; stars = uWasStars; }
    spark = smoothstep(0.05, 0.0, abs(over));
  }
  vec3 colour = mix(paper, breath, clamp(smoothstep(0.38, 0.95, cloud) * 0.26 + low * low * 0.42 + side * 0.24, 0.0, 1.0));
  colour = mix(colour, grid, max(line.x, line.y) * 0.75);
  colour = mix(colour, breath, spark);
  if (stars > 0.0) {
    vec2 sky = vec2(turn * 26.0, hit.y * 1.35), place = floor(sky);
    float has = step(0.86, hash(place)), size = 0.03 + 0.09 * hash(place + 7.0) * hash(place + 3.0);
    vec2 off = abs(fract(sky) - 0.2 - 0.6 * vec2(hash(place + 1.0), hash(place + 2.0)));
    float star = has * step(max(off.x, off.y), size) * (0.45 + 0.55 * sin(uTime * (0.5 + hash(place + 5.0)) + hash(place + 9.0) * 6.28));
    colour += mix(vec3(0.95, 0.93, 0.7), vec3(0.72, 0.5, 1.0), hash(place + 4.0)) * max(0.0, star) * stars * 0.8;
  }
  colour += (hash(gl_FragCoord.xy) - 0.5) / 255.0; // or the soft colours show their steps
  gl_FragColor = vec4(colour, 1.0);
  #include <colorspace_fragment>
}`;

export function makeBackdrop() {
  const uniforms = { uBack: { value: new THREE.Matrix4() }, uPaper: { value: null }, uBreath: { value: null }, uGrid: { value: null }, uStars: { value: 0 }, uWasPaper: { value: new THREE.Color() }, uWasBreath: { value: new THREE.Color() }, uWasGrid: { value: new THREE.Color() }, uWasStars: { value: 0 }, uLine: { value: -9 }, uCell: { value: 24 }, uTime: { value: 0 }, uTurn: { value: 0 }, uPixel: { value: 1 } };
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ name: "backdrop", vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, depthWrite: false, depthTest: false }));
  mesh.frustumCulled = false; mesh.renderOrder = -10;
  return {
    mesh, uniforms,
    // was, line: the world before and how far down the new one has come (1 the top of the window, -1 its foot)
    frame(camera, palette, time, turn, was = null, line = -9) {
      uniforms.uBack.value.copy(camera.matrixWorld).multiply(camera.projectionMatrixInverse);
      uniforms.uPaper.value = palette.paper; uniforms.uBreath.value = palette.breath; uniforms.uGrid.value = palette.grid;
      uniforms.uLine.value = was ? line : -9;
      if (was) { uniforms.uWasPaper.value = was.paper; uniforms.uWasBreath.value = was.breath; uniforms.uWasGrid.value = was.grid; uniforms.uWasStars.value = was.stars; }
      uniforms.uStars.value = palette.stars; uniforms.uTime.value = time; uniforms.uTurn.value = turn;
    },
    dispose() { geometry.dispose(); mesh.material.dispose(); }
  };
}
