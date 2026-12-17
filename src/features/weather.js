// Weather for /weather: clear, snow and a snowstorm with thunder. The snowfall itself is an option
// (settings.snow, drawn in sky.js); this adds the dark clouds, the lightning and the thunder.
import * as THREE from "three";
import { onChange, setSetting, settings } from "../settings.js";
import { light } from "../sky.js";

const CALM = window.matchMedia("(prefers-reduced-motion: reduce)"); // no flashes of the whole screen then
const random = (n) => Math.floor(Math.random() * n);

// The bolt of the game: eight crooked pieces of 16 blocks in four shells, with two side branches.
function boltGeometry() {
  const seed = Array.from({ length: 160 }, () => Math.random()), points = [];
  const steps = (reader, spread) => Math.floor(seed[reader.i++ % seed.length] * spread) - (spread - 1) / 2;
  const xs = [], zs = [];
  let endX = 0, endZ = 0;
  for (let i = 7, r = { i: 0 }; i >= 0; i -= 1) { xs[i] = endX; zs[i] = endZ; endX += steps(r, 11); endZ += steps(r, 11); }
  for (let shell = 0; shell < 4; shell += 1) {
    const r = { i: 0 };
    for (let branch = 0; branch < 3; branch += 1) {
      const top = branch ? 7 - branch : 7, bottom = branch ? top - 2 : 0;
      let x = xs[top] - endX, z = zs[top] - endZ;
      for (let i = top; i >= bottom; i -= 1) {
        const px = x, pz = z;
        x += steps(r, branch ? 31 : 11); z += steps(r, branch ? 31 : 11);
        const low = (0.1 + shell * 0.2) * (branch ? 1 : i * 0.1 + 1), high = (0.1 + shell * 0.2) * (branch ? 1 : (i - 1) * 0.1 + 1);
        for (const [a, b, c, d] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) {
          const quad = [[x + a * low, i * 16, z + b * low], [px + a * high, (i + 1) * 16, pz + b * high], [px + c * high, (i + 1) * 16, pz + d * high], [x + c * low, i * 16, z + d * low]];
          for (const n of [0, 1, 2, 0, 2, 3]) points.push(...quad[n]);
        }
      }
    }
  }
  return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
}

export function weather(game) {
  const { sky, scene, player, audio, interact, particles, gui } = game;
  const bolt = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 0.95, 1.3), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  bolt.visible = false;
  bolt.frustumCulled = false;
  scene.add(bolt);
  let thunder = false, dark = 0, next = 3, life = 0, setting = false;

  // Where the ground is under the sky at x, z; undefined over the void.
  const down = new THREE.Vector3(0, -1, 0), from = new THREE.Vector3();
  const ground = (x, z) => { const hit = interact.blockAlong(from.set(x, 130, z), down, 150); return hit ? hit.point.y : undefined; };

  /** Lightning at [x, y, z]. Harmless, but loud. */
  function strike([x, y, z]) {
    bolt.geometry.dispose();
    bolt.geometry = boltGeometry();
    bolt.position.set(x, y, z);
    life = 0.45;
    audio.play("lightning", { at: [x, y, z] });
    audio.play("thunder", { at: [x, y + 4, z] });
    particles.burst("large_smoke", [x, y + 0.3, z], { count: 10, spread: 0.4 });
    particles.burst("poof", [x, y + 0.2, z], { count: 8, spread: 0.5 });
    game.emit("bang", { x, y, z });
  }
  function strikeNearby() {
    for (let i = 0; i < 12; i += 1) {
      const a = Math.random() * Math.PI * 2, r = 12 + random(34), x = Math.round(player.pos.x + Math.cos(a) * r), z = Math.round(player.pos.z + Math.sin(a) * r), y = ground(x, z);
      if (y !== undefined) { strike([x, y, z]); return; }
    }
  }

  function set(kind) {
    const wasStorm = thunder;
    thunder = kind === "thunder";
    if (thunder) audio.prepare("lightning", "thunder");
    next = 2.5;
    setting = true;
    setSetting("snow", { clear: "off", thunder: "heavy" }[kind] ?? (settings.snow === "heavy" && !wasStorm ? "heavy" : "light"));
    setting = false;
  }
  onChange("snow", () => { if (!setting) thunder = false; }); // the switch in the options ends a storm, too

  game.onFrame((delta) => {
    const want = thunder ? 1 : 0;
    if (dark !== want) { dark += Math.sign(want - dark) * Math.min(Math.abs(want - dark), delta / 3); sky.setStorm(dark); }
    if (thunder && !gui.atTitle && !gui.screen) { next -= delta; if (next < 0) { next = 5 + Math.random() * 11; strikeNearby(); } }
    if (life <= 0) return;
    life -= delta;
    // It flickers: on, off, on again.
    const on = life > 0.3 || (life > 0.08 && life < 0.22);
    bolt.visible = on;
    light.uFlash.value.setScalar(on && !CALM.matches ? 1.1 : 0);
    if (life <= 0) { bolt.visible = false; light.uFlash.value.setScalar(0); }
  });
  game.weather = { set, strike, ground, get now() { return thunder ? "thunder" : settings.snow !== "off" ? "snow" : "clear"; } };
}
