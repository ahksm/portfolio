// Genesis: the savanna under glass (work/map/21-genesis.mjs). A lamp runs along a rib of the dome and makes a day of about a
// minute; people a third of a block high drink, look for berries, carry branches they have no use for yet, sit together in the
// evening and sleep in a cave; one of them tries the red berry, and whoever sees what comes of it leaves it alone.
// Everything moves only while the visitor is near; the lamp goes on, because its light is seen from the plaza.
import * as THREE from "three";
import { pick } from "../lang.js";
import { between } from "../mobs.js";
import { GENESIS } from "../places.js";
import { light } from "../sky.js";

const DAY = 72; // seconds
const RANGE = 40; // blocks; beyond that nobody moves and nobody is drawn
const { PI, abs, atan2, cos, floor, hypot, max, min, random, round, sin } = Math;
const say = (en, ru) => ({ en, ru });

const TEXT = {
  seekWater: say("looking for water", "ищет воду"), drink: say("drinking", "пьёт"),
  seekBerries: say("going for berries", "идёт за ягодами"), gather: say("picking berries", "собирает ягоды"), eat: say("eating berries", "ест ягоды"), bring: say("bringing berries to the others", "несёт ягоды остальным"),
  seekRed: say("going to a bush with red berries", "идёт к кусту с красными ягодами"), red: say("trying a red berry", "пробует красную ягоду"), ill: say("ill: the red berry was poisonous", "болеет: красная ягода оказалась ядовитой"),
  toSick: say("going to %s, who is ill", "идёт к %s: там кому-то плохо"), sick: say("sitting with %s, who is ill", "сидит рядом с %s"),
  seekBranch: say("looking for a branch", "ищет ветку"), takeBranch: say("picking up a branch", "поднимает ветку"), branch: say("carrying a branch", "несёт ветку"),
  stones: say("looking at the stones and branches", "разглядывает камни и ветки"), herd: say("watching the herd", "смотрит на стадо"), river: say("looking at the river", "смотрит на реку"),
  walk: say("walking around", "гуляет"), shade: say("sitting in the shade", "сидит в тени"), play: say("playing", "играет"),
  join: say("going to the others", "идёт к остальным"), together: say("sitting with the others", "сидит вместе со всеми"),
  bed: say("going to the cave to sleep", "идёт спать в пещеру"), sleep: say("sleeping", "спит"), wake: say("waking up", "просыпается"),
  hide: say("hiding from the giant", "прячется от великана"), giant: say("looking at the giant", "разглядывает великана"),
  toSnow: say("going to see what fell down", "идёт посмотреть, что упало"), snow: say("touching the snow: it is cold", "трогает снег: он холодный"),
  gazelle: say("Gazelle", "Газель"), giraffe: say("Giraffe", "Жираф"),
  hearth: say("Cold stones and branches", "Холодные камни и ветки"), hearthUse: say("They have no fire yet. Nobody has shown them how.", "Огня у них ещё нет. Никто не показал, как его развести."),
  scope: say("Telescope", "Подзорная труба"), scopeOn: say("Look around and click on people. Step away to stop.", "Смотрите по сторонам, жмите на людей. Шаг в сторону — убрать."),
  samples: say("Samples", "Образцы"), samplesUse: say("From below: a bone, flint, orange berries and red ones.", "Снизу: кость, кремень, ягоды оранжевые и красные."),
  skull: say("Skull of a gazelle", "Череп газели"), maps: say("Maps", "Карты"), mapsUse: say("The valley of the Omo river, East Africa.", "Долина реки Омо, Восточная Африка."),
  board: say("Why?", "Почему?")
};
// What the board answers, one step further back with every click. %s: who.
const WHY = {
  ill: [say("Why is %s ill? The red berry is poisonous.", "Почему %s болеет? Красная ягода ядовитая."), say("Why eat it? Hungry, and that bush was closer.", "Зачем её есть? Хотелось есть, а этот куст ближе."), say("Why not be careful? Nobody has told them.", "Почему без опаски? Никто не предупредил.")],
  water: [say("Why does %s go to the river? Thirsty.", "Почему %s идёт к реке? Хочет пить."), say("Why there? There was water last time.", "Почему туда? В прошлый раз там была вода.")],
  berries: [say("Why does %s go to the bushes? Hungry.", "Почему %s идёт к кустам? Хочет есть."), say("Why the orange ones? Nobody got ill from them.", "Почему к оранжевым? От них никому не было плохо.")],
  branch: [say("Why does %s carry a branch? The others do it too.", "Почему %s несёт ветку? Так делают остальные."), say("Why not make a fire? They have never seen one.", "Почему не разведёт огонь? Огня здесь ещё никто не видел.")],
  sleep: [say("Why are they all in the cave? It is dark outside.", "Почему все в пещере? Снаружи темно."), say("Why no fire? Nobody has shown them how.", "Почему без огня? Никто не показал, как его развести.")]
};

// Who lives there: skin, hair, cloth, belt, how the hair is cut, how big.
const SKINS = [["#8a5a3c", "#d8642a", "#a5764a", "#7a4a9a"], ["#a87048", "#d9b25a", "#8c6a48", "#b0453a"], ["#6b4530", "#2a2838", "#b08a58", "#4a74b8"], ["#94603e", "#5a3a26", "#7a6a54", "#5f8a4a"], ["#7a4e34", "#c8c8d4", "#6e5a6a", "#3f6ea8"], ["#b07a50", "#b8502a", "#9c8460", "#4f8a5a"]]
  .map(([skin, hair, cloth, belt]) => ({ skin, hair, cloth, belt }));
const PEOPLE = [["A1", 0, 1], ["A2", 1, 0.96, true], ["A3", 2, 1.04], ["A4", 3, 0.98, true], ["A5", 4, 0.94], ["A6", 5, 1, true], ["A7", 2, 0.97, true], ["A8", 3, 1.03], ["A9", 0, 0.95, true], ["B1", 1, 0.72], ["B2", 5, 0.66], ["B3", 2, 0.6]];
const CHILD = 0.8;

