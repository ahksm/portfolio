// The one pass over the finished picture. Towards the upper and the lower edge of the window everything opens outwards like
// the rim of a drum and tears into a soft blur in which the colours come apart. It also draws the field of the loader and
// opens it in pixels, and puts the little window of the other world into its corner.
import * as THREE from "three";

const VERTEX = /* glsl */`
varying vec2 vUv;
void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const FRAGMENT = /* glsl */`
uniform sampler2D uPicture;
uniform vec3 uField, uTop, uFoot;
uniform vec3 uVeil; // how thick, and from where to the upper and to the lower edge
uniform float uRim, uOpen, uCell, uRound;
uniform vec2 uSize, uWords; // uWords: how far the words at the upper edge go in from the left, where those at the right begin
varying vec2 vUv;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec2 from = vUv - 0.5;
  float d = clamp((abs(from.y) - (0.5 - uRim)) / uRim, 0.0, 1.0), t = d * d * (1.6 - 0.6 * d);
  vec3 colour;
  if (t < 0.0005) colour = texture2D(uPicture, vUv).rgb;
  else {
    vec3 sum = vec3(0.0), weight = vec3(0.0);
    float shift = (hash(gl_FragCoord.xy) - 0.5) * 0.7, up = sign(from.y);
    for (int i = 0; i < TAPS; i++) {
      float k = (float(i) + 0.5 + shift) / float(TAPS), off = k - 0.5;
      // Red bends least and blue most, as in glass.
      vec3 share = clamp(vec3(1.0 - abs(k - 0.24) * 2.3, 1.0 - abs(k - 0.5) * 2.3, 1.0 - abs(k - 0.76) * 2.3), 0.0, 1.0) + 0.02;
      vec2 at = vec2(from.x / (1.0 + t * (0.42 + off * 0.5)), up * (0.5 - uRim + uRim * (d - t * (0.42 + off * 0.62))));
      sum += texture2D(uPicture, at + 0.5).rgb * share; weight += share;
    }
    colour = sum / weight;
    float grey = dot(colour, vec3(0.2126, 0.7152, 0.0722)); // what is torn keeps its colour, or it would be a dirty smear
    colour = max(vec3(0.0), mix(vec3(grey), colour, 1.0 + 0.8 * t));
  }
  // Mist of the background's own colour at both edges, so that the small words there can be read over whatever passes.
  // In a dark world it is thicker: a pale card shines through mist of night far more than a dark one through snow. At the
  // upper edge it is thick only where there are words; between them, over his head, the cards tear in their full colour.
  vec3 mist = from.y > 0.0 ? uTop : uFoot; float night = 1.0 - smoothstep(0.1, 0.5, mist.g), behind = 0.5;
  if (from.y > 0.0) behind = max(1.0 - smoothstep(uWords.x, uWords.x + 0.08, vUv.x), smoothstep(uWords.y - 0.08, uWords.y, vUv.x));
  colour = mix(colour, mist, min(uVeil.x * mix(0.5, 1.5, behind) * (1.0 + 0.5 * night), 0.94) * smoothstep(from.y > 0.0 ? uVeil.y : uVeil.z, 0.96 - max(0.06 * night, 0.05 * behind * step(0.0, from.y)), abs(from.y) * 2.0));
  if (uOpen < 1.0) { // the field of the loader leaves in squares, from the middle outwards
    vec2 cell = floor(gl_FragCoord.xy / uCell), middle = floor(uSize * 0.5 / uCell);
    float far = length((cell - middle) * uCell) / length(uSize * 0.5), edge = uOpen * 1.5 - far - hash(cell) * 0.42;
    if (edge < 0.0) colour = uField * (1.0 + 0.35 * smoothstep(-0.12, 0.0, edge) * step(0.001, uOpen));
  }
  if (uRound > 0.0) { vec2 corner = max(abs(from * uSize) - uSize * 0.5 + uRound, 0.0); if (corner.x > 0.0 && corner.y > 0.0 && corner.x + corner.y > uRound) discard; }
  gl_FragColor = vec4(colour, 1.0);
  #include <colorspace_fragment>
}`;

export function makePost({ phone }) {
  const uniforms = { uPicture: { value: null }, uField: { value: new THREE.Color("#0f9f5c") }, uTop: { value: new THREE.Color(1, 1, 1) }, uFoot: { value: new THREE.Color(1, 1, 1) }, uVeil: { value: phone ? new THREE.Vector3(0.86, 0.6, 0.6) : new THREE.Vector3(0.62, 0.8, 0.8) }, uRim: { value: phone ? 0.065 : 0.09 }, uOpen: { value: 1 }, uCell: { value: 24 }, uRound: { value: 0 }, uWords: { value: new THREE.Vector2(1, 0) }, uSize: { value: new THREE.Vector2(1, 1) } };
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const material = new THREE.ShaderMaterial({ name: "post", vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, defines: { TAPS: phone ? 10 : 20 }, depthTest: false, depthWrite: false });
  const mesh = new THREE.Mesh(geometry, material), scene = new THREE.Scene(), camera = new THREE.Camera();
  mesh.frustumCulled = false; scene.add(mesh);
  const target = (samples) => { const made = new THREE.WebGLRenderTarget(4, 4, { samples, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }); made.texture.colorSpace = THREE.SRGBColorSpace; return made; };
  const picture = target(4), VEIL = uniforms.uVeil.value.clone();
  let small = null; const backs = [null, null];
  return {
    uniforms, picture,
    // Where the mist at the upper edge begins: a section with words of its own up there wants it higher (0..1 from the middle).
    mist(from, k) { const veil = uniforms.uVeil.value; veil.y += ((from ? Math.max(from, VEIL.y) : VEIL.y) - veil.y) * k; },
    size(width, height, cell) { picture.setSize(width, height); uniforms.uCell.value = cell; },
    small(width, height) { small ??= target(2); small.setSize(width, height); return small; },
    // The picture without him, for ice. The little window has one of its own, or it would be made anew twice a frame.
    behind(width, height, of) { const i = of === picture ? 0 : 1, back = backs[i] ??= target(0); back.setSize(width, height); return back; },
    draw(renderer) {
      uniforms.uPicture.value = picture.texture; uniforms.uSize.value.set(picture.width, picture.height); uniforms.uRound.value = 0;
      renderer.setRenderTarget(null); renderer.render(scene, camera);
    },
    // rect: [x, y, width, height] in the pixels of the canvas, y from below
    drawSmall(renderer, rect, round, scale) {
      const open = uniforms.uOpen.value, veil = uniforms.uVeil.value.x;
      uniforms.uPicture.value = small.texture; uniforms.uSize.value.set(rect[2], rect[3]); uniforms.uRound.value = round; uniforms.uOpen.value = 1; uniforms.uVeil.value.x = 0;
      renderer.setRenderTarget(null); renderer.setViewport(...rect.map((v) => v / scale)); renderer.autoClear = false;
      renderer.render(scene, camera);
      renderer.autoClear = true; uniforms.uOpen.value = open; uniforms.uVeil.value.x = veil;
    },
    dispose() { geometry.dispose(); material.dispose(); picture.dispose(); small?.dispose(); for (const back of backs) back?.dispose(); }
  };
}
