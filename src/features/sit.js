// Sitting on what is meant for it (src/seats.js says what that is): chairs, stools, benches, cushions at low tables, the
// seats of the cinema, a stair where it stands as a bench. A right click within reach, or a tap on a phone, sits down:
// the body takes the seat and turns the way it faces (in the cinema, to the screen), the eyes come down to a sitter's
// height and the keys of walking do nothing. Shift or Space gets up again, on a phone the button "Stand Up"; one stands
// up beside the seat. The cart (minecart.js), the fire and the bed (blocks.js) seat the visitor in their own ways.
import * as THREE from "three";
import { pick } from "../lang.js";
import { seatAt } from "../seats.js";
import { onTap } from "../touch.js";

const TEXT = {
  sit: { en: "Sit Down", ru: "Сесть" },
  sitMouse: { en: "Sit Down: right click", ru: "Сесть: правая кнопка мыши" },
  hint: { en: "Shift or Space: stand up", ru: "Shift или пробел — встать" },
  stand: { en: "Stand Up", ru: "Встать" },
  closer: { en: "Come closer to sit down", ru: "Подойдите ближе, чтобы сесть" },
  taken: { en: "Somebody is sitting there", ru: "Здесь уже кто-то сидит" }
};
const REACH = 5; // blocks from the eyes, as for everything one uses with a hand (interact.js)
// How far a seat may be above or below the feet: a chair a step up, a bench down a few steps. A shelf or a beam over the
// head is not sat on from the floor, though the hand reaches it.
const RISE = 1.3, DROP = 3;
const TOUCH_REACH = 6; // a finger points from further away, but nobody sits down from across the room
const HINTED = "voxelSatHint"; // sessionStorage: the hint about getting up is told once a visit
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

