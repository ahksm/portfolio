// The wheel, a finger or the held mouse, the arrow keys: all of them wind one number, turn.at, counted in places of the helix.
// It follows turn.aim with inertia, so a notch of the wheel is a smooth step. The pointer is kept for his head to follow.
const NOTCH = 0.32; // places for 100 pixels of the wheel
const FOLLOW = 4.6; // how quickly turn.at runs after turn.aim
// What a section may want otherwise. wheel, touch: places for 100 pixels of the wheel, of a finger; drift: places a second it
// winds by itself; snap: once let go it comes to rest on a whole place.
export const FEEL = { wheel: NOTCH, touch: 0.72, drift: 0.075, snap: false };

export function makeInput(node, { onTap, onMove, busy }) {
  const turn = { at: 0, aim: 0, speed: 0 };
  const pointer = { x: 0, y: 0, px: -1, py: -1, over: false, fine: matchMedia("(hover: hover) and (pointer: fine)").matches };
  let feel = FEEL, way = 0, wound = 0; // way, wound: where to it was turned last, and when
  let last = performance.now(), quiet = 0; // when something was touched last; until when it does not drift by itself
  const touched = (rest = 0) => { last = performance.now(); quiet = Math.max(quiet, last + rest); };

  const wheel = (event) => {
    if (event.ctrlKey || busy()) return; // ctrl + wheel is the browser's zoom
    event.preventDefault();
    const pixels = (Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.deltaY : event.deltaX) * (event.deltaMode === 1 ? 33 : event.deltaMode === 2 ? innerHeight : 1);
    const step = Math.max(-1.2, Math.min(1.2, pixels / 100 * feel.wheel)); turn.aim += step; way = Math.sign(step); wound = performance.now();
    touched(1500);
  };
  let held = null;
  const move = (event) => {
    const box = node.getBoundingClientRect();
    pointer.px = event.clientX - box.left; pointer.py = event.clientY - box.top;
    if (event.pointerType === "mouse") { pointer.x = pointer.px / box.width * 2 - 1; pointer.y = 1 - pointer.py / box.height * 2; pointer.over = true; }
    if (held && event.pointerId === held.id) {
      const step = (held.y - event.clientY) + (held.x - event.clientX);
      held.x = event.clientX; held.y = event.clientY; held.way += Math.abs(step);
      const now = performance.now(); held.speed = held.speed * 0.6 + step / Math.max(8, now - held.when) * 0.4; held.when = now;
      if (held.way > 6) { turn.aim += step / 100 * held.share; way = Math.sign(step) || way; wound = performance.now(); touched(1500); if (!held.caught) { held.caught = true; node.setPointerCapture?.(event.pointerId); } }
    }
    touched(); onMove?.(event);
  };
  const down = (event) => {
    if (event.button || busy()) return;
    held = { id: event.pointerId, x: event.clientX, y: event.clientY, way: 0, speed: 0, when: performance.now(), share: event.pointerType === "mouse" ? feel.touch * 0.58 : feel.touch };
  };
  const up = (event) => {
    if (!held || event.pointerId !== held.id) return;
    const { way, speed, when } = held; held = null;
    if (way < 7) { const box = node.getBoundingClientRect(); pointer.px = event.clientX - box.left; pointer.py = event.clientY - box.top; onTap(event); }
    else if (performance.now() - when < 80) turn.aim += Math.max(-3, Math.min(3, speed * 1.5)); // a flick runs on
  };
  const cancel = () => { held = null; };
  const leave = () => { pointer.over = false; pointer.px = -1; pointer.x *= 0.2; pointer.y *= 0.2; onMove?.(null); };
  const list = [["wheel", wheel, { passive: false }], ["pointermove", move], ["pointerdown", down], ["pointerup", up], ["pointercancel", cancel], ["pointerleave", leave]];
  for (const [name, handler, options] of list) node.addEventListener(name, handler, options);

  return {
    turn, pointer, touched,
    get idle() { return performance.now() - last; },
    step(n) { way = 0; turn.aim = Math.round(turn.aim) + n; touched(5000); },
    // The shortest way to a place of an endless line of `slots` places.
    bring(place, slots) { const off = ((place - turn.aim) % slots + slots) % slots; turn.aim += off > slots / 2 ? off - slots : off; way = 0; touched(9000); },
    feel(want) { feel = { ...FEEL, ...want }; way = 0; },
    jump(place) { turn.at = turn.aim = place; turn.speed = 0; },
    frame(dt, { drift, calm }) {
      if (drift && performance.now() > quiet && !held) turn.aim += dt * feel.drift;
      // It settles on the place it was turned to; one notch of the wheel is enough for the next one.
      if (feel.snap && !held && performance.now() - wound > 150) { const to = Math.round(turn.aim + way * 0.32); turn.aim += (to - turn.aim) * (1 - Math.exp(-dt * 7)); if (Math.abs(to - turn.aim) < 0.03) way = 0; }
      const was = turn.at;
      turn.at += (turn.aim - turn.at) * (calm ? 1 - Math.exp(-dt * 14) : 1 - Math.exp(-dt * FOLLOW));
      turn.speed += ((turn.at - was) / Math.max(dt, 0.001) - turn.speed) * (1 - Math.exp(-dt * 12));
    },
    dispose() { for (const [name, handler, options] of list) node.removeEventListener(name, handler, options); }
  };
}
