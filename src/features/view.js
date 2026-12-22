// F5 as in the game: from the eyes, from behind the player, from in front of them, and back to the eyes. Seen from outside,
// the player has a body: a blocky islander of this site's own, in a winter haori and a red scarf, who walks, sneaks, sits,
// glides and holds what is in the hand. The camera stays four blocks off and comes closer where a wall is between, so it
// is never inside a block; where there is no room at all behind the head (a bench against a wall), it looks for a side
// with room, over the shoulder or from above, and looks at the player from there. The view is kept for the visit; on a
// phone the camera button at the top does the same.
// F1 hides the HUD and the hand, as in the game.
import * as THREE from "three";
import { pick } from "../lang.js";

const VIEWS = ["first", "back", "front"];
const KEY = "voxelView"; // sessionStorage: the same tab, reloads included
const DISTANCE = 4; // blocks, as in the game
// Walked through (world.js PASSABLE), but not seen through: the camera stays out of a screen, a sign, a cushion or a curtain.
const OPAQUE = /^screen_|(^|_)sign(_\d+)?$|^cushion|banner|^board|noren/;
const NEED = 1.5; // with less room than this straight behind (or before) the head the camera looks for a better side
const NEAR = 2.6; // how far it goes off to a side: further off, the backs of seats and the rails hide a body in a room
// The sides it tries: [turn to the left or right, rise], in radians off the straight way.
const SIDES = [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8].flatMap((yaw) => [0, 0.5, 1].map((rise) => [yaw, rise])).filter(([yaw, rise]) => yaw || rise);
const TEXT = { back: { en: "View from behind", ru: "Вид сзади" }, front: { en: "View from the front", ru: "Вид спереди" }, first: { en: "First person", ru: "Вид от первого лица" } };

