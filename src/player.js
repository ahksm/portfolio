// The player's body: the game's own movement at 20 ticks per second. Walking, sneaking,
// creative flight, swimming, bubble columns, ladders, ice and slime, elytra, and sitting
// in a vehicle. Positions are the feet, as in the game.
import * as THREE from "three";

export const EYE_HEIGHT = 1.62;
const HALF = 0.3, HEIGHT = 1.8;
const TICK = 1 / 20, MAX_TICKS_PER_FRAME = 5;
const VOID_Y = -22;
const FULL_CUBE = [[-0.5, -0.5, -0.5, 0.5, 0.5, 0.5]];
const SLIPPERY = { ice: 0.98, packed_ice: 0.98, frosted_ice: 0.98, blue_ice: 0.989, slime_block: 0.8 };
const CLIMBABLE = /^(ladder|vine|scaffolding|twisting_vines|weeping_vines)(_plant)?$/;
const WATER = /^(water|bubble_column_(up|down)|seagrass|kelp)$/;
const BESIDE = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const LAVA = /^lava$/;

/**
 * keys: Set of held key codes. touch: what the fingers do (touch.js).
 * world: { nameAt(x, y, z), solidAt(x, y, z), boxesAt(x, y, z) | undefined }, in block coordinates.
 * on: { active(), tick(), jumped(), fell(), flying(on), gliding(on), landed(blocks fallen, block name), splash(), dismounted(vehicle) }.
 */
