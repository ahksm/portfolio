// The owner of the portfolio as a player of the server: stands by the New Year tree, looks at
// whoever comes near, waves, crouches and swings the pickaxe the way players do.
import { pick } from "../lang.js";
import { OWNER } from "../places.js";

const SAYS = {
  en: [
    "Hi! Walked here? Most people just teleport.",
    "This island has no analytics. I count footprints in the snow.",
    "Full-stack means I also shovel the snow.",
    "Tashkent, UTC+5. If I stand still, it is night there.",
    "Open to offers. Emeralds are fine too.",
    "The creeper on my hoodie is a unit test. It has never failed quietly."
  ],
  ru: [
    "Привет! Пешком дошли? Обычно все телепортируются.",
    "Аналитики на острове нет. Считаю следы на снегу.",
    "Full-stack — это когда и снег чистишь тоже сам.",
    "Ташкент, UTC+5. Если стою столбом, значит, там ночь.",
    "Открыт к предложениям. Изумруды тоже беру.",
    "Крипер на худи — это юнит-тест. Молча он ещё ни разу не падал."
  ]
};

// What he says on the first of January.
const PARTY = {
  en: [
    "It is my birthday today! The cake is right here, help yourself.",
    "Level %s! The experience bar starts from zero today.",
    "Born on January 1. The whole planet launches fireworks and I pretend they are for me.",
    "I have made a wish. It is in the backlog, high priority."
  ],
  ru: [
    "А у меня сегодня день рождения! Торт вот он, угощайтесь.",
    "Уровень %s! Полоска опыта с сегодняшнего дня снова пустая.",
    "Родился 1 января. Вся планета запускает салюты, а я делаю вид, что это в мою честь.",
    "Желание загадал. Оно в бэклоге, приоритет высокий."
  ]
};

