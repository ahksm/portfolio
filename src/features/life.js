// Brings in the creatures (entities.js) and the particles (particles.js), and keeps them moving.
// Comes before every feature that uses game.entities or game.particles.
import { createEntities } from "../entities.js";
import { createParticles } from "../particles.js";
import { createMobs } from "../mobs.js";
import { setKeyframes } from "../poses.js";

export async function life(game) {
  const { scene, camera, world, textures: texturesBase } = game;
  // A line in the chat from somebody on the island.
  game.say = (name, text) => { if (text) game.gui.chat(`<${name}> ${text}`); };
  try {
    game.entities = await createEntities({ scene, camera, world, texturesBase });
  } catch (error) { // an empty island is better than none
    console.warn("creatures:", error);
    game.particles = { burst() {}, firework() {}, spawn: () => null, update() {}, count: () => 0 };
    return;
  }
  setKeyframes(game.entities.animations);
  game.particles = createParticles({ scene, camera, world, entities: game.entities });
  game.mobs = createMobs(game);
  game.onFrame((delta, time) => { game.entities.update(delta, time, game.sight); game.particles.update(delta); });
}
