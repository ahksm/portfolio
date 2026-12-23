// The snowball range: target blocks slide to and fro over the void, thirty seconds, and like the game's own target
// the block tells how close to the middle it was hit: 1 to 15, twice and three times that in the rows behind.
// Once a game something golden flies by. The cat on the carpet is not a target, and he will say so.
//
// The target on the counter starts it, with a click or with a snowball. Before and after that one can practise.
import * as THREE from "three";
import { span } from "../chat.js";
import { pick } from "../lang.js";
import { between, oneOf } from "../mobs.js";
import { RANGE } from "../places.js";
import { progress } from "../progress.js";
import { settings } from "../settings.js";

const TEXT = {
  name: { en: "Snowball Range", ru: "Снежный тир" },
  about: { en: "Hit the target on the counter to start", ru: "Чтобы начать, попадите в мишень на прилавке" },
  best: { en: "Best: %s", ru: "Рекорд: %s" },
  start: { en: "Start a 30-second game", ru: "Начать игру на 30 секунд" },
  points: { en: { one: "point", other: "points" }, ru: { one: "очко", few: "очка", many: "очков", other: "очка" } },
  left: { en: "Time left", ru: "Осталось" },
  score: { en: "Points", ru: "Очки" },
  hits: { en: "Hits", ru: "Попаданий" },
  ready: { en: "Far targets are worth more points", ru: "За дальние мишени дают больше очков" },
  soon: { en: "Get ready", ru: "Приготовьтесь" },
  go: { en: "Fire!", ru: "Огонь!" },
  practice: { en: "Signal strength: %s of 15", ru: "Сила сигнала: %s из 15" },
  gold: { en: "A gold block is flying by, it's worth 50 points", ru: "Летит золотой блок, за него 50 очков" },
  cat: { en: "Captain Whiskers", ru: "Кот-пилот" },
  meow: {
    en: ["Meow! Hitting me costs you 25 points."],
    ru: ["Мяу! За меня минус 25 очков."]
  },
  zero: { en: "Not a single hit. Try again?", ru: "Ни одного попадания. Ещё раз?" },
  won: { en: "%s scored %s at the snowball range", ru: "%s выбивает в тире %s" },
  rank: { en: "Rank: %s", ru: "Разряд: %s" },
  back: { en: "To the counter", ru: "К прилавку" }
};
// From so many points on.
const RANKS = [
  [0, { en: "beginner", ru: "новичок" }], [100, { en: "amateur", ru: "любитель" }], [250, { en: "sharpshooter", ru: "стрелок" }],
  [450, { en: "sniper", ru: "снайпер" }], [700, { en: "snow golem", ru: "снежный голем" }]
];
const LASTS = 600, COUNT = 60; // ticks
const GOLD = 50, MEOW = -25;
// How the rows move: blocks a second, the places of the targets in the row, what a point is worth.
const ROWS = [{ pace: 2.2, at: [-5, 0, 5], worth: 1, rug: "rug_red" }, { pace: 3, at: [-4.5, 4.5], worth: 2, rug: "rug_blue" }, { pace: 4.2, at: [0], worth: 3, rug: "rug_red" }];
const [CX, CY, CZ] = RANGE.counter;

