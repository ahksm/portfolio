// The lanterns around the spawn, the panel that opens from them and the fox-fire
// that keeps the player company.
//
// The panel and the name tags live on layer 1, which the renderer draws over the
// finished picture: no wall, fog or tone curve gets between the text and the reader.
import * as THREE from "three";
import { drawPanel, nameTag, namePlaque, panelArt, panelSize } from "./panels.js";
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

// Light that fades to nothing before the edge of its square.
function glow(color, size, opacity) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const x = c.getContext("2d");
  const gradient = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (let i = 0; i <= 8; i += 1) gradient.addColorStop(i / 8, `rgba(255,255,255,${((1 - i / 8) ** 2.4).toFixed(3)})`);
  x.fillStyle = gradient;
  x.fillRect(0, 0, 64, 64);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(c), color, opacity, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending
  }));
  sprite.scale.setScalar(size);
  return sprite;
}

// hooks: onToggle(section id | null), onPages(number of pages, 0 when closed),
// onPage(section id, project slug | undefined), openLink(href), onHover(section | null),
// click(volume, pitch).
export function createLanterns({ camera, renderer, sections, spot, plaqueSpot, model, touch, hooks }) {
  const raycaster = new THREE.Raycaster();
  raycaster.layers.enable(1);
  const root = new THREE.Group();

  // ---- Name tags ----
  const tags = [];
  function addTag(parent, y, draw) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false, opacity: 0 }));
    sprite.position.y = y;
    sprite.layers.set(1);
    parent.add(sprite);
    const tag = { sprite, at: new THREE.Vector3(), size: [1, 1], box: null, distance: 0, draw() {
      const { canvas, width, height } = draw(settings.lang);
      sprite.material.map?.dispose();
      sprite.material.map = canvasTexture(canvas);
      sprite.material.needsUpdate = true;
      tag.size = [width * TAG_PIXEL, height * TAG_PIXEL];
    } };
    tags.push(tag);
  }
  // Like the game, tags show through walls, but only nearby; where two of them would
  // cross on the screen, the nearer one stays.
  function updateTags(delta) {
    const { fov, aspect } = camera, focal = 1 / Math.tan(THREE.MathUtils.degToRad(fov / 2));
    for (const tag of tags) {
      tag.sprite.getWorldPosition(tag.at);
      tag.distance = tag.at.distanceTo(camera.position);
      tag.at.applyMatrix4(camera.matrixWorldInverse);
      const depth = -tag.at.z, k = focal / Math.max(depth, 0.01);
      // Never wider than the screen (the name on an upright phone).
      const shrink = Math.min(1, 1.9 * aspect / (tag.size[0] * k));
      tag.sprite.scale.set(tag.size[0] * shrink, tag.size[1] * shrink, 1);
      const x = tag.at.x * k / aspect, y = tag.at.y * k, w = tag.sprite.scale.x / 2 * k / aspect, h = tag.sprite.scale.y / 2 * k;
      tag.box = depth > 0.3 ? [x - w, x + w, y - h, y + h] : null;
    }
    const drawn = [];
    for (const { sprite, box, distance } of [...tags].sort((a, b) => a.distance - b.distance)) {
      const free = box && !open && distance > 1.2 && distance < 14 && !drawn.some((b) => box[0] < b[1] && box[1] > b[0] && box[2] < b[3] && box[3] > b[2]);
      if (free) drawn.push(box);
      const { material } = sprite;
      material.opacity += ((free ? 1 : 0) - material.opacity) * Math.min(1, delta * 12);
      sprite.visible = material.opacity > 0.02;
    }
  }

  // ---- Lanterns ----
  const lanterns = sections.map((section, i) => {
    const group = new THREE.Group();
    const body = new THREE.Mesh(model.geometry, model.materials);
    body.scale.setScalar(2.3);
    body.position.y = -0.05;
    const halo = glow(section.color, 2.1, 0.3);
    // An unseen box that is easier to hit than the lantern itself.
    const target = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.6, 1.1));
    target.visible = false;
    target.position.y = 0.2;
    group.add(halo, body, target);
    group.position.copy(spot(i));
    root.add(group);
    addTag(group, 0.62, (lang) => nameTag(section.title[lang]));
    return { section, group, halo, target, y: group.position.y, read: false };
  });
  const plaque = new THREE.Group();
  plaque.position.copy(plaqueSpot);
  root.add(plaque);
  addTag(plaque, 0, (lang) => namePlaque(portfolio, lang));

  // ---- Fox-fire ----
  const wisp = new THREE.Group();
  const fire = new THREE.TextureLoader().load("./assets/minecraft/textures/particle/flame.png");
  fire.colorSpace = THREE.SRGBColorSpace;
  fire.magFilter = fire.minFilter = THREE.NearestFilter;
  const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: fire, alphaTest: 0.1, fog: false }));
  core.material.color.setScalar(1.6); // bright enough to glow
  const flame = glow(0xff9a3c, 0.5, 0.8);
  wisp.add(core, flame);
  wisp.position.copy(camera.position);
  const trail = Array.from({ length: 7 }, (_, i) => {
    const mote = glow(0xff7a24, 0.24 * (1 - i / 7) + 0.05, 0.4 * (1 - i / 7));
    mote.position.copy(camera.position);
    return mote;
  });
  root.add(wisp, ...trail);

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
  let open = null; // the section on the panel
  let page = 0;
  let panel = null; // what drawPanel returned
  let github = null;
  let artReady = false;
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
  let wanted; // slug of the project to open at
  function redraw() {
    if (!open || !artReady) return;
    renderer.getDrawingBufferSize(size);
    const { w, h, px } = panelSize(size.x, size.y, renderer.getPixelRatio(), touch);
    const scale = px <= 3 ? px * 2 : px;
    do panel = drawPanel(open, page, env, { w, h, scale });
    while (wanted && panel.project !== wanted && ++page < panel.pages);
    wanted = undefined;
    page = panel.page;
    hooks.onPages(panel.pages);
    mesh.material.map?.dispose();
    mesh.material.map = canvasTexture(panel.canvas);
    mesh.material.map.anisotropy = renderer.capabilities.getMaxAnisotropy();
    mesh.material.needsUpdate = true;
    const unit = 2 * READING_DISTANCE * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * px / size.y;
    mesh.scale.set(panel.canvas.width / scale * unit, panel.canvas.height / scale * unit, 1);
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
    const lantern = lanterns.find((l) => l.section === section);
    lantern.read = true;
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
  const rectAt = (point) => panel.rects.findLast((r) => point.x >= r.x && point.x < r.x + r.w && point.y >= r.y && point.y < r.y + r.h) ?? null;
  function lanternHit(at) {
    aim(at);
    const hit = raycaster.intersectObjects(lanterns.map((l) => l.target), false)[0];
    return hit && hit.distance < (touch ? 14 : 7.5) ? lanterns.find((l) => l.target === hit.object) : null;
  }

  // Uses what is there. Returns whether there was something: the panel always counts,
  // so that a click on its text does not reach the lantern behind.
  function use(at) {
    const point = panelHit(at);
    if (point) {
      const rect = rectAt(point);
      if (rect?.tip && panel.hover(rect)) mesh.material.map.needsUpdate = true;
      if (rect?.action) rect.action();
      else if (rect?.href) { hooks.click(0.4, 1); hooks.openLink(rect.href); }
      return true;
    }
    const lantern = lanternHit(at);
    if (lantern) toggle(lantern.section.id);
    return Boolean(lantern);
  }

  // ---- Every frame ----
  const ahead = new THREE.Vector3(), target = new THREE.Vector3();
  let hovered = null;
  // `at` is where the player points, null when nowhere (a menu is open).
  function update(time, delta, at = CENTER) {
    camera.updateMatrixWorld();
    if (mesh.visible) {
      mesh.position.copy(camera.position).add(offset);
      mesh.updateMatrixWorld();
      mesh.material.opacity += ((open ? 1 : 0) - mesh.material.opacity) * Math.min(1, delta * 14);
      if (open && mesh.material.opacity > 0.98) mesh.material.opacity = 1;
      if (!open && mesh.material.opacity < 0.03) mesh.visible = false;
    }
    const point = at ? panelHit(at) : null;
    const lantern = at && !point ? lanternHit(at) : null;
    if (lantern !== hovered) { hovered = lantern; hooks.onHover(lantern?.section ?? null); }
    const rect = point ? rectAt(point) : null;
    if (open && !touch && panel?.hover(rect)) mesh.material.map.needsUpdate = true;

    for (const l of lanterns) {
      l.group.position.y = l.y + Math.sin(time * 1.6 + lanterns.indexOf(l) * 1.5) * 0.08;
      l.group.rotation.y += delta * 0.5;
      const scale = l === lantern ? 1.18 : 1;
      l.group.scale.setScalar(l.group.scale.x + (scale - l.group.scale.x) * Math.min(1, delta * 10));
      l.halo.material.opacity = (l === lantern ? 0.5 : 0.3) * (0.94 + 0.06 * Math.sin(time * 9 + l.y));
      l.group.visible = l.section !== open && l.group.position.distanceTo(camera.position) > 1; // not from the inside
    }
    updateTags(delta);

    // The fire floats low in front of the player, on the side of the next lantern
    // that has not been read; while a panel is open it waits beside it.
    camera.getWorldDirection(ahead).setY(0).normalize();
    target.copy(camera.position).addScaledVector(ahead, 1.2);
    const next = lanterns.find((l) => !l.read);
    const side = next ? Math.sign((next.group.position.x - camera.position.x) * -ahead.z + (next.group.position.z - camera.position.z) * ahead.x) || 1 : 1;
    target.x += -ahead.z * 0.75 * side;
    target.z += ahead.x * 0.75 * side;
    target.y += (open ? -1.1 : -0.6) + Math.sin(time * 2.2) * 0.08;
    wisp.position.lerp(target, Math.min(1, delta * 3.5));
    const flicker = 0.9 + Math.sin(time * 13) * 0.08 + Math.sin(time * 29) * 0.04;
    core.scale.setScalar(0.2 * flicker);
    flame.material.opacity = 0.8 * flicker;
    let lead = wisp.position;
    for (const mote of trail) { mote.position.lerp(lead, Math.min(1, delta * 12)); lead = mote.position; }

    return Boolean(lantern || rect);
  }

  onChange("lang", () => { if (artReady) for (const tag of tags) tag.draw(); redraw(); });
  window.addEventListener("resize", () => requestAnimationFrame(redraw)); // after the renderer has its new size

  return {
    root, use, update, toggle, openProject, close, preload, lanterns,
    turn: (step) => turnTo(page + step),
    redraw,
    get open() { return open?.id ?? null; },
    get panel() { return panel; }
  };
}
