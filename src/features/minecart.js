// The ride through the career mine: a minecart on the rails of places.MINE. It gathers speed
// downhill, labours uphill and slows down at every station, where the job appears as a title.
//
// The visitor can look wherever they like. Whoever does not move the view is shown around: it
// follows the rails and turns to the stage of every station.
import * as THREE from "three";
import { span } from "../chat.js";
import { pick } from "../lang.js";
import { MINE, stationOf } from "../places.js";
import { onTap } from "../touch.js";

const TEXT = {
  cart: { en: "Minecart", ru: "Вагонетка" },
  leave: { en: "Press Left Shift to Dismount", ru: "Нажмите Left Shift, чтобы слезть" },
  leaveTouch: { en: "Leave Minecart", ru: "Покинуть вагонетку" },
  first: { en: "Please stand clear of the closing doors. Next station: %s", ru: "Осторожно, двери закрываются. Следующая станция — «%s»" },
  next: { en: "Next station: %s", ru: "Следующая станция — «%s»" },
  last: { en: "Next stop: the surface", ru: "Следующая станция — поверхность" },
  end: { en: "Last Stop", ru: "Конечная" },
  endText: { en: "Please leave the train", ru: "Просьба освободить вагоны" },
  bye: {
    en: "Those were all the places akasymov has worked, plus two personal projects.",
    ru: "Это были все места, где работал akasymov, и два личных проекта."
  },
  speaker: { en: "Driver", ru: "Машинист" }
};

// Blocks per second, and per second squared.
const CRUISE = 5.2, SLOWEST = 3.1, FASTEST = 10.5, STATION = 0.65, GRAVITY = 6.4, DRAG = 0.62, BRAKE = 3.6, ENGINE = 3.4;
const SEAT = -0.41; // the feet of someone who sits, from the floor of the rails, as in the game
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// The line the wheels follow: straight through a block or around its corner, climbing from edge to edge.
function railway(path) {
  const pieces = [];
  let length = 0;
  path.forEach(([x, y, z], i) => {
    const before = path[i - 1], after = path[i + 1];
    const edge = (next) => [(x + next[0]) / 2, Math.max(y, next[1]) - 0.5, (z + next[2]) / 2];
    const a = before ? edge(before) : [x - (after[0] - x) / 2, y - 0.5, z - (after[2] - z) / 2], b = after ? edge(after) : [x + (x - before[0]) / 2, y - 0.5, z + (z - before[2]) / 2];
    const turns = a[0] !== b[0] && a[2] !== b[2], flat = turns ? Math.PI / 4 : 1, long = Math.hypot(flat, b[1] - a[1]);
    pieces.push({ from: length, long, a, b, centre: [x, z], turns });
    length += long;
  });
  function at(s, out) {
    s = Math.max(0, Math.min(length - 1e-4, s));
    let i = 0, j = pieces.length - 1;
    while (i < j) { const m = (i + j + 1) >> 1; if (pieces[m].from <= s) i = m; else j = m - 1; }
    const { from, long, a, b, centre: [x, z], turns } = pieces[i], k = (s - from) / long;
    if (!turns) return out.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k);
    // A quarter of a circle around the inner corner of the block.
    const cx = a[0] + b[0] - x, cz = a[2] + b[2] - z, u = Math.cos((k * Math.PI) / 2), v = Math.sin((k * Math.PI) / 2);
    return out.set(cx + (a[0] - cx) * u + (b[0] - cx) * v, a[1] + (b[1] - a[1]) * k, cz + (a[2] - cz) * u + (b[2] - cz) * v);
  }
  return { length, at, of: (rail) => pieces[rail].from + pieces[rail].long / 2 };
}