function paintPeople(entities) {
  const shade = (hex, k) => `#${new THREE.Color(hex).multiplyScalar(k).getHexString()}`;
  SKINS.forEach(({ skin, hair, cloth, belt }, n) => { for (const long of [false, true]) entities.paint(`folk ${n}${long ? " long" : ""}`, 40, 20, (c) => {
    const fill = (colour, ...box) => { c.fillStyle = colour; c.fillRect(...box); };
    fill(skin, 0, 5, 20, 5); fill(skin, 5, 0, 10, 5); fill(shade(skin, 0.8), 10, 0, 5, 5); // the head
    fill("#1c1512", 6, 7, 1, 1); fill("#1c1512", 8, 7, 1, 1); fill(shade(skin, 0.65), 7, 9, 1, 1);
    fill(hair, 25, 0, 5, 5); fill(hair, 20, 5, 20, long ? 1 : 2); fill(hair, 35, 5, 5, long ? 5 : 3); fill(shade(hair, 0.8), 20, long ? 6 : 7, 5, long ? 4 : 1); fill(shade(hair, 0.8), 30, long ? 6 : 7, 5, long ? 4 : 1); c.clearRect(23, 7, 2, 3); c.clearRect(30, 7, 2, 3);
    fill(cloth, 0, 10, 16, 9); fill(skin, 3, 13, 1, 1); fill(shade(cloth, 0.75), 0, 18, 16, 1); fill(belt, 0, 16, 16, 1); // a hide with a belt
    fill(skin, 16, 10, 16, 7); fill(long ? cloth : skin, 16, 12, 8, 1); fill(shade(skin, 0.75), 24, 16, 8, 1);
  }); });
  entities.paint("gazelle", 40, 20, (c) => {
    const fill = (colour, ...box) => { c.fillStyle = colour; c.fillRect(...box); };
    fill("#b5793f", 0, 0, 40, 20); fill("#f0e2c8", 13, 0, 4, 9); fill("#5a3620", 0, 11, 9, 1); fill("#5a3620", 13, 11, 9, 1); fill("#f0e2c8", 0, 12, 22, 1); fill("#f0e2c8", 22, 10, 4, 3); // back, flanks with a dark band, belly
    fill("#8f5c30", 34, 1, 4, 6); fill("#241a14", 34, 6, 4, 1); fill("#e8d6b4", 0, 17, 12, 2); fill("#241a14", 2, 17, 1, 1); fill("#241a14", 7, 17, 1, 1); fill("#2c2420", 34, 8, 6, 6);
  });
  entities.paint("giraffe", 64, 32, (c) => {
    const fill = (colour, ...box) => { c.fillStyle = colour; c.fillRect(...box); };
    fill("#e3bd78", 0, 0, 64, 32);
    for (let x = 0; x < 64; x += 4) for (let y = 0; y < 18; y += 4) { const o = (y / 4) % 2 ? 2 : 0; fill((x + y) % 3 ? "#a8622c" : "#96541f", (x + o) % 64, y, 3, 3); } // patches with pale lines between them
    fill("#e3bd78", 44, 10, 8, 6); fill("#6a4526", 44, 14, 8, 2); fill("#e3bd78", 0, 18, 20, 11); fill("#a8622c", 8, 18, 4, 5); fill("#241a14", 5, 26, 1, 1); fill("#241a14", 12, 26, 1, 1); fill("#5a3a22", 20, 18, 4, 3);
  });
  // What goes through a head: a white bubble with a picture in it.
  const ICONS = {
    water: [["#3f86d8", 4, 2, 1, 1], ["#3f86d8", 3, 3, 3, 1], ["#3f86d8", 2, 4, 5, 2], ["#8ec2f4", 3, 4, 1, 1], ["#3f86d8", 3, 6, 3, 1]], orange: [["#ff8a1f", 3, 2, 3, 5], ["#ff8a1f", 2, 3, 5, 3], ["#ffb05a", 3, 3, 1, 1]],
    red: [["#d8302a", 3, 2, 3, 5], ["#d8302a", 2, 3, 5, 3], ["#f08078", 3, 3, 1, 1]], ill: [["#6f9a3a", 2, 2, 1, 1], ["#6f9a3a", 6, 2, 1, 1], ["#6f9a3a", 3, 3, 1, 1], ["#6f9a3a", 5, 3, 1, 1], ["#6f9a3a", 4, 4, 1, 1], ["#6f9a3a", 3, 5, 1, 1], ["#6f9a3a", 5, 5, 1, 1], ["#6f9a3a", 2, 6, 1, 1], ["#6f9a3a", 6, 6, 1, 1]],
    branch: [["#7a5230", 2, 6, 1, 1], ["#7a5230", 3, 5, 1, 1], ["#7a5230", 4, 4, 1, 1], ["#7a5230", 5, 3, 1, 1], ["#7a5230", 6, 2, 1, 1], ["#7a5230", 5, 5, 1, 1], ["#7a5230", 3, 3, 1, 1]], sleep: [["#4a5a8a", 2, 2, 5, 1], ["#4a5a8a", 5, 3, 1, 1], ["#4a5a8a", 4, 4, 1, 1], ["#4a5a8a", 3, 5, 1, 1], ["#4a5a8a", 2, 6, 5, 1]],
    giant: [["#2a2430", 4, 2, 1, 3], ["#2a2430", 4, 6, 1, 1]], look: [["#2a2430", 2, 4, 1, 1], ["#2a2430", 3, 3, 3, 1], ["#2a2430", 3, 5, 3, 1], ["#2a2430", 6, 4, 1, 1], ["#2f7a5a", 4, 4, 1, 1]], snow: [["#8fc4ea", 4, 2, 1, 5], ["#8fc4ea", 2, 4, 5, 1], ["#8fc4ea", 3, 3, 3, 3], ["#eaf6ff", 4, 4, 1, 1]]
  };
  for (const [name, marks] of Object.entries(ICONS)) entities.paint(`thought ${name}`, 20, 11, (c) => {
    for (const x of [1, 11]) {
      c.fillStyle = "#33303a"; c.fillRect(x + 1, 1, 7, 9); c.fillRect(x, 2, 9, 6);
      c.fillStyle = "#fbfaf4"; c.fillRect(x + 1, 2, 7, 6); c.fillRect(x + 4, 8, 1, 1); c.clearRect(x + 1, 9, 2, 1); c.clearRect(x + 6, 9, 2, 1);
      for (const [colour, a, b, w, h] of marks) { c.fillStyle = colour; c.fillRect(x + a, 1 + b - 0, w, h); }
    }
    c.fillStyle = "#33303a"; c.fillRect(0, 2, 1, 6); c.fillRect(10, 2, 1, 6); c.fillRect(2, 0, 16, 1);
  });
  entities.paint("folk things", 16, 8, (c) => { c.fillStyle = "#ff8a1f"; c.fillRect(0, 0, 8, 8); c.fillStyle = "#6e4a2c"; c.fillRect(8, 0, 8, 8); c.fillStyle = "#8a6038"; c.fillRect(9, 2, 6, 2); });
}

