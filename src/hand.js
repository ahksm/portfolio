// The thing in the hand, drawn as the game draws a held item: its picture made one pixel thick, low on the right of
// the view. It comes up when it is taken, swings when it is used and takes the light of the place where one stands.
// It is drawn with the panels, on top of the world (main.js, layer 1), so it never goes into a wall.
import * as THREE from "three";

const PIXELS = 16; // an item's picture is 16 x 16
const shades = { front: 1, back: 0.75, top: 0.9, bottom: 0.6, side: 0.8 };

// A flat picture with edges: front, back, and a side wherever an opaque pixel borders on an empty one.
function thicken(image) {
  const canvas = Object.assign(document.createElement("canvas"), { width: PIXELS, height: PIXELS });
  const context = canvas.getContext("2d", { willReadFrequently: true });
  context.drawImage(image, 0, 0, image.width, image.width, 0, 0, PIXELS, PIXELS); // the first frame of a strip
  const alpha = context.getImageData(0, 0, PIXELS, PIXELS).data;
  const solid = (x, y) => x >= 0 && y >= 0 && x < PIXELS && y < PIXELS && alpha[(y * PIXELS + x) * 4 + 3] > 24;
  const position = [], uv = [], color = [], half = 0.5 / PIXELS;
  // Corners in picture pixels (x right, y down) and z in item units; every face samples the picture at (u, v).
  function quad(corners, u, v, shade) {
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const [x, y, z, cu, cv] = corners[i];
      position.push(x / PIXELS - 0.5, 0.5 - y / PIXELS, z);
      uv.push(cu ?? u, cv ?? v);
      color.push(shade, shade, shade);
    }
  }
  quad([[0, 16, half, 0, 0], [16, 16, half, 1, 0], [16, 0, half, 1, 1], [0, 0, half, 0, 1]], 0, 0, shades.front);
  quad([[16, 16, -half, 1, 0], [0, 16, -half, 0, 0], [0, 0, -half, 0, 1], [16, 0, -half, 1, 1]], 0, 0, shades.back);
  for (let y = 0; y < PIXELS; y += 1) for (let x = 0; x < PIXELS; x += 1) {
    if (!solid(x, y)) continue;
    const u = (x + 0.5) / PIXELS, v = 1 - (y + 0.5) / PIXELS;
    if (!solid(x, y - 1)) quad([[x, y, half], [x + 1, y, half], [x + 1, y, -half], [x, y, -half]], u, v, shades.top);
    if (!solid(x, y + 1)) quad([[x + 1, y + 1, half], [x, y + 1, half], [x, y + 1, -half], [x + 1, y + 1, -half]], u, v, shades.bottom);
    if (!solid(x - 1, y)) quad([[x, y + 1, half], [x, y, half], [x, y, -half], [x, y + 1, -half]], u, v, shades.side);
    if (!solid(x + 1, y)) quad([[x + 1, y, half], [x + 1, y + 1, half], [x + 1, y + 1, -half], [x + 1, y, -half]], u, v, shades.side);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
  return geometry;
}

/**
 * camera: the player's camera (in the scene). texturesBase: the game's textures. lightAt(x, y, z) -> [sky, lamp] (0..1).
 * light: the colours of sky.js. Returns { take(icon), swing(), update(delta, visible) }.
 */
export function createHand({ camera, texturesBase, lightAt, light }) {
  const holder = new THREE.Group();
  camera.add(holder);
  const made = new Map(); // icon -> Promise of a mesh, or of null if the picture is missing
  const loader = new THREE.TextureLoader();
  let wanted = null, mesh = null, raise = 1, swing = 0, bob = 0;
  const glow = new THREE.Color(), sky = new THREE.Color(), tint = new THREE.Color();

  function make(icon) {
    if (!made.has(icon)) {
      made.set(icon, loader.loadAsync(`${texturesBase}/${icon.includes("/") ? icon : `item/${icon}`}.png`).then((texture) => {
        Object.assign(texture, { magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter, generateMipmaps: false, colorSpace: THREE.SRGBColorSpace });
        if (texture.image.height > texture.image.width) { texture.repeat.y = texture.image.width / texture.image.height; texture.offset.y = 1 - texture.repeat.y; } // a strip of frames
        const material = new THREE.MeshBasicMaterial({ map: texture, vertexColors: true, alphaTest: 0.1, side: THREE.DoubleSide, transparent: true, toneMapped: false, fog: false });
        const item = new THREE.Mesh(thicken(texture.image), material);
        item.layers.set(1);
        item.renderOrder = 10; // over the name tags, which are drawn without depth
        item.frustumCulled = false;
        return item;
      }, () => null));
    }
    return made.get(icon);
  }

  // icon: the item's picture ("snowball", "block/...") or null for an empty hand.
  function take(icon) {
    if (icon === wanted) return;
    wanted = icon;
    raise = 0; // down and up again, as in the game
    if (!icon) { mesh?.removeFromParent(); mesh = null; return; }
    make(icon).then((item) => {
      if (wanted !== icon) return;
      mesh?.removeFromParent();
      mesh = item;
      if (item) holder.add(item);
    });
  }

  function update(delta, visible, moving) {
    holder.visible = visible && Boolean(mesh);
    if (!holder.visible) return;
    raise = Math.min(1, raise + delta * 6);
    swing = Math.max(0, swing - delta * 3.4);
    bob = moving ? bob + delta * 9 : bob * (1 - Math.min(1, delta * 6));
    // Where the lower right of the view is at this depth: phones held upright are narrow.
    const depth = 0.72, high = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * depth, wide = high * camera.aspect;
    const s = Math.sin(swing * Math.PI), up = 1 - (1 - raise) ** 2;
    holder.position.set(Math.min(wide * 0.62, 0.62) - s * 0.12 + Math.sin(bob) * 0.012, -high * 0.62 - (1 - up) * 0.45 + s * 0.08 - Math.abs(Math.cos(bob)) * 0.012, -depth - s * 0.08);
    holder.rotation.set(-0.1 - s * 0.6, -0.95 + s * 0.35, 0.3 - s * 0.25, "YXZ");
    holder.scale.setScalar(Math.min(0.36, high * 0.58, wide * 0.45)); // a narrow view gets a smaller one
    // The light of the place: the sky's by day, lamps nearby, never quite black.
    const { x, y, z } = camera.position, [skyLevel, lamp] = lightAt(x, y, z);
    sky.copy(light.uSkyLight.value).multiplyScalar(0.75).add(tint.copy(light.uSunColor.value).multiplyScalar(0.3)).multiplyScalar(skyLevel);
    glow.copy(light.uLampColor.value).multiplyScalar(lamp * 0.85).add(sky).addScalar(0.08);
    glow.setRGB(Math.min(1, glow.r), Math.min(1, glow.g), Math.min(1, glow.b));
    mesh.material.color.copy(glow);
  }

  return { take, swing: () => { swing = 1; }, update };
}
