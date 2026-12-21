// The panels of the portfolio and the name tags over people, animals and places.
//
// Both live on layer 1, which the renderer draws over the finished picture: no fog or tone curve gets between the
// text and the reader. Walls do not either, so a tag asks the world itself whether it can be seen (sees()).
import * as THREE from "three";
import { drawPanel, nameTag, panelArt, panelSize } from "./panels.js";
import { loadGithub } from "./github.js";
import { portfolio } from "./portfolio.js";
import { onChange, settings } from "./settings.js";

const TAG_PIXEL = 0.029; // size of one font pixel of a name tag, in blocks
const READING_DISTANCE = 2.2;
const CENTER = new THREE.Vector2(0, 0);

function canvasTexture(canvas) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  return texture;
}

// hooks: onToggle(section id | null), onPages(number of pages, 0 when closed),
// onPage(section id, project slug | undefined), openLink(href), click(volume, pitch).
// sees(ax, ay, az, bx, by, bz): whether nothing solid stands between two points; opaqueAt(x, y, z): a whole wall there.
export function createReader({ camera, renderer, sections, touch, hooks, sees = () => true, opaqueAt = () => false }) {
  const raycaster = new THREE.Raycaster();
  raycaster.layers.enable(1);
  const root = new THREE.Group();
  let artReady = false;
  let open = null; // the section on the panel

  // ---- Name tags ----
  const tags = [];
  // text: a string, { en, ru } or a function of the language that returns what nameTag() returns.
  // It floats `y` blocks above `parent` and shows from `range` blocks away (a number, or a function asked every frame).
  // Returns { redraw(), remove() }.
  function addTag(parent, y, text, { range = 14 } = {}) {
    const draw = typeof text === "function" ? text : (lang) => nameTag(text[lang] ?? text.en ?? text);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false, opacity: 0 }));
    sprite.position.y = y;
    sprite.layers.set(1);
    parent.add(sprite);
    const tag = { sprite, y, range, at: new THREE.Vector3(), size: [1, 1], box: null, distance: 0, seen: false, look: 0, draw() {
      const { canvas, width, height } = draw(settings.lang);
      sprite.material.map?.dispose();
      sprite.material.map = canvasTexture(canvas);
      sprite.material.needsUpdate = true;
      tag.size = [width * TAG_PIXEL, height * TAG_PIXEL];
    } };
    tags.push(tag);
    if (artReady) tag.draw();
    return {
      redraw() { if (artReady) tag.draw(); },
      remove() { tags.splice(tags.indexOf(tag), 1); sprite.removeFromParent(); sprite.material.map?.dispose(); sprite.material.dispose(); }
    };
  }
  // A tag shows only where its creature or place could be seen: not through walls, roofs or floors. Where two of them
  // would cross on the screen, the nearer one stays; towards the end of its range a tag fades.
  function shown(sprite) { for (let o = sprite.parent; o; o = o.parent) if (!o.visible) return false; return true; }
  const eye = new THREE.Vector3(), foot = new THREE.Vector3(), side = new THREE.Vector3();
  let clock = 0;
  // Lines from the eye to the middle of the tag, lowered out of a ceiling it sticks in, and to the middle of what wears
  // it: 2 if one of them is free. Else 1 if a line to an end of the tag is: enough to keep a tag half behind a corner,
  // not to bring one in by the tip that peeks out under an eave (it would be drawn whole over the roof).
  function inSight(tag, lens) {
    const { x, y, z } = tag.sprite.getWorldPosition(eye), { x: ex, y: ey, z: ez } = lens.position;
    // A point inside a wall is not seen either (the allay flies through them).
    const clear = (px, py, pz) => !opaqueAt(px, py, pz) && sees(ex, ey, ez, px, py, pz);
    let top = y;
    while (opaqueAt(x, top, z) && top > y - 2) top -= 0.5;
    side.setFromMatrixColumn(lens.matrixWorld, 0).multiplyScalar(tag.sprite.scale.x * 0.4);
    tag.sprite.parent.getWorldPosition(foot);
    if (clear(x, top, z) || clear(foot.x, foot.y + tag.y * 0.45, foot.z)) return 2;
    return clear(x + side.x, top + side.y, z + side.z) || clear(x - side.x, top - side.y, z - side.z) ? 1 : 0;
  }
  function updateTags(delta) {
    clock += delta;
    const lens = hooks.sight?.() ?? camera; // the picture may be drawn from behind the player (F5)
    const { fov, aspect } = lens, focal = 1 / Math.tan(THREE.MathUtils.degToRad(fov / 2));
    for (const tag of tags) {
      tag.sprite.getWorldPosition(tag.at);
      tag.distance = tag.at.distanceTo(lens.position);
      tag.at.applyMatrix4(lens.matrixWorldInverse);
      const depth = -tag.at.z, k = focal / Math.max(depth, 0.01);
      // Never wider than the screen, and on an upright phone never the largest thing on it.
      const shrink = Math.min(1, (aspect < 1 ? 1.2 : 1.9) * aspect / (tag.size[0] * k));
      tag.sprite.scale.set(tag.size[0] * shrink, tag.size[1] * shrink, 1);
      const middle = tag.at.x * k / aspect, y = tag.at.y * k, w = tag.sprite.scale.x / 2 * k / aspect, h = tag.sprite.scale.y / 2 * k;
      // Over somebody at the edge it moves in, as long as it still touches them.
      const x = Math.abs(middle) < 1 ? Math.max(Math.min(middle, 0.98 - w), w - 0.98) : middle;
      tag.sprite.center.x = 0.5 - (x - middle) / (2 * w);
      tag.box = depth > 0.3 ? [x - w, x + w, y - h, y + h] : null;
    }
    const drawn = [];
    for (const tag of [...tags].sort((a, b) => a.distance - b.distance)) {
      const { sprite, box, distance } = tag, range = typeof tag.range === "function" ? tag.range() : tag.range;
      const near = box && !open && distance > 1.2 && distance < range && shown(sprite);
      // Asked again every few frames, each tag at its own time; one that has just come near is asked at once. It goes
      // only when two answers in a row say so, so that a line grazing the edge of a wall does not make it blink.
      if (!near) { tag.look = 0; tag.seen = tag.missed = false; } else if (clock >= tag.look) {
        const now = inSight(tag, lens);
        tag.seen = now === 2 || (tag.seen && (now === 1 || !tag.missed));
        tag.missed = !now;
        tag.look = clock + 0.12 + Math.random() * 0.08;
      }
      const free = near && tag.seen && !drawn.some((b) => box[0] < b[1] && box[1] > b[0] && box[2] < b[3] && box[3] > b[2]);
      if (free) drawn.push(box);
      const want = free ? Math.min(1, (range - distance) / Math.min(3, range * 0.25)) : 0;
      const { material } = sprite;
      material.opacity += (want - material.opacity) * Math.min(1, delta * 12);
      sprite.visible = material.opacity > 0.02;
    }
  }

  // ---- The open panel ----
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
    transparent: true, opacity: 0, toneMapped: false, fog: false, depthTest: false, depthWrite: false, side: THREE.DoubleSide
  }));
  mesh.layers.set(1);
  mesh.renderOrder = 10;
  mesh.visible = false;
  root.add(mesh);

  const size = new THREE.Vector2();
  const offset = new THREE.Vector3(); // from the player's eyes to the panel
  let page = 0;
  let panel = null; // what drawPanel returned
  let github = null;
  panelArt.then(() => { artReady = true; redraw(); for (const tag of tags) tag.draw(); }, (error) => console.warn("panels:", error));

  // Screenshots are the heaviest files of the site: nothing asks for them before the
  // visitor is inside. Unbuilt, some of them exist only as PNG.
  const pictures = new Map();
  function imageOf(project) {
    if (!pictures.has(project.slug)) {
      pictures.set(project.slug, null);
      const image = new Image();
      image.onload = () => { pictures.set(project.slug, image); if (open?.id === "projects") redraw(); };
      image.onerror = () => { image.onerror = null; image.src = `./assets/portfolio/${project.slug}.png`; };
      image.src = `./assets/portfolio/${project.slug}.webp`;
    }
    return pictures.get(project.slug);
  }
  function preload() {
    portfolio.projects.forEach(imageOf);
    fetchGithub();
  }
  function fetchGithub() {
    if (github) return;
    loadGithub().then((data) => { github = data; }, () => { github = false; })
      .then(() => { if (open?.id === "github") redraw(); });
  }

  const env = {
    portfolio, touch, imageOf, close,
    go: (next) => turnTo(next),
    get lang() { return settings.lang; },
    get github() { return github; }
  };

  // Draws the current page. The panel gets the size at which one pixel of its canvas
  // is a whole number of screen pixels when the player looks straight at it.
  let wanted; // what to open at: the slug of a project, "job-2"
  let drawnAt = 0; // second of the last drawing
  function redraw() {
    if (!open || !artReady) return;
    renderer.getDrawingBufferSize(size);
    const { w, h, px, finger } = panelSize(size.x, size.y, renderer.getPixelRatio(), touch);
    const scale = px <= 3 ? Math.round(px * 2) : Math.round(px);
    do panel = drawPanel(open, page, env, { w, h, scale, finger });
    while (wanted && panel.key !== wanted && ++page < panel.pages);
    wanted = undefined;
    page = panel.page;
    drawnAt = Math.floor(Date.now() / 1000);
    hooks.onPages(panel.pages);
    mesh.material.map?.dispose();
    mesh.material.map = canvasTexture(panel.canvas);
    mesh.material.map.anisotropy = renderer.capabilities.getMaxAnisotropy();
    mesh.material.needsUpdate = true;
    const unit = 2 * READING_DISTANCE * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * px / size.y;
    mesh.scale.set(panel.canvas.width / scale * unit, panel.canvas.height / scale * unit, 1);
  }

  // The panel has got another size: the same text stays open, though it may now be on another page.
  function refit() {
    if (open && panel?.key) { wanted = panel.key; page = 0; }
    redraw();
  }

  function toggle(id, project) {
    if (open?.id === id) { close(); return; }
    const section = sections.find((s) => s.id === id);
    if (!section) return;
    open = section;
    page = 0;
    wanted = project;
    if (id === "github") fetchGithub();
    redraw();
    // In front of the eyes, wherever they look; it then keeps its place beside the player.
    mesh.quaternion.copy(camera.quaternion);
    offset.set(0, 0, -READING_DISTANCE).applyQuaternion(camera.quaternion);
    mesh.material.opacity = 0;
    mesh.visible = true;
    hooks.click(0.45, 1);
    hooks.onToggle(id);
    hooks.onPage(id, panel?.project);
  }
  function close() {
    if (!open) return;
    open = null;
    hooks.onPages(0);
    hooks.onToggle(null);
  }
  function turnTo(next) {
    if (!open || !panel || panel.pages < 2) return;
    page = (next + panel.pages) % panel.pages;
    redraw();
    hooks.click(0.3, 1.3);
    hooks.onPage(open.id, panel.project);
  }

  // Opens the projects at one of them. On phones a project can take two pages.
  function openProject(slug) {
    if (open?.id !== "projects") toggle("projects");
    for (page = 0; ; page += 1) {
      redraw();
      if (!panel || panel.project === slug || page >= panel.pages - 1) break;
    }
    hooks.onPage("projects", panel?.project);
  }

  // ---- Pointing ----
  // `at` is a place on the screen from -1 to 1, the crosshair by default.
  const aim = (at = CENTER) => { raycaster.setFromCamera(at, camera); };
  function panelHit(at) {
    if (!open || !panel) return null;
    aim(at);
    const uv = raycaster.intersectObject(mesh, false)[0]?.uv;
    return uv ? { x: uv.x * panel.canvas.width, y: (1 - uv.y) * panel.canvas.height } : null;
  }
  function rectAt(point) {
    const beside = (r) => Math.hypot(Math.max(r.x - point.x, 0, point.x - r.x - r.w), Math.max(r.y - point.y, 0, point.y - r.y - r.h));
    const hit = panel.rects.findLast((r) => beside(r) === 0);
    if (hit || !touch) return hit ?? null;
    const near = panel.rects.filter((r) => !r.tip).sort((a, b) => beside(a) - beside(b))[0]; // a finger that has just missed
    return near && beside(near) < 5 * panel.scale ? near : null;
  }
  // Uses what is there. Returns whether there was something: the panel always counts,
  // so that a click on its text does not reach what is behind.
  function use(at) {
    const point = panelHit(at);
    if (point) {
      const rect = rectAt(point);
      if (rect?.tip && panel.hover(rect)) mesh.material.map.needsUpdate = true;
      if (rect?.action) rect.action();
      else if (rect?.href) { hooks.click(0.4, 1); hooks.openLink(rect.href); }
      return true;
    }
    return false;
  }

  // ---- Every frame ----
  // `at` is where the player points, null when nowhere (a menu is open). Returns whether
  // there is something to click on the panel.
  function update(delta, at = CENTER) {
    camera.updateMatrixWorld();
    if (mesh.visible) {
      mesh.position.copy(camera.position).add(offset);
      mesh.updateMatrixWorld();
      mesh.material.opacity += ((open ? 1 : 0) - mesh.material.opacity) * Math.min(1, delta * 14);
      if (open && mesh.material.opacity > 0.98) mesh.material.opacity = 1;
      if (!open && mesh.material.opacity < 0.03) mesh.visible = false;
    }
    if (open && panel?.ticking && Math.floor(Date.now() / 1000) !== drawnAt) redraw();
    const point = at ? panelHit(at) : null;
    const rect = point ? rectAt(point) : null;
    if (open && !touch && panel?.hover(rect)) mesh.material.map.needsUpdate = true;

    updateTags(delta);
    return Boolean(rect);
  }

  onChange("lang", () => { if (artReady) for (const tag of tags) tag.draw(); redraw(); });
  window.addEventListener("resize", () => requestAnimationFrame(refit)); // after the renderer has its new size

  return {
    root, use, update, toggle, openProject, close, preload, addTag,
    turn: (step) => turnTo(page + step),
    refit,
    get open() { return open?.id ?? null; },
    get panel() { return panel; }
  };
}