// ---------- The ground, in quarters of a block ----------

const N = 60, STEP = 0.25;
function ground(world) {
  const [mx, my, mz] = GENESIS.middle, x0 = mx - 7.5 + STEP / 2, z0 = mz - 7.5 + STEP / 2;
  const height = new Float32Array(N * N).fill(NaN), low = new Uint8Array(N * N); // NaN: nobody walks there; low: branches hang over it
  const places = { orange: [], red: [], drink: [], trunks: [], cave: [], grass: [], hearth: [mx, mz] };
  const ring = (x, z) => max(abs(x - mx), abs(z - mz), (abs(x - mx) + abs(z - mz) + 5) / 2);
  const wet = (x, z) => world.nameAt(x, my - 1, z) === "water";
  for (let x = mx - 7; x <= mx + 7; x += 1) for (let z = mz - 7; z <= mz + 7; z += 1) {
    if (ring(x, z) > 7) continue;
    const [, kind, more] = /^savanna_([a-z]+)_\d+_?(\w*)$/.exec(world.nameAt(x, my, z) ?? "") ?? [], over = world.nameAt(x, my + 1, z);
    if (!kind || kind === "rock" || (over && !/trunk|crown|ladder/.test(over))) continue;
    const top = my + (world.boxesAt(x, my, z)?.[0][4] ?? 0.5), trunk = /trunk/.test(over ?? ""), cave = Boolean(world.nameAt(x, my + 2, z)) && kind === "dry";
    if (places[more]) places[more].push([x, z]);
    if (more === "hearth") places.hearth = [x, z];
    if (trunk) places.trunks.push([x, z]);
    if (cave) places.cave.push([x, z]);
    const wide = trunk ? 0.2 : more === "hearth" ? 0.4 : /orange|red|bush|mound/.test(more) ? 0.36 : 0;
    for (let i = 0; i < 4; i += 1) for (let j = 0; j < 4; j += 1) {
      const px = x - 0.375 + i * STEP, pz = z - 0.375 + j * STEP, k = round((pz - z0) / STEP) * N + round((px - x0) / STEP);
      if (wide && max(abs(px - x), abs(pz - z)) < wide) continue;
      height[k] = top; low[k] = /crown/.test(over ?? "") || /crown/.test(world.nameAt(x, my + 2, z) ?? "") ? 1 : 0;
      if (kind === "grass") places.grass.push([px, pz]);
      const water = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([a, b]) => wet(round(px + a * 0.3), round(pz + b * 0.3)) && (round(px + a * 0.3) !== x || round(pz + b * 0.3) !== z));
      if (water) places.drink.push([px, pz, px + water[0], pz + water[1]]);
    }
  }
  const cell = (x, z) => { const i = round((x - x0) / STEP), j = round((z - z0) / STEP); return i < 0 || j < 0 || i >= N || j >= N ? -1 : j * N + i; };
  const open = (k, tall) => k >= 0 && height[k] === height[k] && !(tall && low[k]);
  const near = (x, z, tall) => { // the closest place to stand on
    let best = -1, far = 1e9;
    for (let j = 0; j < N; j += 1) for (let i = 0; i < N; i += 1) { const k = j * N + i; if (!open(k, tall)) continue; const d = hypot(x0 + i * STEP - x, z0 + j * STEP - z); if (d < far) { far = d; best = k; } }
    return best;
  };

  // A* from cell to cell, then the corners that are not needed are left out.
  const cost = new Float32Array(N * N), from = new Int32Array(N * N), stamp = new Int32Array(N * N), closed = new Int32Array(N * N);
  let round_ = 0;
  const AROUND = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [1, -1, 1.42], [-1, 1, 1.42], [-1, -1, 1.42]];
  function way(a, b, tall) {
    let start = cell(...a), goal = cell(...b);
    if (!open(start, tall)) start = near(...a, tall);
    if (!open(goal, tall)) goal = near(...b, tall);
    round_ += 1;
    const gi = goal % N, gj = floor(goal / N), heap = [], guess = (k) => hypot((k % N) - gi, floor(k / N) - gj);
    const push = (k, f) => { let i = heap.push([f, k]) - 1; while (i) { const up = (i - 1) >> 1; if (heap[up][0] <= heap[i][0]) break; [heap[up], heap[i]] = [heap[i], heap[up]]; i = up; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; for (let i = 0; ;) { const l = i * 2 + 1, r = l + 1, s = r < heap.length && heap[r][0] < heap[l]?.[0] ? r : l; if (s >= heap.length || heap[s][0] >= heap[i][0]) break; [heap[s], heap[i]] = [heap[i], heap[s]]; i = s; } } return top[1]; };
    cost[start] = 0; from[start] = -1; stamp[start] = round_; push(start, guess(start));
    while (heap.length) {
      const k = pop();
      if (k === goal) break;
      if (closed[k] === round_) continue;
      closed[k] = round_;
      const i = k % N, j = floor(k / N);
      for (const [a0, b0, length] of AROUND) {
        const u = i + a0, v = j + b0, n = v * N + u;
        if (u < 0 || v < 0 || u >= N || v >= N || !open(n, tall) || abs(height[n] - height[k]) > 0.42 || (a0 && b0 && !(open(j * N + u, tall) && open(v * N + i, tall)))) continue;
        const c = cost[k] + length + abs(height[n] - height[k]) * 3;
        if (stamp[n] === round_ && cost[n] <= c) continue;
        stamp[n] = round_; cost[n] = c; from[n] = k; push(n, c + guess(n));
      }
    }
    if (stamp[goal] !== round_) return null;
    const cells = [];
    for (let k = goal; k >= 0; k = from[k]) cells.unshift([x0 + (k % N) * STEP, z0 + floor(k / N) * STEP]);
    const clear = ([ax, az], [bx, bz]) => { const n = Math.ceil(hypot(bx - ax, bz - az) / 0.1); let h = height[cell(ax, az)]; for (let i = 1; i <= n; i += 1) { const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n; for (const [c, d] of [[0.07, 0], [-0.07, 0], [0, 0.07], [0, -0.07]]) if (!open(cell(x + c, z + d), tall)) return false; const g = height[cell(x, z)]; if (abs(g - h) > 0.42) return false; h = g; } return true; };
    const path = [];
    for (let i = 0; i < cells.length - 1;) { let j = cells.length - 1; while (j > i + 1 && !clear(cells[i], cells[j])) j -= 1; path.push(cells[j]); i = j; }
    return path;
  }
  const heightAt = (x, z) => { const h = height[cell(x, z)]; return h === h ? h : null; };
  return { places, way, heightAt, open: (x, z, tall) => open(cell(x, z), tall), ring };
}

