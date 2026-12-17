// The owner's birthday, 1 January by the clock of Tashkent: a cake with candles beside him, balloons, a paper
// hat and lines of his own (owner.js), confetti and a song when the cake is clicked, and a word in the chat for
// whoever comes on that day. The countdown and the moment itself are in signs.js.
import { age } from "../age.js";
import { pick } from "../lang.js";
import { between } from "../mobs.js";
import { OWNER } from "../places.js";

const TEXT = {
  cake: { en: "Birthday Cake", ru: "Праздничный торт" },
  balloon: { en: "Balloon", ru: "Шарик" },
  today: { en: "It is akasymov's birthday today, level %s! There is a cake beside him on the plaza.", ru: "Сегодня у akasymov день рождения, ему %s! Торт стоит рядом с ним на площади." },
  wish: {
    en: ["The candles are out. Your wish goes to the backlog.", "These candles relight themselves. Like incidents.", "One more slice? By the estimate there is enough for everybody."],
    ru: ["Свечи задуты. Желание уйдёт в бэклог.", "Свечи загораются сами. Прямо как инциденты.", "Ещё кусочек? По оценке хватит на всех."]
  }
};
const [OX, , OZ] = OWNER.feet, Y = 50;
const CAKE = [OX + 2, Y, OZ];
const GIFTS = [[[OX + 3, Y, OZ - 1], "gift_gold"], [[OX + 2, Y, OZ - 1], "gift_blue"]];
// [x, y of the hand, z], colour, when it is in its sway
const BALLOONS = [[[OX + 3.1, Y + 0.6, OZ - 0.8], [1, 0.2, 0.25], 0], [[OX + 2.7, Y + 0.9, OZ - 1.1], [1, 0.78, 0.15], 2], [[OX + 3.4, Y + 1, OZ - 1.2], [0.25, 0.6, 1], 4]];
const CANDLES = [[8, 8], [5.5, 5.5], [10.5, 5.5], [5.5, 10.5], [10.5, 10.5]].map(([x, z]) => [CAKE[0] + x / 16 - 0.5, Y - 0.5 + 25.8 / 16, CAKE[2] + z / 16 - 0.5]);
const CONFETTI = { count: 70, spread: [0.3, 0.1, 0.3] };

export function birthday(game) {
  const { entities, particles, audio, gui, interact, player } = game;
  let on = false, told = false, out = 0, cheers = 0, release = null, balloons = null;

  // ---- The table ----
  function blow() {
    const lines = pick(TEXT.wish);
    gui.actionBar(lines[cheers++ % lines.length]);
    for (const at of CANDLES) particles?.burst("smoke", at, { count: 3, spread: 0.03 });
    out = 90; // ticks until they burn again
    audio.play("fizz", { at: CAKE, volume: 0.35, pitch: 1.4 });
    audio.play("entity.firework_rocket.blast", { at: CAKE, pitch: 1.5 });
    audio.play("entity.firework_rocket.twinkle", { at: CAKE });
    particles?.burst("confetti", [CAKE[0], Y + 1.3, CAKE[2]], CONFETTI);
    if (game.songs && game.songs.current !== "birthday") game.songs.play("birthday", [CAKE[0], Y + 1, CAKE[2]], () => { if (on) particles?.burst("note", [CAKE[0] + between(-0.5, 0.5), Y + 1.5, CAKE[2]], { color: [between(0.2, 1), between(0.2, 1), between(0.2, 1)] }); });
  }
  const things = () => [[CAKE, "party_cake"], ...GIFTS];
  function start(years) {
    game.changeBlocks(things().map(([at, to]) => ({ at, to })));
    if (player.stuck()) { game.changeBlocks(things().map(([at]) => ({ at, to: null }))); return; } // somebody stands there, next second then
    on = true;
    release = interact.addTarget({ at: CAKE, size: [1.05, 1.65, 1.05], offset: [0, 0.33, 0], reach: 7, label: () => pick(TEXT.cake), use: blow });
    game.owner?.party(years);
    balloons ??= inflate();
    for (const { body } of balloons) body.visible = true;
  }
  function stop() {
    on = false;
    release();
    game.changeBlocks(things().map(([at]) => ({ at, to: null })));
    game.owner?.party(0);
    for (const { body } of balloons) body.visible = false;
    if (game.songs?.current === "birthday") game.songs.stop();
  }

  // ---- The balloons: a click pops one, a new one grows ----
  function inflate() {
    if (!entities) return [];
    entities.paint("balloon", 32, 16, (context) => {
      for (const [colour, ...box] of [["#ffffff", 0, 0, 32, 16], ["#e4e4e4", 0, 13, 32, 2], ["#f2f2f2", 7, 0, 7, 7]]) { context.fillStyle = colour; context.fillRect(...box); }
    });
    return BALLOONS.map(([at, tint, phase]) => {
      const body = entities.add("prop", { feet: at, yaw: 0, shadow: 0, range: 48, tint });
      const balloon = body.hold("", { box: { skin: "balloon", size: [7, 8, 7] }, at: [0, 24 - 17, 0] });
      body.hold("", { box: { skin: "balloon", size: [2, 1, 2], faces: [1, 1, 1] }, at: [0, 24 - 12.6, 0] });
      body.hold("", { box: { skin: "balloon", size: [0.4, 12, 0.4], faces: [1, 1, 1] }, at: [0, 24 - 6, 0] });
      const me = { body, gone: 0 };
      body.think = (delta, time) => {
        body.pos.x = at[0] + Math.sin(time * 0.9 + phase) * 0.06; body.pos.y = at[1] + Math.sin(time * 1.3 + phase) * 0.05;
        body.yaw = Math.sin(time * 0.4 + phase) * 0.5;
        if (balloon.size < 1) balloon.size = Math.min(1, balloon.size + delta * 0.8);
      };
      interact.addTarget({
        object: body.object, size: [0.5, 0.6, 0.5], offset: [0, 1.06, 0], reach: 7, label: () => pick(TEXT.balloon),
        use() {
          body.visible = false;
          me.gone = 200;
          balloon.size = 0.1;
          audio.play("entity.firework_rocket.blast", { at: body.pos, pitch: 2, volume: 0.7 });
          particles?.burst("confetti", [body.pos.x, body.pos.y + 1.06, body.pos.z], { count: 24, color: tint, rise: 0.05 });
        }
      });
      return me;
    });
  }

  // ---- The day ----
  let ticks = 19;
  const tell = (years) => { if (!told) { told = true; gui.chat(pick(TEXT.today).replace("%s", years)); } };
  game.onTick(() => {
    if ((ticks += 1) % 20 === 0) {
      const { today, years } = age(game.now());
      if (today && !on) start(years); else if (!today && on) stop();
    }
    if (!on) return;
    for (const me of balloons) if (me.gone && (me.gone -= 1) === 0) { me.body.visible = true; audio.play("item.bottle.fill", { at: me.body.pos, pitch: 1.6, volume: 0.5 }); }
    if (out > 0) { out -= 1; return; }
    if (ticks % 3 === 0 && Math.hypot(player.pos.x - CAKE[0], player.pos.z - CAKE[2]) < 24) particles?.burst("flame", CANDLES[(ticks / 3) % CANDLES.length], { count: 1, spread: 0, speed: 0.001, rise: 0.004, size: 0.45, life: 14 });
  });
  game.on("entered", () => { const { today, years } = age(game.now()); if (today) window.setTimeout(() => tell(years), 1600); });
  game.on("birthday", () => { told = true; }); // who was there at midnight has read it already
  game.birthday = { get on() { return on; } };
}
