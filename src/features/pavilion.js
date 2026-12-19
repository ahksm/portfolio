// The music pavilion at the start of the parkour (work/map/86-pavilion.mjs): a temple bell, two taiko drums and a koto.
//
// On New Year's Eve the temples of Japan strike their bell 108 times. Here a click draws the striker back on its ropes and
// lets it fall against the bell; every strike is counted towards 108 for the coming New Year, in this browser, and the
// 108th is met with fireworks. The drums and the koto answer a click with the sounds of note blocks.
import * as THREE from "three";
import { pick } from "../lang.js";
import { PAVILION } from "../places.js";

const TEXT = {
  name: { en: "Music Pavilion", ru: "Музыкальный павильон" },
  what: { en: "A bell, drums, a koto and note blocks", ru: "Колокол, барабаны, кото и нотные блоки" },
  joya: { en: "Joya no Kane", ru: "Дзёя-но канэ" },
  custom: [{ en: "On New Year's Eve, temples in Japan", ru: "В новогоднюю ночь в храмах Японии" }, { en: "strike their bell 108 times", ru: "бьют в колокол 108 раз" }],
  yours: { en: "Your strikes: %s of 108", ru: "Ваши удары: %s из 108" },
  strike: { en: "Strike the bell", ru: "Ударить в колокол" },
  count: { en: "Strike %s of 108", ru: "Удар %s из 108" },
  done: { en: "All 108", ru: "Все 108" },
  wish: { en: "Happy New Year", ru: "С наступающим Новым годом", after: { en: "Happy New Year", ru: "С Новым годом" } },
  drum: { en: "Taiko Drum", ru: "Барабан тайко" },
  koto: { en: "Koto", ru: "Кото" }
};
const ALL = 108;
const KEY = "voxelBell"; // { year: the New Year the strikes are for, strikes }
const GRAVITY = 9.8; // the striker is a log of two metres on ropes of two: blocks are metres
const DRAW = { angle: 0.4, seconds: 0.85 }; // how far it is drawn back, radians, and for how long
const GAP = 0.5 / 16; // between the striker at rest and the bell, as built
const TAIL = 7; // seconds after which the koto starts its tune again

// "Sakura, sakura", a folk tune, one note a click.
const SAKURA = "A4 A4 B4 A4 A4 B4 A4 B4 C5 B4 A4 B4 A4 F4 E4 C4 E4 F4 E4 E4 C4 B3 A4 B4 C5 B4 A4 B4 A4 F4 E4 C4 E4 F4 E4 E4 C4 B3 A4 A4 B4 A4 A4 B4 E4 F4 B4 A4 F4 E4".split(" ");
const LETTER = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const HARP = 54; // the lowest note of the harp of a note block, F sharp 3
const semitone = (name) => LETTER[name[0]] + 12 * (Number(name.at(-1)) + 1) - HARP;
// The colour a note has in the game, as over a note block.
const colour = (s) => [0, 1 / 3, 2 / 3].map((shift) => Math.max(0, Math.sin((s / 24 + shift) * 2 * Math.PI) * 0.65 + 0.35));