export function sit(game) {
  const { interact, world, player, camera, gui, touch, keys, audio } = game;
  let seated = null; // { at: [x, y, z] of the seat block, vehicle, from: where one came from, front }
  let turn = null; // { yaw, pitch, left }: the view turns to the seat's way

  // ---- Every seat under the crosshair or a finger is a target of its own ----

  // The same block keeps the same target, so that its name is shown once while one looks at it (main.js point()).
  const known = new Map(); // "x,y,z" -> { state, target }
  const label = () => pick(game.isTouch ? TEXT.sit : TEXT.sitMouse);
  const within = (seat) => seat.feet[1] - player.pos.y < RISE && player.pos.y - seat.feet[1] < DROP;
  interact.addKind(({ x, y, z }) => {
    const id = `${x},${y},${z}`, state = world.stateAt(x, y, z);
    let entry = known.get(id);
    if (!entry || entry.state !== state) {
      const seat = seatAt(world, x, y, z);
      entry = { state, seat, target: seat ? { reach: REACH, button: 2, label, use: (found) => sitDown(x, y, z, found) } : null };
      if (known.size > 4000) known.clear();
      known.set(id, entry);
    }
    // In the cart, by the fire or in bed nothing is offered: those come first (sitDown).
    if (player.vehicle && player.vehicle !== seated?.vehicle) return null;
    if (game.creative?.takes(x, y, z)) return null; // stairs are for building there
    return entry.seat && within(entry.seat) ? entry.target : null;
  });

  const lookNow = () => (player.touchActive ? { yaw: player.yaw, pitch: player.pitch } : { yaw: camera.rotation.y, pitch: camera.rotation.x });
  // Somebody already there: a cat on a cushion, a villager on a bench, another visitor (src/features/multi.js). The body of
  // the visitor is not one.
  function someoneOn([fx, fy, fz]) {
    if (game.multi?.at([fx, fy, fz])) return true;
    for (const body of game.entities?.all ?? []) {
      if (!body.visible || /^(visitor|allay|ghost|prop)$/.test(body.kind)) continue;
      if (Math.hypot(body.pos.x - fx, body.pos.z - fz) < 0.55 && body.pos.y > fy - 0.4 && body.pos.y < fy + 1.4) return true;
    }
    return false;
  }

  function sitDown(x, y, z, found) {
    if (player.vehicle && player.vehicle !== seated?.vehicle) return; // the cart, the fire or the bed come first
    if (game.games?.running || player.noclip) return; // a mini-game counts every move; a spectator has no body
    if (game.isTouch && (found?.distance ?? 0) > TOUCH_REACH) { gui.actionBar(pick(TEXT.closer)); return; }
    if (seated && seated.at.join() === [x, y, z].join()) return;
    const place = seatAt(world, x, y, z, lookNow().yaw);
    if (!place || !within(place)) return;
    if (someoneOn(place.feet)) { gui.actionBar(pick(TEXT.taken)); return; }

    const from = seated?.from ?? player.pos.clone();
    let rested = false; // whoever still holds Shift or Space from before has to let go first
    const vehicle = {
      seat: new THREE.Vector3(...place.feet), yaw: place.yaw ?? lookNow().yaw, locked: true, rest: true,
      tick({ jump, sneak }) {
        const up = jump || sneak || player.wantJump; // a short tap of Space falls between two ticks: main.js keeps it
        player.wantJump = false;
        if (!up) rested = true;
        else if (rested) player.dismount();
      },
      exit: () => standingPlace(x, y, z, place, from)
    };
    const switching = Boolean(seated);
    seated = { at: [x, y, z], vehicle, from, front: place.front, feet: place.feet, ticks: 0 };
    player.mount(vehicle); // from one seat to the next: the old one is simply left
    camera.position.set(place.feet[0], place.feet[1] + 1.62, place.feet[2]);
    turn = { yaw: vehicle.yaw, pitch: place.look ? place.pitch : -0.1, left: 0.35 }; // ahead and a little down, or at the screen
    audio.blockSound?.(place.name, "step", { x, y, z });
    if (switching) return;
    touch.setRiding?.(true);
    document.querySelector("#touch-ui")?.classList.add("seated");
    document.body.classList.add("seated");
    let told = false;
    try { told = sessionStorage.getItem(HINTED) === "1"; sessionStorage.setItem(HINTED, "1"); } catch { /* private mode */ }
    if (!told && !game.isTouch) gui.actionBar(pick(TEXT.hint));
  }

  // Where one stands up: a free place beside the seat, in front of it first, else where one came from, else on it.
  function standingPlace(x, y, z, place, from) {
    const saved = player.pos.clone(), feet = new THREE.Vector3();
    const fits = (fx, fy, fz) => { player.pos.set(fx, fy + 0.001, fz); return !player.stuck(); };
    const front = place.front ? [place.front] : [];
    let found = null;
    for (const [dx, dz] of [...front, ...AROUND]) {
      const floor = game.mobs?.floorNear(x + dx, place.feet[1] + 0.3, z + dz, 1, 1);
      if (floor && Math.abs(floor[1] - place.feet[1]) < 1.2 && fits(...floor)) { found = feet.set(floor[0], floor[1] + 0.001, floor[2]); break; }
    }
    if (!found && from.distanceTo(player.pos) < 8 && fits(from.x, from.y, from.z)) found = feet.copy(from);
    if (!found) { const top = game.mobs?.floorNear(x, y + 1, z, 1, 1); if (top && fits(...top)) found = feet.set(top[0], top[1] + 0.001, top[2]); }
    player.pos.copy(saved);
    return found ?? from.clone();
  }

  function leave() {
    if (!seated) return;
    seated = null;
    turn = null;
    if (!game.ride?.on) touch.setRiding?.(false); // the cart that took the visitor away keeps its own buttons
    document.querySelector("#touch-ui")?.classList.remove("seated");
    document.body.classList.remove("seated");
    keys.delete("Space"); player.wantJump = false; // the key that got up does not jump as well
  }
  // Two visitors who sit down in the same moment cannot know of each other yet: a second later one of them gets up.
  game.onTick(() => {
    if (!seated || (seated.ticks += 1) !== 25) return;
    const them = game.multi?.at(seated.feet);
    if (them && them < game.multi.me && player.vehicle === seated.vehicle) { player.dismount(); gui.actionBar(pick(TEXT.taken)); }
  });
  game.on("dismounted", (vehicle) => { if (vehicle === seated?.vehicle) leave(); });

  // On a phone there is nothing to walk with while one sits: only looking around, and this button.
  const button = document.createElement("button");
  button.type = "button"; button.className = "button touch-exit touch-stand";
  onTap(button, () => { if (seated && player.vehicle === seated.vehicle) player.dismount(); });
  document.querySelector("#touch-ui")?.append(button);

  game.onFrame((delta) => {
    // Something else took the visitor away: the cart, a teleport, a mini-game.
    if (seated && player.vehicle !== seated.vehicle) leave();
    if (button.textContent !== pick(TEXT.stand)) button.textContent = pick(TEXT.stand);
    if (!turn) return;
    const ease = Math.min(1, delta * 12), now = lookNow();
    const yaw = now.yaw + Math.atan2(Math.sin(turn.yaw - now.yaw), Math.cos(turn.yaw - now.yaw)) * ease, pitch = now.pitch + (turn.pitch - now.pitch) * ease;
    if (player.touchActive) { player.yaw = yaw; player.pitch = pitch; }
    camera.rotation.set(pitch, yaw, 0, "YXZ");
    if ((turn.left -= delta) <= 0) turn = null;
  });

  game.sit = {
    /** The block one sits on, or null; creatures keep off it (mobs.js). */
    get at() { return seated?.at ?? null; },
    /** Sits down on the seat at a block, if it is one (the checks in work/ use it as a click would). */
    sitAt: (x, y, z) => sitDown(x, y, z),
    stand: () => { if (seated && player.vehicle === seated.vehicle) player.dismount(); }
  };
}