export function view(game) {
  const { camera, world, player, entities, gui, renderer } = game;
  const shot = new THREE.PerspectiveCamera(camera.fov, camera.aspect, camera.near, camera.far);
  shot.rotation.order = "YXZ";
  let mode = Math.max(0, VIEWS.indexOf(read()));
  let far = DISTANCE; // how far the camera is now: in at once before a wall, out again gently

  function read() { try { return sessionStorage.getItem(KEY); } catch { return null; } }
  function set(next) {
    mode = (next + VIEWS.length) % VIEWS.length;
    try { sessionStorage.setItem(KEY, VIEWS[mode]); } catch { /* private mode */ }
    far = 0.5; // it comes out from the head, not through what stood there before
    turn = null; settle = 0;
    spot.copy(camera.position);
    document.body.classList.remove("view-side");
    mark();
    gui.showItemName(pick(TEXT[VIEWS[mode]]));
  }
  // The crosshair stays from behind, where it lies on the line of the eyes; from the front it would point nowhere.
  function mark() { for (const [i, name] of VIEWS.entries()) document.body.classList.toggle(`view-${name}`, i === mode); }
  mark();

  // ---- The camera ----

  // Whether a point is inside the boxes of a solid block, or of a screen or a sign one walks through but cannot see
  // through, with a little room around them.
  function inBlock(x, y, z, e) {
    const cx = Math.round(x), cy = Math.round(y), cz = Math.round(z);
    let boxes;
    if (world.solidAt(cx, cy, cz)) { boxes = world.boxesAt(cx, cy, cz); if (!boxes) return true; }
    else if (OPAQUE.test(world.nameAt(cx, cy, cz) ?? "")) boxes = world.outlineAt(cx, cy, cz);
    if (!boxes) return false;
    const lx = x - cx, ly = y - cy, lz = z - cz;
    return boxes.some(([x0, y0, z0, x1, y1, z1]) => lx > x0 - e && lx < x1 + e && ly > y0 - e && ly < y1 + e && lz > z0 - e && lz < z1 + e);
  }
  // How far the camera may go from the eyes along a direction: eight rays from the corners of a small box around the
  // eyes, as the game does, so that the near edge of the picture never cuts into a wall. The corners keep no room of
  // their own: a teapot a finger below the eyes would pull the camera into the head. rays: 1 for a quick guess.
  function room(eye, direction, most, rays = 9) {
    let free = most;
    for (let i = 0; i < rays; i += 1) {
      const corner = i < 8 && rays > 1, ox = corner ? (i & 1 ? 1 : -1) * 0.1 : 0, oy = corner ? (i & 2 ? 1 : -1) * 0.1 : 0, oz = corner ? (i & 4 ? 1 : -1) * 0.1 : 0;
      for (let t = 0.05; t < free + 0.2; t += 0.05) {
        if (inBlock(eye.x + ox + direction.x * t, eye.y + oy + direction.y * t, eye.z + oz + direction.z * t, corner ? 0 : 0.06)) { free = Math.max(0, t - 0.2); break; }
      }
    }
    return free;
  }
  const gaze = new THREE.Vector3(), straight = new THREE.Vector3(), way = new THREE.Vector3(), want = new THREE.Vector3(), aim = new THREE.Vector3();
  const spot = new THREE.Vector3(), turned = new THREE.Quaternion(), mirror = new THREE.Euler(0, 0, 0, "YXZ");
  // A side off the straight way: turned round the upright by yaw, and raised.
  function sideOf(base, [yaw, rise], out) {
    const heading = Math.atan2(base.x, base.z) + yaw, tilt = Math.min(1.45, Math.asin(Math.max(-1, Math.min(1, base.y))) + rise);
    return out.set(Math.cos(tilt) * Math.sin(heading), Math.sin(tilt), Math.cos(tilt) * Math.cos(heading));
  }
  // The side with the most room, the nearer to the straight way the better; the one in use stays unless another is
  // clearly better, so that the camera does not hop from shoulder to shoulder. null: none is worth leaving the straight way.
  const probe = new THREE.Vector3();
  function bestSide(eye, ahead) {
    let best = null, mine = null;
    for (const side of SIDES) {
      // One ray first; the eight of the corners only for a side that could win (they find the post the middle one misses).
      const cost = 0.35 * Math.abs(side[0]) + 0.3 * side[1];
      if (side !== turn && best && room(eye, sideOf(straight, side, probe), NEAR, 1) - cost <= best.score) continue;
      const free = room(eye, sideOf(straight, side, probe), NEAR), score = free - cost;
      if (side === turn) mine = { side, free, score };
      if (!best || score > best.score) best = { side, free, score };
    }
    if (mine && mine.score > best.score - 0.4 && mine.free > 1.2) return mine.side;
    return best && best.free > Math.max(1.2, ahead + 0.5) ? best.side : null;
  }
  // Called by main.js after the player has moved and before anything is drawn: the camera to draw from, or null for the
  // eyes. The body is posed here as well, so that it is drawn where the camera sees it in the same picture.
  let placed = false, turn = null, search = 0, settle = 0;
  function place(delta) {
    placed = true;
    if (!mode || camera.fov < 66) { hide(); turn = null; document.body.classList.remove("view-side"); return null; } // a telescope is looked through
    camera.updateMatrixWorld();
    const eye = camera.position;
    camera.getWorldDirection(gaze);
    straight.copy(gaze).multiplyScalar(mode === 1 ? -1 : 1);
    const ahead = room(eye, straight, DISTANCE);
    far = ahead < far ? ahead : Math.min(ahead, far + delta * 10);
    // No room straight behind: a side with room, looked for a few times a second.
    const before = turn;
    if (ahead >= NEED) { turn = null; search = 0; } else if ((search -= delta) <= 0) { search = 0.15; turn = bestSide(eye, ahead); }
    if (turn !== before) settle = 0.35;
    if (turn) {
      sideOf(straight, turn, way);
      want.copy(eye).addScaledVector(way, room(eye, way, NEAR));
      // From the side the camera looks at the player: a little ahead of the head, so that the body is in the picture
      // (less ahead on an upright phone, whose picture is narrow).
      aim.copy(eye).addScaledVector(gaze, mode === 1 ? 0.9 * Math.min(1, camera.aspect) : 0.3);
      aim.y -= 0.35;
    } else want.copy(eye).addScaledVector(straight, far);
    // After a change of side it glides there; on the straight way it follows the eyes at once.
    const k = settle > 0 ? Math.min(1, delta * 10) : 1;
    settle -= delta;
    spot.lerp(want, k);
    // Never inside a block: whatever the glide passes, the camera stays on a free line from the eyes.
    const length = spot.distanceTo(eye);
    if (length > 0.01) {
      way.subVectors(spot, eye).divideScalar(length);
      const free = room(eye, way, length);
      if (free < length) spot.copy(eye).addScaledVector(way, free);
    }
    shot.position.copy(spot);
    if (turn) shot.lookAt(aim);
    else if (mode === 1) shot.quaternion.copy(camera.quaternion);
    else { mirror.setFromQuaternion(camera.quaternion, "YXZ"); shot.rotation.set(-mirror.x, mirror.y + Math.PI, 0, "YXZ"); }
    if (k < 1) { turned.copy(shot.quaternion); shot.quaternion.copy(prior).slerp(turned, k); }
    prior.copy(shot.quaternion);
    if (shot.fov !== camera.fov || shot.aspect !== camera.aspect) { shot.fov = camera.fov; shot.aspect = camera.aspect; shot.updateProjectionMatrix(); }
    shot.updateMatrixWorld();
    // From a side the crosshair would point at the player, not where the eyes look.
    document.body.classList.toggle("view-side", Boolean(turn));
    // Too close, the back of the head would fill the picture, the face from a little further; a spectator has no body,
    // and the one asleep is not shown in bed.
    const off = spot.distanceTo(eye);
    if (off > (mode === 1 || turn ? 1 : 0.6) && !player.noclip && !player.vehicle?.hide) pose(delta); else hide();
    return shot;
  }
  const prior = new THREE.Quaternion(); // the turn of the camera in the last picture

  // ---- Keys: F5 changes the view while one plays; on the title screen and in menus the browser may reload ----

  // Whether a key is the game's: F5 or F1 alone, while the pointer is caught and no menu or chat is open.
  const takes = (event) => (event.code === "F5" || event.code === "F1") && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey &&
    document.pointerLockElement === renderer.domElement && !gui.screen && !gui.box.open;
  let bare = false; // F1: no HUD, no hand
  window.addEventListener("keydown", (event) => {
    if (!takes(event)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.repeat) return;
    if (event.code === "F5") set(mode + 1);
    else { bare = !bare; document.body.classList.toggle("hud-off", bare); }
  }, true);

  // ---- The body ----

  let body = null;
  if (entities) {
    dress(entities, 0);
    body = entities.add("visitor", { feet: player.pos.toArray(), range: 80 });
    body.visible = false;
  }
  let strike = -1, held = null, heldIcon = null, lean = 0;
  const swing = () => { strike = 0; };
  game.on("swing", swing); game.on("used", swing); game.on("touched", swing);
  // What is in the hand, in the right hand of the body as well.
  function take(item) {
    const icon = typeof item?.icon === "function" ? item.icon() : item?.icon;
    if (icon === heldIcon || !body) return;
    heldIcon = icon;
    held?.remove();
    held = null;
    if (!icon) return;
    held = body.hold("rightArm", { item: icon.includes("/") ? icon : `item/${icon}`, at: [1, 9.6, -3.6], turn: [0.1, -Math.PI / 2, 1.95], size: 0.62 });
    const mine = held;
    held.ready?.catch(() => { mine.remove(); if (held === mine) held = null; }); // a picture that is not there
  }
  game.on("slot", take);

  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const clamp = (v, limit) => Math.max(-limit, Math.min(limit, v));
  const look = new THREE.Euler(0, 0, 0, "YXZ"), last = new THREE.Vector3();
  let bodyYaw = 0;
  // Out of sight: it turns with the eyes meanwhile, so that it does not swing round when it is seen again.
  function hide() {
    if (!body) return;
    body.visible = false;
    bodyYaw = look.setFromQuaternion(camera.quaternion, "YXZ").y;
  }
  // On the title screen and while a panel is read main.js does not ask for a camera: no body then either.
  game.onFrame(() => { if (!placed) hide(); placed = false; });
  function pose(delta) {
    if (!body) return;
    body.visible = true;
    take(game.held?.());
    const k = player.between;
    body.pos.set(player.prevPos.x + (player.pos.x - player.prevPos.x) * k, player.prevPos.y + (player.pos.y - player.prevPos.y) * k, player.prevPos.z + (player.pos.z - player.prevPos.z) * k);
    look.setFromQuaternion(camera.quaternion, "YXZ");
    const { vehicle } = player, moved = Math.hypot(body.pos.x - last.x, body.pos.z - last.z);
    last.copy(body.pos);
    // The body turns where one walks and lags behind the head when one stands, as in the game; in a seat it keeps the
    // seat's way and twists on it only when the head cannot turn further.
    if (vehicle) {
      const to = Number.isFinite(vehicle.yaw) ? vehicle.yaw : game.ride?.on ? game.ride.cart.yaw : null;
      if (to !== null) bodyYaw = to + clamp(wrap(look.y - to), 2) - clamp(wrap(look.y - to), 1.3);
      else if (Math.abs(wrap(look.y - bodyYaw)) > 1.2) bodyYaw = look.y - Math.sign(wrap(look.y - bodyYaw)) * 1.2;
    } else if (moved > 0.02 && moved < 2 && !player.gliding) {
      let to = Math.atan2(-(player.pos.x - player.prevPos.x), -(player.pos.z - player.prevPos.z));
      if (Math.abs(wrap(to - look.y)) > 1.65) to += Math.PI; // walking backwards
      bodyYaw += wrap(to - bodyYaw) * Math.min(1, delta * 10);
      if (Math.abs(wrap(look.y - bodyYaw)) > 1.3) bodyYaw = look.y - Math.sign(wrap(look.y - bodyYaw)) * 1.3;
    } else if (player.gliding) bodyYaw = look.y;
    else if (Math.abs(wrap(look.y - bodyYaw)) > 0.87) bodyYaw += wrap(look.y - bodyYaw) - Math.sign(wrap(look.y - bodyYaw)) * 0.87;
    body.yaw = bodyYaw;
    body.look.yaw = clamp(-wrap(look.y - bodyYaw), vehicle ? 1.4 : 1.3);
    body.look.pitch = clamp(-look.x, 1.4);
    // Legs: the game's swing, by the way made in a tick.
    const step = vehicle || player.flying || player.gliding ? 0 : Math.min(1, Math.hypot(player.vel.x, player.vel.z) * 4 + (player.onGround ? 0 : 0.1));
    body.walk.speed += (step - body.walk.speed) * Math.min(1, delta * 12);
    body.walk.at += body.walk.speed * delta * 20;
    body.is.sit = vehicle ? 1 : 0;
    body.is.sneak = Math.max(0, Math.min(1, (body.is.sneak ?? 0) + (player.sneaking && !vehicle && !player.flying ? 1 : -1) * delta * 14));
    body.is.hold = held ? 1 : 0;
    if (strike >= 0) { strike += delta / 0.3; if (strike >= 1) strike = -1; }
    body.is.swing = Math.max(0, strike);
    // Wings: lying along the way, tipped as far as one looks down or up.
    lean += ((player.gliding ? 1 : 0) - lean) * Math.min(1, delta * 6);
    body.is.glide = lean;
    body.tilt = Math.PI / 2 - look.x;
    if (player.gliding) body.look.pitch = 0;
  }

  game.view = {
    place, takes, cycle: () => set(mode + 1),
    get mode() { return VIEWS[mode]; }, set mode(name) { if (VIEWS.includes(name)) set(VIEWS.indexOf(name)); },
    get body() { return body; }, get bare() { return bare; }, get distance() { return mode ? far : 0; }
  };
}