// ---------- The lamp ----------

// Part of the day, what comes from the lamp, how strong, what comes from everywhere, how strong.
const SKIES = [
  [0, 0xff9a5a, 1, 0x8a7a9a, 0.5], [0.07, 0xffd39a, 1.9, 0xcfcdbc, 0.75], [0.28, 0xfff0d2, 2.2, 0xd8dcd0, 0.9], [0.48, 0xffdc9c, 2, 0xd2cab2, 0.78],
  [0.58, 0xff9a4c, 1.8, 0xc09a94, 0.65], [0.645, 0xe8703a, 0.9, 0x7a70a0, 0.6], [0.69, 0x9ab8ff, 0.75, 0x3c62a8, 0.62], [0.93, 0x9ab8ff, 0.75, 0x3c62a8, 0.62], [1, 0xff9a5a, 1, 0x8a7a9a, 0.5]
].map(([t, sun, a, sky, b]) => [t, new THREE.Color(sun).multiplyScalar(a), new THREE.Color(sky).multiplyScalar(b)]);

function lamp(game) {
  const [mx, my, mz] = GENESIS.middle, { world } = game;
  light.uDome.value.set(mx, my, mz, 1);
  // The crowns that give shade: one over every trunk.
  let n = 0;
  for (const { x, y, z } of world.find(/^savanna_trunk_fork$/)) {
    if (hypot(x - mx, z - mz) > 10 || y < my || world.nameAt(x, y + 1, z) !== "savanna_crown" || n > 3) continue;
    light.uCrowns.value[n].set(x, y + 0.6, z, world.nameAt(x + 2, y + 1, z) === "savanna_crown" || world.nameAt(x, y + 1, z + 2) === "savanna_crown" ? 2.35 : 1.4);
    n += 1;
  }
  // What leaves the glass at the top stands over the roofs as a pale column in the snow; from the plaza it shows the way.
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(10, 6, 36, 24, 1, true), new THREE.ShaderMaterial({
    uniforms: light, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec3 vWorld, vNormal; varying float vUp; void main() { vUp = uv.y; vNormal = normal; vWorld = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }",
    fragmentShader: "uniform vec3 uDomeSun, uDomeSky; uniform float uNight; varying vec3 vWorld, vNormal; varying float vUp; void main() { vec3 to = normalize(vWorld - cameraPosition); float edge = abs(dot(normalize(vNormal.xz), normalize(to.xz))); gl_FragColor = vec4((uDomeSun * 0.6 + uDomeSky) * mix(0.1, 0.17, uNight) * pow(max(1.0 - vUp, 0.0), 1.4) * edge * edge * smoothstep(0.0, 0.05, vUp), 1.0);\n#include <colorspace_fragment>\n}"
  }));
  shaft.position.set(mx, my + 40, mz); shaft.renderOrder = 3;
  game.hang(shaft, my + 40);
  const kinds = ["wa_chochin_sun", "wa_chochin_dusk", "wa_chochin_moon"].map((state) => game.blocks.float(state, [mx, my - 400, mz]));
  let shown = null;
  return (t) => {
    const day = t < 0.665, k = day ? t / 0.665 : 1 - (t - 0.665) / 0.335, a = (0.05 + 0.9 * k) * PI, x = mx + cos(a) * 6.2, y = my + 14.7 + sin(a) * 5.9;
    const kind = kinds[day ? (t > 0.56 || t < 0.03 ? 1 : 0) : 2];
    if (shown && shown !== kind) shown.move(mx, my - 400, mz);
    shown = kind; kind.move(x, y, mz);
    light.uDomeLamp.value.set(x, y - 0.4, mz);
    const i = max(1, SKIES.findIndex(([at]) => at >= t)), [t0, sun0, sky0] = SKIES[i - 1], [t1, sun1, sky1] = SKIES[i], f = (t - t0) / (t1 - t0);
    light.uDomeSun.value.lerpColors(sun0, sun1, f); light.uDomeSky.value.lerpColors(sky0, sky1, f);
  };
}

// ---------- Life ----------

