// Wings: taken from the armour stand on top of the tower, opened with a jump in the air. The flight itself
// is in player.js (the formula of the game) and its wind in ambience.js; here is everything around it.
import { pick } from "../lang.js";
import { clamp, wrap } from "../mobs.js";
import { TOWER } from "../places.js";

const TEXT = {
  wings: { en: "Elytra", ru: "Элитры" },
  stand: { en: "Armor Stand", ru: "Стойка для брони" },
  how: { en: "Jump off the platform and press Space in the air", ru: "Прыгните с площадки и в воздухе нажмите пробел" },
  howTouch: { en: "Jump off the platform and press jump again in the air", ru: "Прыгните с площадки и в воздухе ещё раз нажмите прыжок" },
  card: { en: "Look down to gain speed, look up to climb. Look where you want to land.", ru: "Взгляд вниз — набираете скорость, вверх — высоту. Садитесь туда, куда смотрите." },
  open: { en: "Space opens the wings", ru: "Пробел раскрывает крылья" },
  openTouch: { en: "Jump opens the wings", ru: "Прыжок раскрывает крылья" },
  rocket: { en: "A firework rocket in hand gives you a push", ru: "С фейерверком в руке можно ускориться" },
  back: { en: "The elytra hang on their stand again", ru: "Элитры снова висят на стойке" },
  flown: { en: "Flight: %s blocks", ru: "Полёт: %s бл." },
  best: { en: "Flight: %s blocks, your record", ru: "Полёт: %s бл., ваш рекорд" }
};
const FAR_ENOUGH = 60; // blocks, all flights together

export function elytra(game) {
  const { player, camera, interact, audio, gui, world, particles, isTouch } = game;
  const [x, y, z] = TOWER.elytra, full = world.stateAt(x, y, z);
  let opened = 0, flown = 0, total = 0, best = 0, falling = 0, up = false, told = false, advised = false, roll = 0, yaw = null;

  interact.addTarget({
    at: [x, y + 0.45, z], size: [1, 1.9, 0.7], // the whole stand: between its bars there is air
    label: () => pick(player.hasElytra ? TEXT.stand : TEXT.wings),
    use() {
      player.hasElytra = !player.hasElytra;
      game.changeBlocks([{ at: TOWER.elytra, to: player.hasElytra ? "armor_stand_bare[facing=south]" : full }]);
      audio.play("armor_equip_elytra", { at: player.hasElytra ? undefined : TOWER.elytra });
      particles?.burst("poof", [x, y + 0.6, z], { count: 6, spread: 0.4 });
      if (player.hasElytra) gui.card(pick(TEXT.wings), pick(TEXT.card), pick(isTouch ? TEXT.howTouch : TEXT.how), 9000); else gui.actionBar(pick(TEXT.back));
    }
  });

  game.on("gliding", (on) => {
    if (on) { opened += 1; flown = 0; gui.hideCard(); return; }
    if (flown < 12) return;
    const record = flown > best && best > 0;
    best = Math.max(best, flown);
    gui.actionBar(pick(record ? TEXT.best : TEXT.flown).replace("%s", Math.round(flown)));
    if (player.onGround) particles?.burst("snow", [player.pos.x, player.pos.y + 0.1, player.pos.z], { count: 18, spread: [0.5, 0.05, 0.5], speed: 0.09, rise: 0.06 });
  });

  game.onTick(() => {
    if (!up && player.onGround && player.pos.y > TOWER.feet[1] - 0.6 && Math.hypot(player.pos.x - TOWER.feet[0], player.pos.z - TOWER.feet[2]) < 14) { up = true; gui.award("tower"); }
    if (player.gliding) {
      const step = player.pos.distanceTo(player.prevPos);
      flown += step; total += step;
      if (total >= FAR_ENOUGH) gui.award("elytra");
      if (!advised && flown > 45 && player.vel.length() < 0.75) { advised = true; gui.actionBar(pick(TEXT.rocket)); }
      return;
    }
    // Whoever jumps off the tower for the first time and forgets the wings gets a reminder, and then the wings.
    const high = player.pos.y > 60 && Math.hypot(player.pos.x - TOWER.feet[0], player.pos.z - TOWER.feet[2]) < 24;
    const drop = high && player.hasElytra && !player.onGround && !player.flying && !player.inWater && !player.vehicle && player.vel.y < -0.1;
    falling = drop ? falling + 1 : 0;
    if (falling === 4 && !told) { told = true; gui.actionBar(pick(isTouch ? TEXT.openTouch : TEXT.open)); }
    if (falling === 14 && !opened) player.tapJump();
  });

  // Leans into the turns.
  game.onFrame((delta) => {
    const now = camera.rotation.y, turned = yaw === null || delta <= 0 ? 0 : wrap(now - yaw) / delta;
    yaw = now;
    const want = player.gliding ? clamp(turned * 0.11, -0.3, 0.3) : 0;
    if (!roll && !want) return;
    roll += (want - roll) * Math.min(1, delta * 3.5);
    if (!player.gliding && Math.abs(roll) < 0.002) roll = 0;
    camera.rotation.z = roll;
  });
}
