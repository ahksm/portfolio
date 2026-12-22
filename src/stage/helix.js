// The endless helix. Things have places on a line that winds round him; stage.turn.at says how far it has been wound. They
// come from below on the right, pass big in front of him to the left, go round behind him smaller and paler, and leave at
// the top; whoever leaves there comes in again at the bottom, both outside the window. Without weight they leave the line
// and float, each turning by itself.
//
//   const helix = makeHelix({ slots: 10, view }); // view: { radius, rise, step, front }, read again for every frame
//   helix.add({ mesh, at: 3.5, scale, spin, out, tip }) // at: its place on the line, in slots; tip: see below
//   helix.place(turn, zero, time) // puts everything where it belongs
import * as THREE from "three";

const ease = (k) => k * k * (3 - 2 * k), SIDE = new THREE.Vector3(1, 0, 0);

export function makeHelix({ slots, view, lean = -0.07 }) {
  const group = new THREE.Group(), things = [];
  const home = new THREE.Vector3(), away = new THREE.Vector3(), turned = new THREE.Quaternion(), loose = new THREE.Quaternion(), euler = new THREE.Euler();
  const noise = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

  function add(thing) {
    const n = things.length;
    // tip: a house that is above the eye bows, so that one looks at its roof from this much above (radians) and never at the
    // earth under it.
    const one = { scale: 1, spin: 0, out: 0, up: 0, grow: 1, lift: 0, tip: 0, ...thing, n };
    // Its own way of floating: where it drifts to, what it turns about and how fast.
    one.drift = new THREE.Vector3((noise(n) - 0.5) * 1.5, (noise(n + 40) - 0.5) * 1.5, (noise(n + 80) - 0.5) * 1.2);
    one.axis = new THREE.Vector3(noise(n + 5) - 0.5, noise(n + 6) - 0.5, (noise(n + 7) - 0.5) * 2.2);
    things.push(one); group.add(one.mesh);
    return one;
  }
  // How many slots a thing is away from the front. The line is cut where it is as far below the window as above it.
  const slotOf = (one, turn, from = slots / 2 + view.front / view.rise) => { const q = one.at - turn; return ((q + slots - from) % slots + slots) % slots - slots + from; };

  function place(turn, zero, time) {
    const { radius, rise, step, front } = view, from = slots / 2 + front / rise, free = ease(Math.min(1, Math.max(0, zero)));
    for (const one of things) {
      const q = slotOf(one, turn, from), angle = q * step, r = radius + one.out + one.lift * 0.22;
      one.q = q;
      home.set(Math.sin(angle) * r, front - q * rise + one.up, Math.cos(angle) * r);
      euler.set(0, angle + one.spin * time, lean * (one.flat ? 0 : 1), "YXZ"); turned.setFromEuler(euler);
      if (one.tip) { const up = Math.atan2(home.y, view.far - home.z) + one.tip; if (up > 0) turned.premultiply(loose.setFromAxisAngle(SIDE, up)); }
      if (free > 0) {
        const k = 1 + Math.sin(time * 0.21 + one.n) * 0.25;
        away.copy(home).multiplyScalar(1.06).addScaledVector(one.drift, k);
        home.lerp(away, free);
        loose.setFromEuler(euler.set(one.axis.x * Math.sin(time * 0.17 + one.n) * 1.5, angle + one.spin * time + one.axis.y * Math.sin(time * 0.13 + one.n * 2) * 1.3, one.axis.z * (0.5 + 0.5 * Math.sin(time * 0.11 + one.n * 3)), "YXZ"));
        turned.slerp(loose, free);
      }
      one.mesh.position.copy(home); one.mesh.quaternion.copy(turned);
      one.mesh.scale.setScalar(one.scale * one.grow * (1 + one.lift * 0.07));
      one.far = Math.min(1, Math.max(0, (radius * 0.35 - home.z) / (radius * 1.35)));
      // What goes in at one end and out at the other must not be seen to jump.
      const end = Math.min(q - (from - slots), from - q);
      one.mesh.visible = one.grow > 0.01 && end > 0.02;
    }
  }
  return { group, things, add, place, slotOf };
}
