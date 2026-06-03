import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";

const outDir = new URL("./qa/", import.meta.url);
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless: true
});
const errors = [];

async function checkViewport(name, viewport) {
  const page = await browser.newPage({ viewport });
  page.on("console", (message) => {
    if (message.type() === "error") {
      errors.push(`[${name}] console: ${message.text()}`);
    }
  });
  page.on("pageerror", (error) => {
    errors.push(`[${name}] pageerror: ${error.message}`);
  });

  await page.goto("http://localhost:4173", { waitUntil: "networkidle" });
  await page.waitForSelector("#world");
  await page.screenshot({ path: fileURLToPath(new URL(`${name}-start.png`, outDir)) });

  await page.getByRole("button", { name: "Enter World" }).click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: fileURLToPath(new URL(`${name}-world.png`, outDir)) });

  const canvasStats = await page.evaluate(() => {
    const canvas = document.querySelector("#world");
    const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
    if (!gl) {
      return { ok: false, reason: "No WebGL context" };
    }

    const width = Math.min(64, gl.drawingBufferWidth);
    const height = Math.min(64, gl.drawingBufferHeight);
    const pixels = new Uint8Array(width * height * 4);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);

    let nonTransparent = 0;
    const colors = new Set();
    for (let index = 0; index < pixels.length; index += 4) {
      const alpha = pixels[index + 3];
      if (alpha > 0) {
        nonTransparent += 1;
        colors.add(`${pixels[index]},${pixels[index + 1]},${pixels[index + 2]}`);
      }
    }

    return {
      ok: nonTransparent > width * height * 0.8 && colors.size > 8,
      width: gl.drawingBufferWidth,
      height: gl.drawingBufferHeight,
      sampledColors: colors.size,
      nonTransparent
    };
  });

  const modalVisible = await page.locator("#project-modal").isVisible();
  await page.close();
  return { name, viewport, canvasStats, modalVisible };
}

const results = [];
results.push(await checkViewport("desktop", { width: 1440, height: 900 }));
results.push(await checkViewport("mobile", { width: 390, height: 844 }));

await browser.close();
await writeFile(new URL("results.json", outDir), JSON.stringify({ results, errors }, null, 2));

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}

for (const result of results) {
  if (!result.canvasStats.ok) {
    console.error(`${result.name} canvas failed pixel check: ${JSON.stringify(result.canvasStats)}`);
    process.exit(1);
  }
}

console.log(JSON.stringify({ results, errors }, null, 2));
