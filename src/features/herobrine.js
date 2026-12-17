// The shrine of the story everybody has heard: gold, a mossy stone, netherrack with a fire on top, four redstone
// torches. Whoever lights it gets the night, a fog, one clap of thunder and silence, and somewhere far away
// stands a figure with white eyes. He is gone when one comes near, and the changelog says that he was removed.
// Later one can glimpse him twice more, very rarely.
//
// He never moves, never comes closer than AWAY and makes no sound: spooky, but not a fright.
import * as THREE from "three";
import { pick } from "../lang.js";
import { between, wrap } from "../mobs.js";
import { SHRINE } from "../places.js";

const TEXT = {
  shrine: { en: "Old Shrine", ru: "Старое святилище" },
  lit: { en: "It has become very quiet", ru: "Стало очень тихо" },
  watched: { en: "Somebody is looking at you", ru: "Кто-то на вас смотрит" },
  removed: { en: "Removed Herobrine", ru: "Херобрин удалён" },
  version: { en: "Changelog, 1.21.10-hotfix-2:", ru: "Список изменений, 1.21.10-hotfix-2:" },
  burning: { en: "It is burning already. Somebody is looking at you.", ru: "Уже горит. И кто-то на вас смотрит." },
  calm: { en: "A quiet little fire. Your settings ask for less motion, and even Herobrine respects that.", ru: "Тихий маленький огонёк. В ваших настройках меньше движения, и даже Херобрин это уважает." }
};
const CALM = window.matchMedia("(prefers-reduced-motion: reduce)");
const AWAY = 11; // blocks: closer than this he is not there any more
const PATIENCE = 75; // seconds he waits to be found
const MIDNIGHT = 18000;

