// Big words of the stage. Every line is written once into one picture, as sharp as the window, and shown as often and
// wherever it is wanted, in pixels of the window: one draw call. They lie behind him or in front of him, and the pass over the
// finished picture bends and blurs them at the edges as everything else. Whoever cannot see gets the words from the page.
//
//   const letters = makeLetters({ family });
//   letters.write([{ text, size, weight, spacing }], ratio)   what can be shown; ratio: pixels of the screen for one of the window
//   letters.begin(); letters.put(line, x, y, { strong, show, scale, tilt }); letters.end()   once a frame; x: left, y: the middle of the line
//   letters.width(line); letters.before(true)   it lies in front of him
import * as THREE from "three";

const MOST = 72; // lines at a time
const VERTEX = /* glsl */`
uniform vec2 uWindow, uShift;
attribute vec4 aPlace, aPart; // middle and size in the window; the part of the picture
attribute vec3 aLook;
varying vec2 vAt, vPixel, vLook;
void main() {
  float s = sin(aLook.z), c = cos(aLook.z);
  vec2 at = aPlace.xy + mat2(c, s, -s, c) * (position.xy * aPlace.zw) + uShift;
  vAt = aPart.xy + (position.xy + 0.5) * aPart.zw;
  vPixel = at; vLook = aLook.xy;
  gl_Position = vec4(at.x / uWindow.x * 2.0 - 1.0, 1.0 - at.y / uWindow.y * 2.0, 0.0, 1.0);
}`;
const FRAGMENT = /* glsl */`
uniform sampler2D uMap;
uniform vec3 uInk;
varying vec2 vAt, vPixel, vLook; // how strong, how much of it has come
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  float there = texture2D(uMap, vAt).r;
  if (vLook.y < 1.0) { // it comes in rows of squares
    vec2 cell = floor(vPixel / 5.0); float row = hash(vec2(cell.y, 3.0));
    if (hash(vec2(floor(cell.x / (1.0 + floor(row * 4.0))), cell.y)) * 0.7 + row * 0.3 > vLook.y * 1.02) discard;
  }
  gl_FragColor = vec4(uInk, there * vLook.x);
  if (gl_FragColor.a < 0.004) discard;
  #include <colorspace_fragment>
}`;

export function makeLetters({ family }) {
  const canvas = document.createElement("canvas"), pen = canvas.getContext("2d");
  const uniforms = { uMap: { value: null }, uInk: { value: new THREE.Color(0, 0, 0) }, uWindow: { value: new THREE.Vector2(1, 1) }, uShift: { value: new THREE.Vector2() } };
  const quad = new THREE.PlaneGeometry(1, 1), geometry = new THREE.InstancedBufferGeometry();
  geometry.index = quad.index; geometry.setAttribute("position", quad.attributes.position);
  const list = (name, width) => { const made = new THREE.InstancedBufferAttribute(new Float32Array(MOST * width), width); made.setUsage(THREE.DynamicDrawUsage); geometry.setAttribute(name, made); return made; };
  const place = list("aPlace", 4), part = list("aPart", 4), look = list("aLook", 3);
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ name: "letters", vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, side: THREE.DoubleSide, blending: THREE.CustomBlending, depthTest: false, depthWrite: false })); // it blends and is not "transparent": those are drawn last, over him
  mesh.frustumCulled = false; mesh.renderOrder = -5;
  let lines = [], n = 0;

  const font = ({ size, weight = 600 }, ratio = 1) => `${weight} ${size * ratio}px ${family}`;
  const set = (line, ratio = 1) => { pen.font = font(line, ratio); pen.letterSpacing = `${(line.spacing ?? -0.035) * line.size * ratio}px`; pen.fontKerning = "normal"; };
  const measure = (line) => { set(line); return pen.measureText(line.text).width; };

  function write(texts, ratio) {
    const wide = Math.max(1, ...texts.map((line) => Math.ceil(measure(line) * ratio) + 8)), width = Math.min(8192, Math.max(wide, Math.min(2048, texts.length * wide)));
    let x = 0, y = 0, row = 0;
    lines = texts.map((line) => {
      const w = Math.ceil(measure(line) * ratio) + 8, h = Math.ceil(line.size * 1.36 * ratio);
      if (x + w > width) { x = 0; y += row; row = 0; }
      const one = { line, x, y, w, h, width: (w - 8) / ratio }; x += w; row = Math.max(row, h);
      return one;
    });
    canvas.width = width; canvas.height = Math.max(1, y + row);
    pen.fillStyle = "#000"; pen.fillRect(0, 0, canvas.width, canvas.height); pen.fillStyle = "#fff"; pen.textBaseline = "alphabetic";
    for (const { line, x: left, y: top, h } of lines) { set(line, ratio); pen.fillText(line.text, left + 4, top + h / 2 + line.size * 0.355 * ratio); } // the middle of the capitals is the middle of the line
    uniforms.uMap.value?.dispose();
    const map = new THREE.CanvasTexture(canvas); map.format = THREE.RedFormat; map.generateMipmaps = false; map.minFilter = map.magFilter = THREE.LinearFilter; map.flipY = false;
    uniforms.uMap.value = map;
    for (const one of lines) { one.part = [one.x / canvas.width, one.y / canvas.height, one.w / canvas.width, one.h / canvas.height]; one.ratio = ratio; }
  }
  return {
    mesh, uniforms, write, measure,
    width: (line) => lines[line]?.width ?? 0,
    before(yes) { mesh.renderOrder = yes ? 9 : -5; mesh.layers.set(yes ? 1 : 0); }, // before him or behind him; ice does not see what is before it
    begin() { n = 0; },
    put(line, x, y, { strong = 1, show = 1, scale = 1, tilt = 0 } = {}) {
      const one = lines[line]; if (!one || n >= MOST || show <= 0 || strong <= 0) return;
      const w = one.w / one.ratio * scale, h = one.h / one.ratio * scale;
      place.setXYZW(n, x - 4 / one.ratio * scale + w / 2, y, w, h); part.setXYZW(n, ...one.part); look.setXYZ(n, strong, show, tilt);
      n += 1;
    },
    end() { geometry.instanceCount = n; mesh.visible = n > 0; place.needsUpdate = part.needsUpdate = look.needsUpdate = true; },
    dispose() { uniforms.uMap.value?.dispose(); geometry.dispose(); quad.dispose(); mesh.material.dispose(); }
  };
}
// The fonts of the page come when something is written in them: this waits for those of these words.
export const fontsFor = (family, text, weights = [600]) => Promise.all(weights.map((weight) => document.fonts.load(`${weight} 40px ${family}`, text))).catch(() => {});
// Words in lines no wider than this. Short words hang on to the next one, as good typesetting wants it,
export function linesOf(text, wide, measure) {
  const words = text.replace(/(^| )(\S{1,2}) /g, "$1$2\u00a0").replace(/ —/g, "\u00a0—").split(" "), out = []; // and no line begins with a dash
  let line = "";
  for (const word of words) { const next = line ? `${line} ${word}` : word; if (line && measure(next) > wide) { out.push(line); line = word; } else line = next; }
  if (line) out.push(line);
  return out;
}
