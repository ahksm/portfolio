// Where somebody else is, drawn smoothly out of the few positions a second that the room (worker/room.js) hands on.
// Each position carries the time of the page that sent it (a byte, in steps of 50 ms), because the room gathers what has
// come and sends it in ticks: by the time of arrival alone a walk would stutter. Everybody is drawn DELAY ms behind what
// is known of them, so that the next position is nearly always there already. Used by src/features/multi.js, tried by
// work/check-room.mjs.
export const STEP = 50; // ms of one step of the clock in a position
export const EVERY = 250; // ms between two positions of somebody on the move (ROOM.rate in worker/room.js)
export const DELAY = 380; // ms: one position more, a tick of the room, and a little for the line
const KEPT = 8, STILL = EVERY * 1.4, AGAIN = 3000;
const TAU = Math.PI * 2;
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** The byte of the clock that goes with a position sent now (ms). */
export const stamp = (now) => Math.floor(now / STEP) & 255;

export class Track {
  constructor() { this.states = []; this.clock = 0; this.came = 0; }
  get last() { return this.states.at(-1); }
  /** [x, y, z in sixteenths, yaw 0..255, pitch -64..64, flags, clock] that has come at `now` (ms). */
  push([x, y, z, yaw, pitch, flags, clock = 0], now) {
    const last = this.last, next = { at: now, x: x / 16, y: y / 16, z: z / 16, yaw: (yaw / 256) * TAU, pitch: (pitch / 64) * (Math.PI / 2), flags };
    if (last) {
      const since = now - this.came;
      if (since < AGAIN) {
        // The time between the two on the sender's clock, laid on this page's: never in the future, and a slow message
        // pulls the line back only a little, so that one late packet does not make everybody hurry afterwards.
        const at = last.at + ((clock - this.clock) & 255) * STEP;
        next.at = Math.max(last.at + 1, Math.min(now, at + Math.max(0, now - at) * 0.08));
      }
      // Nothing is sent while somebody stands: they stood until one step before this position, and did not creep all along.
      const gap = next.at - last.at, way = Math.hypot(next.x - last.x, next.y - last.y, next.z - last.z);
      if (gap > STILL && way < 3) this.states.push({ ...last, at: next.at - EVERY });
    }
    this.clock = clock; this.came = now;
    this.states.push(next);
    if (this.states.length > KEPT) this.states.splice(0, this.states.length - KEPT);
  }
  /** Where they are drawn at `now`: { x, y, z, yaw, pitch, flags, speed (blocks a second along the ground), way (radians or null) }, or null. */
  at(now, out = {}) {
    const { states } = this, time = now - DELAY;
    if (!states.length) return null;
    let i = states.length - 1;
    while (i > 0 && states[i - 1].at > time) i -= 1;
    const b = states[i], a = states[Math.max(0, i - 1)], long = b.at - a.at;
    let k = b === a || long <= 0 ? 1 : Math.max(0, Math.min(1, (time - a.at) / long));
    const flat = Math.hypot(b.x - a.x, b.z - a.z), way = Math.hypot(flat, b.y - a.y);
    const jump = way > 6 && way / Math.max(long, 1) > 0.045; // faster than wings: a teleport, no gliding through the island
    if (jump) k = k < 1 ? 0 : 1;
    out.x = a.x + (b.x - a.x) * k; out.y = a.y + (b.y - a.y) * k; out.z = a.z + (b.z - a.z) * k;
    out.yaw = a.yaw + wrap(b.yaw - a.yaw) * k; out.pitch = a.pitch + (b.pitch - a.pitch) * k;
    out.flags = b.flags;
    out.moving = k < 1 && !jump && flat > 0.02;
    out.speed = out.moving ? flat / (long / 1000) : 0;
    out.way = out.moving ? Math.atan2(-(b.x - a.x), -(b.z - a.z)) : null;
    return out;
  }
}