export function range(game) {
  const { player, blocks, gui, audio, particles, reader, entities, interact, snowballs } = game;
  const { pos } = player;
  if (!snowballs) return;
  const points = (n) => `${n} ${TEXT.points[settings.lang][new Intl.PluralRules(settings.lang).select(n)] ?? TEXT.points[settings.lang].other}`;

  // ---- What flies ----
  const things = ROWS.flatMap((row, i) => row.at.map((off) => {
    const [from, to] = RANGE.targets[i], side = Math.max(...row.at);
    return { ...row, off, low: Math.min(from[0], to[0]) + side, high: Math.max(from[0], to[0]) - side, start: from[0] < to[0] ? 0 : 1, y: from[1], z: from[2], back: 0, x: 0 };
  }));
  const gold = { x: 0, y: 57.5, z: -66, worth: 0, on: false }, pilot = { x: 0, y: 54.6, z: -61, on: false, way: 1, rest: 4 };
  let shown = false, time = 0, cat = null;
  function show() {
    shown = true;
    for (const one of things) { one.block = blocks.float("target", [0, one.y, one.z]); one.mat = blocks.float(one.rug, [0, one.y - 0.56, one.z]); }
    gold.block = blocks.float("gold_block", [0, -60, 0]);
    pilot.mat = blocks.float("rug_blue", [0, -60, 0]);
    cat = entities?.add("cat", { skin: "cat/tabby", feet: [0, -60, 0], range: 70 });
    if (cat) { cat.is.sit = 1; cat.visible = false; cat.tag = reader.addTag(cat.object, 1.1, TEXT.cat, { range: 24 }); }
  }
  function hide() {
    shown = false;
    for (const one of things) { one.block.remove(); one.mat.remove(); }
    gold.block.remove(); pilot.mat.remove(); cat?.tag.remove(); cat?.remove(); cat = null;
    gold.on = pilot.on = false;
  }
  // To and fro at an even pace.
  const sway = (one) => { const wide = one.high - one.low, way = ((time * one.pace) / wide + one.start) % 2; return one.low + wide * (way > 1 ? 2 - way : way) + one.off; };
  function fly(delta) {
    const { shared, hold } = game.games.running ?? {};
    time = shared && !hold ? shared.clock() / 20 : time + delta; // in a round the same targets in the same places for everybody
    for (const one of things) {
      one.x = sway(one);
      one.back *= 0.02 ** delta; // it swings back after a hit
      one.block.move(one.x, one.y, one.z - one.back); one.mat.move(one.x, one.y - 0.56, one.z - one.back);
    }
    if (gold.on) {
      gold.x += delta * 5.5;
      gold.block.move(gold.x, gold.y + Math.sin(time * 3) * 0.3, gold.z);
      if (Math.random() < delta * 14) particles.burst("glitter", [gold.x, gold.y, gold.z], { count: 1, spread: 0.6, color: 0xffd24a, life: 20 });
      if (gold.x > 13) { gold.on = false; gold.block.move(0, -60, 0); }
    }
    if (pilot.on) {
      pilot.x += delta * 1.9 * pilot.way;
      const y = pilot.y + Math.sin(time * 1.7) * 0.25;
      pilot.mat.move(pilot.x, y, pilot.z);
      if (cat) { cat.pos.set(pilot.x, y - 0.44, pilot.z); cat.yaw += ((pilot.way > 0 ? -Math.PI / 2 : Math.PI / 2) - cat.yaw) * Math.min(1, delta * 4); cat.hurt = Math.max(0, cat.hurt - delta * 2); }
      if (Math.abs(pilot.x) > 13) { pilot.on = false; pilot.rest = between(5, 9); pilot.mat.move(0, -60, 0); if (cat) cat.visible = false; }
    } else if ((pilot.rest -= delta) < 0 && cat) { pilot.on = cat.visible = true; pilot.way *= -1; pilot.x = -12.5 * pilot.way; cat.lit = false; }
  }

  // The last balls are still in the air when it ends: they must not begin the next game.
  let over = -Infinity;
  const begin = () => { if (!game.games.running && performance.now() - over > 2500) def.start(); };

  // ---- What is hit ----
  // A number that rises from the place, large enough to be read from the counter.
  const signs = [];
  function say(at, text, scale) {
    const place = new THREE.Object3D();
    place.position.set(at.x, at.y + 0.5, at.z + 0.6); place.scale.setScalar(scale);
    game.scene.add(place);
    signs.push({ place, tag: reader.addTag(place, 0, { en: text, ru: text }, { range: 60 }), life: 0.8 });
  }
  function score(n, at, scale) {
    const run = game.games.running;
    if (run?.def.id !== "range" || run.count > 0) return false;
    run.score = Math.max(0, run.score + n);
    if (n > 0) run.hits += 1;
    say(at, n > 0 ? `+${n}` : `${n}`.replace("-", "−"), scale);
    return true;
  }
  const inside = (p, x, y, z, w, h, d) => Math.abs(p.x - x) < w && Math.abs(p.y - y) < h && Math.abs(p.z - z) < d;
  snowballs.catchers.add((from, to, ball) => {
    if (ball.by) return null;
    if (inside(to, CX, CY, CZ, 0.55, 0.55, 0.55) && !game.games.running) { begin(); return { x: to.x, y: to.y, z: to.z + 0.1 }; }
    if (!shown || to.z > -60) return null;
    for (const one of things) {
      const z = one.z - one.back;
      if (!inside(to, one.x, one.y, z, 0.56, 0.56, 0.56)) continue;
      // The front tells how good it was, the sides are worth one point.
      const off = Math.max(Math.abs(to.x - one.x), Math.abs(to.y - one.y)), front = from.z > z + 0.3;
      const strength = front ? Math.max(1, Math.ceil(15 * Math.min(1, (0.56 - off) / 0.5))) : 1, at = { x: to.x, y: to.y, z: z + 0.55 };
      one.back = 0.35;
      audio.blockSound("target", "break", at, { volume: 0.5 });
      audio.play("ding", { volume: 0.9, pitch: 0.8 + strength / 15 });
      if (strength > 12) particles.burst("crit", [at.x, at.y, at.z], { count: 12, spread: 0.3 });
      if (!score(strength * one.worth, at, 1 + one.worth * 0.6) && !game.games.running) gui.actionBar(pick(TEXT.practice).replace("%s", strength));
      return at;
    }
    if (gold.on && inside(to, gold.x, gold.y, gold.z, 0.6, 0.85, 0.6)) {
      const at = { x: gold.x, y: gold.y, z: gold.z };
      gold.on = false; gold.block.move(0, -60, 0);
      score(GOLD, at, 3);
      audio.play("levelup", { volume: 0.8, pitch: 1.4 });
      particles.burst("block:gold_block", [at.x, at.y, at.z], { count: 30, spread: 0.4, speed: 0.12 });
      return at;
    }
    if (pilot.on && cat && inside(to, pilot.x, cat.pos.y + 0.4, pilot.z, 0.5, 0.5, 0.55)) {
      cat.hurt = 1;
      audio.play("cat_hiss", { at: cat.pos });
      if (score(MEOW, { x: to.x, y: to.y, z: to.z }, 1.8) || !game.games.running) game.say(pick(TEXT.cat), oneOf(pick(TEXT.meow)));
      return { x: to.x, y: to.y, z: to.z };
    }
    return null;
  });

  // ---- The game ----
  // Whoever starts it looks down at the counter. During the countdown the view turns to the targets; on a phone the
  // farthest row would otherwise lie under the buttons at the top.
  const UP = 8; // degrees
  let turn = 0;
  game.onFrame((delta) => {
    if (turn <= 0) return;
    const { rotation } = game.camera, deg = THREE.MathUtils.radToDeg, part = Math.min(1, delta / turn), aside = deg(Math.atan2(Math.sin(rotation.y), Math.cos(rotation.y)));
    turn -= delta;
    game.face(RANGE.yaw - aside * (1 - part), -(deg(rotation.x) + (UP - deg(rotation.x)) * part));
  });
  const onDeck = ({ x, y, z }) => x > -4.5 && x < 12.5 && z > CZ - 0.9 && z < RANGE.feet[2] + 4 && y > RANGE.feet[1] - 1;
  const def = game.games.add({
    id: "range", name: TEXT.name, award: "range", more: true, won: TEXT.won, show: points, noClock: true, backName: TEXT.back,
    items: [snowballs.item],
    begin(run) {
      // In a round with others the golden block comes at the same moment for all (src/features/rounds.js).
      Object.assign(run, { hold: true, count: COUNT, score: 0, hits: 0, golden: run.shared ? 180 + (run.shared.seed % 241) : Math.round(between(180, 420)) });
      if (!shown) show();
      gold.on = false; gold.block.move(0, -60, 0);
      player.autoJump = false;
      clear(true); // the visitor stands right behind it
      turn = 0.4;
    },
    enter(run) {
      const { ids = [] } = run.shared ?? {}, i = Math.max(0, ids.indexOf(game.multi?.me)), side = ids.length > 1 ? (i - (ids.length - 1) / 2) * 1.6 : 0; // with others, side by side
      run.warp([RANGE.feet[0] + side, RANGE.feet[1], CZ + 1.6], RANGE.yaw, -UP);
    },
    rows: (run) => [[pick(TEXT.left), Math.ceil((LASTS - run.ticks) / 20)], [pick(TEXT.score), run.score], [pick(TEXT.hits), run.hits]],
    bar: (run) => (run.count > 0 ? pick(TEXT.soon) : `0:${String(Math.ceil((LASTS - run.ticks) / 20)).padStart(2, "0")}`),
    leash: (at) => !onDeck(at),
    tick(run) {
      if (run.count > 0) {
        const second = Math.ceil(run.count / 20);
        if (second !== run.told) {
          run.told = second;
          audio.note("pling", 12, undefined, 0.7);
          gui.title(String(second), pick(TEXT.ready), { in: 0, stay: 18, out: 4, color: ["#ff5555", "#ffaa00", "#ffff55"][second - 1] });
        }
        if ((run.count = run.shared ? run.shared.left() : run.count - 1)) return; // with others everybody starts at the same moment
        run.hold = false;
        audio.note("pling", 24, undefined, 0.8);
        gui.title(pick(TEXT.go), "", { in: 0, stay: 10, out: 6, color: "#55ff55" });
        return;
      }
      if (run.ticks >= run.golden) { run.golden = Infinity; gold.on = true; gold.x = -13; audio.play("bell", { volume: 0.5, pitch: 1.6 }); gui.actionBar(pick(TEXT.gold)); }
      const left = LASTS - run.ticks, second = Math.ceil(left / 20);
      if (left <= 100 && left > 0 && second !== run.told) { run.told = second; audio.note("hat", 12, undefined, 0.8); }
      if (left > 0) return;
      run.over = true; // the time is up (src/features/rounds.js tells it from giving up)
      audio.play("bell", { volume: 0.8 });
      if (!run.score) { run.lose(pick(TEXT.zero)); return; }
      const rank = RANKS.findLast(([from]) => run.score >= from)[1];
      run.win(run.score);
      gui.chat(span(pick(TEXT.rank).replace("%s", pick(rank)), "yellow"));
    },
    end() { over = performance.now(); clear(false); tag(); }
  });
  interact.addBlock(CX, CY, CZ, { reach: 5, label: () => (game.games.running ? "" : pick(TEXT.start)), use: () => { audio.play("ding", { volume: 0.8 }); begin(); } });

  game.onFrame((delta) => {
    const near = Math.hypot(pos.x - CX, pos.z - CZ) < 70 && pos.y > 40;
    if (near !== shown) { if (near) show(); else if (game.games.running?.def.id !== "range") hide(); }
    if (shown && game.playing()) fly(Math.min(delta, 0.1));
    for (let i = signs.length - 1; i >= 0; i -= 1) {
      const one = signs[i];
      one.place.position.y += delta * 1.6;
      if ((one.life -= delta) < 0) { one.tag.remove(); one.place.removeFromParent(); signs.splice(i, 1); }
    }
  });

  // ---- The target on the counter and the name over it: out of the way while one shoots ----
  const board = game.world.stateAt(CX, CY, CZ), names = [];
  function clear(away) {
    game.changeBlocks([{ at: RANGE.counter, to: away ? null : board }]);
  }
  // At the counter the name would fill the screen, over the result of the game too.
  game.onFrame(() => { const far = !game.games.running && player.pos.z > CZ + 2.2; for (const { parent } of names) parent.visible = far; });
  let best = null;
  const label = (y, text) => { const place = new THREE.Object3D(); place.position.set(RANGE.feet[0], y, CZ); game.scene.add(place); names.push({ parent: place }); return reader.addTag(place, 0, text, { range: 9 }); };
  function tag() {
    if (best) { best.remove(); names.pop(); }
    const record = progress.best.range, line = (lang) => (record === undefined ? TEXT.about[lang] : TEXT.best[lang].replace("%s", record));
    best = label(CY + 0.85, { en: line("en"), ru: line("ru") });
  }
  label(CY + 1.2, TEXT.name);
  tag();
  game.range = { targets: () => things.map(({ x, y, z }) => [x, y, z]) }; // for the checks
}
