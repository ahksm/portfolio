// An allay that keeps the visitor company. It carries the picture of the next section nobody
// has read yet and shows the way there: flies ahead, waits, looks back.
import * as THREE from "three";
import { pick } from "../lang.js";
import { COMMITS, FORGE, HOUSES, MINE, OWNER, TOWER, WARPS } from "../places.js";
import { progress } from "../progress.js";
import { wrap } from "../mobs.js";

const NAME = { en: "Allay", ru: "Тихоня" };
const TEXT = {
  next: { en: (what) => `Next: ${what}. This way!`, ru: (what) => `Дальше — ${what}. Сюда!` },
  again: { en: (what) => `${what}. Here!`, ru: (what) => `${what}. Вот!` },
  done: { en: "That was everything. Shall we just walk around?", ru: "Это было всё. Просто погуляем?" }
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

export function companion(game) {
  const { mobs, entities, particles, player, camera, world, interact, reader } = game;
  if (!mobs) return;
  const allay = entities.add("allay", { feet: [player.pos.x + 1.4, player.pos.y + 1.3, player.pos.z - 2.4] });
  const { visitor } = mobs, { pos } = allay;
  const goal = pos.clone(), speed = new THREE.Vector3(), ahead = new THREE.Vector3(), eye = new THREE.Vector3(), v = new THREE.Vector3();
  const title = (id) => pick(game.sections.find((s) => s.id === id).title);
  let stop = null, thing = null, mode = "beside", left = 4, path = null, search = 0, look = 0, dance = 0, hum = 8, remove = null;

  // What it leads to next.
  function choose() {
    const next = STOPS.find(({ id }) => !progress.sections.includes(id)) ?? null;
    if (next === stop) return;
    stop = next;
    thing?.remove();
    thing = null;
    if (!next) return;
    const { icon } = WARPS.find(({ section }) => section === next.id);
    thing = allay.hold("", { item: `item/${icon}`, at: [0, 21.2, -4.2], turn: [0.2, Math.PI, 0], size: 0.36, glow: 0.45 });
  }
  choose();
  game.on("read", () => { const before = stop; choose(); if (before !== stop) { dance = 3; left = 3; mode = "beside"; particles.burst("heart", [pos.x, pos.y + 0.8, pos.z], { count: 3, spread: 0.25 }); } });

  const target = {
    object: allay.object, size: [0.5, 0.7, 0.5], offset: [0, 0.35, 0], reach: 5, label: () => "", // its name is over its head already
    // The first click says where it would go, the second one takes the visitor along.
    use() {
      game.audio.play?.("allay_item_given", { at: pos.toArray() });
      particles.burst("note", [pos.x, pos.y + 0.9, pos.z], { color: new THREE.Color().setHSL(Math.random(), 1, 0.5).toArray() });
      if (!stop) { dance = 5; game.say(pick(NAME), pick(TEXT.done)); return; }
      if (asked && performance.now() - asked < 8000) { asked = 0; game.say(pick(NAME), pick(TEXT.again)(title(stop.id))); game.travel?.to(WARPS.find(({ section }) => section === stop.id).id); return; }
      asked = performance.now();
      game.say(pick(NAME), pick(TEXT.next)(title(stop.id)));
      lead(40);
    }
  };
  let asked = 0;
  const lead = (time) => { mode = "lead"; left = time; path = null; search = 0; };
  const reach = () => { remove = interact.addTarget(target); };
  reach();
  reader.addTag(allay.object, 1, NAME, { range: 5 });

  const free = ({ x, y, z }) => !world.solidAt(Math.round(x), Math.round(y), Math.round(z)) && !world.solidAt(Math.round(x), Math.round(y + 0.5), Math.round(z));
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

  // It begins on the left: from the spawn the two countdowns are on the right.
  let side = -1, dodge = 0, check = 0, away = false;
  allay.think = (delta) => {
    const playing = Boolean(game.games?.running);
    if (playing !== away) { // no spectators: in a mini-game every block ahead counts
      away = playing;
      if (!away) pos.copy(beside(side));
      particles.burst("poof", pos, { count: 8, spread: 0.2, size: 0.6 });
      goal.copy(pos); speed.set(0, 0, 0); mode = "beside";
      allay.object.visible = !away;
    }
    if (away) return;
    const far = pos.distanceTo(player.pos), busy = player.vehicle || player.gliding || player.flying;
    left -= delta; search -= delta; check -= delta; dance -= delta; dodge -= delta;

    if (mode === "beside" && left < 0 && stop && !busy && !reader.open && visitor.calm) {
      const [x, y, z] = stop.at();
      if (Math.hypot(player.pos.x - x, player.pos.y - y, player.pos.z - z) > 4) lead(25); else left = 10;
    }
    if (mode === "lead" && (left < 0 || busy || reader.open || !stop || far > 14)) { mode = "beside"; left = 25 + Math.random() * 20; }

    if (mode === "lead") {
      const [x, y, z] = stop.at();
      if (search < 0) { // the way on foot from where the visitor is now, as far as it can be seen
        search = 1.6;
        path = mobs.findPath(player.pos, { x, y, z }, { near: 1.5, limit: 500 });
      }
      const step = path?.[Math.min(5, path.length - 1)];
      if (step) goal.set(step.x, step.y + 1.5, step.z);
      else goal.set(x - player.pos.x, 0, z - player.pos.z).clampLength(0, 4).add(player.pos).setY(player.pos.y + 2);
      if (Math.hypot(player.pos.x - x, player.pos.y - y, player.pos.z - z) < 3.5) { mode = "beside"; left = 20; dance = 2.5; } // here it is
    } else {
      const place = beside(side);
      if (player.vehicle) place.set(player.pos.x + Math.sin(player.yaw) * 2.6, player.pos.y + 1.9, player.pos.z + Math.cos(player.yaw) * 2.6); // out of sight: not in front of the stations of the ride
      else if (!free(place)) { const other = beside(-side); if (free(other)) side = -side; else place.set(player.pos.x + Math.sin(player.yaw) * 1.6, player.pos.y + 1.2, player.pos.z + Math.cos(player.yaw) * 1.6); } // no room: behind the visitor
      // It stays where it is while the visitor stands and looks around.
      if (goal.distanceTo(place) > 3.2 || visitor.speed > 1.5 || far > 6 || Math.hypot(goal.x - player.pos.x, goal.z - player.pos.z) < 1) goal.copy(place);
    }
    if (check < 0) { check = 0.25; if (inTheWay()) dodge = 1.2; }
    v.copy(goal);
    if (dodge > 0) v.y = Math.max(v.y, player.pos.y + 2.9); // up and out of the way
    v.y += Math.sin(allay.age * 0.09) * 0.08;

    if (far > 22 || pos.y < player.pos.y - 14) { pos.copy(beside(side)); goal.copy(pos); speed.set(0, 0, 0); particles.burst("poof", pos, { count: 6, spread: 0.2, size: 0.6 }); }
    // Towards the goal like something light: quickly at first, softly at the end.
    v.sub(pos);
    const fast = Math.min(v.length() * 2.6, Math.max(5, visitor.speed * 1.5 + 2));
    speed.lerp(v.setLength(fast), 1 - Math.exp(-delta * 5));
    if (!Number.isFinite(speed.x)) speed.set(0, 0, 0);
    ahead.copy(pos).addScaledVector(speed, delta);
    if (free(ahead) || !free(pos)) pos.copy(ahead);
    else { pos.y += 2 * delta; speed.multiplyScalar(0.7); }

    // In a narrow place it may brush past the eyes; nobody wants a screen full of blue.
    allay.object.visible = eye.copy(pos).setY(pos.y + 0.35).distanceTo(camera.position) > (allay.object.visible ? 1.1 : 1.3);

    const moving = Math.hypot(speed.x, speed.z);
    allay.walk.speed = Math.min(1, moving / 5); allay.walk.at += allay.walk.speed * delta * 20;
    // On the way it looks ahead; when it waits, back at the visitor.
    const want = moving > 1.6 ? Math.atan2(-speed.x, -speed.z) : Math.atan2(pos.x - visitor.eyes.x, pos.z - visitor.eyes.z);
    allay.yaw += wrap(want - allay.yaw) * Math.min(1, delta * 6);
    look += ((moving > 1.6 ? 0 : Math.atan2(pos.y + 0.4 - visitor.eyes.y, Math.max(0.5, Math.hypot(pos.x - visitor.eyes.x, pos.z - visitor.eyes.z)))) - look) * Math.min(1, delta * 5);
    allay.look.pitch = THREE.MathUtils.clamp(look, -0.7, 0.7);
    allay.is.hold = thing ? 1 : 0;
    allay.is.dance = dance > 0 ? 1 : 0;
    hum -= delta;
    if (hum < 0) { hum = 14 + Math.random() * 22; game.audio.play?.(thing ? "allay_ambient_with_item" : "allay_ambient_without_item", { at: pos.toArray(), volume: 0.5 }); }
  };
  game.companion = Object.assign(allay, { lead: () => lead(40) });
}