export function owner(game) {
  const { entities, reader, interact, player, gui } = game;
  if (!entities) return;
  const dress = (hat) => entities.paint("player", 64, 64, (context) => drawSkin(context, hat));
  dress(game.festive);
  const me = entities.add("player", { feet: OWNER.feet, yaw: OWNER.yaw });
  me.hold("rightArm", { item: "item/diamond_pickaxe", at: [1, 9.6, -5.2], turn: [0.1, -Math.PI / 2, 1.95], size: 0.86 });
  me.is.hold = 1;
  // The headband, and in winter the hat with its pompom: real boxes, because a skin alone is flat up there.
  entities.paint("owner cloth", 32, 16, (context) => [["#1b1e26", 0, 0, 32, 4], ["#c22a2a", 0, 4, 32, 6], ["#a32020", 3, 5, 2, 1], ["#a32020", 14, 7, 3, 1], ["#a32020", 22, 5, 2, 1], ["#f4f6f9", 0, 10, 32, 6], ["#dfe6ee", 4, 12, 2, 1], ["#dfe6ee", 11, 11, 1, 2]]
    .forEach(([colour, ...box]) => { context.fillStyle = colour; context.fillRect(...box); }));
  const everyday = [], festive = [];
  const put = (size, at, turn, row) => everyday.push(me.hold("head", { box: { skin: "owner cloth", size, uv: [0, row], faces: [1, 1, 1] }, at, turn }));
  if (game.festive) {
    put([6.6, 2.4, 6.6], [0, -9.6, 0], [0, 0, 0.06], 4); put([4.6, 2.4, 4.6], [0.6, -11.6, 0.3], [0, 0, 0.3], 4);
    put([3, 3, 3], [2.4, -13, 0.6], [0, 0, 0.8], 4); put([2.4, 2.4, 2.4], [4.6, -13.2, 0.8], [0, 0, 0.3], 11);
  } else put([9.6, 1, 2], [0, -8.9, 0], [0, 0, 0], 0);
  // On his birthday the hat is a paper cone instead. party(years) puts it on, party(0) takes it off.
  let years = 0, tag = null;
  const name = () => { tag?.remove(); tag = reader.addTag(me.object, years ? 2.55 : 2.15, "akasymov", { range: 24 }); };
  name();
  me.party = (now) => {
    if (Boolean(now) === Boolean(years)) return;
    years = now;
    said = 0;
    dress(game.festive && !years);
    if (years && !festive.length) {
      entities.paint("party cloth", 16, 16, (context) => ["#e8408f", "#ffd24a", "#3fb7f2", "#ffffff"].forEach((colour, i) => { context.fillStyle = colour; context.fillRect(0, i * 4, 16, 4); }));
      [[5.4, 0], [4.4, 1], [3.4, 2], [2.4, 0], [1.4, 1]].forEach(([size, row], i) => festive.push(me.hold("head", { box: { skin: "party cloth", size: [size, 1.7, size], uv: [0, row * 4], faces: [1, 1, 1] }, at: [0.3 + i * 0.16, -8.8 - i * 1.65, 0], turn: [0, 0, 0.1] })));
      festive.push(me.hold("head", { box: { skin: "party cloth", size: [2.2, 2.2, 2.2], uv: [0, 12], faces: [1, 1, 1] }, at: [1.2, -17.4, 0], turn: [0, 0.6, 0.1] }));
    }
    for (const piece of everyday) piece.hidden = Boolean(years);
    for (const piece of festive) piece.hidden = !years;
    name(); // above the cone
  };

  const home = { x: OWNER.feet[0], z: OWNER.feet[2], yaw: me.yaw };
  let said = Math.floor(Math.random() * 6), greeted = false, act = { name: "", left: 4 }, strike = -1;
  interact.addTarget({
    object: me.object, size: [0.8, 1.9, 0.8], offset: [0, 0.95, 0], reach: 6, label: () => "akasymov",
    use() {
      const lines = pick(years ? PARTY : SAYS);
      game.say("akasymov", lines[said++ % lines.length].replace("%s", years));
      strike = 0; // a blow in the air, as players greet each other
      game.audio.play?.("click", { at: me.pos });
      window.clearTimeout(opening);
      opening = window.setTimeout(() => { if (!gui.screen) game.open("about"); }, 900);
    }
  });
  let opening = 0;

  me.think = (delta) => {
    const dx = player.pos.x - me.pos.x, dz = player.pos.z - me.pos.z, far = Math.hypot(dx, dz), close = far < 9 && Math.abs(player.pos.y - me.pos.y) < 6;
    // The head follows the visitor, the body turns after it when the neck no longer can.
    const want = close ? Math.atan2(-dx, -dz) : home.yaw;
    const off = wrap(want - me.yaw), ease = Math.min(1, delta * 7);
    if (Math.abs(off) > (close ? 0.75 : 0.02)) me.yaw += (off - Math.sign(off) * (close ? 0.6 : 0)) * ease * 0.6;
    const glance = close ? 0 : Math.sin(me.age * 0.011) * 0.7 * (Math.sin(me.age * 0.023) > 0 ? 1 : 0);
    me.look.yaw += (clamp(close ? -wrap(want - me.yaw) : glance, 1.1) - me.look.yaw) * ease;
    me.look.pitch += ((close ? clamp(-Math.atan2(player.pos.y - me.pos.y + (player.sneaking ? -0.2 : 0), Math.max(far, 0.6)), 0.9) : 0.05) - me.look.pitch) * ease;

    act.left -= delta;
    if (close && !greeted) { greeted = true; act = { name: "wave", left: 2.6 }; }
    if (far > 16) greeted = false;
    if (act.left < 0) {
      // Between the greetings: crouching at someone is the politest thing in the game.
      const next = act.name ? "" : Math.random() < 0.45 ? "mine" : close && Math.random() < 0.6 ? "crouch" : "wave";
      act = { name: next === "wave" && !close ? "mine" : next, left: next ? 1.6 + Math.random() : 3 + Math.random() * 5 };
    }
    const crouch = (act.name === "crouch" && Math.floor(act.left * 5) % 2 === 0) || (close && player.sneaking && far < 5);
    me.is.sneak = approach(me.is.sneak, crouch ? 1 : 0, delta * 14);
    me.is.wave = approach(me.is.wave, act.name === "wave" ? 1 : 0, delta * 7);
    if (act.name === "mine" && strike < 0) strike = 0;
    if (strike >= 0) { strike += delta / 0.3; if (strike >= 1) strike = -1; }
    me.is.swing = Math.max(0, strike);
  };
  game.owner = me;
}

const clamp = (v, limit) => Math.max(-limit, Math.min(limit, v));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const approach = (from = 0, to, step) => (from < to ? Math.min(to, from + step) : Math.max(to, from - step));

// ---------- The skin ----------

