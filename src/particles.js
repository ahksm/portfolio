// The game's particles: one pool, one draw call, the pictures from textures/particle/.
//
//   game.particles.burst("heart", creature.pos, { count: 7, spread: [0.4, 0.5, 0.4] })
//   game.particles.burst("block:gold_block", [x, y, z], { count: 20 })   pieces of a block
//   game.particles.burst("item:snowball", at)                            pieces of an item
//   game.particles.firework(at, { shape: "creeper", colors: [0x3cb043] })
import * as THREE from "three";
import { SKY_GLSL, light } from "./sky.js";

const POOL = 4000, STRIDE = 16;
const FAR = 48;
const { random, sin, cos, max, min, PI } = Math;
const between = (a, b) => a + random() * (b - a);
const series = (name, from, to) => Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => `particle/${name}_${from + Math.sign(to - from) * i}`);
const FADING = series("generic", 7, 0), GLITTER = series("glitter", 7, 0), SPARK = series("spark", 7, 0);
const gray = (a, b) => () => { const g = between(a, b); return [g, g, g]; };
const CONFETTI = [[0.9, 0.06, 0.06], [1, 0.62, 0.02], [0.1, 0.72, 0.08], [0.04, 0.4, 0.95], [0.9, 0.16, 0.6], [0.95, 0.95, 0.95]]; // linear

