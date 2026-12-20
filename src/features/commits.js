// The wall of commits deep in the mine: one block for every day of the last year on GitHub, weeks from
// left to right and Sundays on top, as on the profile. The more that day brought, the rarer the ore.
import * as THREE from "three";
import { loadGithub } from "../github.js";
import { pick } from "../lang.js";
import { COMMITS } from "../places.js";
import { settings } from "../settings.js";
import { ORES } from "../panels.js";
import { light, SKY_GLSL } from "../sky.js";
import { image } from "../world.js";

const TEXT = {
  wall: { en: "Commits on GitHub", ru: "Коммиты на GitHub" },
  day: {
    en: { none: "%d: a day off", one: "%d: %n contribution", other: "%d: %n contributions" },
    ru: { none: "%d: выходной", one: "%d: %n коммит", few: "%d: %n коммита", many: "%d: %n коммитов", other: "%d: %n коммитов" }
  }
};
const stateOf = (count) => { const ore = ORES.findLast(([from]) => count >= from)[1].split("/")[1]; return ore === "stone" ? "deepslate" : `deepslate_${ore}`; };

export function commits(game) {
  const { interact, gui, audio } = game;
  const [x0, y0, z0] = COMMITS.at, [dx, , dz] = COMMITS.right;

  // The answer of GitHub takes its time; until then the wall is bare rock.
  loadGithub().then(({ calendar: { start, counts } }) => {
    const first = new Date(`${start}T00:00:00Z`), lead = first.getUTCDay();
    const from = Math.max(0, Math.ceil((lead + counts.length) / 7) - 53); // the wall holds 53 weeks
    const blocks = [];
    let asked = -1;
    counts.forEach((count, i) => {
      const n = lead + i, week = Math.floor(n / 7) - from, day = n % 7;
      if (week < 0) return;
      const at = [x0 + dx * week, y0 + 6 - day, z0 + dz * week];
      blocks.push({ at, to: stateOf(count) });
      const say = () => {
        if (game.player.vehicle) return; // the cart rolls past it
        const date = new Date(first.getTime() + i * 864e5).toLocaleDateString(settings.lang === "ru" ? "ru-RU" : "en-US", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).replace(" г.", "");
        const words = pick(TEXT.day);
        gui.actionBar(words[count ? new Intl.PluralRules(settings.lang).select(count) : "none"].replace("%d", date).replace("%n", count));
      };
      interact.addBlock(...at, {
        reach: 40, label: () => pick(TEXT.wall), point: say,
        // A finger cannot point without touching: the first tap asks for the day, the second one opens the page.
        use() {
          if (game.isTouch && asked !== i) { asked = i; say(); audio.blockSound("deepslate", "hit", { x: at[0], y: at[1], z: at[2] }); return; }
          game.open("github");
        }
      });
    });
    game.changeBlocks(blocks);
    return gleam(blocks);
  }).catch((error) => console.warn("the wall of commits stays bare:", error.message));

  // The grains of ore shimmer in the dark, the rare ones brighter, so that the year can be read from the balcony.
  const RICH = { deepslate_iron_ore: 0.5, deepslate_gold_ore: 0.75, deepslate_emerald_ore: 0.9, deepslate_diamond_ore: 1.15 };
  async function gleam(blocks) {
    const names = Object.keys(RICH), rock = await image(`${game.textures}/block/deepslate.png`), canvas = document.createElement("canvas");
    canvas.width = 16 * names.length; canvas.height = 16;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(rock, 0, 0);
    const plain = ctx.getImageData(0, 0, 16, 16).data;
    ctx.clearRect(0, 0, 16, 16);
    for (const [i, name] of names.entries()) ctx.drawImage(await image(`${game.textures}/block/${name}.png`), i * 16, 0);
    const picture = ctx.getImageData(0, 0, canvas.width, 16), { data } = picture;
    for (let p = 0; p < data.length; p += 4) {
      const x = (p / 4) % 16, y = Math.floor(p / 4 / canvas.width), q = (y * 16 + x) * 4;
      const ore = Math.abs(data[p] - plain[q]) + Math.abs(data[p + 1] - plain[q + 1]) + Math.abs(data[p + 2] - plain[q + 2]) > 30;
      for (let k = 0; k < 3; k += 1) data[p + k] = ore ? data[p + k] * RICH[names[Math.floor((p / 4) % canvas.width / 16)]] : 0;
    }
    ctx.putImageData(picture, 0, 0);
    const texture = new THREE.CanvasTexture(canvas);
    texture.magFilter = texture.minFilter = THREE.NearestFilter;
    texture.generateMipmaps = false;
    texture.colorSpace = THREE.SRGBColorSpace;
    const rich = blocks.filter(({ to }) => RICH[to]);
    const geometry = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1));
    geometry.instanceCount = rich.length;
    geometry.setAttribute("aAt", new THREE.InstancedBufferAttribute(new Float32Array(rich.flatMap(({ at: [x, y, z], to }) => [x, y, z + 0.504, names.indexOf(to)])), 4));
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      uniforms: { ...light, uMap: { value: texture } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4, // never flickers with the ore behind
      vertexShader: `attribute vec4 aAt; varying vec2 vUv; varying vec3 vWorld; varying float vSeed;
        void main() { vUv = vec2((uv.x + aAt.w) / ${names.length}.0, uv.y); vSeed = aAt.x * 1.7 + aAt.y * 2.3; vWorld = position + aAt.xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`,
      fragmentShader: `uniform sampler2D uMap; varying vec2 vUv; varying vec3 vWorld; varying float vSeed;
        ${SKY_GLSL}
        void main() { vec3 c = texture2D(uMap, vUv).rgb * (0.65 + 0.35 * sin(uTime * 1.4 + vSeed)); gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
        }`
    }));
    mesh.frustumCulled = false;
    game.hang(mesh, y0);
  }
}