// Painted here, pixel by pixel: dark hair, headphones, a hoodie with a creeper, a Santa hat on the outer layer.
const COLOURS = {
  ".": null, s: "#d9a07a", S: "#c98f69", h: "#2a1d17", H: "#1c130f", w: "#f4f1ea", e: "#3a2415", m: "#a9694f", b: "#33241c",
  g: "#2c303b", G: "#252932", k: "#1b1e26", c: "#4fb548", C: "#3b9238", t: "#e9e9ee",
  j: "#31476f", J: "#293c60", n: "#eceff3", N: "#c9ced6", r: "#c22a2a", R: "#a32020", f: "#ffffff", F: "#dfe6ee",
  p: "#15171c", P: "#3c4250", q: "#38d6ff"
};
function drawSkin(context, hat) {
  let seed = 7;
  const noise = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  // rows: strings of the letters above; every pixel gets a little lighter or darker, like the skins of the game.
  const draw = (x, y, rows, grain = 0.07) => rows.forEach((row, dy) => [...row].forEach((letter, dx) => {
    const colour = COLOURS[letter];
    if (!colour) return;
    const k = 1 + (noise() - 0.5) * 2 * grain, [r, g, b] = [1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(colour.slice(i, i + 2), 16) * k))));
    context.fillStyle = `rgb(${r},${g},${b})`;
    context.fillRect(x + dx, y + dy, 1, 1);
  }));
  const fill = (letter, w, h) => Array.from({ length: h }, () => letter.repeat(w));

  // Head: right, front, left, back; hair on top, skin below.
  draw(8, 0, fill("h", 8, 8)); draw(16, 0, fill("S", 8, 8));
  draw(0, 8, ["hhhhhhhh", "hhhhhhhh", "hhhhhhhh", "hhhhhhsh", "hhhhSsss", "hhhSssss", "HhhSssss", "HHSsssss"]);
  draw(8, 8, ["hhhhhhhh", "hhhhhhhh", "hhhhhhsh", "sbbssbbs", "sweSSews", "sssSSsss", "ssSmmSss", "SssssssS"], 0.04);
  draw(16, 8, ["hhhhhhhh", "hhhhhhhh", "hhhhhhhh", "hshhhhhh", "sssShhhh", "ssssShhh", "ssssShhH", "sssssSHH"]);
  draw(24, 8, ["hhhhhhhh", "hhhhhhhh", "hhhhhhhh", "hhhhhhhh", "hhhhhhhh", "hhhhhhhh", "HhhhhhhH", "SHHhhHHS"]);
  // The outer layer: the hat with its white rim and the pompom hanging to the left, headphones over the ears.
  const rim = (...rows) => (hat ? rows : ["........", "........", "........"]);
  if (hat) draw(40, 0, ["rrrrrrrr", "rRrrrrrr", "rrrrrRrr", "rrrrrrrr", "rrrrRrrr", "rrrrrrrr", "rRrrrrrr", "rrrrrrrr"]);
  draw(32, 8, [...rim("rrrrrrrr", "ffffffff", "FfFffFfF"), "...pp...", "..pPPp..", "..pqPp..", "..pPPp..", "...pp..."]);
  draw(40, 8, rim("rrrrrrrr", "ffffffff", "FffFfFfF"));
  draw(48, 8, [...rim("rrrrrrrr", "ffffffff", "FfFfFffF"), "...pp...", "..pPPp..", "..pPqp..", "..pPPp..", "...pp..."]);
  draw(56, 8, rim("rrrrrrrr", "ffffffff", "fFfFffFf"));

  // Hoodie.
  draw(20, 16, fill("g", 8, 4)); draw(28, 16, fill("J", 8, 4));
  draw(20, 20, ["gtsssstg", "gtgSSgtg", "gtggggtg", "gccggccg", "gccggccg", "gggccggg", "ggccccgg", "ggccccgg", "ggcggcgg", "GkkkkkkG", "GkGGGGkG", "GGGGGGGG"]);
  for (const x of [16, 28]) draw(x, 20, [...fill("g", 4, 9), "gGGg", "GGGG", "GGGG"]);
  draw(32, 20, ["kkkkkkkk", "gkkkkkkg", "ggkkkkgg", ...fill("g", 8, 6), "gGggGggg", "GGGGGGGG", "GGGGGGGG"]);
  draw(20, 36, ["kk....kk", "k......k", ...fill(".", 8, 10)]); draw(32, 36, ["kGGGGGGk", "kkGGGGkk", ".kkkkkk.", ...fill(".", 8, 9)]);
  for (const [x, y] of [[40, 16], [32, 48]]) { // sleeves, hands
    draw(x + 4, y, fill("g", 4, 4)); draw(x + 8, y, fill("S", 4, 4));
    draw(x, y + 4, Array.from({ length: 12 }, (_, i) => (i < 9 ? "g" : i === 9 ? "k" : i === 10 ? "s" : "S").repeat(16)));
  }
  // Jeans, white trainers.
  for (const [x, y] of [[0, 16], [16, 48]]) {
    draw(x + 4, y, fill("j", 4, 4)); draw(x + 8, y, fill("N", 4, 4));
    draw(x, y + 4, Array.from({ length: 12 }, (_, i) => (i < 7 ? (i % 5 === 4 ? "J" : "j") : i === 8 ? "J" : i < 10 ? "j" : i === 10 ? "n" : "N").repeat(16)));
  }
}