export function minecart(game) {
  const { player, entities, interact, gui, audio, camera, world, touch, portfolio } = game;
  if (!entities) return;
  const line = railway(MINE.path), START = 0.5, END = line.length - 0.6;
  const stops = MINE.stations.map((station) => ({ ...station, s: line.of(station.rail), job: stationOf(portfolio, station) }));

  entities.picture("entity/minecart");
  const cart = entities.add("minecart", { range: 70 });
  let s = START, before = START, speed = 0, riding = false, waiting = 0, heading = 0, steady = 0, passed = 0, untouched = 99;
  const ahead = new THREE.Vector3(), behind = new THREE.Vector3(), now = new THREE.Vector3(), seat = new THREE.Vector3(), aim = new THREE.Vector3();

  // Where the cart is at a point of the line: it rests on two axles, so corners and slopes come gently.
  function stand(where, out) {
    line.at(where + 0.42, ahead); line.at(where - 0.42, behind);
    out.addVectors(ahead, behind).multiplyScalar(0.5);
    return out;
  }
  function show(where) {
    stand(where, cart.pos);
    const dx = ahead.x - behind.x, dz = ahead.z - behind.z;
    cart.yaw = Math.atan2(-dx, -dz);
    cart.tilt = Math.atan2(ahead.y - behind.y, Math.hypot(dx, dz));
  }
  show(s);
  heading = steady = cart.yaw;

  const target = { object: cart.object, size: [1.3, 0.8, 1.3], offset: [0, 0.4, 0], reach: 6, label: () => pick(TEXT.cart), use: () => start() };
  let release = interact.addTarget(target);

  // ---- Getting in ----
  const vehicle = {
    seat,
    tick() {
      before = s;
      const slope = Math.sin(slopeAt(s)), next = stops.find((stop) => stop.s > s - 1.6);
      speed += (-GRAVITY * slope + Math.min(ENGINE, (CRUISE - speed) * DRAG)) / 20;
      if (slope > 0.2) speed = Math.max(speed, SLOWEST);
      speed = Math.min(FASTEST, Math.max(speed, 0.4));
      // Brakes in front of a station, and once more where the line ends.
      for (const stop of [next?.s, END + 0.6]) {
        if (stop === undefined) continue;
        const left = Math.max(0, stop - 1.6 - s);
        speed = Math.min(speed, Math.sqrt(STATION ** 2 + 2 * BRAKE * left));
      }
      s = Math.min(END, s + speed / 20);
      stand(s, seat).y += SEAT;
      announce(next);
      if (s >= END) arrive();
    },
    exit: () => (done ? exitPlace : findExit())
  };
  function slopeAt(where) { stand(where, now); return Math.atan2(ahead.y - behind.y, Math.hypot(ahead.x - behind.x, ahead.z - behind.z)); }

  function start() {
    if (riding) return;
    riding = true;
    release();
    before = s;
    stand(s, seat).y += SEAT;
    player.mount(vehicle);
    touch.setRiding(true);
    document.body.classList.add("riding");
    passed = stops.filter((stop) => stop.s < s - 2).length;
    told = -1;
    untouched = 99;
    last.yaw = null;
    steady = heading = cart.yaw;
    if (!game.isTouch) gui.actionBar(pick(TEXT.leave));
    const next = stops[passed];
    if (next) window.setTimeout(() => { if (riding) gui.title("", pick(s < 12 ? TEXT.first : TEXT.next).replace("%s", pick(next.job.company)), { in: 6, stay: 60, out: 14 }); }, 900);
    rolling ??= [audio.play("minecart_inside", { loop: true, volume: 0 }), audio.play("minecart", { loop: true, volume: 0 })];
    game.emit("riding", true);
  }

  // ---- Stations ----
  let told = -1;
  function announce(next) {
    if (!next) { if (passed < stops.length) leaveStation(); return; }
    const n = stops.indexOf(next);
    if (n > passed) leaveStation();
    if (told === n || s < next.s - 3.4) return;
    told = n;
    const { company, role, dates, bullets } = next.job;
    gui.title(pick(company), [pick(role), pick(dates)].filter(Boolean).join(" · "), { in: 8, stay: 84, out: 16 });
    gui.actionBar("");
    audio.play("orb", { volume: 3 });
    [span(pick(company), "yellow"), ...pick(bullets).slice(0, 2).map((line) => `• ${line}`)].forEach((line, i) => window.setTimeout(() => { if (riding) gui.chat(line); }, 300 + i * 700));
  }
  function leaveStation() {
    passed += 1;
    const next = stops[passed];
    gui.title("", next ? pick(TEXT.next).replace("%s", pick(next.job.company)) : pick(TEXT.last), { in: 6, stay: 45, out: 14 });
  }

  // ---- Getting out ----
  const exitPlace = new THREE.Vector3();
  const trial = new THREE.Vector3();
  // Beside the rails if there is ground, on the stage first; on the rails if not: below them is always a whole block.
  function findExit() {
    stand(s, now);
    const far = ([x, y, z]) => Math.hypot(x - now.x, y - now.y - 0.5, z - now.z), rail = MINE.path.reduce((a, b) => (far(b) < far(a) ? b : a));
    const onRails = (a, b, c) => MINE.path.some((r) => r[0] === a && r[2] === c && Math.abs(r[1] - b) < 2.5);
    const stop = stops.find((one) => Math.abs(one.s - s) < 4), stage = stop && { east: [-1, 0], west: [1, 0], north: [0, 1], south: [0, -1] }[stop.open];
    trial.copy(player.pos);
    let found = null;
    for (const steps of stage ? [3, 2, 1] : [1, 2]) for (const [dx, dz] of [...(stage ? [stage] : []), [1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = rail[0] + dx * steps, z = rail[2] + dz * steps;
      if (found || onRails(x, rail[1], z)) continue;
      const top = entities.groundTop(x, rail[1] + 0.8, z, 2);
      if (top === null || !world.solidAt(x, Math.round(top - 0.02), z) || /lava|fire|cactus/.test(world.nameAt(x, Math.round(top + 0.3), z) ?? "")) continue;
      player.pos.set(x, top + 0.01, z);
      if (!player.stuck()) found = [x, top + 0.01, z];
    }
    player.pos.copy(trial);
    return exitPlace.set(...(found ?? [rail[0], rail[1] - 0.49, rail[2]]));
  }
  function arrive() {
    exitPlace.set(...MINE.exit.feet);
    done = true;
    player.dismount();
    game.face(MINE.exit.yaw);
    gui.title(pick(TEXT.end), pick(TEXT.endText));
    window.setTimeout(() => game.say?.(pick(TEXT.speaker), pick(TEXT.bye)), 1200);
    audio.play("levelup");
    game.particles?.burst("glint", [player.pos.x, player.pos.y + 1, player.pos.z], { count: 16, spread: [0.8, 0.8, 0.8] });
    gui.award("ride");
  }
  let done = false, rolling = null;
  game.on("dismounted", (what) => {
    if (what !== vehicle) return;
    riding = false;
    touch.setRiding(false);
    document.body.classList.remove("riding");
    for (const voice of rolling ?? []) voice.stop(0.4);
    rolling = null;
    speed = 0;
    waiting = done ? 0.01 : 30; // a cart left on the way waits for a while, then goes home
    done = false;
    if (waiting > 1) gui.title("");
    release = interact.addTarget(target);
    camera.rotation.z = 0;
    game.emit("riding", false);
  });

  function home() {
    game.particles?.burst("poof", [cart.pos.x, cart.pos.y + 0.4, cart.pos.z], { count: 12, spread: 0.5 });
    s = before = START; waiting = 0;
    show(s);
  }

  // ---- Every frame ----
  const last = { yaw: null, pitch: 0 };
  const view = {
    read: () => (player.touchActive ? [player.yaw, player.pitch] : [camera.rotation.y, camera.rotation.x]),
    write(yaw, pitch) { if (player.touchActive) { player.yaw = yaw; player.pitch = pitch; } camera.rotation.set(pitch, yaw, 0, "YXZ"); }
  };
  game.onFrame((delta) => {
    if (!riding) {
      if (waiting > 0 && ((waiting -= delta) <= 0 || cart.pos.distanceTo(player.pos) > 26)) home();
      return;
    }
    show(before + (s - before) * player.between);
    const k = Math.min(1, speed / 8);
    cart.sway = Math.sin(s * 3.1) * 0.012 * k;
    rolling?.[0].volume(0.75 * k).pitch(0.75 + 0.45 * k);
    rolling?.[1].volume(0.45 * k).pitch(0.6 + 0.6 * k);
    if (!game.playing()) return;

    // The view turns with the cart, and shows the way to whoever lets it.
    const was = steady;
    heading = cart.yaw;
    steady += wrap(heading - steady) * Math.min(1, delta * 4.5);
    let [yaw, pitch] = view.read();
    if (last.yaw !== null && Math.abs(wrap(yaw - last.yaw)) + Math.abs(pitch - last.pitch) > 0.004) untouched = 0; else untouched += delta;
    yaw += wrap(steady - was);
    if (untouched > 3) {
      const stop = stops.find((one) => Math.abs(one.s - s - 0.2) < 4.2);
      let toYaw = steady, toPitch = Math.max(-0.5, Math.min(0.5, cart.tilt * 0.55)) - 0.06;
      if (stop) {
        const [[x0, y0, z0], [x1, , z1]] = stop.set;
        aim.set((x0 + x1) / 2, y0 + 3.4, (z0 + z1) / 2).sub(camera.position);
        toYaw = Math.atan2(-aim.x, -aim.z); toPitch = Math.atan2(aim.y, Math.hypot(aim.x, aim.z));
      }
      const ease = Math.min(1, delta * (stop ? 2.4 : 1.7));
      yaw += wrap(toYaw - yaw) * ease; pitch += (toPitch - pitch) * ease;
    }
    view.write(yaw, pitch);
    last.yaw = yaw; last.pitch = pitch;
  });

  // On a phone: one button instead of the pad.
  const button = document.createElement("button");
  button.type = "button"; button.className = "button touch-exit";
  onTap(button, () => leave());
  document.querySelector("#touch-ui").append(button);
  const label = () => { button.textContent = pick(TEXT.leaveTouch); };
  label();
  game.onFrame(() => { if (riding && button.textContent !== pick(TEXT.leaveTouch)) label(); });

  function leave() { if (riding) player.dismount(); }

  // seat(share): the cart stands that far along the line, for a ride that goes on after a reload (src/stay.js).
  const place = (share) => { if (!riding && share >= 0 && share < 1) { s = before = Math.max(START, Math.min(END - 1, share * line.length)); waiting = 0; show(s); } };
  game.ride = { start, leave, seat: place, get on() { return riding; }, get cart() { return cart; }, get progress() { return s / line.length; }, stops };
}
