// Footsteps: one for every two blocks walked, in the sound of the ground.
export function footsteps(game) {
  const { player, world, audio } = game;
  const last = { x: 0, z: 0, distance: 0 };
  // The block under the feet, as the game picks it: a carpet or snow layer counts before the block below.
  const ground = () => {
    const { x, y, z } = player.pos;
    const at = (dy) => world.nameAt(Math.round(x), Math.round(y + dy), Math.round(z));
    const here = at(0.1);
    return (/snow|carpet/.test(here ?? "") ? here : null) ?? at(-0.2) ?? at(-0.7) ?? "";
  };
  game.onTick(() => {
    const moved = Math.hypot(player.pos.x - last.x, player.pos.z - last.z);
    last.x = player.pos.x; last.z = player.pos.z;
    if (!player.onGround || player.vehicle || moved > 2) return; // in the air, riding, or teleported
    last.distance += moved;
    if (last.distance < 2) return;
    last.distance = 0;
    audio.blockSound(ground(), "step");
  });
  game.on("landed", () => audio.blockSound(ground(), "fall"));
}
