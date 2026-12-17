// The sounds of the visitor's own body, as the game makes them: a step for every 1.67 blocks,
// landing, climbing, swimming and splashing.
const STEP = 1 / 0.6;
// Thin things on the ground: some are heard instead of the block below them, some together with it.
const INSTEAD = /^(powder_snow|sculk_vein|glow_lichen|lily_pad|small_amethyst_bud|pink_petals|wildflowers|leaf_litter)$/;
const TOGETHER = /^(snow|\w*carpet|nether_sprouts|(crimson|warped)_roots)$/;

export function footsteps(game) {
  const { player, world, audio } = game;
  const { pos, vel } = player;
  const before = { x: pos.x, y: pos.y, z: pos.z };
  let walked = 0, ticks = 0;
  const nameAt = (dx, dy, dz) => world.nameAt(Math.round(pos.x + dx), Math.round(pos.y + dy), Math.round(pos.z + dz));
  // The block under the feet; on an edge the one that still carries them.
  const ground = () => [[0, 0], [0.3, 0.3], [-0.3, 0.3], [0.3, -0.3], [-0.3, -0.3]].map(([x, z]) => nameAt(x, -0.2, z)).find(Boolean) ?? nameAt(0, -0.7, 0);

  function step() {
    const below = ground();
    let on = nameAt(0, 0.1, 0) ?? "";
    if (/slab|stairs/.test(on)) on = nameAt(0, 0.7, 0) ?? on; // the snow on a slab belongs to the cell above it
    if (INSTEAD.test(on)) { audio.blockSound(on, "step"); return; }
    if (TOGETHER.test(on)) audio.blockSound(on, "step");
    if (!below) return;
    // What lies under a carpet or under snow is a third as loud and lower.
    audio.blockSound(below, "step", undefined, TOGETHER.test(on) ? { volume: 1 / 3, pitch: 0.8 } : undefined);
    // Amethyst answers to steps.
    if (/amethyst/.test(below)) audio.play("amethyst_block_chime", { volume: 0.5 + Math.random() * 0.5, pitch: 0.5 + Math.random() * 1.2 });
  }
  const swimming = () => Math.min(1, Math.sqrt(vel.x ** 2 * 0.2 + vel.y ** 2 + vel.z ** 2 * 0.2) * 0.35);

  game.onTick(() => {
    const dx = pos.x - before.x, dy = pos.y - before.y, dz = pos.z - before.z;
    Object.assign(before, { x: pos.x, y: pos.y, z: pos.z });
    // Have the sounds of what is around ready before the visitor gets there.
    if ((ticks += 1) % 10 === 0) {
      for (let x = -6; x <= 6; x += 3) for (let z = -6; z <= 6; z += 3) for (const y of [0.1, -0.2]) { const name = nameAt(x, y, z); if (name) audio.prepareBlock(name); }
    }
    const moved = Math.hypot(dx, dy, dz);
    if (player.vehicle || player.flying || player.gliding || moved > 2) { walked = 0; return; } // riding, in the air or teleported
    walked += player.climbing || player.inWater ? moved : Math.hypot(dx, dz);
    if (walked < STEP) return;
    if (player.inWater) audio.play("swim", { volume: swimming() });
    else if (player.climbing) audio.blockSound(nameAt(0, 0.1, 0) ?? "ladder", "step");
    else if (player.onGround) { if (!player.sneaking) step(); }
    else return; // in the air: heard at the moment of landing
    walked %= STEP;
  });

  game.on("landed", (height, block) => {
    if (height <= 3) return; // a hop makes no more noise than a step
    audio.play(height > 7 ? "player_big_fall" : "player_small_fall");
    audio.blockSound(block || ground() || "stone", "fall");
    if (!/slime|honey|hay|powder_snow|bed$/.test(block ?? "")) audio.play("hurt");
  });
  game.on("splash", (speed) => {
    const volume = Math.min(1, speed * 0.4);
    audio.play(volume < 0.4 ? "splash" : "player_splash_high_speed", { volume: Math.max(0.12, volume) });
  });
}
