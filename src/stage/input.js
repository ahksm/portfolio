// The wheel, a finger or the held mouse, the arrow keys: all of them wind one number, turn.at, counted in places of the helix.
// It follows turn.aim with inertia, so a notch of the wheel is a smooth step. The pointer is kept for his head to follow.
const NOTCH = 0.32; // places for 100 pixels of the wheel
const FOLLOW = 4.6; // how quickly turn.at runs after turn.aim
// What a section may want otherwise. wheel, touch: places for 100 pixels of the wheel, of a finger; drift: places a second it
// winds by itself; snap: once let go it comes to rest on a whole place; rest: after a finger it does. One stroke of a finger
// goes two places at most in both, or somebody would swipe past most of what there is.
const FEEL = { wheel: NOTCH, touch: 0.72, drift: 0.075, snap: false, rest: false };
const STROKE = 2, LOOK = 9000; // places for one stroke; how long the thing it came to rest on stays, in milliseconds

export function makeInput(node, { onTap, onMove, busy }) {
  const turn = { at: 0, aim: 0, speed: 0 };
  const pointer = { x: 0, y: 0, px: -1, py: -1, over: false, fine: matchMedia("(hover: hover) and (pointer: fine)").matches };
  let feel = FEEL, way = 0, wound = 0, stop = null; // way, wound: where to it was turned last, and when; stop: the place it comes to rest on
  let last = performance.now(), quiet = 0; // when something was touched last; until when it does not drift by itself
  const touched = (rest = 0) => { last = performance.now(); quiet = Math.max(quiet, last + rest); };

  // Words that do not fit scroll by themselves (class st-scroll): what is done over them is not for the stage.
  const scrolls = (node) => { const box = node.closest?.(".st-scroll"); return Boolean(box && box.scrollHeight > box.clientHeight + 1); };

  const wheel = (event) => {
    if (event.ctrlKey || busy() || scrolls(event.target)) return; // ctrl + wheel is the browser's zoom
    event.preventDefault();
    const pixels = (Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.deltaY : event.deltaX) * (event.deltaMode === 1 ? 33 : event.deltaMode === 2 ? innerHeight : 1);
    const step = Math.max(-1.2, Math.min(1.2, pixels / 100 * feel.wheel)); turn.aim += step; way = Math.sign(step); wound = performance.now(); stop = null;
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
      if (held.way > 6) { stop = null; turn.aim += step / 100 * held.share; if (held.stroke) turn.aim = Math.max(held.from - STROKE - 0.2, Math.min(held.from + STROKE + 0.2, turn.aim)); way = Math.sign(step) || way; wound = performance.now(); touched(1500); if (!held.caught) { held.caught = true; node.setPointerCapture?.(event.pointerId); } }
    }
    touched(); onMove?.(event);
  };
  const down = (event) => {
    if (event.button || busy() || scrolls(event.target)) return;
    const mouse = event.pointerType === "mouse";
    held = { id: event.pointerId, x: event.clientX, y: event.clientY, way: 0, speed: 0, when: performance.now(), share: mouse ? feel.touch * 0.58 : feel.touch, from: turn.aim, stroke: !mouse && (feel.rest || feel.snap) };
  };
  const up = (event) => {
    if (!held || event.pointerId !== held.id) return;
    const { way: long, speed, when, stroke, from } = held; held = null;
    if (long < 7) { const box = node.getBoundingClientRect(); pointer.px = event.clientX - box.left; pointer.py = event.clientY - box.top; onTap(event); return; }
    const flick = performance.now() - when < 80 ? Math.max(-3, Math.min(3, speed * 1.5)) : 0; // a flick runs on
    if (!stroke) { turn.aim += flick; return; }
    // At least the next one, two at most: a short stroke is meant as much as a long one.
    const on = Math.round(turn.aim + flick * 0.4), next = way > 0 ? Math.ceil(from + 0.25) : Math.floor(from - 0.25);
    stop = way > 0 ? Math.min(Math.max(on, next), next + STROKE - 1) : Math.max(Math.min(on, next), next - STROKE + 1);
    way = 0; touched(LOOK);
  };
  const cancel = () => { if (held?.stroke) stop = Math.round(turn.aim); held = null; };
  const leave = () => { pointer.over = false; pointer.px = -1; pointer.x *= 0.2; pointer.y *= 0.2; onMove?.(null); };
  const list = [["wheel", wheel, { passive: false }], ["pointermove", move], ["pointerdown", down], ["pointerup", up], ["pointercancel", cancel], ["pointerleave", leave]];
  for (const [name, handler, options] of list) node.addEventListener(name, handler, options);

  return {
    turn, pointer, touched,
    get idle() { return performance.now() - last; },
    step(n) { way = 0; stop = null; turn.aim = Math.round(turn.aim) + n; touched(5000); },
    // The shortest way to a place of an endless line of `slots` places.
    bring(place, slots) { const off = ((place - turn.aim) % slots + slots) % slots; turn.aim += off > slots / 2 ? off - slots : off; way = 0; stop = null; touched(LOOK); },
    feel(want) { feel = { ...FEEL, ...want }; way = 0; stop = null; },
    jump(place) { turn.at = turn.aim = place; turn.speed = 0; stop = null; },
    frame(dt, { drift, calm }) {
      if (stop !== null && !held) { turn.aim += (stop - turn.aim) * (1 - Math.exp(-dt * 9)); if (Math.abs(stop - turn.aim) < 0.002) { turn.aim = stop; stop = null; } }
      else if (drift && performance.now() > quiet && !held) turn.aim += dt * feel.drift;
      // It settles on the place it was turned to; one notch of the wheel is enough for the next one.
      if (feel.snap && stop === null && !held && performance.now() - wound > 150) { const to = Math.round(turn.aim + way * 0.32); turn.aim += (to - turn.aim) * (1 - Math.exp(-dt * 7)); if (Math.abs(to - turn.aim) < 0.03) way = 0; }
      const was = turn.at;
      turn.at += (turn.aim - turn.at) * (calm ? 1 - Math.exp(-dt * 14) : 1 - Math.exp(-dt * FOLLOW));
      turn.speed += ((turn.at - was) / Math.max(dt, 0.001) - turn.speed) * (1 - Math.exp(-dt * 12));
    },
    dispose() { for (const [name, handler, options] of list) node.removeEventListener(name, handler, options); }
  };
}