// life in ticks, size in blocks (half the width, as in the game), drag per tick, fall: gravity (1 = 0.04 blocks per
// tick and tick), speed: random, in blocks per tick, rise: added upwards, frames: played over the life, glow: not lit.
const KINDS = {
  heart: { frames: ["particle/heart"], life: () => 16, size: () => between(0.15, 0.3), drag: 0.86, speed: 0.02, rise: 0.1, grow: true, count: 7, spread: [0.5, 0.4, 0.5] },
  angry: { frames: ["particle/angry"], life: () => 16, size: () => between(0.15, 0.3), drag: 0.86, speed: 0.02, rise: 0.1, grow: true, count: 5, spread: [0.5, 0.4, 0.5] },
  note: { frames: ["particle/note"], life: () => 12, size: () => between(0.15, 0.26), drag: 0.8, speed: 0.01, rise: 0.13, grow: true, glow: 1, count: 1 },
  flame: { frames: ["particle/flame"], life: () => 8 / between(0.2, 1) + 4, size: () => between(0.1, 0.2), drag: 0.96, speed: 0.012, rise: 0.01, shrink: 0.5, glow: 1, count: 3 },
  soul_flame: { frames: ["particle/soul_fire_flame"], life: () => 8 / between(0.2, 1) + 4, size: () => between(0.1, 0.2), drag: 0.96, speed: 0.012, rise: 0.01, shrink: 0.5, glow: 1, count: 3 },
  smoke: { frames: FADING, color: gray(0, 0.3), life: () => 8 / between(0.2, 1), size: () => between(0.075, 0.15), drag: 0.96, fall: -0.1, speed: 0.015, count: 4 },
  large_smoke: { frames: FADING, color: gray(0, 0.3), life: () => 8 / between(0.2, 1) * 2.5, size: () => between(0.2, 0.4), drag: 0.96, fall: -0.1, speed: 0.015, count: 4 },
  campfire: { frames: series("big_smoke", 0, 11), still: true, life: () => between(80, 130), size: () => between(0.3, 0.6), drag: 1, speed: 0.004, rise: 0.07, alpha: 0.9, fade: 0.5, count: 1 },
  poof: { frames: FADING, color: gray(0.7, 1), life: () => 16 / between(0.2, 1) + 2, size: () => 0.1 * (random() * random() * 6 + 1), drag: 0.9, fall: -0.1, speed: 0.05, count: 14, spread: 0.5 },
  snow: { frames: FADING, color: () => [0.923, 0.964, 0.999], life: () => 16 / between(0.2, 1) + 2, size: () => 0.1 * (random() * random() * 4 + 0.8), drag: 0.95, fall: 0.225, speed: 0.03, count: 6, spread: 0.3 },
  crit: { frames: ["particle/critical_hit"], color: gray(0.6, 0.9), life: () => max(6 / between(0.6, 1.4), 1) + 4, size: () => between(0.075, 0.15), drag: 0.7, fall: 0.5, speed: 0.3, count: 12, spread: 0.4 },
  magic_crit: { frames: ["particle/enchanted_hit"], color: () => [0.3 * between(0.6, 0.9), 0.8 * between(0.6, 0.9), between(0.6, 0.9)], life: () => 10, size: () => between(0.075, 0.15), drag: 0.7, fall: 0.5, speed: 0.3, count: 12, spread: 0.4 },
  glint: { frames: ["particle/glint"], life: () => 20 / between(0.2, 1), size: () => between(0.06, 0.16), drag: 0.99, speed: 0.01, count: 10, spread: 0.6 }, // a happy villager
  bubble: { frames: ["particle/bubble"], life: () => 8 / between(0.2, 1), size: () => between(0.04, 0.12), drag: 0.85, fall: -0.4, speed: 0.02, count: 4, spread: 0.4 },
  bubble_pop: { frames: series("bubble_pop", 0, 4), life: () => 5, size: () => between(0.1, 0.2), drag: 0.9, speed: 0.01, count: 1 },
  splash: { frames: series("splash", 0, 3), still: true, life: () => 8 / between(0.2, 1), size: () => between(0.07, 0.12), drag: 0.98, fall: 1, speed: 0.08, rise: 0.12, collide: true, tint: [0.35, 0.5, 0.95], count: 14, spread: 0.4 },
  spark: { frames: SPARK, life: () => between(48, 60), size: () => between(0.075, 0.15), drag: 0.91, fall: 0.1, speed: 0.25, glow: 1, fadeHalf: true, count: 40 },
  glitter: { frames: GLITTER, life: () => between(60, 72), size: () => between(0.075, 0.15), drag: 0.91, fall: 0.012, speed: 0.04, glow: 1, fadeHalf: true, count: 8, spread: 0.4 },
  totem: { frames: GLITTER, color: () => (random() < 0.25 ? [between(0.6, 0.8), between(0.6, 0.9), between(0, 0.2)] : [between(0.1, 0.3), between(0.4, 0.7), between(0, 0.2)]), life: () => between(60, 72), size: () => between(0.075, 0.15), drag: 0.6, fall: 1.25, speed: 0.5, rise: 0.2, glow: 1, fadeHalf: true, count: 60 },
  spell: { frames: series("spell", 7, 0), life: () => 8 / between(0.2, 1), size: () => between(0.075, 0.15), drag: 0.96, fall: -0.1, speed: 0.02, rise: 0.04, count: 8, spread: 0.5 },
  portal: { frames: series("generic", 0, 7), still: true, color: () => { const g = between(0.4, 1); return [g * 0.9, g * 0.3, g]; }, life: () => between(40, 50), size: () => between(0.1, 0.14), drag: 0.96, speed: 0.06, grow: true, glow: 0.7, count: 12, spread: 0.6 },
  rune: { frames: "abcdefghijklmnopqrstuvwxyz".split("").map((l) => `particle/sga_${l}`), still: true, color: () => { const g = between(0.4, 1); return [g * 0.9, g * 0.9, g]; }, life: () => between(30, 40), size: () => between(0.04, 0.1), drag: 0.95, speed: 0.04, glow: 0.6, count: 8, spread: 1 },
  lava: { frames: ["particle/lava"], life: () => 16 / between(0.2, 1), size: () => between(0.02, 0.22), drag: 0.999, fall: 0.75, speed: 0.04, rise: 0.22, shrink: 1, glow: 1, collide: true, count: 4 },
  explosion: { frames: series("explosion", 0, 15), life: () => between(6, 10), size: () => between(0.8, 1.6), drag: 0.9, speed: 0.02, glow: 0.6, count: 8, spread: 1.2 },
  flash: { frames: ["particle/flash"], life: () => 4, size: () => 3, drag: 1, speed: 0, glow: 1, alpha: 0.6, fade: 1, count: 1 },
  sweep: { frames: series("sweep", 0, 7), life: () => 4, size: () => 1, drag: 1, speed: 0, count: 1 },
  petal: { frames: series("cherry", 0, 11), still: true, life: () => between(120, 200), size: () => between(0.05, 0.075), drag: 0.98, fall: 0.03, speed: 0.02, sway: 0.004, collide: true, count: 3, spread: 1 },
  // The lush cave: spores in the air, water that gathers at the point of a stalactite and falls.
  spore: { frames: ["particle/generic_0"], color: () => [0.08, 0.22, 0.045], life: () => between(140, 240), size: () => between(0.03, 0.07), drag: 1, fall: 0, speed: 0.006, rise: -0.012, fade: 0.3, glow: 0.35, count: 1 },
  drip: { frames: ["particle/drip_hang"], life: () => 40, size: () => 0.11, drag: 1, speed: 0, tint: [0.2, 0.4, 1], glow: 0.25, count: 1 },
  drop: { frames: ["particle/drip_fall"], life: () => 60, size: () => 0.1, drag: 0.98, fall: 1.2, speed: 0, collide: true, tint: [0.2, 0.4, 1], glow: 0.25, count: 1 },
  firefly: { frames: ["particle/firefly"], life: () => between(40, 80), size: () => 0.1, drag: 0.96, speed: 0.02, glow: 1, fade: 0.5, count: 3, spread: 1 },
  confetti: { frames: ["confetti"], color: () => CONFETTI[Math.floor(random() * CONFETTI.length)].slice(), life: () => between(60, 110), size: () => between(0.03, 0.06), drag: 0.88, fall: 0.16, speed: 0.4, rise: 0.22, sway: 0.006, collide: true, count: 60, spread: 0.2 },
  thrown: { frames: ["particle/flash"], life: () => 1e6, size: () => 0.25, drag: 1, speed: 0, count: 1 }, // an item in the air; whoever throws it moves it
  crumb: { life: () => 4 / between(0.1, 1) + 4, size: () => between(0.05, 0.1), drag: 0.98, fall: 1, speed: 0.08, rise: 0.1, collide: true, count: 12, spread: 0.3 } // a piece of an item or a block
};