export function herobrine(game) {
  const { entities, player, camera, world, audio, gui, particles, interact, mobs, sky } = game;
  const [x, y, z] = SHRINE.at, top = [x, y + 1, z], flame = [x, y + 2, z];
  let lit = 0, story = null, glimpses = 0, rest = between(240, 480);

  // ---------- The figure ----------

  let him = null, whites = [];
  if (entities) {
    const white = [[9, 12], [13, 12]]; // where the old skin has its eyes, two pixels each
    entities.paint("herobrine", 64, 64, (context, copy) => { copy("steve"); context.fillStyle = "#fff"; for (const [a, b] of white) context.fillRect(a, b, 2, 1); });
    entities.paint("white eyes", 8, 4, (context) => { context.fillStyle = "#fff"; context.fillRect(0, 0, 8, 4); });
    him = entities.add("player", { skin: "herobrine", feet: [0, -40, 0], range: 90, glow: 0.14 }); // a little more than the dark around him
    whites = [-2, 2].map((side) => him.hold("head", { box: { skin: "white eyes", size: [2.1, 1.2, 0.1], uv: [0, 0], faces: [2, 1, 1] }, at: [side, -3.5, -4.06], glow: 1 }));
    him.visible = false;
  }
  const eyes = new THREE.Vector3(), to = new THREE.Vector3(), ahead = new THREE.Vector3();
  // How far from the middle of the picture a place is, in radians; from 0 (straight ahead) to PI.
  const aside = (a, c) => { camera.getWorldDirection(ahead); return Math.abs(wrap(Math.atan2(a - eyes.x, c - eyes.z) - Math.atan2(ahead.x, ahead.z))); };
  // Whether nothing stands between the visitor's eyes and his head.
  function inSight(a, b, c) {
    to.set(a - eyes.x, b + 1.6 - eyes.y, c - eyes.z);
    const far = to.length(), hit = interact.blockAlong(eyes, to.normalize(), far);
    return !hit;
  }
  // Somewhere to stand, so many blocks away, that can be seen from here: at eye level rather than on a roof.
  // sides: how far from the middle of the picture, in radians, from and to.
  function somewhere(nearest, farthest, [from, to]) {
    eyes.copy(player.pos).y += 1.62;
    let best = null, found = 0;
    for (let i = 0; i < 160 && found < 12; i += 1) {
      const a = Math.random() * Math.PI * 2, r = between(nearest, farthest), px = Math.round(eyes.x + Math.cos(a) * r), pz = Math.round(eyes.z + Math.sin(a) * r), off = aside(px, pz);
      if (off < from || off > to) continue;
      for (const up of [0, 9, 18, -7]) { // a hill, a roof, a ledge of the cave
        const place = mobs.floorNear(px, eyes.y + up, pz, 4, 2);
        if (!place || Math.hypot(place[0] - eyes.x, place[2] - eyes.z) < AWAY + 1 || !inSight(...place)) continue;
        const bad = Math.abs(place[1] - player.pos.y) + Math.abs(r - 17) * 0.4 + off;
        found += 1;
        if (!best || bad < best.bad) best = { place, bad };
        break;
      }
    }
    return best?.place ?? null;
  }
  function stand([a, b, c]) {
    him.pos.set(a, b, c);
    him.lit = false;
    him.visible = true;
  }
  function vanish() { if (him) him.visible = false; }
  // He turns to the visitor, only the head a little late.
  function stare() {
    const dx = player.pos.x - him.pos.x, dz = player.pos.z - him.pos.z;
    him.yaw = Math.atan2(-dx, -dz);
    him.look.yaw = 0;
    him.look.pitch = -Math.atan2(player.pos.y - him.pos.y, Math.hypot(dx, dz));
    for (const eye of whites) eye.size = 1 + Math.max(0, Math.hypot(dx, dz) - 14) * 0.035; // from far away the eyes are all one sees
  }
  const distance = () => Math.hypot(player.pos.x - him.pos.x, player.pos.y - him.pos.y, player.pos.z - him.pos.z);
  const watched = () => { eyes.copy(camera.position); return aside(him.pos.x, him.pos.z) < 0.5 && inSight(him.pos.x, him.pos.y, him.pos.z); };

  // ---------- The fire ----------

  game.changeBlocks([{ at: flame, to: null }]);
  function light() {
    if (lit > 0) { gui.actionBar(pick(TEXT.burning)); return; }
    lit = 1;
    audio.play("flintandsteel_use", { at: top });
    particles?.burst("flame", [x, y + 1.6, z], { count: 14, spread: 0.35 });
    particles?.burst("large_smoke", [x, y + 1.7, z], { count: 6, spread: 0.3 });
    game.changeBlocks([{ at: flame, to: "fire" }]);
    if (CALM.matches || !him) {
      gui.chat(pick(TEXT.calm));
      window.setTimeout(() => { out(); credits(); }, 8000);
      return;
    }
    begin();
  }
  function out() {
    if (!lit) return;
    lit = 0;
    game.changeBlocks([{ at: flame, to: null }]);
    audio.play("fizz", { at: flame, volume: 0.6 });
    particles?.burst("smoke", [x, y + 1.6, z], { count: 10, spread: 0.3 });
  }
  function credits() {
    gui.chat(pick(TEXT.version));
    window.setTimeout(() => { gui.chat(`- ${pick(TEXT.removed)}`); gui.award("herobrine"); }, 900);
  }
  for (const at of [SHRINE.at, top]) interact.addBlock(...at, { reach: 5, label: () => pick(TEXT.shrine), use: light });

  // ---------- The story ----------

  function begin() {
    story = { at: 0, before: { time: game.time.ticks, weather: game.weather.now }, mist: 0, found: 0, shown: false, over: 0 };
    game.hush = true;
    audio.music.hold(true);
    audio.prepare("thunder", "lightning", "cave");
    game.weather.set("snow");
  }
  function tell(delta) {
    const s = story, before = s.at;
    s.at += delta;
    const passes = (moment) => before < moment && s.at >= moment;
    if (passes(1.6)) { game.time.set(MIDNIGHT); audio.play("thunder", { volume: 0.5, pitch: 0.8 }); }
    if (passes(2.4)) gui.actionBar(pick(TEXT.lit));
    if (passes(9)) audio.play("cave", { volume: 0.5 });
    if (!s.over) { s.mist = Math.min(1, s.mist + delta / 5); sky.setStorm(s.mist); sky.setMist(s.mist); }
    if (!s.over && s.at > 5) {
      if (!him.visible) { // a new place now and then, until there is one that can be seen
        if ((s.next = (s.next ?? 0) - delta) < 0) { s.next = 0.5; const place = somewhere(AWAY + 3, 30, s.at < 9 ? [1, Math.PI] : [0, 1.1]); if (place) { stand(place); if (!s.shown) gui.actionBar(pick(TEXT.watched)); s.shown = true; } }
      } else {
        const far = distance();
        stare();
        if (watched()) { s.found += delta; s.lost = 0; } else s.lost = (s.lost ?? 0) + delta;
        if (far > 36) vanish(); // the visitor has gone elsewhere
        else if (far < AWAY) finish(); // somebody went to look
        else if (s.found > 9 && !watched()) finish(); // looked away for a moment: gone
        else if (!s.found && s.lost > (s.at < 24 ? 15 : 6)) vanish(); // nobody has seen him there
      }
      if (s.at > PATIENCE) finish();
    }
    if (s.over) {
      s.over += delta;
      if (s.over > 6) { s.mist = Math.max(0, s.mist - delta / 5); sky.setStorm(s.mist); sky.setMist(s.mist); }
      if (s.mist === 0) {
        // What the visitor has changed in the meantime stays as they want it.
        if (game.time.ticks === MIDNIGHT) game.time.set(s.before.time);
        if (game.weather.now === "snow") game.weather.set(s.before.weather);
        story = null;
        rest = between(150, 420);
      }
    }
  }
  function finish() {
    if (story.over) return;
    vanish();
    story.over = 0.001;
    window.setTimeout(() => {
      out();
      game.hush = false;
      audio.music.hold(false);
      credits();
    }, 3500);
  }

  // ---------- And later ----------

  // Two more times, when the visitor has long forgotten him: for a few seconds, far off, at the edge of the picture.
  let seen = 0, stays = 0;
  function glimpse(delta) {
    if (him.visible) {
      stare();
      stays -= delta;
      if (watched()) seen += delta;
      if (distance() < AWAY + 2 || seen > 1.6 || stays < 0) { vanish(); if (seen) glimpses += 1; rest = between(260, 700); }
      return;
    }
    if ((rest -= delta) > 0) return;
    rest = 4;
    if (player.vehicle || player.gliding || Math.random() > 0.3) return;
    const place = somewhere(24, 40, [0.15, 0.75]);
    if (place) { seen = 0; stays = 12; stand(place); }
  }

  let told = false;
  game.onFrame((delta) => {
    if (!him || gui.atTitle) return;
    const step = Math.min(delta, 0.1);
    if (story) { told = true; tell(step); } else if (told && glimpses < 2 && !CALM.matches) glimpse(step);
  });
  game.herobrine = { light, body: him, get story() { return story; }, hurry() { rest = 0; } };
}
