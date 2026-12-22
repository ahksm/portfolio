// Hearts, as in survival: lava and fire hurt, a burning visitor burns on for a while after, water puts it out, and at
// nothing left the death screen of the game takes them back to the last safe place they stood on.
//
// The game's numbers: 20 points of health (ten hearts); lava 4 every half second and sets on fire, a fire block 1 every
// half second, burning 1 a second for 8 seconds, a magma block 1 every half second unless one sneaks. Whoever is not
// hurt for a while gets a point back every 2 seconds (the hunger bar here is always full).
// Nothing hurts in creative or spectator mode, in flight, in a minecart or on a seat, while one builds by hand on the
// plot, or while a mini-game is on: the games keep their own rules (src/games.js).
//   game.health.hp, game.health.burning (ticks), game.health.hurt(points, cause), game.health.heal()
const MOST = 20;
const BURN = 160; // ticks on fire after leaving lava or a fire
const LAVA = /^lava$/, FIRE = /^(fire|soul_fire)$/, HOT = /^magma_block$/;
const NEAR = /^(lava|fire|soul_fire|magma_block)$/;
const CALM = window.matchMedia("(prefers-reduced-motion: reduce)"); // the hearts do not shake then

export function health(game) {
  const { player, world, audio, camera } = game;
  const hud = document.querySelector("#hud"), row = document.querySelector("#hearts");
  if (!hud || !row) return;
  const flash = Object.assign(document.createElement("div"), { className: "hurt-flash" });
  const flames = Object.assign(document.createElement("div"), { className: "burning" });
  flames.append(document.createElement("i"), document.createElement("i"));
  hud.prepend(flash, flames);

  let hp = MOST, burning = 0, still = 0, quiet = 0, blink = 0, ticks = 0, safe = null, crackle = null, lastTick = 0, wasLava = false;
  const hearts = () => [...row.children];

  function draw() {
    hearts().forEach((heart, i) => {
      const left = hp - i * 2;
      heart.classList.toggle("half", left === 1);
      heart.classList.toggle("empty", left <= 0);
      heart.style.translate = hp <= 4 && hp > 0 && !CALM.matches ? `0 ${Math.round(Math.random() * 2 - 1) * 2}px` : ""; // they shake when it is nearly over
    });
    row.classList.toggle("blink", blink > 0 && Math.floor(blink / 3) % 2 === 0);
  }

  function hurt(points, cause) {
    if (still > 0 || hp <= 0) return false;
    hp = Math.max(0, hp - points);
    still = 10; quiet = 0; blink = 12;
    audio.play("hurt");
    flash.classList.remove("on");
    void flash.offsetWidth; // starts the fade again
    flash.classList.add("on");
    draw();
    if (hp <= 0) die(cause);
    return true;
  }

  function die(cause) {
    stopBurning(false);
    game.die(`death.attack.${cause}`, safe);
  }

  function ignite() {
    burning = Math.max(burning, BURN);
    if (!crackle || crackle.stopped) crackle = audio.play("block.fire.ambient", { loop: true, volume: 0.7 });
  }
  function stopBurning(hiss) {
    if (burning > 0 && hiss) audio.play("block.fire.extinguish", { volume: 0.6 });
    burning = 0;
    crackle?.stop(0.3);
    crackle = null;
    flames.classList.remove("on");
  }
  function heal() { hp = MOST; stopBurning(false); still = 0; blink = 0; wasLava = false; draw(); }

  const immune = () => /^(creative|spectator)$/.test(game.powers?.mode ?? "") || player.flying || player.noclip || player.vehicle || game.ride?.on || Boolean(game.games?.running) || Boolean(game.creative?.active);
  const nameAt = (x, y, z) => world.nameAt(Math.round(x), Math.round(y), Math.round(z)) ?? ""; // the world wants whole blocks
  // Whether the visitor's box touches a block of that kind, at the feet or the body. A hair inside the box: pressed against
  // the side of a block, its edge lies on the border of the next column, which Math.round counts as that column.
  const touches = (test, { x, y, z }) => [0.1, 0.9, 1.6].some((up) => [[0, 0], [0.29, 0.29], [-0.29, 0.29], [0.29, -0.29], [-0.29, -0.29]].some(([a, b]) => test.test(nameAt(x + a, y + up, z + b))));
  // Somewhere to come back to: on the ground, nothing hot within two blocks.
  function remember() {
    const { pos } = player, [x, y, z] = [Math.round(pos.x), Math.round(pos.y), Math.round(pos.z)];
    for (let a = -2; a <= 2; a += 1) for (let b = -1; b <= 2; b += 1) for (let c = -2; c <= 2; c += 1) if (NEAR.test(nameAt(x + a, y + b, z + c))) return;
    safe = { feet: [pos.x, pos.y, pos.z], yaw: 180 - (player.yaw * 180) / Math.PI }; // the yaw of the game, as face() in main.js takes it
  }

  game.onTick(() => {
    ticks += 1;
    lastTick = performance.now();
    if (still > 0) still -= 1;
    if (blink > 0) blink -= 1;
    const { pos } = player;
    if (player.inWater && burning > 0) stopBurning(true);
    if (immune()) {
      if (burning > 0) stopBurning(false);
      draw();
      return;
    }
    const lava = touches(LAVA, pos), fire = !lava && touches(FIRE, pos); // not player.inLava: a warp leaves the last step's answer
    // Not under water: the lift of bubbles down the tower lands on its magma (work/map/40-tower.mjs).
    const floor = player.onGround && !player.sneaking && !player.inWater && HOT.test(nameAt(pos.x, pos.y - 0.2, pos.z));
    if (lava && !wasLava) audio.play("block.lava.pop", { at: [pos.x, pos.y, pos.z] });
    wasLava = lava;
    if (lava) {
      if (!player.inWater) ignite();
      hurt(4, "lava");
    } else if (fire) {
      if (!player.inWater) ignite();
      hurt(1, "inFire");
    } else if (floor) hurt(1, "hotFloor");
    if (burning > 0) {
      burning -= 1;
      if (burning % 20 === 0) hurt(1, "onFire");
      if (burning <= 0) stopBurning(false);
    }
    flames.classList.toggle("on", burning > 0 && game.sight === camera); // from behind (F5) the fire would be on the body
    if (burning > 0 && game.sight !== camera && ticks % 3 === 0) game.particles?.burst("flame", [pos.x, pos.y + 0.9, pos.z], { count: 2, spread: [0.3, 0.6, 0.3] });
    if (!lava && !fire && !floor && burning <= 0) {
      quiet += 1;
      if (hp < MOST && quiet > 60 && quiet % 40 === 0) hp += 1;
      if (ticks % 20 === 0 && player.onGround && !player.inWater) remember();
    }
    draw();
  });
  // The crackling stops with the world: in the menus, behind the death screen.
  game.onFrame(() => { if (crackle && performance.now() - lastTick > 250) { crackle.stop(0.2); crackle = null; } else if (!crackle && burning > 0 && performance.now() - lastTick < 100) crackle = audio.play("block.fire.ambient", { loop: true, volume: 0.7 }); });
  game.on("respawned", heal);
  game.on("gamemode", () => { if (immune()) stopBurning(false); });
  draw();

  game.health = { get hp() { return hp; }, get burning() { return burning; }, get safe() { return safe; }, hurt, heal, ignite };
}
