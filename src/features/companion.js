// An allay that shows the visitor around. It carries the picture of the next section nobody has read yet and flies
// ahead on the way there, through doors, down stairs and up the lift, with a trail of sparks over the ground. It keeps
// a few blocks ahead of whoever follows and waits for whoever does not. Like the game's allay it goes by what is in the
// visitor's hand: with the thing of a section taken from the hotbar it leads to that place, read or not. Asked in the
// chat about a place, it leads there too (companion.follow).
import * as THREE from "three";
import { pick } from "../lang.js";
import { COMMITS, DROPPER, FORGE, HOUSES, ISLAND_MAP, MINE, OWNER, TOWER, WARPS } from "../places.js";
import { mark, progress } from "../progress.js";
import { wrap } from "../mobs.js";
import { settings } from "../settings.js";
import { createWay } from "../way.js";
import { hush, prime, speak, speaking } from "../speech.js";
import { tour } from "./tour.js";

const NAME = { en: "Allay", ru: "Тихоня" };
const TEXT = {
  next: { en: (what) => `Next: ${what}, follow me. Press again and I'll teleport you.`, ru: (what) => `Дальше «${what}», идите за мной. Нажмёте ещё раз — телепортирую.` },
  again: { en: (what) => `Teleporting you to ${what}.`, ru: (what) => `Телепортирую: «${what}».` },
  done: { en: "That's everything I wanted to show you. Have fun!", ru: "Это всё, что я хотела показать. Гуляйте!" },
  held: { en: "Whatever you hold, that's where I'll take you.", ru: "Что возьмёте в руки, туда и поведу." },
  off: { en: "If I'm in the way, turn me off in the pause menu, or just my voice in the options.", ru: "Если мешаю, отключите меня в меню паузы, а голос — в настройках." },
  hello: { en: "I'm the allay, I'll show you around. Write in the chat where you want to go, and I'll take you there or teleport you.", ru: "Я Тихоня, покажу вам остров. Напишите в чат, куда хотите, — отведу или сразу перенесу." }
};
// In the order of a walk over the island; which project comes next depends on what has been read.
const STOPS = [
  { id: "about", at: () => OWNER.feet },
  { id: "projects", at: () => (HOUSES.find(({ project }) => project !== "yours" && !progress.projects.includes(project)) ?? HOUSES[0]).villager.feet },
  { id: "skills", at: () => FORGE.feet },
  { id: "experience", at: () => MINE.board.feet },
  { id: "github", at: () => COMMITS.feet },
  { id: "contact", at: () => TOWER.feet }
];
// Where it leads only if asked. Into the dropper's hall there is no way on foot, only the portal.
const ASKED = WARPS.filter(({ section, secret }) => !section && !secret).map((warp) => ({ id: warp.id, warp, at: () => (warp.id === "dropper" ? DROPPER.gate.feet : warp.feet) }));
const warpOf = ({ id, warp }) => warp ?? WARPS.find(({ section }) => section === id);

