// Where the visitor was, kept in the browser: a reload goes on from there, with the game menu open as after Esc,
// instead of the title screen. Kept: the place and the view, the slot in the hand, flying, the game mode and a ride in
// the minecart. A mini-game cannot go on after a reload: its start is kept instead. After a long break, or after
// "Save and Quit to Title", the island starts anew.
import * as THREE from "three";
import { SPAWN, WARPS } from "./places.js";

const KEY = "voxelPlace";
const FRESH = 12 * 3600 * 1000; // older than that, and it is a new visit
const EVERY = 40; // ticks between two writes while one plays

function read() {
  try {
    const place = JSON.parse(localStorage.getItem(KEY));
    const fine = place && Date.now() - place.at < FRESH && Array.isArray(place.feet) && place.feet.length === 3 && place.feet.every(Number.isFinite);
    return fine ? place : null;
  } catch { return null; }
}
const write = (place) => { try { localStorage.setItem(KEY, JSON.stringify({ ...place, at: Date.now() })); } catch { /* private mode */ } };
const forget = () => { try { localStorage.removeItem(KEY); } catch { /* private mode */ } };

// Gets the game object; returns { saved, put(place) }: saved is what the last page kept, or null.
export function stay(game) {
  const { player, camera, world } = game;
  const saved = read();
  const view = new THREE.Euler(0, 0, 0, "YXZ");
  let last = null, ticks = 0;

  // The visitor's place now, or the last one where they stood on something: not in the middle of a fall or a flight
  // on wings, which a reload would turn into a drop.
  function now() {
    view.setFromQuaternion(camera.quaternion, "YXZ");
    const running = game.games?.running, ride = game.ride?.on ? game.ride.progress : null;
    const where = running ? WARPS.find(({ id }) => id === running.def.id) : null;
    if (where) return { ...last, feet: where.feet, yaw: THREE.MathUtils.degToRad(180 - where.yaw), pitch: -THREE.MathUtils.degToRad(where.pitch ?? 0), flying: false, ride: null };
    const steady = ride !== null || player.onGround || player.flying || player.inWater || player.climbing;
    if (!steady || running) return last;
    return {
      feet: [player.pos.x, player.pos.y, player.pos.z].map((v) => Math.round(v * 100) / 100),
      yaw: Math.round(view.y * 1000) / 1000, pitch: Math.round(view.x * 1000) / 1000,
      slot: game.slot ?? 0, flying: player.flying, mode: game.powers?.mode ?? "adventure", ride
    };
  }
  function keep() {
    if (game.gui.atTitle) return;
    const place = now();
    if (place) { last = place; write(place); }
  }
  game.onTick(() => { ticks += 1; if (ticks % EVERY === 0) keep(); else if (ticks % 5 === 0) last = now() ?? last; });
  window.addEventListener("pagehide", keep);
  document.addEventListener("visibilitychange", () => { if (document.hidden) keep(); });
  game.on("left", forget); // to the title screen: the next visit starts there too
  game.on("entered", () => { ticks = 0; });

  // Puts the visitor back. Below the world, far beside it, inside a block or over nothing: at the spawn instead.
  function put(place) {
    const { lo, hi } = world.bounds, [x, y, z] = place.feet;
    if (place.mode && place.mode !== game.powers?.mode) game.powers?.setMode(place.mode);
    const inside = y > lo[1] - 2 && x > lo[0] - 16 && x < hi[0] + 16 && z > lo[2] - 16 && z < hi[2] + 16 && y < hi[1] + 24;
    let fine = inside;
    if (fine && place.ride !== null && place.ride !== undefined && game.ride?.seat) {
      game.ride.seat(place.ride);
      game.ride.start();
    } else if (fine) {
      player.place(x, y, z);
      if (!player.noclip) for (let up = 0.5; player.stuck() && up <= 4; up += 0.5) player.place(x, y + up, z);
      let ground = false;
      for (let h = Math.round(y); h > lo[1] - 1 && !ground; h -= 1) ground = world.solidAt(Math.round(x), h, Math.round(z)) || /water/.test(world.nameAt(Math.round(x), h, Math.round(z)) ?? "");
      fine = (player.noclip || !player.stuck()) && (ground || (place.flying && player.canFly));
      if (fine && ((place.flying && player.canFly) || player.noclip)) player.setFlying(true);
    }
    if (!fine) {
      game.respawn();
      game.face(SPAWN.yaw);
    } else {
      player.yaw = place.yaw ?? 0;
      player.pitch = Math.max(-1.5, Math.min(1.5, place.pitch ?? 0));
      camera.rotation.set(player.pitch, player.yaw, 0, "YXZ");
    }
    if (Number.isInteger(place.slot) && game.hotbar[place.slot] && !game.hotbar[place.slot].instant) game.selectSlot(place.slot);
    last = null;
    return fine;
  }

  return { saved, put };
}
