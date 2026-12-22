// The skin of akasymov's player, 64 by 64 as the skins of the game: worn on the island (src/features/owner.js) and on the
// first screen of the simple mode (src/simple-hero.js).
// Painted here, pixel by pixel: dark hair, headphones, a hoodie with a creeper, a Santa hat on the outer layer.
const COLOURS = {
  ".": null, s: "#d9a07a", S: "#c98f69", h: "#2a1d17", H: "#1c130f", w: "#f4f1ea", e: "#3a2415", m: "#a9694f", b: "#33241c",
  g: "#2c303b", G: "#252932", k: "#1b1e26", c: "#4fb548", C: "#3b9238", t: "#e9e9ee",
  j: "#31476f", J: "#293c60", n: "#eceff3", N: "#c9ced6", r: "#c22a2a", R: "#a32020", f: "#ffffff", F: "#dfe6ee",
  p: "#15171c", P: "#3c4250", q: "#38d6ff"
};
export function drawSkin(context, hat) {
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
