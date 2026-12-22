// The cards of the helix: a picture bent like the drum it hangs on, its corners cut off in pixels as the frames of the game
// are. Seen from behind it shows the same picture and not its mirror image; far away it goes pale. In "Zero gravity" light
// and dark change places, the colours stay.
import * as THREE from "three";

const CARD = { width: 1.44, height: 0.96 };
const FRAGMENT = /* glsl */`
uniform sampler2D uMap;
uniform vec3 uPaper, uEmpty;
uniform float uHas, uFar, uNegative, uShow, uLift, uDim;
varying vec2 vUv;
varying vec3 vNormal, vAt;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec2 uv = gl_FrontFacing ? vUv : vec2(1.0 - vUv.x, vUv.y);
  // The corners: two steps of a pixel each.
  vec2 pixel = min(uv, 1.0 - uv) * vec2(72.0, 48.0);
  if ((pixel.x < 1.0 && pixel.y < 2.0) || (pixel.x < 2.0 && pixel.y < 1.0)) discard;
  vec3 c = uEmpty;
  if (uShow < 1.0) { // it comes in big pixels that get smaller
    float size = uShow < 0.35 ? 6.0 : uShow < 0.6 ? 12.0 : uShow < 0.8 ? 24.0 : 48.0;
    vec2 cell = floor(uv * vec2(size * 1.5, size));
    if (hash(cell + size) > uShow * 1.9) discard;
    if (uHas > 0.5) c = textureLod(uMap, (cell + 0.5) / vec2(size * 1.5, size), 2.0).rgb;
  } else if (uHas > 0.5) c = texture2D(uMap, uv).rgb;
  if (pixel.x < 1.0 || pixel.y < 1.0) c = c * 0.72; // a rim one pixel wide, or a white picture has no edge on white
  float grey = dot(c, vec3(0.2126, 0.7152, 0.0722));
  if (uNegative > 0.0) {
    vec3 seen = pow(max(c, 0.0), vec3(1.0 / 2.2)); float low = min(seen.r, min(seen.g, seen.b)), high = max(seen.r, max(seen.g, seen.b));
    vec3 other = pow(clamp(seen + 1.0 - low - high, 0.0, 1.0), vec3(2.2)); // light and dark change places, the hue stays
    c = mix(c, other * vec3(0.92, 0.86, 1.0) + vec3(0.012, 0.004, 0.022), uNegative);
  }
  vec3 n = normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0);
  c *= 0.93 + 0.1 * clamp(dot(n, normalize(vec3(-0.35, 0.6, 0.72))), 0.0, 1.0) + uLift * 0.05;
  c = mix(c, vec3(grey), uFar * 0.2);
  c = mix(c, uPaper, max(uFar * 0.4, uDim));
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`;
const VERTEX = /* glsl */`
varying vec2 vUv;
varying vec3 vNormal, vAt;
void main() {
  vUv = uv; vNormal = mat3(modelMatrix) * normal;
  vec4 at = modelMatrix * vec4(position, 1.0); vAt = at.xyz;
  gl_Position = projectionMatrix * viewMatrix * at;
}`;

// One bent sheet for all cards: its middle is the origin, it faces +z, radius is that of the drum.
export function cardSheet(radius) {
  const geometry = new THREE.PlaneGeometry(CARD.width, CARD.height, 14, 1), at = geometry.attributes.position, normal = geometry.attributes.normal;
  for (let i = 0; i < at.count; i += 1) {
    const turn = at.getX(i) / radius;
    at.setXYZ(i, Math.sin(turn) * radius, at.getY(i), Math.cos(turn) * radius - radius);
    normal.setXYZ(i, Math.sin(turn), 0, Math.cos(turn));
  }
  geometry.computeBoundingSphere();
  return geometry;
}

const pen = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
pen.canvas.width = pen.canvas.height = 4;
// The colour a card throws on him: that of its picture, with the greys left out, brightened.
function colourOf(image, out) {
  pen.drawImage(image, 0, 0, 4, 4);
  const { data } = pen.getImageData(0, 0, 4, 4);
  let r = 0, g = 0, b = 0, sum = 0.001;
  for (let i = 0; i < data.length; i += 4) { const [x, y, z] = [data[i], data[i + 1], data[i + 2]], w = 0.12 + (Math.max(x, y, z) - Math.min(x, y, z)) / 255; r += x * w; g += y * w; b += z * w; sum += w; }
  out.setRGB(r / sum / 255, g / sum / 255, b / sum / 255, THREE.SRGBColorSpace);
  const top = Math.max(out.r, out.g, out.b, 0.05);
  return out.multiplyScalar(Math.min(4, 0.85 / top));
}

const loader = new THREE.TextureLoader();
export function makeCard(sheet, address, { aniso = 4 } = {}) {
  const uniforms = { uMap: { value: null }, uHas: { value: 0 }, uPaper: { value: new THREE.Color(1, 1, 1) }, uEmpty: { value: new THREE.Color("#dfe8ef") }, uFar: { value: 0 }, uNegative: { value: 0 }, uShow: { value: 0 }, uLift: { value: 0 }, uDim: { value: 0 } };
  const material = new THREE.ShaderMaterial({ name: "card", vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(sheet, material), glow = new THREE.Color(0, 0, 0);
  const loaded = new Promise((done) => {
    if (!address) { done(false); return; }
    loader.load(address, (map) => {
      map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = aniso;
      uniforms.uMap.value = map; uniforms.uHas.value = 1; colourOf(map.image, glow);
      done(true);
    }, undefined, () => done(false));
  });
  return { mesh, uniforms, glow, loaded, dispose() { uniforms.uMap.value?.dispose(); material.dispose(); } };
}