// ---------- The skin ----------

// Painted pixel by pixel, nobody's skin but this island's: chestnut hair, cheeks red from the cold, an indigo haori with a
// round crest on the back, a red knitted scarf, grey trousers, boots with a rim of fur.
const COLOURS = {
  ".": null, s: "#e3b08c", S: "#cf9a76", p: "#e48f82", h: "#5b3a27", H: "#462c1d", e: "#2a2530", w: "#f6f3ee", m: "#b06a58",
  a: "#2f3e69", A: "#25304f", c: "#ece6d8", K: "#3a3d46", b: "#5a2f24", r: "#c8372d", R: "#a32b22", f: "#efe9dc",
  t: "#5c6370", T: "#4b515c", o: "#4a3324", O: "#35251a"
};
// The others on the island (src/features/multi.js) wear the same clothes in other colours, so that one can tell them apart:
// haori, scarf, hair. The first is the visitor's own while nobody else is there.
const LOOKS = [
  {}, { a: "#2f5a45", A: "#254738", r: "#e7dcc0", R: "#cbbd9b", h: "#2b2624", H: "#1f1b1a" }, { a: "#7a2b3a", A: "#60212d", r: "#9fb2c6", R: "#7f94aa", h: "#3a2a22", H: "#2c1f19" },
  { a: "#b5802f", A: "#946724", r: "#2c7a78", R: "#215f5d", h: "#2b2624", H: "#1f1b1a" }, { a: "#4a4e58", A: "#383b44", r: "#e07b2a", R: "#ba621d", h: "#7d4426", H: "#63351d" },
  { a: "#6a4a86", A: "#543a6b", r: "#f2ecdf", R: "#d6cdb9", h: "#b08a55", H: "#967244" }
];
/** The skin of the n-th look, painted when it is first asked for. */
export function dress(entities, n) {
  const i = n % LOOKS.length, name = i ? `visitor ${i}` : "visitor";
  try { if (!entities.places[name]) entities.paint(name, 64, 64, (context) => drawSkin(context, { ...COLOURS, ...LOOKS[i] })); } catch { return "visitor"; } // no room left in the picture of the skins
  return name;
}
function drawSkin(context, colours) {
  let seed = 11;
  const noise = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const draw = (x, y, rows, grain = 0.06) => rows.forEach((row, dy) => [...row].forEach((letter, dx) => {
    const colour = colours[letter];
    if (!colour) return;
    const k = 1 + (noise() - 0.5) * 2 * grain, [r, g, b] = [1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(colour.slice(i, i + 2), 16) * k))));
    context.fillStyle = `rgb(${r},${g},${b})`;
    context.fillRect(x + dx, y + dy, 1, 1);
  }));
  const fill = (letter, w, h) => Array.from({ length: h }, () => letter.repeat(w));

  // Head: top, chin, then right, face, left, back.
  draw(8, 0, fill("h", 8, 8)); draw(16, 0, fill("S", 8, 8));
  draw(0, 8, ["hhhhhhhh", "hhhhhhhh", "hhhhhhhh", "hhhhhhhs", "hhhhhsss", "hhhSSsss", "hhhSssss", "hhSsssss"]);
  draw(8, 8, ["hhhhhhhh", "hhhhhhhh", "hhshhshh", "hssssssh", "hweSSewh", "spsSSsps", "sssmmsss", "SssssssS"], 0.04);
  draw(16, 8, ["hhhhhhhh", "hhhhhhhh", "hhhhhhhh", "shhhhhhh", "ssshhhhh", "sssSShhh", "ssssShhh", "sssssShh"]);
  draw(24, 8, [...fill("h", 8, 6), "HhhhhhhH", "HHhhhhHH"]);

  // Body: the scarf over the shoulders, the haori open over a dark kimono, its tie, the scarf's end, the crest behind.
  draw(20, 16, ["aarrrraa", "arrrrrra", "arrrrrra", "aarrrraa"]); draw(28, 16, fill("a", 8, 4));
  draw(20, 20, ["rrrrrrrr", "RrrRrrrR", "aacKKrra", "aacKKrRa", "aacwwrra", "aacKKRra", "aAcKKrra", "aacKKffa", "aacbbcaa", "aacKKcaa", "AacKKcaA", "AAAKKAAA"]);
  draw(32, 20, ["rrrrrrrr", "rRrrRrrr", "aaaaaaaa", "aaaccaaa", "aacaacaa", "aacaacaa", "aaaccaaa", "aaaaaaaa", "AaaaaaaA", "aaaaaaaa", "aAaaaaAa", "AAAAAAAA"]);
  for (const x of [16, 28]) draw(x, 20, ["rrrr", "RrrR", ...fill("a", 4, 8), "AaaA", "AAAA"]);
  // The haori's wide sleeves over the arms, a white cuff of the kimono, the hands.
  for (const [x, y] of [[40, 16], [32, 48]]) {
    draw(x + 4, y, fill("a", 4, 4)); draw(x + 8, y, fill("s", 4, 4));
    draw(x, y + 4, Array.from({ length: 12 }, (_, i) => (i < 8 ? (i === 6 ? "A" : "a") : i === 8 ? "A" : i === 9 ? "c" : i === 10 ? "s" : "S").repeat(16)));
  }
  for (const [x, y] of [[40, 32], [48, 48]]) draw(x, y + 4, Array.from({ length: 9 }, (_, i) => (i === 8 ? "A" : "a").repeat(16)));
  // Trousers, boots, and the fur at the top of the boots on the outer layer.
  for (const [x, y] of [[0, 16], [16, 48]]) {
    draw(x + 4, y, fill("t", 4, 4)); draw(x + 8, y, fill("O", 4, 4));
    draw(x, y + 4, Array.from({ length: 12 }, (_, i) => (i < 8 ? (i % 4 === 3 ? "T" : "t") : i === 8 ? "f" : i === 11 ? "O" : "o").repeat(16)));
  }
  for (const [x, y] of [[0, 32], [0, 48]]) draw(x, y + 12, ["ffffffffffffffff"]);
}
