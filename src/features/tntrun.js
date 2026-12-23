// TNT run: three floors of sand over TNT that fall away under whoever stands on them. Three others run along; the
// water at the bottom is the end. The time counts, and whoever is the last one up there has won.
//
// Stepping on the upper floor starts a countdown, and until it is over one can still go back. The map leaves the hall
// empty, the floors come from game.blocks while somebody is near. In a round with other visitors (src/features/rounds.js)
// the three are not there: the blocks under everybody's feet come from the room, and the room says who stood longest.
// Whoever has fallen, or has only come to look, sees the same floors until the round is over, and the gate stays shut.
import * as THREE from "three";
import { span } from "../chat.js";
import { clock } from "../games.js";
import { pick, t } from "../lang.js";
import { between, wrap } from "../mobs.js";
import { TNTRUN } from "../places.js";
import { progress } from "../progress.js";

const TEXT = {
  name: { en: "TNT Run", ru: "TNT Run" },
  about: { en: "Step on the sand and keep moving", ru: "Заходите на песок и не стойте на месте" },
  best: { en: "Best: %s", ru: "Рекорд: %s" },
  soon: { en: "The floor drops in %s", ru: "Пол провалится через %s" },
  ready: { en: "Keep moving", ru: "Главное — не стоять" },
  go: { en: "Run!", ru: "Бегите!" },
  players: { en: "Runners", ru: "В игре" },
  floor: { en: "Floor", ru: "Этаж" },
  jumps: { en: "Double jumps", ru: "Двойных прыжков" },
  jump: { en: "Double jump", ru: "Двойной прыжок" },
  noJumps: { en: "No double jumps left", ru: "Двойные прыжки кончились" },
  off: { en: "Only the floors of the arena count: the run ended where you left them", ru: "Считается только пол арены: забег закончился там, где вы с него ушли" },
  out: { en: "%s is out. Still running: %n", ru: "%s выбывает. Осталось: %n" },
  last: { en: "You're the last one left!", ru: "Остались только вы!" },
  on: { en: "Now only the time counts", ru: "Теперь считается только время" },
  lost: { en: "You're out", ru: "Вы выбыли" },
  place: { en: "Place %n of %m, %s", ru: "Место %n из %m, %s" },
  won: { en: "%s is the last one standing in TNT Run: %s", ru: "%s держится дольше всех в TNT Run: %s" },
  back: { en: "To the start", ru: "К старту" }
};
// Nicknames as they were. speed: blocks a tick, ahead: how far it thinks, steady: how seldom it picks a bad way.
const RUNNERS = [
  { kind: "villager", name: { en: "Squidward_2010", ru: "Сквидвард_2010" }, speed: 0.2, ahead: 3, steady: 0.4, from: [25, -3], says: "villager_no" },
  { kind: "player", skin: "steve", name: { en: "xX_NoobSlayer_Xx", ru: "xX_Нагибатор_Xx" }, speed: 0.24, ahead: 4, steady: 0.6, from: [25, 5], says: "oof" },
  { kind: "cat", skin: "cat/red", name: { en: "Barsik", ru: "Барсик" }, speed: 0.25, ahead: 6, steady: 0.85, from: [17, 5], says: "cat_hurt" }
];
const FLOORS = TNTRUN.floors.map(({ from, to }, i) => ({ y: from[1], x0: from[0], x1: to[0], z0: from[2], z1: to[2], block: ["sand", "gravel", "red_sand"][i] }));
const [TOP] = FLOORS, LOW = FLOORS.at(-1), MIDDLE = [(TOP.x0 + TOP.x1) / 2, (TOP.z0 + TOP.z1) / 2];
const DELAY = 8; // ticks from the first step on a block to its fall
const COUNT = 60; // ticks before it begins
const JUMPS = 3;
// What ends a run is not a list of places: the arena hangs in an open cave, and there are hundreds of ledges, ladders and vines
// around it on which one could stand for ever. Whoever is carried by anything but its floors is out after OFF ticks (a block
// that has just gone still counts as ground for one), and so is whoever has stepped on no new block for ADRIFT ticks: the
// longest way through the air, three double jumps and a fall from the first floor to the last, takes about 75.
const OFF = 3, ADRIFT = 100;
const GROW = 45; // blocks a tick come back