export function genesis(game) {
  const { world, entities, interact, player, gui, audio, particles } = game, [mx, my, mz] = GENESIS.middle;
  const shine = lamp(game);
  let t = 0.1, days = 0; // the part of the day
  game.onFrame((delta) => { t += min(delta, 1) / DAY; if (t >= 1) { t -= 1; days += 1; } shine(t); });
  furniture(game);
  if (!entities) return;
  paintPeople(entities);

  const land = ground(world), { places } = land, some = (list) => list[floor(random() * list.length)];
  const [hx, hz] = places.hearth, name = (person) => person.name;
  const giant = { in: false, still: 0, x: 0, z: 0 }; // the visitor, down among them
  let news = null; // something fell down: { x, z, left }
  const dark = () => t > 0.67 && t < 0.97;

  // Whoever walks there.
  class Walker {
    constructor(kind, [x, z], options = {}) {
      this.tall = kind === "giraffe";
      const k = land.open(x, z, this.tall) ? [x, z] : land.way([x, z], [x, z], this.tall)?.[0] ?? some(places.grass);
      this.body = entities.add(kind, { feet: [k[0], land.heightAt(...k) ?? my + 0.5, k[1]], yaw: random() * 360, range: RANGE, ...options });
      this.body.seed = random() * 20;
      this.path = null; this.want = {}; this.turn = this.body.yaw; this.run = 1; this.gaze = null;
      this.body.think = (delta) => { const d = min(delta, 0.1); this.think(d); this.step(d); };
    }
    get pos() { return this.body.pos; }
    far(x, z) { return hypot(this.pos.x - x, this.pos.z - z); }
    go(x, z, run = 1) { this.path = land.way([this.pos.x, this.pos.z], [x, z], this.tall); this.run = run; return Boolean(this.path?.length); }
    face(x, z) { if (this.far(x, z) > 0.03) this.turn = atan2(this.pos.x - x, this.pos.z - z); }
    step(delta) {
      const { body, pos } = this;
      let budget = this.path ? body.type.pace * (body.size / body.type.size) ** 0.5 * this.run * delta : 0, moved = 0;
      while (budget > 0 && this.path) {
        const [x, z] = this.path[0] ?? [], way = this.path.length ? hypot(x - pos.x, z - pos.z) : 0;
        if (!this.path.length) { this.path = null; break; }
        const go = min(way, budget);
        if (way > 1e-4) { this.turn = atan2(pos.x - x, pos.z - z); pos.x += ((x - pos.x) / way) * go; pos.z += ((z - pos.z) / way) * go; }
        budget -= go; moved += go;
        if (go >= way - 1e-4) { this.path.shift(); if (!this.path.length) this.path = null; }
        if (go === 0 && way === 0) break;
      }
      const h = land.heightAt(pos.x, pos.z);
      if (h !== null) pos.y += (h - pos.y) * min(1, delta * 14);
      const ticks = delta * 20, swing = delta ? min(1, (moved / delta / body.type.pace) * 0.55) : 0;
      body.walk.speed += (swing - body.walk.speed) * (1 - 0.6 ** ticks); body.walk.at += body.walk.speed * ticks * 1.5;
      let off = this.turn - body.yaw; off -= round(off / (2 * PI)) * 2 * PI;
      body.yaw += off * min(1, delta * 9);
      for (const key in this.want) body.is[key] ??= 0;
      for (const key in body.is) { const to = this.want[key] ?? 0; body.is[key] += max(-delta * 4, min(delta * 4, to - body.is[key])); }
      let yaw = 0, pitch = 0;
      if (this.gaze) {
        const dx = this.gaze.x - pos.x, dz = this.gaze.z - pos.z;
        yaw = -(atan2(-dx, -dz) - body.yaw); yaw -= round(yaw / (2 * PI)) * 2 * PI; pitch = -atan2(this.gaze.y - pos.y - 0.3, max(0.2, hypot(dx, dz)));
        if (abs(yaw) > 2) yaw = pitch = 0;
      }
      const k = min(1, delta * 8);
      body.look.yaw += (max(-1.2, min(1.2, yaw)) - body.look.yaw) * k; body.look.pitch += (max(-1.1, min(0.8, pitch)) - body.look.pitch) * k;
    }
  }

  // ---- People ----
  class Person extends Walker {
    constructor([id, skin, size, long], i) {
      super("folk", some(places.cave), { skin: `folk ${skin}${long ? " long" : ""}`, size: 0.45 * size });
      this.name = id; this.child = size < CHILD; this.seat = i;
      this.thirst = random(); this.hunger = random() * 0.8; this.wary = 0; // days for which it knows about the red berries
      this.task = null; this.left = 0; this.bubble = null; this.shows = 0;
      this.load = { berries: this.body.hold("body", { box: { skin: "folk things", size: [2.6, 2, 2], uv: [0, 0], faces: [1, 1, 1] }, at: [0, -3, -4] }), branch: this.body.hold("body", { box: { skin: "folk things", size: [10, 1.1, 1.1], uv: [8, 0], faces: [2, 1, 1] }, at: [0, -2.4, -4.2], turn: [0, 0.2, 0.1] }) };
      this.carry(null);
      const height = this.body.size;
      interact.addTarget({
        object: this.body.object, size: [max(0.4, height), max(0.42, height * 1.1), max(0.4, height)], offset: [0, height * 0.5, 0], reach: 18, label: () => this.name,
        use: () => {
          gui.actionBar(`${this.name}: ${this.doing()}`); focus.who = this; focus.step = 0;
          this.notice = 1.8; this.think_(this.task?.bubble, 3);
          audio.play("entity.villager.ambient", { at: this.pos, volume: 0.35, pitch: this.child ? 2 : 1.75 });
        }
      });
    }
    carry(what) { for (const [key, thing] of Object.entries(this.load)) thing.hidden = key !== what; this.carries = what; }
    doing() { const { task } = this; return task ? pick(this.path ? task.going ?? task.text : task.text).replace("%s", task.who?.name ?? "") : pick(TEXT.walk); }
    think_(icon, seconds = 3.5) {
      this.bubble?.remove(); this.bubble = null;
      if (!icon) return;
      this.bubble = this.body.hold("", { box: { skin: `thought ${icon}`, size: [8, 9, 0.8], uv: [0, 0], faces: [9, 10, 1] }, at: [0, 0, 0], glow: 0.75 });
      this.shows = seconds;
    }
    // task: { going, text, to: [x, z], face: [x, z], pose, time, bubble, then, run, why }
    start(task) {
      if (this.task?.text === TEXT.ill && !task.forced) return;
      this.task = task; this.left = task.time ?? 3; this.want = this.carries ? { carry: 1 } : {}; this.arrived = false;
      if (task.bubble && random() < 0.75) this.think_(task.bubble);
      if (!task.to || !this.go(...task.to, task.run ?? between(0.85, 1.15))) this.path = null;
    }
    think(delta) {
      if (this.bubble) { // always turned to the eye
        this.shows -= delta;
        const { x, z } = game.camera.position;
        this.bubble.at[1] = 1.5 + (this.body.is.sit ?? 0) * 4 + (this.body.is.ill ?? 0) * 4 + (this.body.is.lie ?? 0) * 8; this.bubble.turn[1] = this.body.yaw - atan2(this.pos.x - x, this.pos.z - z);
        if (this.shows < 0) this.think_(null);
      }
      this.thirst += delta / 45; this.hunger += delta / 60; this.notice = (this.notice ?? 0) - delta;
      this.gaze = this.notice > 0 || this.task?.text === TEXT.giant ? game.camera.position : null;
      if (this.notice > 0 && !this.path) this.face(game.camera.position.x, game.camera.position.z);
      const { task } = this, scared = task?.text === TEXT.hide;
      if (giant.in && !scared && task?.text !== TEXT.ill) {
        const far = this.far(giant.x, giant.z);
        if (giant.still < 2.5 && far < 3.4) { this.hide(); return; }
        if (giant.still > 5 && task?.text !== TEXT.giant && !dark() && far < 8 && people.filter((p) => p.task?.text === TEXT.giant).length < 5 && random() < delta * 0.5) { const a = random() * 2 * PI, r = between(0.9, 1.6); this.start({ going: TEXT.giant, text: TEXT.giant, to: [giant.x + cos(a) * r, giant.z + sin(a) * r], face: [giant.x, giant.z], time: 8, bubble: "giant", run: 0.7 }); return; }
      }
      if (news && !this.saw && this.far(news.x, news.z) < 7 && !dark() && task?.text !== TEXT.ill && !scared) { this.saw = news; const a = this.seat; this.start({ going: TEXT.toSnow, text: TEXT.snow, to: [news.x + cos(a) * 0.45, news.z + sin(a) * 0.45], face: [news.x, news.z], pose: "bend", time: between(4, 7), bubble: "snow", run: 1.5 }); return; }
      if (!news) this.saw = null;
      if (!task) { this.decide(); return; }
      if (this.path && !task.home && (t > 0.5) !== this.late) { this.late = t > 0.5; if (this.late && !task.forced && task.text !== TEXT.red) { this.task = null; this.path = null; this.carry(null); this.decide(); return; } } // the sun goes down: home
      if (this.path) return;
      if (!this.arrived) { this.arrived = true; if (task.face) this.face(...task.face); this.want = { ...(this.carries ? { carry: 1 } : {}), ...(task.pose ? { [task.pose]: 1 } : {}) }; task.there?.(); }
      this.left -= delta;
      if (this.left <= 0 || task.until?.()) { const { then } = task; this.task = null; this.want = this.carries ? { carry: 1 } : {}; then?.(); }
    }
    hide() {
      this.carry(null);
      const a = atan2(this.pos.z - giant.z, this.pos.x - giant.x), to = random() < 0.5 ? some(places.cave) : [this.pos.x + cos(a) * 4, this.pos.z + sin(a) * 4];
      this.start({ going: TEXT.hide, text: TEXT.hide, to, pose: "afraid", time: between(1.5, 3), bubble: "giant", run: 2.6 });
    }
    decide() {
      if (dark()) { this.sleep(); return; }
      if (t > 0.5) { this.gather(); return; }
      if (this.child && random() < 0.4) { const to = this.around(2.5); this.start({ going: TEXT.play, text: TEXT.play, to, time: between(0.3, 1.2), pose: random() < 0.3 ? "afraid" : "", run: 1.9 }); return; }
      if (this.thirst > 0.75) { this.drink(); return; }
      if (this.hunger > 0.75) { this.eat(); return; }
      const r = random();
      if (r < 0.26) this.fetch();
      else if (r < 0.42) { const beast = some(herd).pos, a = random() * 6.28; this.start({ going: TEXT.herd, text: TEXT.herd, to: [beast.x + cos(a) * 2, beast.z + sin(a) * 2], face: [beast.x, beast.z], time: between(3, 6), pose: random() < 0.4 ? "point" : "", bubble: "look" }); }
      else if (r < 0.56) { const [x, z] = some(places.trunks), a = random() * 6.28; this.start({ going: TEXT.walk, text: TEXT.shade, to: [x + cos(a) * 0.8, z + sin(a) * 0.8], face: [mx, mz], pose: "sit", time: between(4, 8) }); }
      else if (r < 0.68) { const a = random() * 6.28; this.start({ going: TEXT.walk, text: TEXT.stones, to: [hx + cos(a) * 0.65, hz + sin(a) * 0.65], face: [hx, hz], time: between(3, 5), pose: random() < 0.5 ? "bend" : "" }); }
      else if (r < 0.78) { const [x, z, fx, fz] = some(places.drink); this.start({ going: TEXT.walk, text: TEXT.river, to: [x, z], face: [fx, fz], time: between(3, 6) }); }
      else this.start({ going: TEXT.walk, text: TEXT.walk, to: this.around(4), time: between(1, 3) });
    }
    around(r) { for (let i = 0; i < 8; i += 1) { const a = random() * 6.28, d = between(0.5, r), x = this.pos.x + cos(a) * d, z = this.pos.z + sin(a) * d; if (land.open(x, z)) return [x, z]; } return some(places.grass); }
    drink() {
      const { x, z } = this.pos, spot = places.drink.reduce((best, p) => { const d = hypot(p[0] - x, p[1] - z) + random() * 2.5; return d < best[0] ? [d, p] : best; }, [1e9])[1];
      this.start({ going: TEXT.seekWater, text: TEXT.drink, to: spot, face: [spot[2], spot[3]], pose: "bend", time: between(3, 5), bubble: "water", why: "water", then: () => { this.thirst = 0; } });
    }
    eat() {
      const { x, z } = this.pos, closest = (list) => list.reduce((best, p) => { const d = hypot(p[0] - x, p[1] - z); return d < best[0] ? [d, p] : best; }, [1e9]);
      const [, good] = closest(places.orange), [, bad] = closest(places.red), beside = ([a, b]) => { const w = atan2(z - b, x - a) + between(-0.6, 0.6); return [a + cos(w) * 0.62, b + sin(w) * 0.62]; };
      if (bad && this.wary <= 0 && !patient && random() < (lastIll === days ? 0 : 0.5)) {
        this.start({ going: TEXT.seekRed, text: TEXT.red, to: beside(bad), face: bad, pose: "pick", time: 3, bubble: "red", then: () => this.fall() });
        return;
      }
      this.start({
        going: TEXT.seekBerries, text: TEXT.gather, to: beside(good), face: good, pose: "pick", time: between(3, 5), bubble: "orange", why: "berries", then: () => {
          this.hunger = 0; this.carry("berries");
          const others = people.filter((p) => p !== this && !p.path && p.far(this.pos.x, this.pos.z) < 8), friend = others.find((p) => p.child) ?? others[0], a = random() * 6.28;
          const to = friend ? [friend.pos.x + cos(a) * 0.4, friend.pos.z + sin(a) * 0.4] : [hx + cos(a), hz + sin(a)];
          this.start({ going: TEXT.bring, text: TEXT.eat, to, face: friend ? [friend.pos.x, friend.pos.z] : [hx, hz], time: 3, why: "berries", then: () => { this.carry(null); if (friend) friend.hunger = 0; } });
        }
      });
    }
    // The red berry.
    fall() {
      patient = this; lastIll = days; this.hunger = 0; this.wary = 5; focus.who = this; focus.step = 0;
      this.start({ text: TEXT.ill, pose: "ill", time: 16, bubble: "ill", why: "ill", forced: true, then: () => { patient = null; } });
      this.think_("ill", 15);
      for (const p of people) {
        if (p === this || p.far(this.pos.x, this.pos.z) > 6 || p.want.lie) continue;
        p.wary = 4 + floor(random() * 3); // seen is learned
        if (p.task?.text === TEXT.red) { p.task = null; p.path = null; }
        if (random() < 0.6) { const a = p.seat * 0.9; p.carry(null); p.start({ going: TEXT.toSick, text: TEXT.sick, who: this, to: [this.pos.x + cos(a) * 0.5, this.pos.z + sin(a) * 0.5], face: [this.pos.x, this.pos.z], pose: random() < 0.5 ? "sit" : "bend", time: between(7, 12), bubble: "red", run: 1.6, why: "ill" }); }
      }
    }
    fetch() {
      const [x, z] = some(places.trunks), a = random() * 6.28;
      this.start({ going: TEXT.seekBranch, text: TEXT.takeBranch, to: [x + cos(a) * 1.1, z + sin(a) * 1.1], pose: "bend", time: 2, bubble: "branch", why: "branch", then: () => {
        this.carry("branch"); const b = random() * 6.28;
        this.start({ going: TEXT.branch, text: TEXT.stones, to: [hx + cos(b) * 0.65, hz + sin(b) * 0.65], face: [hx, hz], pose: "bend", time: 2.5, why: "branch", then: () => this.carry(null) });
      } });
    }
    gather() {
      const a = (this.seat / PEOPLE.length) * 2 * PI + 0.2, r = this.seat % 2 ? 0.85 : 1.1;
      this.carry(null);
      this.start({ going: TEXT.join, text: TEXT.together, home: true, to: [hx + cos(a) * r, hz + sin(a) * r], face: [hx, hz], pose: "sit", time: 60, until: () => dark() || t < 0.5, why: "sleep", run: between(1.3, 1.7) });
    }
    sleep() {
      const bed = places.cave[this.seat % places.cave.length], a = this.seat * 2.4;
      this.carry(null);
      this.start({ going: TEXT.bed, text: TEXT.sleep, home: true, to: [bed[0] + cos(a) * 0.26, bed[1] + sin(a) * 0.26], pose: "lie", time: 60, bubble: "sleep", why: "sleep", run: between(1.3, 1.7), until: () => !dark(), then: () => { this.wary -= 1; this.thirst = max(this.thirst, between(0.4, 1)); this.start({ text: TEXT.wake, time: between(0.5, 4) }); } });
    }
  }

  // ---- The herd ----
  class Beast extends Walker {
    constructor(kind, at) {
      super(kind, at, { size: entitySize(kind) });
      this.left = random() * 5;
      const { box } = this.body.type, k = this.body.size;
      interact.addTarget({ object: this.body.object, size: [max(0.45, box[0] * k), box[1] * k, max(0.45, box[0] * k)], offset: [0, (box[1] * k) / 2, 0], reach: 18, label: () => pick(TEXT[kind]), use: () => { gui.actionBar(pick(TEXT[kind])); this.want = {}; this.gaze = game.camera.position; this.left = 2; } });
    }
    think(delta) {
      const afraid = giant.in && this.far(giant.x, giant.z) < 3.2 && giant.still < 4;
      if (afraid && !(this.run > 2 && this.path)) { this.want = {}; const a = atan2(this.pos.z - giant.z, this.pos.x - giant.x); this.go(this.pos.x + cos(a) * 4, this.pos.z + sin(a) * 4, 3.4); this.left = 1; return; }
      if (this.path) return;
      this.left -= delta;
      if (this.left > 0) return;
      this.gaze = null; this.run = 1;
      if (dark()) { this.want = { lie: 1 }; this.left = 3; return; }
      if (random() < 0.45) { this.want = { graze: this.tall ? 0 : 1 }; this.left = between(3, 8); return; }
      this.want = {}; this.left = between(0.5, 2);
      const lead = herd[0].pos, home = this === herd[0] ? { x: mx + 1, z: mz + 3.4 } : lead; // they keep together, in the south
      for (let i = 0; i < 10; i += 1) { const x = home.x + between(-2.6, 2.6), z = home.z + between(-2, 2); if (z > mz + 0.8 && land.open(x, z, this.tall) && hypot(x - hx, z - hz) > 1.6) { this.go(x, z, between(0.6, 1)); break; } }
    }
  }
  const entitySize = (kind) => (kind === "giraffe" ? between(0.52, 0.62) : between(0.34, 0.43));

  let patient = null, lastIll = -1;
  const focus = { who: null, step: 0 };
  const people = [], herd = [];
  for (let i = 0; i < 5; i += 1) herd.push(new Beast("gazelle", [mx + between(-1, 3), mz + between(2.4, 4.6)]));
  for (let i = 0; i < 2; i += 1) herd.push(new Beast("giraffe", [mx + between(-1, 2), mz + between(2.4, 4.6)]));
  PEOPLE.forEach((who, i) => people.push(new Person(who, i)));

  // ---- The visitor: near, down among them, a snowball from above ----
  let was = { x: 0, z: 0 };
  game.onTick(() => {
    const { x, y, z } = player.pos;
    giant.in = !gui.atTitle && y < GENESIS.floor - 0.5 && y > my - 1 && land.ring(x, z) < 7.6;
    if (giant.in) { const moved = hypot(x - was.x, z - was.z); giant.still = moved > 0.02 ? 0 : giant.still + 0.05; giant.x = x; giant.z = z; }
    was = { x, z };
    if (news && (news.left -= 0.05) < 0) news = null;
    if (hypot(x - mx, y - my, z - mz) > 24) return;
    if (dark() && random() < 0.12) { const [a, b] = some(random() < 0.5 ? places.drink : places.grass); particles?.burst("firefly", [a, my + between(0.7, 2), b], { count: 1, spread: 0.2, size: 0.5 }); }
    if (patient && random() < 0.05) particles?.burst("spell", [patient.pos.x, patient.pos.y + 0.35, patient.pos.z], { count: 1, spread: 0.1, size: 0.4 });
  });
  game.on("snowball", (at) => { const [x, y, z] = Array.isArray(at) ? at : [at.x, at.y, at.z]; if (land.ring(x, z) < 7.6 && y < GENESIS.floor && y > my - 1) news = { x, z, left: 12 }; });

  // ---- Why? Every click on the board asks once more ----
  const [bx, bz] = [mx - 10, mz - 4];
  interact.addTarget({
    at: [bx - 0.4, GENESIS.floor + 2.5, bz], size: [0.4, 2, 3], reach: 8, label: () => pick(TEXT.board),
    use() {
      if (!focus.who || !WHY[focus.who.task?.why] || focus.step >= WHY[focus.who.task.why].length) { focus.step = 0; focus.who = patient ?? people.find((p) => p.task?.why && p !== focus.who) ?? focus.who; }
      const chain = WHY[focus.who?.task?.why] ?? WHY.sleep;
      gui.actionBar(pick(chain[min(focus.step, chain.length - 1)]).replace("%s", focus.who ? name(focus.who) : "A1"));
      focus.step += 1; focus.who?.think_(focus.who.task?.bubble, 6);
      audio.play("item.book.page_turn", { at: [bx, GENESIS.floor + 2, bz], volume: 0.6 });
    }
  });
  interact.addTarget({ at: [hx, my + 0.3, hz], size: [0.8, 0.6, 0.8], reach: 18, label: () => pick(TEXT.hearth), use: () => gui.actionBar(pick(TEXT.hearthUse)) });
  game.genesis = { people, herd, giant, time: (to) => { if (to !== undefined) t = to; return t; } }; // for tests
}