export function companion(game) {
  const { mobs, entities, particles, player, camera, world, interact, reader } = game;
  if (!mobs) return;
  const allay = entities.add("allay", { feet: [player.pos.x + 1.4, player.pos.y + 1.3, player.pos.z - 2.4] });
  const { visitor } = mobs, { pos, size: own } = allay;
  const goal = pos.clone(), speed = new THREE.Vector3(), ahead = new THREE.Vector3(), eye = new THREE.Vector3(), v = new THREE.Vector3();
  const title = (one) => one.warp?.name ?? game.sections.find((s) => s.id === one.id).title;
  const AHEAD = 5; // blocks between the visitor and the allay on the way
  const way = createWay(world);
  // Its words go to the chat, and are said aloud too where there is a good voice (src/speech.js), the voice is on and no menu
  // or page is open. The volume of the sounds applies to it.
  let quietAt = 0; // when it will have said its last words
  function say(text) {
    game.say(pick(NAME), text);
    quietAt = performance.now() + 1200 + text.length * 75;
    if (settings.voice !== "off" && !game.gui.screen && !reader.open) speak(text, { audio: game.audio });
  }
  // Safari lets a page speak only after it has spoken in a click, and "Singleplayer" is one.
  game.on("entered", () => { if (settings.voice !== "off") prime(); });
  game.onFrame(() => {
    // Its answers in the chat (talk.js) are hushed by a menu, a page or the voice switched off as well, not by its being away.
    const stop = game.gui.screen || reader.open || settings.voice === "off" || document.hidden;
    if ((quietAt && (stop || away)) || (stop && speaking())) { hush(); quietAt = 0; }
    // It thinks only where it can be seen (entities.js): after a long teleport it would be left behind for good.
    if (!away && !gone && leaving <= 0 && mood !== "stay" && settings.allay !== "off" && pos.distanceTo(player.pos) > 40) { pos.copy(beside(side)); goal.copy(pos); speed.set(0, 0, 0); }
  });
  let place = null, arrived = false, stayed = 0; // where the stop is, whether the visitor has been there, for how long
  let known = false; // the whole island has been looked at
  let wanted = null, taken = null; // the section whose thing is in the hand; the thing just taken and when
  let stop = null, route = null, thing = null, path = null, rest = 3, search = 0, look = 0, dance = 0, hum = 8, remove = null, spark = 0, tag = null;

  // What it leads to next. Every place once, whether anything has been read there or not: whoever has stood in front of
  // it, has taken the cart or has flown past knows where it is, and nobody likes to be led round in circles.
  const unread = () => STOPS.filter(({ id }) => !progress.sections.includes(id));
  function choose() {
    const next = [...STOPS, ...ASKED].find(({ id }) => id === wanted) ?? unread().find(({ id }) => !progress.shown.includes(id)) ?? null;
    if (next === stop) return;
    stop = next; place = next?.at() ?? null; route = null; path = null; arrived = false; stayed = 0;
    thing?.remove();
    thing = null;
    if (next) thing = allay.hold("", { item: `item/${warpOf(next).icon}`, at: [0, 21.2, -4.2], turn: [0.2, Math.PI, 0], size: 0.36, glow: 0.45 });
    tag?.redraw();
  }
  choose();
  // What it has been asked to do in the chat (deeds.js). mood: null: its usual round, "quiet": along with the visitor without
  // leading anywhere, "stay": waits at spot; gone: away until it is called.
  let mood = null, gone = false, leaving = 0, spot_ = null, turned = 0, throwing = 0, nextBall = 0, size = 1;
  const back = (next = null) => { mood = next; gone = false; leaving = 0; turned = 0; tag?.redraw(); };
  function obey(name) {
    if (name === "leave") { leaving = 2.2; mood = "quiet"; tag?.redraw(); }
    else if (name === "come") { if (gone || mood === "stay") back("quiet"); else back(mood); goal.copy(beside(side)); dance = 1.2; }
    else if (name === "follow") back("quiet");
    else if (name === "stay") { back("stay"); spot_ = pos.clone(); }
    else if (name === "dance" || name === "jump") dance = name === "dance" ? 7 : 2.5;
    else if (name === "turn") turned = 14;
    else if (name === "snowfight") throwing = 9;
    else if (name === "giant" || name === "tiny" || name === "normal") { size = { giant: 4, tiny: 0.5, normal: 1 }[name]; particles.burst("poof", pos, { count: 12, spread: 0.4 }); }
  }
  // Takes a thing to lead by; null: back to the usual round.
  function follow(id, held = true) {
    if (id) back();
    if (wanted === id && !(arrived && stop?.id === id)) return;
    wanted = id;
    if (id && stop?.id === id) stop = null; // it has been there already: once more
    choose();
    if (!id || stop?.id !== id) return;
    rest = 0; dance = 0;
    if (!away) {
      game.audio.play?.("allay_item_given", { at: pos.toArray(), volume: 0.6 });
      particles.burst("glitter", [pos.x, pos.y + 0.5, pos.z], { count: 6, spread: 0.3, color: [0.35, 0.85, 1] });
      if (held && !said && performance.now() - jumpedAt > 1500) { said = true; say(pick(TEXT.held)); } // a teleport puts the thing of the place into the hand, the visitor has not taken it
    }
  }
  let said = false, last = game.held?.();
  game.on("slot", (item) => { // what mini-games lend and give back is nobody's choice
    if (game.games?.running || item === last) return;
    last = item;
    taken = { id: item?.warp?.section ?? null, at: performance.now() };
  });
  const shown = (id) => { if (STOPS.some((one) => one.id === id)) mark("shown", id); if (stop?.id === id && !arrived) { arrived = true; stayed = 0; } };
  let jumpedAt = 0;
  game.on("travelled", (warp) => { jumpedAt = performance.now(); if (warp) shown(warp.section ?? warp.id); });
  game.on("riding", (on) => { if (on) shown("experience"); });
  game.on("read", (section) => { if (section === wanted) wanted = null; const before = stop; choose(); if (before !== stop) { dance = 3; rest = 3; particles.burst("heart", [pos.x, pos.y + 0.8, pos.z], { count: 3, spread: 0.25 }); } });

  const target = {
    object: allay.object, size: [0.5, 0.7, 0.5], offset: [0, 0.35, 0], reach: 5, label: () => "", // its name is over its head already
    // The first click says where it would go, the second one takes the visitor along.
    use() {
      game.audio.play?.("allay_item_given", { at: pos.toArray() });
      particles.burst("note", [pos.x, pos.y + 0.9, pos.z], { color: new THREE.Color().setHSL(Math.random(), 1, 0.5).toArray() });
      if (!stop && unread().length) { progress.shown.length = 0; choose(); } // asked for it: once more round what is still unread
      if (!stop) { dance = 5; say(pick(TEXT.done)); return; }
      if (asked && performance.now() - asked < 8000) { asked = 0; say(pick(TEXT.again)(pick(title(stop)))); game.travel?.to(warpOf(stop).id); return; }
      asked = performance.now();
      rest = 0;
      say(pick(TEXT.next)(pick(title(stop))));
      if (!told) { told = true; game.say(pick(NAME), pick(TEXT.off)); } // in the chat only: aloud it would cut off the line before
    }
  };
  let asked = 0, told = false;
  const reach = () => { remove = interact.addTarget(target); };
  reach();
  const named = (lang) => (stop && !mood ? `${NAME[lang]} → ${title(stop)[lang]}` : NAME[lang]);
  // It follows the visitor, so its name was in nearly every view: from afar only while it leads somewhere (the name of the
  // place is then on it), otherwise only nearer than it hovers beside one (beside()).
  tag = reader.addTag(allay.object, 1, { get en() { return named("en"); }, get ru() { return named("ru"); } }, { range: () => (stop && !mood ? 12 : 2.5) });

  const free = ({ x, y, z }) => !world.solidAt(Math.round(x), Math.round(y), Math.round(z)) && !world.solidAt(Math.round(x), Math.round(y + 0.5), Math.round(z));
  // Whether the visitor can see it there: it never waits behind a corner.
  function seenFrom(x, y, z) {
    const { eyes } = visitor, dx = x - eyes.x, dy = y - eyes.y, dz = z - eyes.z, steps = Math.ceil(Math.hypot(dx, dy, dz) / 0.4);
    for (let i = 1; i < steps; i += 1) if (world.solidAt(Math.round(eyes.x + (dx * i) / steps), Math.round(eyes.y + (dy * i) / steps), Math.round(eyes.z + (dz * i) / steps))) return false;
    return true;
  }
  // Beside the visitor: at the edge of the picture, wherever the screen has room.
  function beside(side) {
    const wide = camera.aspect > 1;
    const out = wide ? 2.4 : 0.72, forward = wide ? 2.9 : 3.4, up = wide ? 1.75 : 2.8, sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
    return v.set(player.pos.x - sin * forward + cos * out * side, player.pos.y + up, player.pos.z - cos * forward - sin * out * side);
  }
  // True if something that can be used lies behind it, so that it must not catch the click.
  function inTheWay() {
    eye.copy(pos).sub(camera.position); eye.y += 0.35;
    if (eye.length() > 5 || eye.angleTo(camera.getWorldDirection(ahead)) > 0.16) return false;
    remove();
    const { target: behind } = interact.hit();
    reach();
    return Boolean(behind);
  }

  // True if it would hover before the board with the map of the island, which is what a newcomer looks at.
  function covers({ x, z }) {
    const [mx, , mz] = ISLAND_MAP.at, bx = mx - player.pos.x, bz = mz - player.pos.z, sx = x - player.pos.x, sz = z - player.pos.z, far = Math.hypot(bx, bz);
    return far < 7 && Math.abs(player.pos.y - ISLAND_MAP.floor) < 1 && bx * sx + bz * sz > 0 && Math.abs(bx * sz - bz * sx) / Math.hypot(sx, sz) < 1.6;
  }

  // It begins on the right: on the left of the spawn stands the map of the island.
  let side = 1, aim = AHEAD, sight = 0, dodge = 0, check = 0, away = false, trail = 0, lost = 0, hidden = false;
  allay.think = (delta) => {
    if (leaving > 0 && (leaving -= delta) <= 0) gone = true;
    const playing = Boolean(settings.allay === "off" || gone || game.games?.running || (player.vehicle && !player.vehicle.rest));
    if (playing !== away) { // no spectators: in a mini-game every block ahead counts, in the cart it would hover before the stations; on a chair it stays
      away = playing;
      if (away) remove(); else { pos.copy(beside(side)); reach(); }
      particles.burst("poof", pos, { count: 8, spread: 0.2, size: 0.6 });
      goal.copy(pos); speed.set(0, 0, 0);
      allay.object.visible = !away;
    }
    if (away) return;
    if (taken && performance.now() - taken.at > 350) { const { id } = taken; taken = null; follow(id); } // not while one scrolls past
    const far = pos.distanceTo(player.pos), busy = player.vehicle || player.gliding || player.flying;
    rest -= delta; check -= delta; dance -= delta; dodge -= delta;

    if (!known && !player.vehicle) known = way.grow(player.pos, 1.5);
    if (stop && (search -= delta) < 0 && known) {
      search = 0.25;
      route ??= way.to(place);
      path = busy || reader.open ? null : route?.from(player.pos, 60) ?? null;
    }
    if (allay.size !== size * own) { allay.size += (size * own - allay.size) * Math.min(1, delta * 4); if (Math.abs(size * own - allay.size) < 0.01) allay.size = size * own; }
    turned -= delta;
    if (throwing > 0) { throwing -= delta; nextBall -= delta; if (nextBall < 0) { nextBall = 0.75; game.snowballs?.at(allay, 0.3); } }
    const leading = stop && path && rest < 0 && !mood;
    if (leading && path.length <= 4 && !arrived) { shown(stop.id); dance = 2.5; } // here it is
    // Whoever goes on or has looked at it long enough is shown the next place.
    if (stop && arrived && !busy && !reader.open) {
      stayed += delta;
      if (stayed > 25 || Math.hypot(player.pos.x - place[0], (player.pos.y - place[1]) * 1.5, player.pos.z - place[2]) > 9) { wanted = null; choose(); rest = 2; }
    }

    if (leading && path) {
      // How far along the way it is itself, so that it turns the corners instead of flying through them.
      let mine = 0, least = Infinity;
      for (let i = 0; i < path.length && i < 14; i += 1) { const d = Math.hypot(path[i].x - pos.x, path[i].y + 1.4 - pos.y, path[i].z - pos.z); if (d < least) { least = d; mine = i; } }
      if (sight-- < 0) { // not in every frame
        sight = 8;
        for (aim = Math.min(AHEAD, path.length - 1); aim > 2 && !seenFrom(path[aim].x, path[aim].y + 1.5, path[aim].z); aim -= 1);
        hidden = !seenFrom(pos.x, pos.y + 0.3, pos.z);
      }
      // Caught behind a beam or above the roof of a tunnel: a guide nobody sees leads nowhere, so it is back on the way.
      lost = hidden ? lost + delta : 0;
      if (lost > 1) {
        const back = path[Math.min(aim, path.length - 1)];
        pos.set(back.x, back.y + 1.2, back.z); goal.copy(pos); speed.set(0, 0, 0); lost = 0; hidden = false;
        particles.burst("poof", pos, { count: 6, spread: 0.2, size: 0.6 });
      }
      aim = Math.min(aim, path.length - 1);
      const step = path[least > 5 || Math.abs(aim - mine) <= 2 ? aim : mine + Math.sign(aim - mine) * 2];
      goal.set(step.x, step.y + (free({ x: step.x, y: step.y + 2, z: step.z }) ? 1.6 : 1.1), step.z);
      spark -= delta;
      if (spark < 0 && !arrived && path.length > 5) { // a spark runs along the ground towards the place
        spark = 0.09; trail = (trail + 1) % 14;
        const at = path[trail + 1];
        if (at) particles.burst("glitter", [at.x, at.y + 0.25, at.z], { count: 1, spread: 0.12, speed: 0.004, color: [0.35, 0.85, 1], life: 22 });
      }
    } else if (leaving > 0) goal.set(pos.x + (pos.x - player.pos.x) * 3, pos.y + 6, pos.z + (pos.z - player.pos.z) * 3);
    else if (mood === "stay") goal.copy(spot_);
    else {
      const spot = beside(side);
      if (!free(spot) || covers(spot)) { const other = beside(-side); if (free(other) && !covers(other)) side = -side; else if (!free(beside(side))) spot.set(player.pos.x + Math.sin(player.yaw) * 1.6, player.pos.y + 1.2, player.pos.z + Math.cos(player.yaw) * 1.6); } // no
      // It stays where it is while the visitor stands and looks around.
      if (goal.distanceTo(spot) > 3.2 || visitor.speed > 1.5 || far > 6 || Math.hypot(goal.x - player.pos.x, goal.z - player.pos.z) < 1) goal.copy(spot);
    }
    if (check < 0) { check = 0.25; if (inTheWay()) dodge = 1.2; }
    v.copy(goal);
    if (dodge > 0) v.y = Math.max(v.y, player.pos.y + 2.9); // up and out of the way
    v.y += Math.sin(allay.age * 0.09) * 0.08;

    if (mood !== "stay" && !leaving && (far > 22 || pos.y < player.pos.y - 14)) { pos.copy(beside(side)); goal.copy(pos); speed.set(0, 0, 0); particles.burst("poof", pos, { count: 6, spread: 0.2, size: 0.6 }); }
    // Towards the goal like something light: quickly at first, softly at the end.
    v.sub(pos);
    const fast = Math.min(v.length() * 2.6, Math.max(5, visitor.speed * 1.5 + 2));
    speed.lerp(v.setLength(fast), 1 - Math.exp(-delta * 5));
    if (!Number.isFinite(speed.x)) speed.set(0, 0, 0);
    ahead.copy(pos).addScaledVector(speed, delta);
    if (free(ahead) || !free(pos)) pos.copy(ahead);
    else { if (free({ x: pos.x, y: pos.y + 2 * delta, z: pos.z })) pos.y += 2 * delta; speed.multiplyScalar(0.7); } // up and over, but not into the rock

    // In a narrow place it may brush past the eyes; nobody wants a screen full of blue.
    allay.object.visible = eye.copy(pos).setY(pos.y + 0.35).distanceTo(camera.position) > (allay.object.visible ? 1.1 : 1.3);

    const moving = Math.hypot(speed.x, speed.z);
    allay.walk.speed = Math.min(1, moving / 5); allay.walk.at += allay.walk.speed * delta * 20;
    // On the way it looks ahead; when it waits, back at the visitor.
    const want = turned > 0 ? Math.atan2(visitor.eyes.x - pos.x, visitor.eyes.z - pos.z) : moving > 1.6 ? Math.atan2(-speed.x, -speed.z) : Math.atan2(pos.x - visitor.eyes.x, pos.z - visitor.eyes.z);
    allay.yaw += wrap(want - allay.yaw) * Math.min(1, delta * 6);
    look += ((moving > 1.6 ? 0 : Math.atan2(pos.y + 0.4 - visitor.eyes.y, Math.max(0.5, Math.hypot(pos.x - visitor.eyes.x, pos.z - visitor.eyes.z)))) - look) * Math.min(1, delta * 5);
    allay.look.pitch = THREE.MathUtils.clamp(look, -0.7, 0.7);
    allay.is.hold = thing ? 1 : 0;
    allay.is.dance = dance > 0 ? 1 : 0;
    hum -= delta;
    if (hum < 0) { hum = 14 + Math.random() * 22; game.audio.play?.(thing ? "allay_ambient_with_item" : "allay_ambient_without_item", { at: pos.toArray(), volume: 0.5 }); }
  };
  let greeted = false;
  const here = () => !away && !gone && leaving <= 0 && pos.distanceTo(player.pos) < 16;
  game.companion = Object.defineProperty(Object.assign(allay, { way, named: NAME, obey, lead: () => { rest = 0; },
    /** says(text): a line of its own, in the chat and aloud; busy(ms): still saying the last one, or less than ms since; here(): beside the visitor. */
    says: say, busy: (after = 0) => performance.now() < quietAt + after, here,
    /** Its first words in a visit: what it can do when asked. */
    greet: () => { if (greeted || !here()) return; greeted = true; say(pick(TEXT.hello)); },
    /** Leads to one of places.WARPS, whatever is in the hand. */
    follow: (id) => { const warp = WARPS.find((one) => one.id === id && !one.secret); if (warp) follow(warp.section ?? id, false); } }), "path", { get: () => path });
  Object.defineProperty(allay, "doing", { get: () => (gone || leaving > 0 ? "away" : mood === "stay" ? "stay" : stop && path && rest < 0 && !mood ? "lead" : "follow") });
  tour(game); // what it tells at every place
}