export function pavilion(game) {
  const { world, interact, audio, gui, particles, signs } = game;
  const { bell: { at: [bx, , bz], rim }, striker: { at: home, pivot }, drums, koto, board, count } = PAVILION;
  if (!/^bonsho_/.test(world.nameAt(bx, home[1] - 1, bz) ?? "")) return; // a map without the pavilion
  const length = pivot[1] - (home[1] + (2.4 - 8) / 16); // from the pivot down to the middle of the log
  const seat = [bx + 0.9, pivot[1] - length, bz]; // where wood meets bronze
  const HIT = -Math.asin(GAP / length);

  // ---- The count, one for every New Year ----
  const year = () => { const now = new Date(game.now() + 5 * 3600e3); return now.getUTCFullYear() + (now.getUTCMonth() > 5 ? 1 : 0); }; // Tashkent
  const read = () => { try { const kept = JSON.parse(localStorage.getItem(KEY) ?? "{}"); return kept.year === year() ? Math.min(ALL, kept.strikes | 0) : 0; } catch { return 0; } };
  let strikes = read();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ year: year(), strikes })); } catch { /* private mode: it counts until the page closes */ } };

  // ---- The boards over the northern door ----
  signs?.write({ ...board, pad: 0.12, lines: () => [{ text: pick(TEXT.name), size: 1.5, color: "#ffe27a", grow: true }, { text: pick(TEXT.what) }] });
  const counter = signs?.write({ ...count, pad: 0.1, lines: () => [
    { text: pick(TEXT.joya), size: 1.4, color: "#ffe27a", gap: 2 }, ...TEXT.custom.map((line) => ({ text: pick(line) })),
    { text: pick(TEXT.yours).replace("%s", strikes), color: strikes >= ALL ? "#8cf08c" : "#b8c4d8", gap: 0 }
  ] });

  // ---- The striker: block models of the map, drawn by themselves and moved every frame ----
  // Two ropes of one length keep the log level: it goes round on an arc, and each rope turns about its knot under the beam.
  const light = new Float32Array([...world.lightAt(...home), ...world.lightAt(...home)]);
  const drawn = (state, count) => world.shape(state).map(({ kind, geometry }) => {
    const own = new THREE.BufferGeometry().copy(geometry);
    own.setAttribute("aHere", new THREE.InstancedBufferAttribute(light.slice(0, count * 2), 2));
    const mesh = new THREE.InstancedMesh(own, game.materials[kind], count);
    mesh.frustumCulled = false; // small, and it moves
    mesh.receiveShadow = true;
    return game.hang(mesh, home[1]);
  });
  const log = drawn("bonsho_striker", 1), ropes = drawn("bonsho_rope", 2), knots = [pivot[0] - 0.45, pivot[0] + 0.45];
  const matrix = new THREE.Matrix4(), turn = new THREE.Matrix4(), hang = new THREE.Matrix4().makeTranslation(0, home[1] - pivot[1], 0);
  const set = (meshes, i) => { for (const mesh of meshes) { mesh.setMatrixAt(i, matrix); mesh.instanceMatrix.needsUpdate = true; } };
  function pose(angle) {
    matrix.makeTranslation(home[0] + length * Math.sin(angle), home[1] + length * (1 - Math.cos(angle)), home[2]); set(log, 0);
    knots.forEach((x, i) => { matrix.makeTranslation(x, pivot[1], pivot[2]).multiply(turn.makeRotationZ(angle)).multiply(hang); set(ropes, i); });
  }
  pose(0);

  // A pendulum: drawn back by hand, let go, it strikes the bell, bounces off and swings out.
  let angle = 0, speed = 0, phase = "rest", held = 0;
  function pull() {
    if (phase === "draw" || phase === "fall") return;
    audio.prepare("block.bell.use", "block.bell.resonate", "block.note_block.basedrum");
    phase = "draw"; held = 0;
  }
  game.onFrame((delta) => {
    if (phase === "rest") return;
    const dt = Math.min(delta, 0.05);
    if (phase === "draw") {
      angle += (DRAW.angle - angle) * Math.min(1, dt * 4.5);
      if ((held += dt) > DRAW.seconds) { phase = "fall"; speed = 0; }
    } else {
      speed += (-(GRAVITY / length) * Math.sin(angle) - (phase === "swing" ? 0.8 * speed : 0)) * dt;
      angle += speed * dt;
      if (angle < HIT) {
        if (phase === "fall") strike(-speed); else audio.play("block.bell.use", { at: seat, pitch: 0.5, volume: Math.min(0.3, -speed), exact: true });
        angle = HIT; speed = -speed * 0.3; phase = "swing";
      }
      if (phase === "swing" && Math.abs(angle) < 0.002 && Math.abs(speed) < 0.01) { phase = "rest"; angle = 0; }
    }
    pose(angle);
  });

  // ---- The strike: the voice of the bell, low, and its hum; a ring of light runs out over the floor ----
  function strike(force) {
    const loud = Math.min(1.3, 0.5 + force);
    audio.play("block.bell.use", { at: seat, pitch: 0.5, volume: loud, exact: true });
    audio.play("block.bell.use", { at: seat, pitch: 0.37, volume: loud * 0.7, exact: true });
    audio.play("block.bell.resonate", { at: seat, pitch: 0.5, volume: loud, exact: true });
    audio.note("basedrum", 0, seat, 0.5); // the wood on the bronze
    ripple();
    gui.award("bell");
    if (strikes < ALL) {
      strikes += 1; save(); counter?.redraw();
      gui.actionBar(pick(TEXT.count).replace("%s", strikes));
      if (strikes === ALL) window.setTimeout(celebrate, 1600);
    }
  }
  function ripple() {
    // Out of the side where it was struck, then out of its mouth and over the floor.
    const rings = [[0, seat[1], 0.95, 0.16], [160, rim + 0.1, 0.95, 0.13], [420, 54.62, 1.3, 0.09]];
    for (const [wait, y, from, fast] of rings) window.setTimeout(() => {
      for (let i = 0; i < 28; i += 1) {
        const a = (i / 28) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        particles?.burst("glitter", [bx + c * from, y, bz + s * from], { count: 1, spread: 0, speed: 0, velocity: [c * fast, 0, s * fast], color: [1, 0.84, 0.5], size: 0.7 });
      }
    }, wait);
  }
  function celebrate() {
    const before = new Date(game.now() + 5 * 3600e3).getUTCMonth() === 11; // still December in Tashkent
    gui.title(pick(TEXT.done), pick(before ? TEXT.wish : TEXT.wish.after), { in: 10, stay: 70, out: 20 });
    audio.ui("challenge");
    particles?.burst("totem", [bx, rim - 0.25, bz], { count: 60 }); // out of the mouth of the bell, where the one who struck it looks
    // From the southern corners of the aisle, leaning out from under the eaves: seen from outside, and through the southern door.
    [[-25, 55.5, 43, -0.05, 0.05], [-11, 55.5, 43, 0.05, 0.05], [-18, 55.5, 43, 0, 0.07]].forEach(([x, y, z, lx, lz], i) => window.setTimeout(() => game.fireworks?.launch([x, y, z], { lean: [lx, lz] }), i * 450));
  }

  const label = () => pick(TEXT.strike);
  for (const { x, y, z } of world.find(/^bonsho_\d+$/)) interact.addBlock(x, y, z, { reach: 6, label, use: pull });
  interact.addTarget({ at: [(seat[0] + home[0] + 0.5) / 2, seat[1] - 0.3, bz], size: [2, 1.4, 0.6], reach: 6, label, use: pull });
  // A snowball only makes it hum.
  game.on("struck", ({ name }) => { if (/^bonsho_\d+$/.test(name ?? "")) audio.play("block.bell.use", { at: seat, pitch: 0.5, volume: 0.35, exact: true }); });

  // ---- The drums: a low and a lower one ----
  for (const [x, y, z, , note] of drums) {
    interact.addTarget({ at: [x, y + 0.45, z], size: [1.3, 1.5, 1.3], label: () => pick(TEXT.drum), use() {
      audio.note("basedrum", note, [x, y + 0.5, z], 1.5);
      audio.note("bass", note + 2, [x, y + 0.5, z], 0.4);
      particles?.burst("note", [x, y + 1.3, z], { color: colour(note) });
    } });
  }

  // ---- The koto: every click is the next note of the tune ----
  let next = 0, last = 0;
  const [kx, ky, kz] = koto.at;
  interact.addTarget({ at: [kx, ky - 0.2, kz], size: [1.8, 0.6, 0.7], label: () => pick(TEXT.koto), use() {
    const now = performance.now() / 1000;
    if (now - last > TAIL) next = 0;
    last = now;
    const s = semitone(SAKURA[next]), x = kx - 0.6 + (next % 6) * 0.25;
    next = (next + 1) % SAKURA.length;
    audio.note("harp", s, [x, ky, kz]);
    particles?.burst("note", [x, ky + 0.2, kz], { color: colour(s) });
  } });
}
