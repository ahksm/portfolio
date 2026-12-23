// Snowballs: the arc of the game (1.5 blocks a tick, a little lighter than everything else), and whoever
// gets one answers. Baubles and icicles break for a while, the pumpkin of a snow golem flies off.
//
//   game.snowballs.throw(from, direction, { speed, by })   by: the creature that throws, the visitor by default
//   game.snowballs.catchers.add(fn)                        fn(from, to, ball) -> a point where something has caught it, or null
//   game.on("struck", ({ at, block, name, creature, by }) => ...)   where it ended
import * as THREE from "three";
import { pick } from "../lang.js";
import { between, oneOf } from "../mobs.js";

const TEXT = {
  ball: { en: "Snowball", ru: "Снежок" },
  party: { en: "Party Snowball", ru: "Праздничный снежок" },
  card: { en: "Throw it at anybody. Snow golems and akasymov throw back.", ru: "Бросайте в кого угодно. Снеговики и akasymov бросают в ответ." },
  hint: { en: "Click to throw, hold for more", ru: "Нажмите, чтобы бросить. Удерживайте — полетит очередь" },
  hintTouch: { en: "Tap where you want to throw, hold for more", ru: "Коснитесь места, куда бросить. Удерживайте — полетит очередь" },
  villager: {
    en: ["Hrmm!", "Hrmm! That's cold!", "Hrmm. I saw who threw that.", "Hrmm! I'm calling the golem!"],
    ru: ["Хрм!", "Хрм! Холодно же!", "Хрм. Я видел, кто бросил.", "Хрм! Сейчас голема позову!"]
  },
  owner: {
    en: ["Hey!", "Not bad. Catch!", "Nice throw! Now it's my turn."],
    ru: ["Эй!", "Неплохо. Ловите!", "Метко! Теперь моя очередь."]
  },
  golem: null,
  got: { en: "You got hit by %s", ru: "В вас попал %s" }
};
const GRAVITY = 0.03, SPEED = 1.5, MOST = 40;
const BREAKS = /^(ball|bulb|bulbs|icicle)_/;
const AWAY = 12000; // how long a broken bauble stays away

