// Renders text with Minecraft's actual ascii.png glyph atlas.
//
// ascii.png is a 128x128 image holding a 16x16 grid of 8x8 glyph cells. The
// glyph for a printable ASCII code `c` sits at column (c & 15), row (c >> 4).
// Glyphs are variable width, so we measure each one's used columns from the
// atlas pixels (Minecraft does the same) and advance the cursor accordingly.

const ATLAS_URL = "./assets/minecraft/textures/font/ascii.png";
const CELL = 8;
const GRID = 16;
const SPACE_ADVANCE = 4; // From assets/minecraft/font/include/space.json.

export async function loadMinecraftFont() {
  const atlas = await loadImage(ATLAS_URL);

  // Read the atlas pixels once to compute per-glyph widths.
  const reader = document.createElement("canvas");
  reader.width = atlas.width;
  reader.height = atlas.height;
  const rctx = reader.getContext("2d", { willReadFrequently: true });
  rctx.imageSmoothingEnabled = false;
  rctx.drawImage(atlas, 0, 0);
  const pixels = rctx.getImageData(0, 0, atlas.width, atlas.height).data;

  const widths = new Map();
  for (let code = 0x20; code <= 0x7e; code += 1) {
    widths.set(code, measureGlyph(pixels, atlas.width, code));
  }
  // Space has no drawn pixels; give it the canonical advance.
  widths.set(0x20, SPACE_ADVANCE - 1);

  return new MinecraftFont(atlas, widths);
}

function measureGlyph(pixels, atlasWidth, code) {
  const gx = (code & 15) * CELL;
  const gy = (code >> 4) * CELL;
  let maxCol = -1;
  for (let row = 0; row < CELL; row += 1) {
    for (let col = 0; col < CELL; col += 1) {
      const alpha = pixels[((gy + row) * atlasWidth + (gx + col)) * 4 + 3];
      if (alpha > 0 && col > maxCol) {
        maxCol = col;
      }
    }
  }
  return maxCol + 1; // Number of used columns (0 when the cell is blank).
}

class MinecraftFont {
  constructor(atlas, widths) {
    this.atlas = atlas;
    this.widths = widths;
    // A small offscreen canvas used to tint individual glyphs.
    this.glyphCanvas = document.createElement("canvas");
    this.glyphCanvas.width = CELL;
    this.glyphCanvas.height = CELL;
    this.glyphCtx = this.glyphCanvas.getContext("2d", { willReadFrequently: true });
    this.glyphCtx.imageSmoothingEnabled = false;
  }

  glyphWidth(code) {
    return this.widths.has(code) ? this.widths.get(code) : 6;
  }

  // Total pixel width of a string at scale 1 (glyph widths + 1px gaps).
  measure(text) {
    let width = 0;
    for (const char of text) {
      const code = char.codePointAt(0);
      if (code === 0x20) {
        width += SPACE_ADVANCE;
        continue;
      }
      width += this.glyphWidth(code) + 1;
    }
    return Math.max(0, width - 1);
  }

  // Draws `text` onto ctx at (x, y) top-left, scaled, in the given color.
  drawText(ctx, text, x, y, scale, color) {
    ctx.imageSmoothingEnabled = false;
    let cursor = x;
    for (const char of text) {
      const code = char.codePointAt(0);
      if (code === 0x20) {
        cursor += SPACE_ADVANCE * scale;
        continue;
      }
      const width = this.glyphWidth(code);
      if (width > 0) {
        const tinted = this.tintGlyph(code, color);
        ctx.drawImage(
          tinted,
          0,
          0,
          CELL,
          CELL,
          cursor,
          y,
          CELL * scale,
          CELL * scale
        );
      }
      cursor += (width + 1) * scale;
    }
    return cursor - x;
  }

  tintGlyph(code, color) {
    const gx = (code & 15) * CELL;
    const gy = (code >> 4) * CELL;
    const g = this.glyphCtx;
    g.clearRect(0, 0, CELL, CELL);
    g.globalCompositeOperation = "source-over";
    g.drawImage(this.atlas, gx, gy, CELL, CELL, 0, 0, CELL, CELL);
    // Multiply the white glyph by the requested color, keeping its alpha mask.
    g.globalCompositeOperation = "source-in";
    g.fillStyle = color;
    g.fillRect(0, 0, CELL, CELL);
    g.globalCompositeOperation = "source-over";
    return this.glyphCanvas;
  }

  // Renders a string to a fresh canvas with the classic dark drop shadow.
  // Returns { canvas, width, height } where height includes the shadow offset.
  createTextCanvas(text, { scale = 4, color = "#ffffff", shadow = "#3f3f3f", padding = 2 } = {}) {
    const textWidth = this.measure(text) * scale;
    const canvas = document.createElement("canvas");
    canvas.width = textWidth + (padding + scale) * 2;
    canvas.height = CELL * scale + (padding + scale) * 2;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;

    const ox = padding + scale;
    const oy = padding;
    if (shadow) {
      this.drawText(ctx, text, ox + scale, oy + scale, scale, shadow);
    }
    this.drawText(ctx, text, ox, oy, scale, color);
    return { canvas, width: canvas.width, height: canvas.height };
  }
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = url;
  });
}