export function createPlayer({ camera, keys, touch, world, on }) {
  const player = {
    pos: new THREE.Vector3(), prevPos: new THREE.Vector3(), vel: new THREE.Vector3(),
    onGround: false, flying: false, gliding: false, inWater: false, inLava: false, climbing: false,
    hasElytra: false, sneaking: false, sprinting: false,
    vehicle: null, // { seat: Vector3 (where the feet are), prevSeat, tick(input) }
    sprintLatch: false, touchActive: false, yaw: 0, pitch: 0, between: 1,
    canFly: true, noclip: false, // the game modes, src/features/powers.js
    autoJump: true, air: 1, // mini-games: no jumps but one's own, and how well one steers in the air
    airJump: null, // a mini-game's second jump: called for a press of jump in the air, true if it took it
    effects: { speed: 0, jump: 0, slowFalling: false }, // levels as in the game, 0 = none
    tick, update, place, setFlying, tapJump, mount, dismount, boost, stuck: () => stuck(), wantJump: false
  };
  let lastJumpTap = 0, time = 0, hitWall = false, fallFrom = null, glided = 0;
  const look = new THREE.Vector3(), lerped = new THREE.Vector3();

  // Puts the feet at a place, standing still.
  function place(x, y, z) {
    if (player.vehicle) dismount();
    player.pos.set(x, y, z);
    player.prevPos.copy(player.pos);
    player.vel.set(0, 0, 0);
    player.onGround = false;
    player.inLava = false; // until the next step finds out
    player.wantJump = false;
    fallFrom = null;
    if (player.gliding) setGliding(false);
    setFlying(false);
    time = 0;
    camera.position.set(x, y + EYE_HEIGHT, z);
  }

  function update(delta) {
    if (!on.active()) return;
    // A finger turns player.yaw, a mouse turns the camera: the other one follows, or everybody who asks where the player looks
    // (the others on the island, the allay, the villagers) would hear where they looked after the last teleport.
    if (player.touchActive) camera.rotation.set(player.pitch, player.yaw, 0, "YXZ");
    else { player.yaw = camera.rotation.y; player.pitch = camera.rotation.x; } // its order is YXZ, see main.js
    time += delta;
    for (let i = 0; time >= TICK && i < MAX_TICKS_PER_FRAME; i += 1) { on.tick?.(); tick(); time -= TICK; }
    if (time > TICK) time = 0; // the tab was asleep
    // Between two ticks the camera glides, as in the game.
    player.between = Math.min(1, time / TICK); // how far this picture is from the last tick to the next
    lerped.lerpVectors(player.prevPos, player.pos, player.between);
    camera.position.set(lerped.x, lerped.y + EYE_HEIGHT - (player.sneaking && !player.flying ? 0.12 : 0), lerped.z);
    if (player.pos.y < VOID_Y) on.fell();
  }

  function input() {
    let forward = Number(keys.has("KeyW")) - Number(keys.has("KeyS")), strafe = Number(keys.has("KeyD")) - Number(keys.has("KeyA"));
    if (player.touchActive) { forward += touch.y; strafe += touch.x; }
    const jump = keys.has("Space") || touch.jump;
    const sneak = touch.sneak || keys.has("ShiftLeft") || keys.has("ShiftRight");
    const sprint = forward > 0 && !sneak && (player.sprintLatch || touch.sprint || keys.has("KeyR") || keys.has("ControlLeft") || keys.has("ControlRight"));
    // Forward is a quarter turn from the camera's right: that holds even when one looks straight down.
    look.set(1, 0, 0).applyQuaternion(camera.quaternion);
    const flat = Math.hypot(look.x, look.z) || 1, fx = look.z / flat, fz = -look.x / flat;
    let x = fx * forward - fz * strafe, z = fz * forward + fx * strafe;
    const length = Math.hypot(x, z);
    if (length > 1e-5) { x /= length; z /= length; }
    return { forward, strafe, jump, sneak, sprint, x, z, moving: length > 1e-5, down: sneak || touch.down };
  }

  const nameAt = (x, y, z) => world.nameAt(Math.round(x), Math.round(y), Math.round(z)) ?? "";

  // The block that carries the feet: of all those under them the one whose middle is nearest, as in the game.
  function support({ x, y, z }) {
    let found = "", nearest = Infinity;
    const h = Math.round(y - 0.51), wide = HALF * 0.99;
    for (let cx = Math.round(x - wide); cx <= Math.round(x + wide); cx += 1) for (let cz = Math.round(z - wide); cz <= Math.round(z + wide); cz += 1) {
      const far = (cx - x) ** 2 + (cz - z) ** 2;
      if (far < nearest && world.solidAt(cx, h, cz)) { nearest = far; found = world.nameAt(cx, h, cz); }
    }
    return found;
  }

  function tick() {
    const { pos, vel } = player;
    player.prevPos.copy(pos);
    const go = input();
    player.sneaking = go.sneak; player.sprinting = go.sprint;

    if (player.vehicle) {
      if (go.sneak && !player.vehicle.locked) { dismount(); return; }
      player.vehicle.tick(go);
      if (player.vehicle) pos.copy(player.vehicle.seat);
      vel.set(0, 0, 0);
      return;
    }
    if (player.flying) {
      const speed = go.sprint ? 1.1 : 0.55;
      vel.set(vel.x * 0.75 + go.x * speed * 0.25, vel.y * 0.6 + (Number(go.jump) - Number(go.down)) * 0.38 * 0.4, vel.z * 0.75 + go.z * speed * 0.25);
      player.wantJump = player.onGround = false;
      fallFrom = null;
      player.border?.(pos, vel);
      if (player.noclip) { pos.add(vel); return; } // a spectator goes through walls
      if (sweep("y", vel.y)) { if (vel.y < 0) setFlying(false); vel.y = 0; }
      for (const axis of ["x", "z"]) if (sweep(axis, vel[axis])) vel[axis] = 0;
      return;
    }

    const body = nameAt(pos.x, pos.y + 0.4, pos.z), head = nameAt(pos.x, pos.y + 1.4, pos.z);
    const wet = WATER.test(body) || WATER.test(nameAt(pos.x, pos.y + 0.1, pos.z));
    if (wet && !player.inWater && vel.y < -0.3) on.splash?.(Math.abs(vel.y));
    player.inWater = wet;
    const lava = !wet && (LAVA.test(body) || LAVA.test(nameAt(pos.x, pos.y + 0.1, pos.z)));
    player.inLava = lava;
    player.climbing = !wet && CLIMBABLE.test(nameAt(pos.x, pos.y + 0.1, pos.z));
    if (wet || lava || player.climbing || player.gliding || player.onGround) fallFrom = null; else fallFrom = Math.max(fallFrom ?? pos.y, pos.y);

    if (player.gliding) { glide(); return; }
    if (wet) { swim(go, body, head); return; }
    if (lava) { wade(go); return; }

    const ground = player.onGround;
    const under = ground ? support(pos) : "";
    const slip = ground ? SLIPPERY[under] ?? 0.6 : 1;
    const friction = 0.91 * slip;
    const pace = (go.sneak ? 0.3 : go.sprint ? 1.3 : 1) * (1 + 0.2 * player.effects.speed);
    const accel = ground ? 0.1 * pace * (0.21600002 / (slip * slip * slip)) : 0.02 * (go.sprint ? 1.3 : go.sneak ? 0.3 : 1) * player.air;

    // Keeps jumping while the key is held, as the game does.
    if ((player.wantJump || go.jump) && ground) {
      vel.y = 0.42 + 0.1 * player.effects.jump;
      on.jumped?.();
      if (go.sprint && go.moving) { vel.x += go.x * 0.2; vel.z += go.z * 0.2; }
    }
    player.wantJump = false;
    vel.x += go.x * accel;
    vel.z += go.z * accel;
    if (player.climbing) {
      vel.x = Math.max(-0.15, Math.min(0.15, vel.x)); vel.z = Math.max(-0.15, Math.min(0.15, vel.z));
      vel.y = Math.max(vel.y, go.sneak ? 0 : -0.15);
    }
    travel(go, ground);
    if (player.climbing && (hitWall || go.jump)) {
      vel.y = 0.2;
      // Drawn to the middle of the ladder, across the way one climbs: a hand's breadth beside it the head meets the edge of
      // the hole in the floor above.
      const along = Math.abs(go.x) > Math.abs(go.z) ? "x" : "z";
      for (const axis of ["x", "z"]) if (!go.moving || (hitWall && axis !== along)) vel[axis] += (Math.round(pos[axis]) - pos[axis]) * 0.12;
    }

    vel.y = (vel.y - (player.effects.slowFalling && vel.y <= 0 ? 0.01 : 0.08)) * 0.98;
    vel.x *= friction; vel.z *= friction;
    if (Math.abs(vel.x) < 1e-4) vel.x = 0;
    if (Math.abs(vel.z) < 1e-4) vel.z = 0;

    // Fingers have enough to do: single blocks are jumped by themselves, as in Pocket Edition.
    if (player.touchActive && player.autoJump && player.onGround && go.moving && !go.sneak && ledgeAhead(go.x, go.z)) player.wantJump = true;
  }

  // Moves by the velocity, one axis after the other, with a step-up of 0.6 blocks.
  function travel(go, wasOnGround) {
    const { pos, vel } = player;
    const falling = vel.y;
    player.onGround = false;
    if (sweep("y", vel.y)) {
      if (vel.y < 0) {
        player.onGround = true;
        const under = support(pos);
        const height = fallFrom === null ? 0 : fallFrom - pos.y;
        if (height > 0.9) on.landed?.(height, under);
        if (under === "slime_block" && falling < -0.2 && !go.sneak) { vel.y = -falling * 0.95; player.onGround = false; hitWall = false; walk(go, wasOnGround); vel.y += 0.08; return; }
      }
      vel.y = 0;
    }
    walk(go, wasOnGround);
  }
  function walk(go, wasOnGround) {
    const { pos, vel } = player;
    hitWall = false;
    for (const axis of ["x", "z"]) {
      const before = pos[axis];
      if (sweep(axis, vel[axis]) && !stepUp(axis, vel[axis])) { vel[axis] = 0; hitWall = true; }
      // Sneaking keeps you from walking off the edge of a block.
      if (go.sneak && wasOnGround && !overlaps(pos.x, pos.y - 0.2, pos.z, 0.18)) { pos[axis] = before; vel[axis] = 0; }
    }
  }

  // Lava is thick, with the game's numbers: half the pull of water, slow to sink, slow to rise with the jump key held.
  // Out over the edge as in the game (0.3 up while one pushes against it and there is room above), but without its
  // condition that the head be out of the lava first: walking back is enough, nobody has to know to jump
  // (src/features/health.js burns them meanwhile).
  function wade(go) {
    const { vel } = player;
    player.wantJump = false;
    if (go.jump) vel.y += 0.04;
    if (go.sneak) vel.y -= 0.04;
    vel.x += go.x * 0.02; vel.z += go.z * 0.02;
    const before = vel.y;
    travel(go, false);
    vel.x *= 0.5; vel.y *= 0.5; vel.z *= 0.5;
    vel.y -= go.jump ? 0.005 : 0.02;
    if (hitWall && before > -0.5 && !overlaps(player.pos.x, player.pos.y + 0.6, player.pos.z, HEIGHT)) vel.y = 0.3;
  }

  function swim(go, body, head) {
    const { vel } = player;
    player.wantJump = false;
    if (go.jump) vel.y += 0.04;
    if (go.sneak) vel.y -= 0.04;
    vel.x += go.x * (go.sprint ? 0.045 : 0.02); vel.z += go.z * (go.sprint ? 0.045 : 0.02);
    if (body === "bubble_column_up") vel.y = WATER.test(head) ? Math.min(0.7, vel.y + 0.06) : Math.min(1.8, vel.y + 0.1);
    else if (body === "bubble_column_down") vel.y = Math.max(-0.3, vel.y - 0.03);
    const before = vel.y, { pos } = player, height = pos.y;
    // A fall takes whoever is in it down with it: nobody swims up there.
    const fall = world.propsAt?.(Math.round(pos.x), Math.round(pos.y), Math.round(pos.z))?.level === "8";
    if (fall) vel.y = Math.min(vel.y, -0.1);
    travel(go, false);
    // The bubbles draw whoever floats in them, or bumps against the rim of the tube above, to the middle of the column; where
    // a wide mouth narrows (the grotto by the lake), over to the column beside it that goes on up.
    if (body === "bubble_column_up") {
      const rises = ([a, b]) => nameAt(pos.x + a, pos.y + 2, pos.z + b) === body, over = rises([0, 0]) ? null : BESIDE.find(rises);
      if (over || !go.moving || (before > 0.03 && pos.y - height < 0.01)) {
        const [a, b] = over ?? [0, 0];
        vel.x += (Math.round(pos.x) + a - pos.x) * 0.12; vel.z += (Math.round(pos.z) + b - pos.z) * 0.12;
      }
    }
    vel.x *= 0.8; vel.y *= 0.8; vel.z *= 0.8;
    vel.y -= 0.02;
    // Out of the water onto the shore.
    if (hitWall && !fall && before > -0.5 && !overlaps(player.pos.x + go.x * 0.2, player.pos.y + 0.7, player.pos.z + go.z * 0.2, HEIGHT)) vel.y = 0.3;
  }

  // Elytra, the formula of the game.
  function glide() {
    const { vel } = player;
    glided += 1;
    camera.getWorldDirection(look);
    const flat = Math.hypot(look.x, look.z), speed = Math.hypot(vel.x, vel.z), sin = look.y, cos = flat;
    const lift = cos * cos;
    vel.y += 0.08 * (-1 + lift * 0.75);
    if (vel.y < 0 && flat > 0) { const d = vel.y * -0.1 * lift; vel.x += look.x * d / flat; vel.y += d; vel.z += look.z * d / flat; }
    if (sin > 0 && flat > 0) { const d = speed * sin * 0.04; vel.x -= look.x * d / flat; vel.y += d * 3.2; vel.z -= look.z * d / flat; }
    if (flat > 0) { vel.x += (look.x / flat * speed - vel.x) * 0.1; vel.z += (look.z / flat * speed - vel.z) * 0.1; }
    vel.x *= 0.99; vel.y *= 0.98; vel.z *= 0.99;
    let stop = false;
    for (const axis of ["y", "x", "z"]) if (sweep(axis, vel[axis])) { if (axis === "y" && vel.y < 0) { player.onGround = true; stop = true; } vel[axis] = 0; }
    if (stop || WATER.test(nameAt(player.pos.x, player.pos.y + 0.4, player.pos.z))) setGliding(false);
  }
  // A firework rocket while gliding; call it once per tick for as long as it burns.
  function boost() {
    camera.getWorldDirection(look);
    for (const axis of ["x", "y", "z"]) player.vel[axis] += look[axis] * 0.1 + (look[axis] * 1.5 - player.vel[axis]) * 0.5;
  }
  function setGliding(gliding) {
    if (player.gliding === gliding) return;
    player.gliding = gliding;
    glided = 0;
    on.gliding?.(gliding);
  }

  // Jump in the air opens the elytra; otherwise two quick presses switch flying on and off.
  function tapJump() {
    if (player.vehicle) return;
    const airborne = !player.onGround && !player.flying && !player.inWater && !player.climbing;
    if (player.gliding) { if (player.touchActive && glided > 12) setGliding(false); return; } // fingers can fold the wings, as in Pocket Edition; otherwise the ground does
    if (airborne && player.airJump?.()) return;
    if (airborne && player.hasElytra && player.vel.y < 0.1) { setGliding(true); lastJumpTap = 0; return; }
    if (!player.canFly) return;
    const now = performance.now();
    if (now - lastJumpTap < 300) { setFlying(!player.flying); player.vel.y = 0; lastJumpTap = 0; } else lastJumpTap = now;
  }
  function setFlying(flying) {
    if (player.noclip) flying = true;
    if (flying && player.gliding) setGliding(false);
    if (player.flying === flying) return;
    player.flying = flying;
    on.flying?.(flying);
  }

  function mount(vehicle) {
    setFlying(false); setGliding(false);
    player.vehicle = vehicle;
    player.pos.copy(vehicle.seat); player.prevPos.copy(player.pos);
    player.vel.set(0, 0, 0);
  }
  function dismount() {
    const { vehicle } = player;
    if (!vehicle) return;
    player.vehicle = null;
    const exit = vehicle.exit?.() ?? vehicle.seat;
    player.pos.copy(exit); player.prevPos.copy(exit);
    player.onGround = false;
    fallFrom = null;
    on.dismounted?.(vehicle);
  }

  // ---- Collision ----
  // Blocks are unit cubes centred on whole numbers; partial blocks bring their own boxes,
  // and fences reach into the cell above.
  function hits(minX, minY, minZ, maxX, maxY, maxZ) {
    for (let x = Math.round(minX); x <= Math.round(maxX); x += 1) {
      for (let y = Math.round(minY) - 1; y <= Math.round(maxY); y += 1) {
        for (let z = Math.round(minZ); z <= Math.round(maxZ); z += 1) {
          if (!world.solidAt(x, y, z)) continue;
          for (const [x0, y0, z0, x1, y1, z1] of world.boxesAt(x, y, z) ?? FULL_CUBE) {
            if (minX < x + x1 && maxX > x + x0 && minY < y + y1 && maxY > y + y0 && minZ < z + z1 && maxZ > z + z0) return true;
          }
        }
      }
    }
    return false;
  }
  const overlaps = (x, y, z, height = HEIGHT) => hits(x - HALF, y, z - HALF, x + HALF, y + height, z + HALF);
  const stuck = () => overlaps(player.pos.x, player.pos.y, player.pos.z);

  // Moves along one axis in small steps and stops just before a block. Returns true if blocked.
  function sweep(axis, amount) {
    if (!amount) return false;
    const { pos } = player, sign = Math.sign(amount);
    for (let left = Math.abs(amount); left > 1e-4;) {
      const move = Math.min(0.1, left) * sign;
      pos[axis] += move;
      if (stuck()) {
        pos[axis] -= move;
        // Close the remaining gap, or the player hovers up to a tenth of a block away.
        for (let part = move / 2; Math.abs(part) > 5e-4; part /= 2) { pos[axis] += part; if (stuck()) pos[axis] -= part; }
        return true;
      }
      left -= Math.abs(move);
    }
    return false;
  }
  // Walks up ledges of up to 0.6 blocks, then settles on them.
  function stepUp(axis, amount) {
    if (!player.onGround) return false;
    const { pos } = player, y = pos.y, from = pos[axis];
    pos.y += 0.6;
    if (stuck() || sweep(axis, amount)) { pos.y = y; pos[axis] = from; return false; }
    sweep("y", y - pos.y);
    return true;
  }
  function ledgeAhead(dx, dz) {
    const x = player.pos.x + dx * 0.4, z = player.pos.z + dz * 0.4, { y } = player.pos;
    return overlaps(x, y + 0.62, z) && !overlaps(x, y + 1.05, z);
  }

  return player;
}