export function snowballs(game) {
  const { camera, player, world, audio, entities, particles, interact, gui } = game;
  if (!particles) return;
  entities.picture("item/snowball");
  const balls = [], spare = [], catchers = new Set();
  const from = new THREE.Vector3(), step = new THREE.Vector3(), probe = new THREE.Vector3(), look = new THREE.Vector3();

  function toss(at, direction, { speed = SPEED, by = null } = {}) {
    if (balls.length >= MOST) return;
    const ball = spare.pop() ?? { pos: new THREE.Vector3(), before: new THREE.Vector3(), vel: new THREE.Vector3() };
    ball.pos.copy(at); ball.before.copy(at);
    ball.vel.copy(direction).normalize().multiplyScalar(speed);
    ball.age = 0; ball.by = by;
    const place = entities.places["item/snowball"];
    ball.picture = place ? particles.spawn("thrown", at, { place, size: 0.62 }) : null;
    balls.push(ball);
    audio.play("snowball", { at: by ? at : undefined, volume: by ? 0.7 : 0.5 });
  }
  function end(i) {
    const [ball] = balls.splice(i, 1);
    if (ball.picture) ball.picture.life = 0;
    ball.picture = null;
    spare.push(ball);
  }

  // ---- What it hits ----
  const bodies = () => [...(game.villagers ?? []).map((who) => ({ who, body: who.body, kind: "villager" })), ...(game.animals ?? []).map((who) => ({ who, body: who.body, kind: who.family })), ...(game.cats ?? []).map((who) => ({ who, body: who.body, kind: "cat" })), ...(game.owner ? [{ who: game.owner, body: game.owner, kind: "owner" }] : [])];
  let people = null;
  function creatureAt(p, by) {
    people ??= bodies();
    for (const one of people) {
      const { body } = one, [w, h] = body.type.box ?? [0.6, 1], size = body.size ?? 1;
      if (!body.visible || body === by) continue;
      const { x, y, z } = body.pos, r = (w / 2) * size + 0.12;
      if (Math.abs(p.x - x) < r && Math.abs(p.z - z) < r && p.y > y - 0.1 && p.y < y + h * size + 0.15) return one;
    }
    return null;
  }
  function blockAt(p) {
    const x = Math.round(p.x), y = Math.round(p.y), z = Math.round(p.z), name = world.nameAt(x, y, z);
    if (!name || (!world.solidAt(x, y, z) && !BREAKS.test(name) && name !== "bell")) return null;
    const boxes = BREAKS.test(name) || name === "bell" ? world.outlineAt(x, y, z) : world.boxesAt(x, y, z) ?? null;
    if (boxes && !boxes.some(([x0, y0, z0, x1, y1, z1]) => p.x > x + x0 - 0.08 && p.x < x + x1 + 0.08 && p.y > y + y0 - 0.08 && p.y < y + y1 + 0.08 && p.z > z + z0 - 0.08 && p.z < z + z1 + 0.08)) return null;
    return { block: [x, y, z], name };
  }

  const sore = new Set(); // red for a moment
  let quiet = 0; // nobody comments on every single ball
  const broken = new Map();
  function splash({ x, y, z }, name) {
    particles.burst("item:snowball", [x, y, z], { count: 8, spread: 0.12 });
    if (game.party) { // for whoever has found all the presents
      particles.burst("heart", [x, y, z], { count: 5, spread: 0.4 });
      particles.burst("glitter", [x, y, z], { count: 16, spread: 0.1, speed: 0.16, color: oneOf([0xff5a4d, 0xffe27a, 0x7ee36b, 0x66a9ff, 0xff7ab0]), life: 22 });
    }
    particles.burst("snow", [x, y, z], { count: 4, spread: 0.15 });
    audio.blockSound(name && !BREAKS.test(name) ? "snow_block" : "powder_snow", "break", { x, y, z }, { volume: 0.5, pitch: 1.2 });
  }
  function shatter([x, y, z], name) {
    const key = `${x},${y},${z}`, state = world.stateAt(x, y, z);
    if (broken.has(key)) return;
    broken.set(key, state);
    game.changeBlocks([{ at: [x, y, z], to: null }]);
    audio.play(/^icicle/.test(name) ? "block.amethyst_cluster.break" : "block.glass.break", { at: [x, y, z], volume: 0.8, pitch: 1.4 });
    const shard = { red: "red_concrete", gold: "gold_block", blue: "blue_concrete", white: "snow", green: "lime_concrete", pink: "pink_concrete" }[name.split("_")[1]] ?? (/^icicle/.test(name) ? "packed_ice" : "gold_block");
    particles.burst(`block:${shard}`, [x, y, z], { count: 14, spread: 0.2, speed: 0.12 });
    window.setTimeout(() => { broken.delete(key); game.changeBlocks([{ at: [x, y, z], to: state }]); }, AWAY);
  }
  // Somebody throws one back at the visitor, from where their hand is.
  function answer(body, up, wait = 900) {
    window.setTimeout(() => {
      from.set(body.pos.x, body.pos.y + up, body.pos.z);
      step.copy(camera.position).sub(from);
      const far = step.length();
      if (far > 24) return;
      step.y += far * far * 0.0068; // aims higher, the farther away
      toss(from.addScaledVector(look.copy(step).setY(0).normalize(), 0.7), step, { by: body });
    }, wait);
  }
  function react({ who, body, kind }, ball) {
    body.hurt = 1; sore.add(body);
    const talk = quiet <= 0;
    if (talk) quiet = 60;
    if (kind === "villager") {
      who.say("villager_no");
      particles.burst("angry", [body.pos.x, body.pos.y + 2, body.pos.z], { count: 4 });
      if (talk) game.say(pick(who.title), oneOf(pick(TEXT.villager)));
    } else if (kind === "owner") {
      if (talk) { game.say("akasymov", oneOf(pick(TEXT.owner))); answer(body, 1.4); }
    } else if (kind === "snow_golem") {
      if (who.pumpkin && !who.pumpkin.hidden) { who.pumpkin.hidden = true; knockOff(body, ball); if (talk) game.say(who.name, pick(TEXT.golem)); } else who.say("snow_golem_hurt");
      answer(body, 1.6);
    } else if (kind === "creeper") who.hiss?.();
    else if (kind === "cat") { body.hurt = 0; who.say("cat_purreow"); } else if (/fox|rabbit|wolf/.test(kind) && who.flee?.(ball.before)) who.doing = "flee";
    if (!ball.by) gui.award("snowball");
  }

  // The pumpkin of a snow golem spins through the air, lies in the snow and is put back on.
  let hat = null;
  function knockOff(body, ball) {
    audio.play("snow_golem_shear", { at: body.pos });
    particles.burst("block:pumpkin_side", [body.pos.x, body.pos.y + 1.7, body.pos.z], { count: 10, spread: 0.25 });
    if (hat) return;
    const prop = entities.add("prop", { feet: [body.pos.x, body.pos.y + 1.4, body.pos.z], shadow: 0.35, range: 40 });
    prop.hold("", { box: { skin: "pumpkin", size: [10, 10, 10], uv: [0, 0], faces: [16, 16, 16] }, at: [0, 19, 0], size: 1 });
    hat = { prop, body, vel: ball.vel.clone().multiplyScalar(0.16).setY(0.32), spin: between(0.2, 0.4), age: 0 };
  }
  function hatTick() {
    const { prop, vel } = hat;
    hat.age += 1;
    const ground = entities.groundTop(Math.round(prop.pos.x), prop.pos.y + 0.6, Math.round(prop.pos.z), 4);
    if (vel) {
      vel.y -= 0.04;
      prop.pos.add(vel); prop.yaw += hat.spin;
      if (ground !== null && prop.pos.y <= ground && vel.y < 0) { prop.pos.y = ground; hat.vel = null; audio.blockSound("pumpkin", "fall", prop.pos); }
    }
    if (hat.age > 260) {
      particles.burst("poof", [prop.pos.x, prop.pos.y + 0.3, prop.pos.z], { count: 8, spread: 0.3 });
      prop.remove();
      const golem = game.animals?.find((a) => a.body === hat.body);
      if (golem?.pumpkin) { golem.pumpkin.hidden = false; particles.burst("snow", [golem.pos.x, golem.pos.y + 1.6, golem.pos.z], { count: 10, spread: 0.3 }); }
      hat = null;
    }
  }

  // ---- The flight, 20 times a second ----
  function fly(i) {
    const ball = balls[i], { pos, before, vel } = ball;
    before.copy(pos);
    ball.age += 1;
    const length = vel.length(), parts = Math.max(1, Math.ceil(length / 0.22));
    step.copy(vel).multiplyScalar(1 / parts);
    for (let k = 0; k < parts; k += 1) {
      pos.add(step);
      for (const catcher of catchers) {
        const at = catcher(probe.copy(pos).sub(step), pos, ball);
        if (at) { splash(at); end(i); return; }
      }
      const creature = creatureAt(pos, ball.by);
      if (creature) { splash(pos); react(creature, ball); game.emit("struck", { at: pos, creature: creature.who, kind: creature.kind, by: ball.by }); end(i); return; }
      if (ball.by && !ball.by.far && pos.distanceTo(probe.set(player.pos.x, Math.max(player.pos.y + 0.2, Math.min(player.pos.y + 1.7, pos.y)), player.pos.z)) < 0.5) {
        splash(pos); got(pick({ en: "a snowball", ru: "снежок" })); end(i); return;
      }
      const hit = blockAt(pos);
      if (hit) {
        splash(probe.copy(pos).sub(step), hit.name);
        if (BREAKS.test(hit.name)) shatter(hit.block, hit.name);
        game.emit("snowball", { x: pos.x, y: pos.y, z: pos.z });
        game.emit("struck", { at: pos, ...hit, vel, by: ball.by });
        end(i); return;
      }
    }
    vel.multiplyScalar(/^(water|bubble)/.test(world.nameAt(Math.round(pos.x), Math.round(pos.y), Math.round(pos.z)) ?? "") ? 0.8 : 0.99);
    vel.y -= GRAVITY;
    if (pos.y < -24 || ball.age > 200) end(i);
  }
  // A ball in the face: white rims of the screen for a moment, as in powder snow.
  const frost = document.createElement("div");
  frost.className = "frost";
  document.querySelector("#hud").prepend(frost);
  function snowOn() { frost.classList.remove("melting"); frost.style.opacity = "1"; window.requestAnimationFrame(() => window.requestAnimationFrame(() => { frost.classList.add("melting"); frost.style.opacity = "0"; })); }

  let rest = 0;
  game.onFrame((delta) => {
    quiet -= delta * 20;
    for (const body of sore) if ((body.hurt = Math.max(0, body.hurt - delta * 2.2)) === 0) sore.delete(body);
    if (!balls.length && !hat) { people = null; rest = 0; return; }
    rest = Math.min(rest + delta * 20, 4);
    for (; rest >= 1; rest -= 1) { for (let i = balls.length - 1; i >= 0; i -= 1) fly(i); if (hat) hatTick(); }
    for (const { picture, before, pos } of balls) if (picture) { picture.x = before.x + (pos.x - before.x) * rest; picture.y = before.y + (pos.y - before.y) * rest; picture.z = before.z + (pos.z - before.z) * rest; }
  });

  // ---- The snowball in the hand ----
  let inHand = false, held = false, wait = 0;
  const item = {
    id: "snowball", icon: "snowball", hold: true, label: () => pick(game.party ? TEXT.party : TEXT.ball),
    card: () => ({ text: pick(TEXT.card), hint: pick(game.isTouch ? TEXT.hintTouch : TEXT.hint) }),
    first: ({ object }) => bodies().some(({ body }) => body.object === object),
    use(aim) { wait = 4; gui.hideCard(); mine(aim); }
  };
  // Fingers point at a place on the screen, the mouse at the middle of it.
  function mine(aim) {
    if (aim) look.set(aim.x, aim.y, 0.5).unproject(camera).sub(camera.position).normalize(); else camera.getWorldDirection(look);
    from.copy(camera.position).addScaledVector(look, 0.25); from.y -= 0.1;
    look.x += between(-0.006, 0.006); look.y += between(-0.006, 0.006); look.z += between(-0.006, 0.006);
    toss(from, look);
    game.emit("thrown", from, look); // the others on the island see it fly (src/features/multi.js)
    game.emit("swing");
  }
  (game.items ??= []).push(item);
  game.on("slot", (now) => { inHand = now === item; held = false; });
  // The button held down throws one every four ticks, like the game.
  window.addEventListener("mousedown", () => { held = inHand && game.playing() && wait >= 3; });
  window.addEventListener("mouseup", () => { held = false; });
  // On a phone a finger that stays does the same, at the place where it is, unless there is something to use.
  game.onTick(() => {
    wait -= 1;
    if (!inHand || wait > 0) return;
    const { hold } = game.touch;
    if (!game.isTouch) { if (held) { wait = 4; mine(); } return; }
    if (!hold) return;
    const aim = { x: (hold.x / window.innerWidth) * 2 - 1, y: 1 - (hold.y / window.innerHeight) * 2 }, { target } = game.interact.hit(aim);
    if (target && !item.first(target)) return;
    wait = 4; hold.used = true; gui.hideCard(); mine(aim);
  });

  // The snow in the face; from another visitor (their body has far: true) it comes when their own page says they have hit.
  function got(name) { gui.actionBar(pick(TEXT.got).replace("%s", name)); snowOn(); }
  game.snowballs = { got, throw: toss, at: (body, up) => answer(body, up, 0), catchers, item, count: () => balls.length };
}