export function createParticles({ scene, camera, world, entities }) {
  const { places, texture } = entities;
  entities.paint("confetti", 4, 4, (context) => { context.fillStyle = "#fff"; context.fillRect(0, 0, 4, 4); context.fillStyle = "#ddd"; context.fillRect(0, 2, 4, 2); });
  const buffer = new THREE.InstancedInterleavedBuffer(new Float32Array(POOL * STRIDE), STRIDE);
  buffer.setUsage(THREE.DynamicDrawUsage);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  ["aAt", "aRect", "aTint", "aLit"].forEach((name, i) => geometry.setAttribute(name, new THREE.InterleavedBufferAttribute(buffer, 4, i * 4)));
  geometry.instanceCount = 0;
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: { ...light, uMap: { value: texture }, uAtlas: { value: new THREE.Vector2(texture.image.width, texture.image.height) } },
    transparent: true, depthWrite: false,
    vertexShader: /* glsl */`
      attribute vec4 aAt, aRect, aTint, aLit; uniform vec2 uAtlas; varying vec2 vUv; varying vec4 vTint; varying vec3 vWorld, vLit;
      void main() {
        vec3 right = vec3(viewMatrix[0].x, viewMatrix[1].x, viewMatrix[2].x), up = vec3(viewMatrix[0].y, viewMatrix[1].y, viewMatrix[2].y);
        vWorld = aAt.xyz + (right * position.x + up * position.y) * aAt.w;
        vUv = (aRect.xy + clamp(vec2(position.x, -position.y) * 0.5 + 0.5, 0.002, 0.998) * aRect.zw) / uAtlas;
        vTint = aTint; vLit = aLit.xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uMap; varying vec2 vUv; varying vec4 vTint; varying vec3 vWorld, vLit;
      ${SKY_GLSL}
      void main() {
        vec4 t = texture2D(uMap, vUv);
        if (t.a * vTint.a < 0.02) discard;
        vec3 c = t.rgb * vTint.rgb;
        vec3 lit = (uSkyLight + uSunColor * 0.3) * pow(vLit.x, 1.7) + uLampColor * pow(vLit.y, 3.0) + 0.03;
        c *= mix(lit, vec3(1.25 + 1.6 * step(1.5, vLit.z)), min(vLit.z, 1.0)); // sparks of a rocket are bright enough to bloom
        gl_FragColor = vec4(applyFog(c, vWorld - cameraPosition), t.a * vTint.a);
        #include <colorspace_fragment>
      }`
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  scene.add(mesh);

  const pool = []; // the living ones, the rest waits in `spare`
  const spare = [];
  const point = (at) => (Array.isArray(at) ? at : [at.x, at.y, at.z]);

  function spawn(type, x, y, z, options = {}) {
    if (pool.length >= POOL) return null;
    const p = spare.pop() ?? {};
    const speed = options.speed ?? type.speed ?? 0, [vx, vy, vz] = options.velocity ?? [0, 0, 0];
    // As in the game: a random direction, most of them slow.
    const dx = between(-1, 1), dy = between(-1, 1), dz = between(-1, 1), length = Math.hypot(dx, dy, dz) || 1, v = speed * (random() + random() + 0.2) * 0.8 / length;
    const tint = options.color !== undefined ? rgb(options.color) : type.color?.() ?? type.tint ?? [1, 1, 1];
    Object.assign(p, {
      type, x, y, z, vx: vx + dx * v, vy: vy + dy * v + (options.rise ?? type.rise ?? 0), vz: vz + dz * v, age: 0, life: (options.life ?? type.life()) | 0 || 1,
      size: type.size() * (options.size ?? 1), tint, frame: type.still ? Math.floor(random() * type.frames.length) : 0, place: options.place, trail: options.trail, twinkle: options.twinkle,
      fade: options.fade === undefined ? null : rgb(options.fade), glow: options.glow ?? type.glow ?? 0, light: world.lightAt(x, y, z), rest: false
    });
    pool.push(p);
    return p;
  }
  const colour = new THREE.Color();
  const rgb = (value) => (Array.isArray(value) ? value : colour.set(value).toArray());

  /**
   * kind: a key of KINDS, "block:<name>" or "item:<name>". at: the middle, a Vector3 or [x, y, z].
   * options: count, spread (half the box they start in, a number or [x, y, z]), speed, velocity [x, y, z] in blocks per
   * tick, rise, color (0xrrggbb or [r, g, b], linear), size (factor), life (ticks), glow (0..1); of a block: from, what world.pixelsOf() says of it.
   */
  function burst(kind, at, options = {}) {
    const [cx, cy, cz] = point(at);
    if (Math.hypot(cx - camera.position.x, cy - camera.position.y, cz - camera.position.z) > (options.range ?? FAR)) return;
    const [source, name] = kind.split(":");
    if (name) {
      const path = `${source}/${name}`;
      if (!places[path] && options.from) entities.paint(path, 16, 16, (context) => { const cut = Object.assign(document.createElement("canvas"), { width: 16, height: 16 }); cut.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(options.from.data), 16, 16), 0, 0); context.drawImage(cut, 0, 0); });
      if (!places[path]) { entities.picture(path).then(() => burst(kind, [cx, cy, cz], options), () => {}); return; }
    }
    const type = name ? KINDS.crumb : KINDS[kind];
    if (!type) return;
    const spread = options.spread ?? type.spread ?? 0.1, [sx, sy, sz] = Array.isArray(spread) ? spread : [spread, spread, spread];
    for (let i = options.count ?? type.count; i > 0; i -= 1) {
      let { place } = options;
      if (name) { const [x, y, w, h] = places[`${source}/${name}`]; place = [x + Math.floor(random() * (w - 4)), y + Math.floor(random() * (h - 4)), 4, 4]; }
      spawn(type, cx + between(-sx, sx), cy + between(-sy, sy), cz + between(-sz, sz), { color: name && source === "block" ? (options.from?.tint ?? [1, 1, 1]).map((v) => v * 0.5) : undefined, ...options, place });
    }
  }

  // ---- Fireworks: the shapes of the game's firework stars ----
  const STAR = [[0, 1], [0.3455, 0.309], [0.9511, 0.309], [0.3795918367346939, -0.12653061224489795], [0.6122448979591837, -0.8040816326530612], [0, -0.35918367346938773]];
  const CREEPER = [[0, 0.2], [0.2, 0.2], [0.2, 0.6], [0.6, 0.6], [0.6, 0.2], [0.2, 0.2], [0.2, 0], [0.4, 0], [0.4, -0.6], [0.2, -0.6], [0.2, -0.4], [0, -0.4]];
  // shape: "ball", "large", "star", "creeper" or "burst"; colors and fades: 0xrrggbb; trail and twinkle as in the game;
  // dense: the share of the sparks that is drawn.
  function firework(at, { shape = "ball", colors = [0xff4040, 0xffd040], fades, trail = false, twinkle = false, scale = 1, dense = 1 } = {}) {
    const [x, y, z] = point(at), pick = (list) => list[Math.floor(random() * list.length)];
    const shot = (vx, vy, vz) => {
      if (dense < 1 && random() > dense) return;
      const p = spawn(KINDS.spark, x, y, z, { velocity: [vx, vy, vz], speed: 0, color: pick(colors), fade: fades && pick(fades), trail, twinkle, glow: 2, size: (dense < 1 ? 1.8 : 1.5) * scale });
      if (p) p.vy = vy;
    };
    const ball = (speed, steps) => {
      for (let a = -steps; a <= steps; a += 1) for (let b = -steps; b <= steps; b += 1) for (let c = -steps; c <= steps; c += 1) {
        const dx = b + between(-0.5, 0.5), dy = a + between(-0.5, 0.5), dz = c + between(-0.5, 0.5), k = Math.hypot(dx, dy, dz) / speed + (random() + random() - 1) * 0.1;
        shot(dx / k, dy / k, dz / k);
        if (a !== -steps && a !== steps && b !== -steps && b !== steps) c += steps * 2 - 1;
      }
    };
    const outline = (speed, points, flat) => { // drawn on three planes through the middle, as the game does
      const turn = random() * PI, step = flat ? 0.034 : 0.34;
      shot(points[0][0] * speed, points[0][1] * speed, 0);
      for (let i = 0; i < 3; i += 1) {
        const angle = turn + i * PI * step;
        let last = points[0];
        for (const next of points.slice(1)) {
          for (let k = 0.25; k <= 1; k += 0.25) {
            const a = (last[0] + (next[0] - last[0]) * k) * speed, b = (last[1] + (next[1] - last[1]) * k) * speed;
            for (const side of [-1, 1]) shot(a * sin(angle) * side, b, a * cos(angle) * side);
          }
          last = next;
        }
      }
    };
    if (shape === "large") ball(0.5 * scale, 4);
    else if (shape === "star") outline(0.5 * scale, STAR, false);
    else if (shape === "creeper") outline(0.5 * scale, CREEPER, true);
    else if (shape === "burst") for (let i = 0, a = between(-0.05, 0.05), b = between(-0.05, 0.05); i < 70; i += 1) shot(between(-0.1, 0.1) + a, random() * 0.5, between(-0.1, 0.1) + b);
    else ball(0.25 * scale, 2);
    const flash = spawn(KINDS.flash, x, y, z, { color: colors[0], size: shape === "large" ? 2 : 1.2 });
    if (flash) flash.vx = flash.vy = flash.vz = 0;
  }

  function update(delta) {
    const step = min(delta * 20, 2), a = buffer.array;
    let n = 0;
    for (let i = pool.length - 1; i >= 0; i -= 1) {
      const p = pool[i], { type } = p;
      p.age += step;
      if (p.age >= p.life) { spare.push(p); pool[i] = pool[pool.length - 1]; pool.pop(); continue; }
      p.vy -= 0.04 * (type.fall ?? 0) * step;
      if (type.sway) { p.vx += sin(p.age * 0.1 + p.life) * type.sway * step; p.vz += cos(p.age * 0.08 + p.life) * type.sway * step; }
      const drag = type.drag ** step;
      p.vx *= drag; p.vy *= drag; p.vz *= drag;
      if (!p.rest) {
        const y = p.y + p.vy * step;
        if (type.collide && p.vy < 0 && world.solidAt(Math.round(p.x), Math.round(y), Math.round(p.z))) { p.rest = true; } else {
          p.x += p.vx * step; p.y = y; p.z += p.vz * step;
        }
      }
      if (p.trail && p.age < p.life / 2 && random() < 0.35 * step) {
        const t = spawn(KINDS.spark, p.x, p.y, p.z, { speed: 0, color: p.tint, life: p.life / 2, glow: 2 });
        if (t) { t.vx = t.vy = t.vz = 0; t.age = t.life / 2; }
      }
      if (p.fade && p.age > p.life / 2) for (let c = 0; c < 3; c += 1) p.tint[c] += (p.fade[c] - p.tint[c]) * min(1, 0.2 * step);
    }
    // Far ones first: they are see-through.
    const { x: ex, y: ey, z: ez } = camera.position;
    for (const p of pool) p.far = (p.x - ex) ** 2 + (p.y - ey) ** 2 + (p.z - ez) ** 2;
    pool.sort((p, q) => q.far - p.far);
    for (const p of pool) {
      const { type, age, life } = p, share = age / life;
      if (p.twinkle && age > life / 3 && Math.floor((age + p.life) / 3) % 2) continue;
      const frames = type.frames, place = p.place ?? places[frames[type.still ? p.frame : min(frames.length - 1, Math.floor(share * frames.length))]];
      const size = p.size * (type.grow ? min(1, share * 32) : 1) * (type.shrink ? 1 - share * share * type.shrink : 1);
      const alpha = (type.alpha ?? 1) * (type.fadeHalf && share > 0.5 ? 1 - (share - 0.5) * 2 * 0.95 : 1) * (type.fade && share > 1 - type.fade ? (1 - share) / type.fade : 1);
      const o = n * STRIDE;
      a[o] = p.x; a[o + 1] = p.y; a[o + 2] = p.z; a[o + 3] = size;
      a[o + 4] = place[0]; a[o + 5] = place[1]; a[o + 6] = place[2]; a[o + 7] = place[3];
      a[o + 8] = p.tint[0]; a[o + 9] = p.tint[1]; a[o + 10] = p.tint[2]; a[o + 11] = alpha;
      a[o + 12] = p.light[0]; a[o + 13] = p.light[1]; a[o + 14] = p.glow; a[o + 15] = 0;
      n += 1;
    }
    geometry.instanceCount = n;
    mesh.visible = n > 0;
    if (!n) return;
    buffer.clearUpdateRanges();
    buffer.addUpdateRange(0, n * STRIDE);
    buffer.needsUpdate = true;
  }

  return { burst, firework, spawn: (kind, at, options) => spawn(KINDS[kind], ...point(at), options), update, count: () => pool.length };
}
