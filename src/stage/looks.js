// What he is made of in the sections: skins painted over his own (src/skin.js) and the numbers for the light (LOOK in
// src/stage/figure.js). Two kinds: a repainted skin, and "two stuffs" in one body, one of which spreads over the other.

// In the End he is carved from its pale stone: light and dark have changed places, what was green glows violet.
export function endSkin(context) {
  const picture = context.getImageData(0, 0, 64, 64), { data } = picture;
  const steps = [[20, 12, 32], [74, 52, 104], [148, 128, 150], [219, 222, 158], [246, 243, 196]];
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue;
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    if (g > r * 1.4 && g > b * 1.3) { data[i] = 201; data[i + 1] = 92; data[i + 2] = 255; continue; }
    if (b > 200 && r < 120) { data[i] = 220; data[i + 1] = 130; data[i + 2] = 255; continue; }
    const k = Math.max(0, Math.min(3.999, (1 - (r * 0.3 + g * 0.59 + b * 0.11) / 255) * 4.9 - 0.9)), n = Math.floor(k), f = k - n;
    for (let c = 0; c < 3; c += 1) data[i + c] = steps[n][c] + (steps[n + 1][c] - steps[n][c]) * f;
  }
  context.putImageData(picture, 0, 0);
}

// The skin of a body of two stuffs, not a picture but three numbers for every pixel (stuff() in src/stage/figure-shader.js):
// how light it is; at which share the second stuff takes it over, in blots as large as `blot` pixels; whether it is always
// of the second, as the creeper on his chest and the light of the headphones are. face: the second stuff leaves his brow,
// his eyes and what is between them alone to the last, or one would not know him.
export const twoSkin = ({ blot, seed = 1, flat = 0.5, face = false }) => {
  const hash = (x, y) => { const n = Math.sin((x * 127.1 + y * 311.7 + seed * 74.7)) * 43758.5453; return n - Math.floor(n); };
  const soft = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
  const paint = (context) => {
    const picture = context.getImageData(0, 0, 64, 64), { data } = picture;
    for (let i = 0; i < data.length; i += 4) {
      const [r, g, b] = [data[i], data[i + 1], data[i + 2]], n = i / 4, x = n % 64, y = Math.floor(n / 64);
      const eye = y === 12 && [9, 10, 13, 14].includes(x), brow = face && x > 7 && x < 16 && y > 8 && y < 14, mark = (g > r * 1.4 && g > b * 1.3) || (b > 200 && r < 120);
      // The colours of his clothes become steps of light: hair and hood dark, face and hands middle, rim and trainers pale.
      const k = Math.pow((r * 0.3 + g * 0.59 + b * 0.11) / 255, 0.62), grain = hash(x + 0.5, y + 9.5);
      data[i] = 255 * Math.max(0, Math.min(1, mark ? 0.55 + grain * 0.35 : eye ? (r > 150 ? 1 : 0) : k * (1 - flat) + flat * 0.42 + (grain - 0.5) * 0.2));
      data[i + 1] = 255 * Math.max(0.02, Math.min(0.98, brow ? 1 : (soft(x / blot, y / blot) - 0.5) * 1.35 + 0.5 + (grain - 0.5) * 0.3));
      data[i + 2] = mark ? 255 : 0;
    }
    context.putImageData(picture, 0, 0);
  };
  paint.raw = true;
  return paint;
};