// ---------- On the gallery ----------

function furniture(game) {
  const { interact, gui, player, audio } = game, [mx, , mz] = GENESIS.middle, y = GENESIS.floor + 1, tell = (text) => () => gui.actionBar(pick(text));
  for (const x of [-2, -1, 1, 2]) interact.addBlock(mx + x, y, mz - 11, { label: () => pick(TEXT.samples), use: tell(TEXT.samplesUse) });
  interact.addBlock(mx, y + 1, mz - 11, { label: () => pick(TEXT.skull), use: tell(TEXT.skull) });
  for (const x of [-2, 0, 1]) interact.addBlock(mx + x, y, mz + 11, { label: () => pick(TEXT.maps), use: tell(TEXT.mapsUse) });
  interact.addBlock(mx, y + 1, mz + 11, { label: () => pick(TEXT.maps), use: tell(TEXT.mapsUse) });
  interact.addBlock(mx - 1, y, mz + 11, { label: () => "Genesis", use: () => game.open("projects", "genesis") });

  // The telescope: the view gets narrow, the edge of the picture dark, until one steps away.
  const ring = document.createElement("div");
  ring.style.cssText = "position:fixed;inset:0;pointer-events:none;opacity:0;transition:opacity .25s;z-index:1;background:radial-gradient(circle at center,transparent 0 41vmin,#0b0805 43vmin)";
  document.body.append(ring);
  let from = null, zoom = 0, shown = 0;
  const end = () => { if (!from) return; from = null; audio.play("item.armor.equip_generic"); };
  interact.addBlock(...GENESIS.telescope, { label: () => pick(TEXT.scope), use() {
    if (from) { end(); return; }
    from = { x: player.pos.x, z: player.pos.z }; audio.play("item.armor.equip_generic"); gui.actionBar(pick(TEXT.scopeOn));
  } });
  const over = new THREE.Vector3(GENESIS.telescope[0] - 1.8, y + 1.4, mz); // the eye goes out over the rail
  game.onFrame((delta) => {
    if (from && (hypot(player.pos.x - from.x, player.pos.z - from.z) > 0.4 || gui.atTitle || gui.screen)) end();
    zoom += ((from ? 1 : 0) - zoom) * min(1, delta * 9);
    if (!from && zoom < 0.004) zoom = 0;
    if (zoom) game.camera.position.lerp(over, zoom);
    if (zoom !== shown) { shown = zoom; game.widen(-50 * zoom); ring.style.opacity = from ? 1 : 0; }
  });
}