export function tntrun(game) {
  const { player, world, blocks, gui, audio, particles, reader, entities } = game;
  const { pos, vel } = player;
  if (!entities) return;
  const onFloor = (x, z) => x >= TOP.x0 && x <= TOP.x1 && z >= TOP.z0 && z <= TOP.z1;
  const inHall = () => pos.x > TOP.x0 - 1.6 && pos.x < TOP.x1 + 1.6 && pos.z > TOP.z0 - 1.6 && pos.z < TOP.z1 + 1.6 && pos.y < TOP.y + 4;
  const fill = (text, values) => Object.entries(values).reduce((line, [key, value]) => line.replace(key, value), pick(text));

  // ---- The floors ----
  const missing = []; // what has to come back, the next one last
  let watching = false; // a round with others is on
  const gone = new Set(); // "x,y,z": the blocks that have fallen in it, which do not come back before its end
  let shown = false;
  const lay = (x, y, z) => { const { block } = FLOORS.find((f) => f.y === y); blocks.put(x, y, z, block); blocks.put(x, y - 1, z, "tnt"); };
  // Everything that is not there, from the middle of the hall outwards, the upper floor last.
  function lack() {
    missing.length = 0;
    for (const { y } of FLOORS) {
      const floor = [];
      for (let x = TOP.x0; x <= TOP.x1; x += 1) for (let z = TOP.z0; z <= TOP.z1; z += 1) if (!blocks.at(x, y, z) && !gone.has(`${x},${y},${z}`)) floor.push([x, y, z]);
      floor.sort((a, b) => Math.hypot(b[0] - MIDDLE[0], b[2] - MIDDLE[1]) - Math.hypot(a[0] - MIDDLE[0], a[2] - MIDDLE[1]));
      missing.unshift(...floor);
    }
  }
  const inTheWay = (x, y, z) => Math.abs(pos.x - x) < 0.8 && Math.abs(pos.z - z) < 0.8 && pos.y < y + 0.5 && pos.y + 1.8 > y - 1.5;
  function grow(count) {
    let put = 0;
    for (let i = missing.length - 1; i >= 0 && put < count; i -= 1) if (!inTheWay(...missing[i])) { lay(...missing[i]); missing.splice(i, 1); put += 1; }
    return put;
  }
  const ours = (x, y, z) => onFloor(Math.round(x), Math.round(z)) && y < TOP.y + 1;
  function hide() { blocks.clear(ours); shown = false; missing.length = 0; }

  // The gate is open until it begins; after that nobody gets back on the platform by mistake.
  function gate(closed) {
    for (const z of [0, 1, 2]) { if (closed) blocks.put(TOP.x0 - 1, TOP.y + 2, z, "iron_bars[north=true,south=true,west=false,east=false]"); else blocks.remove(TOP.x0 - 1, TOP.y + 2, z); }
  }

  // ---- Falling away ----
  const dying = new Map(); // "x,y,z" -> ticks left
  // The block that carries feet: the one under the middle, otherwise the nearest that still holds them.
  function under(x, y, z, wide) {
    const h = Math.round(y - 0.5);
    if (Math.abs(y - h - 0.5) > 0.06 || !FLOORS.some((f) => f.y === h)) return null;
    let found = null, nearest = Infinity;
    for (let cx = Math.round(x - wide); cx <= Math.round(x + wide); cx += 1) for (let cz = Math.round(z - wide); cz <= Math.round(z + wide); cz += 1) {
      const far = (cx - x) ** 2 + (cz - z) ** 2;
      if (far < nearest && blocks.at(cx, h, cz)) { nearest = far; found = [cx, h, cz]; }
    }
    return found;
  }
  // true for a block that has only now been stepped on
  function doom(cell) { const key = cell?.join(); if (!cell || dying.has(key) || !blocks.at(...cell)) return false; dying.set(key, DELAY); return true; }
  game.tntrun = {
    /** Somebody else has stepped on a block, says the room (src/features/rounds.js). */
    doom(cell) { if (!watching) return; gone.add(cell.join()); const run = game.games.running; if (shown && (run?.def.id !== "tntrun" || run.shared)) doom(cell); },
    /** A round with others begins or is over. cells: what has fallen already, [x, y, z, x, y, z, ...]. */
    watch(on, cells = []) {
      if (!on && !watching) return;
      const runs = game.games.running?.def.id === "tntrun";
      gone.clear();
      if (on) for (let i = 0; i + 2 < cells.length; i += 3) gone.add(`${cells[i]},${cells[i + 1]},${cells[i + 2]}`);
      watching = on;
      if (runs) return; // whoever plays goes on; the floors are put right when that run is over
      if (on) for (const key of gone) { const [x, y, z] = key.split(",").map(Number); if (blocks.at(x, y, z)) { blocks.remove(x, y, z); blocks.remove(x, y - 1, z); } }
      else dying.clear();
      lack();
      if (shown) gate(on);
      if (on && inHall()) game.warp(TNTRUN.start, 270, 12); // off the floor that is about to fall
    }
  };
  function decay() {
    let loud = 2; // sounds a tick
    for (const [key, left] of dying) {
      if (left > 0) { dying.set(key, left - 1); continue; }
      dying.delete(key);
      const [x, y, z] = key.split(",").map(Number);
      if (loud > 0) { loud -= 1; audio.blockSound(blocks.at(x, y, z), "break", [x, y, z], { volume: 0.55 }); if (Math.random() < 0.12) audio.play("fuse", { at: [x, y, z], volume: 0.35 }); }
      blocks.fall(x, y, z); blocks.fall(x, y - 1, z);
      particles.burst("smoke", [x, y - 1.6, z], { count: 2, spread: 0.3 });
    }
  }

  // ---- The others ----
  let pack = [];
  class Runner {
    constructor(who) {
      this.who = who;
      this.body = entities.add(who.kind, { skin: who.skin, feet: [who.from[0], TOP.y + 0.5, who.from[1]], range: 60 });
      this.at = this.body.pos.clone(); this.before = this.at.clone();
      this.way = Math.atan2(MIDDLE[0] - this.at.x, MIDDLE[1] - this.at.z); // where to: x = sin, z = cos
      this.vy = 0; this.air = false; this.out = false; this.think = 0; this.speed = 0;
      this.body.yaw = this.way + Math.PI;
      const sign = new THREE.Object3D();
      this.body.object.add(sign);
      this.tag = reader.addTag(sign, this.body.type.box[1] * this.body.size + 0.45, who.name, { range: 24 });
      particles.burst("poof", [this.at.x, this.at.y + 0.8, this.at.z], { count: 10, spread: 0.4 });
    }
    // How many blocks one can run that way before the floor ends.
    reach(way) {
      const { ahead } = this.who, y = Math.round(this.at.y - 0.5), dx = Math.sin(way), dz = Math.cos(way);
      for (let far = 0.5; far <= ahead; far += 0.5) {
        const cell = [Math.round(this.at.x + dx * far), y, Math.round(this.at.z + dz * far)];
        if (!blocks.at(...cell) || (dying.get(cell.join()) ?? 99) < far * 4) return far - 0.5;
      }
      return ahead;
    }
    choose() {
      let best = null, most = -Infinity;
      for (const turn of [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.6, -1.6, 2.2, -2.2, 3]) {
        const way = this.way + turn, far = this.reach(way), score = far - Math.abs(turn) * 0.5 + between(0, (1 - this.who.steady) * 6);
        if (score > most) { most = score; best = { way, far }; }
      }
      // Nothing left around: over the gap, if there is something behind it.
      if (best.far < 1) for (const turn of [0, 0.5, -0.5, 1, -1, 1.7, -1.7, 2.5, -2.5]) {
        const way = this.way + turn;
        if (![2, 2.6].some((far) => blocks.at(Math.round(this.at.x + Math.sin(way) * far), Math.round(this.at.y - 0.5), Math.round(this.at.z + Math.cos(way) * far)))) continue;
        this.way = way; this.vy = 0.42; this.air = true;
        return;
      }
      this.way = best.way;
    }
    tick(moving) {
      const { at } = this;
      this.before.copy(at);
      if (this.out) return;
      const want = moving ? this.who.speed : 0;
      this.speed += (want - this.speed) * 0.4;
      at.x += Math.sin(this.way) * this.speed * (this.air ? 0.85 : 1); at.z += Math.cos(this.way) * this.speed * (this.air ? 0.85 : 1);
      if (this.air) {
        this.vy = (this.vy - 0.08) * 0.98;
        const from = at.y;
        at.y += this.vy;
        if (this.vy < 0) for (const { y } of FLOORS) if (from >= y + 0.5 && at.y < y + 0.5 && blocks.at(Math.round(at.x), y, Math.round(at.z))) { at.y = y + 0.5; this.vy = 0; this.air = false; this.think = 0; }
        if (at.y < LOW.y - 2.4) this.gone();
        return;
      }
      if (!moving) return;
      const cell = under(at.x, at.y, at.z, 0.2);
      if (!cell) { this.air = true; this.vy = 0; return; }
      doom(cell);
      if ((this.think -= 1) <= 0) { this.think = 3; this.choose(); }
    }
    gone() {
      this.out = true;
      const { x, y, z } = this.at;
      audio.play("splash", { at: [x, y, z] });
      if (this.who.says) audio.play(this.who.says, { at: [x, y, z], volume: 0.8 });
      particles.burst("splash", [x, y, z], { count: 20, spread: 0.4 });
      this.body.visible = false;
      this.tag.remove(); this.tag = null;
    }
    draw(part) {
      const { body } = this, moved = Math.hypot(this.at.x - this.before.x, this.at.z - this.before.z);
      body.pos.lerpVectors(this.before, this.at, part);
      body.yaw += wrap(this.way + Math.PI - body.yaw) * 0.25;
      body.walk.speed += (Math.min(1, moved * 4) - body.walk.speed) * 0.2;
      body.walk.at += body.walk.speed * this.beat;
    }
    remove() {
      if (!this.out) particles.burst("poof", [this.at.x, this.at.y + 0.8, this.at.z], { count: 10, spread: 0.4 });
      this.tag?.remove(); this.body.remove();
    }
  }
  const alive = () => pack.filter((one) => !one.out).length;
  const dismiss = () => { for (const one of pack) one.remove(); pack = []; };

  // ---- The game ----
  const def = game.games.add({
    id: "tntrun", name: TEXT.name, award: "tntrun", more: true, won: TEXT.won, lost: TEXT.lost, backName: TEXT.back,
    items: [{ icon: "feather", instant: true, label: () => pick(TEXT.jump), use: () => { if (!leap()) gui.actionBar(pick(TEXT.noJumps)); } }],
    begin(run) {
      Object.assign(run, { hold: true, count: COUNT, jumps: JUMPS, splash: 0, off: 0, adrift: 0, fresh: 0 });
      missing.length && grow(Infinity);
      dismiss();
      pack = run.shared ? [] : RUNNERS.map((who) => new Runner(who));
      player.airJump = leap;
      player.autoJump = false;
    },
    enter(run) {
      lack(); grow(Infinity);
      // With others, side by side along the edge of the floor.
      const { ids = [] } = run.shared ?? {}, i = Math.max(0, ids.indexOf(game.multi?.me)), row = Math.floor(i / 6), many = Math.min(6, ids.length - row * 6);
      run.warp([TOP.x0 + 1 + row * 2, TOP.y + 0.5, MIDDLE[1] + (many > 1 ? ((i % 6) - (many - 1) / 2) * 2 : 0)], 270);
    },
    rows: (run) => [[pick(TEXT.players), run.shared ? `${run.shared.alive}/${run.shared.ids.length}` : `${alive() + 1}/${pack.length + 1}`], [pick(TEXT.floor), `${Math.max(1, FLOORS.findIndex(({ y }) => pos.y > y) + 1 || FLOORS.length)}/${FLOORS.length}`], [pick(TEXT.jumps), run.jumps]],
    bar: (run) => (run.count > 0 ? pick(TEXT.soon).replace("%s", Math.ceil(run.count / 20)) : clock(run.ticks)),
    tick,
    leash: (at, run) => (run.count > 0 ? !onFloor(Math.round(at.x), Math.round(at.z)) || at.y > TOP.y + 3 : Math.hypot(at.x - MIDDLE[0], at.z - MIDDLE[1]) > 16 || at.y < 8),
    end(run) {
      player.airJump = null;
      gate(watching);
      if (!watching) dying.clear(); // in a round with others the floors go on falling
      dismiss();
      lack();
      if (inHall()) game.warp(TNTRUN.start, 270, 12); // nobody has to climb up again
      tag();
    }
  });
  function tick(run) {
    if (run.count > 0) {
      const left = Math.ceil(run.count / 20);
      if (left !== run.told) {
        run.told = left;
        audio.note("pling", 12, undefined, 0.7);
        gui.title(String(left), pick(TEXT.ready), { in: 0, stay: 18, out: 4, color: ["#ff5555", "#ffaa00", "#ffff55"][left - 1] });
      }
      run.count = run.shared ? run.shared.left() : run.count - 1; // with others everybody starts at the same moment
      for (const one of pack) one.tick(false);
      if (run.count) return;
      run.hold = false;
      gate(true);
      audio.play("block.iron_trapdoor.close", { at: [TOP.x0 - 1, TOP.y + 2, 1] });
      audio.note("pling", 24, undefined, 0.8);
      gui.title(pick(TEXT.go), "", { in: 0, stay: 14, out: 8, color: "#55ff55" });
      return;
    }
    decay();
    const before = alive();
    for (const one of pack) one.tick(true);
    if (run.splash) { // a moment in the water; with others by the clock on the wall: a slow page would tell the room so late that it goes by its own time
      run.splash = run.shared ? Math.max(0, 14 - (run.shared.clock() - run.ticks)) : run.splash - 1;
      if (run.splash) return;
      const others = alive();
      run.warp(TNTRUN.start, 270, 12);
      if (run.shared) { gui.chat(span(fill(TEXT.out, { "%s": t("chat.player"), "%n": Math.max(1, run.shared.alive - 1) }), "yellow")); run.lose(clock(run.ticks), run.ticks); } // the room tells the places
      else if (others) run.lose(fill(TEXT.place, { "%n": others + 1, "%m": pack.length + 1, "%s": clock(run.ticks) }), run.ticks); else run.win();
      return;
    }
    if (alive() < before) {
      const left = alive();
      for (const one of pack) if (one.out && !one.told) { one.told = true; gui.chat(span(fill(TEXT.out, { "%s": pick(one.who.name), "%n": left + 1 }), "yellow")); }
      if (!left) { audio.play("levelup", { volume: 0.6 }); gui.title(pick(TEXT.last), pick(TEXT.on), { in: 2, stay: 24, out: 8, color: "#ffaa00" }); }
    }
    const cell = player.onGround ? under(pos.x, pos.y, pos.z, 0.3) : null, stepped = doom(cell); // as wide as the player is
    if (stepped) run.fresh = run.ticks;
    if (stepped && run.shared) { gone.add(cell.join()); game.emit("tntstep", cell); }
    run.adrift = stepped ? 0 : run.adrift + 1;
    run.off = (player.onGround ? !cell : player.climbing || player.gliding || player.flying || player.inWater) ? run.off + 1 : 0;
    // In the water, over the edge, or saved on the platform or a beam, which is cheating.
    const beside = pos.y < LOW.y && (Math.abs(pos.x - MIDDLE[0]) > 7.2 || Math.abs(pos.z - MIDDLE[1]) > 7.2);
    if (beside || (pos.y < LOW.y - 1 && (player.inWater || player.onGround)) || (player.onGround && pos.y > TOP.y + 0.9) || run.off > OFF || run.adrift > ADRIFT) {
      run.hold = true; run.splash = 14;
      // Away from the floors without falling into the water: the time counts up to the last block that was stepped on.
      if ((run.off > OFF || run.adrift > ADRIFT) && !player.inWater) { if (!run.shared) run.ticks = run.fresh; gui.chat(span(pick(TEXT.off), "gray")); }
      if (!player.inWater) audio.play("oof");
      if (!run.shared) gui.chat(span(fill(TEXT.out, { "%s": t("chat.player"), "%n": alive() }), "yellow"));
    }
  }
  // Space once more in the air, or the feather: three times a game.
  const ahead = new THREE.Vector3();
  function leap() {
    const run = game.games.running;
    if (run?.def.id !== "tntrun" || run.count > 0 || run.splash || run.jumps <= 0) return false;
    run.jumps -= 1;
    game.camera.getWorldDirection(ahead).setY(0).normalize();
    vel.set(vel.x + ahead.x * 0.22, 0.52, vel.z + ahead.z * 0.22);
    player.onGround = false;
    audio.play("firework_launch", { volume: 0.5, pitch: 1.5 });
    particles.burst("poof", [pos.x, pos.y, pos.z], { count: 8, spread: 0.3 });
    return true;
  }

  game.onTick(() => {
    const run = game.games.running, mine = run?.def.id === "tntrun";
    if (mine) return;
    const near = Math.hypot(pos.x - MIDDLE[0], pos.z - MIDDLE[1]) < 42 && pos.y < 44 && pos.y > 8;
    if (near && !shown) { shown = true; lack(); grow(Infinity); if (watching) gate(true); } else if (!near && shown && !run) hide();
    if (watching) { if (shown) decay(); if (shown && missing.length) grow(GROW); return; } // the others run: one can look, not play
    if (missing.length) { if (grow(GROW) && missing.length % 3 === 0) audio.play("pop", { at: [MIDDLE[0], TOP.y, MIDDLE[1]], volume: 0.4 }); return; }
    if (shown && !run && player.onGround && !player.vehicle && Math.abs(pos.y - TOP.y - 0.5) < 0.1 && onFloor(Math.round(pos.x), Math.round(pos.z))) def.start();
  });
  game.onFrame((delta) => { for (const one of pack) { one.beat = delta * 20; one.draw(player.between); } });

  // ---- The name over the gate ----
  let best = null;
  const names = new THREE.Group(); // not over the heads of those who run
  game.scene.add(names);
  game.onFrame(() => { names.visible = !game.games.running; });
  const label = (y, text) => { const place = new THREE.Object3D(); place.position.set(TNTRUN.start[0] + 4.5, y, TNTRUN.start[2]); names.add(place); return reader.addTag(place, 0, text, { range: 10 }); };
  function tag() {
    best?.remove();
    const time = progress.best.tntrun, line = (lang) => (time === undefined ? TEXT.about[lang] : TEXT.best[lang].replace("%s", clock(time)));
    best = label(TOP.y + 3.75, { en: line("en"), ru: line("ru") });
  }
  label(TOP.y + 4.2, TEXT.name);
  tag();
}
