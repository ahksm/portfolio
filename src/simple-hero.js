// The first screen of the simple mode (work/simple-site.mjs) as a 3D showcase: akasymov as the player of the game, in his own
// skin, falls slowly through the snow, and his projects go round him in a tilted ring, low in front and high behind, so that
// none hides his face. Scrolling turns the ring and takes the camera down with him; a card under the pointer says what it is,
// a click goes to its story. "Zero gravity" turns the page dark and lets everything float. The page reads its projects from
// the index of the first screen, so nothing here repeats the facts. Without WebGL, with reduced motion or with Save-Data the
// page keeps its picture of the island: this only adds.
import * as THREE from "three";
import { festiveNow } from "./season.js";
import { drawSkin } from "./skin.js";

const $ = (selector, root = document) => root.querySelector(selector);
const stage = $(".stage3d"), hero = $(".hero");
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const saving = navigator.connection?.saveData === true;
const phone = matchMedia("(max-width: 699px)").matches;
const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;

function supported() {
  try { const canvas = document.createElement("canvas"); return Boolean(canvas.getContext("webgl2")); } catch { return false; }
}

if (stage && hero && supported() && !saving) start();

function start() {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  stage.append(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !phone, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, phone ? 1.5 : 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
  const ink = () => getComputedStyle(document.documentElement).getPropertyValue("--ink").trim() || "#141311";
  const accent = () => getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#b8301a";

  // ---------- The figure: the game's player, 32 units tall, in the skin he wears on the island ----------
  // A glass figure was tried before: on pale paper it was a heap of white sheets and nobody saw a person in it.
  const festive = festiveNow();
  const paint = (width, height, draw) => {
    const c = document.createElement("canvas"); c.width = width; c.height = height;
    draw(c.getContext("2d"));
    const texture = new THREE.CanvasTexture(c);
    texture.colorSpace = THREE.SRGBColorSpace; texture.magFilter = texture.minFilter = THREE.NearestFilter; texture.generateMipmaps = false;
    return texture;
  };
  const skin = paint(64, 64, (context) => drawSkin(context, festive));
  const cloth = new THREE.MeshLambertMaterial({ map: skin }), outer = new THREE.MeshLambertMaterial({ map: skin, alphaTest: 0.5, side: THREE.DoubleSide });
  // A box of the skin: u, v is the corner of its part of the picture, laid out as every skin of the game is.
  function wrap(w, h, d, u, v, grow = 0) {
    const box = new THREE.BoxGeometry(w + grow * 2, h + grow * 2, d + grow * 2), uv = box.attributes.uv;
    const sides = [[d + w, d, d, h], [0, d, d, h], [d, 0, w, d], [d + w, 0, w, d], [d, d, w, h], [d * 2 + w, d, w, h]]; // his left, his right, top, bottom, front, back
    sides.forEach(([x, y, wide, high], side) => {
      for (let i = 0; i < 4; i++) { const at = side * 4 + i; uv.setXY(at, (u + x + uv.getX(at) * wide) / 64, 1 - (v + y + (1 - uv.getY(at)) * high) / 64); }
    });
    return box;
  }
  const body = new THREE.Group();
  // over: [u, v, how much bigger] of the outer layer of the skin.
  const part = ([w, h, d], [x, y, z], pivot, [u, v], over) => {
    const holder = new THREE.Group();
    holder.position.set(...pivot);
    const add = (geometry, material) => { const mesh = new THREE.Mesh(geometry, material); mesh.position.set(x - pivot[0], y - pivot[1], z - pivot[2]); holder.add(mesh); };
    add(wrap(w, h, d, u, v), cloth);
    if (over) add(wrap(w, h, d, over[0], over[1], over[2]), outer);
    body.add(holder);
    return holder;
  };
  // Feet at y = 0; arms and legs turn at the shoulder and the hip.
  const head = part([8, 8, 8], [0, 28, 0], [0, 24, 0], [0, 0], [32, 0, 0.5]);
  part([8, 12, 4], [0, 18, 0], [0, 24, 0], [16, 16], [16, 32, 0.25]);
  const armR = part([4, 12, 4], [-6, 18, 0], [-6, 23, 0], [40, 16]), armL = part([4, 12, 4], [6, 18, 0], [6, 23, 0], [32, 48]);
  const legR = part([4, 12, 4], [-2, 6, 0], [-2, 12, 0], [0, 16]), legL = part([4, 12, 4], [2, 6, 0], [2, 12, 0], [16, 48]);
  // The hat in winter, the band of the headphones otherwise: the same boxes as on the island (src/features/owner.js).
  const put = (size, at, turn, colour) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshLambertMaterial({ color: colour }));
    mesh.position.set(at[0], at[1], at[2]); mesh.rotation.z = turn; head.add(mesh);
  };
  if (festive) {
    put([6.6, 2.4, 6.6], [0, 9.6, 0], -0.06, 0xc22a2a); put([4.6, 2.4, 4.6], [0.6, 11.6, 0.3], -0.3, 0xc22a2a);
    put([3, 3, 3], [2.4, 13, 0.6], -0.8, 0xa32020); put([2.4, 2.4, 2.4], [4.6, 13.2, 0.8], -0.3, 0xf4f6f9);
  } else put([9.6, 1, 2], [0, 8.9, 0], 0, 0x1b1e26);
  body.position.y = -16; // turns round its middle
  const figure = new THREE.Group();
  figure.add(body);
  figure.scale.setScalar(phone ? 0.085 : 0.072);
  scene.add(figure);

  // ---------- The ring of projects, read from the index ----------
  const rows = [...document.querySelectorAll(".index li a")].map((link, i) => ({
    href: link.getAttribute("href"),
    num: link.querySelector(".ix-num")?.textContent ?? String(i + 1).padStart(2, "0"),
    title: link.querySelector(".ix-title")?.textContent ?? "",
    one: link.querySelector(".ix-one")?.textContent ?? "",
    image: link.dataset.peek ?? ""
  }));
  const loader = new THREE.TextureLoader();
  const ring = new THREE.Group();
  scene.add(ring);
  const RADIUS = phone ? 2.35 : 2.9, TILT = 0.3, W = 1.2, H = 0.8; // TILT: how far a card sinks for every step towards the camera
  // The back of a card: its number and name, set like a page of a Swiss poster.
  function back(row) {
    const c = document.createElement("canvas"); c.width = 600; c.height = 400;
    const g = c.getContext("2d");
    g.fillStyle = "#f1ede4"; g.fillRect(0, 0, 600, 400);
    g.strokeStyle = "#141311"; g.lineWidth = 2; g.beginPath(); g.moveTo(32, 92); g.lineTo(568, 92); g.stroke();
    g.fillStyle = accent(); g.font = "500 30px ui-monospace, Menlo, monospace"; g.fillText(row.num, 32, 70);
    g.fillStyle = "#141311"; g.font = "600 64px system-ui, -apple-system, Helvetica, Arial, sans-serif"; g.fillText(row.title.slice(0, 16), 32, 190);
    g.font = "400 26px system-ui, -apple-system, Helvetica, Arial, sans-serif"; g.fillStyle = "#5a554c"; g.fillText(row.one.slice(0, 36), 32, 240);
    const texture = new THREE.CanvasTexture(c); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
    return texture;
  }
  const cards = rows.map((row, i) => {
    const card = new THREE.Group();
    const geometry = new THREE.PlaneGeometry(W, H);
    const front = new THREE.MeshBasicMaterial({ color: 0xe7e1d5, side: THREE.FrontSide, toneMapped: false });
    if (row.image) loader.load(row.image, (texture) => { texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4; front.map = texture; front.color.set(0xffffff); front.needsUpdate = true; draw(); });
    const face = new THREE.Mesh(geometry, front);
    const rear = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map: back(row), side: THREE.FrontSide, toneMapped: false }));
    rear.rotation.y = Math.PI;
    const frame = new THREE.LineSegments(new THREE.EdgesGeometry(geometry), new THREE.LineBasicMaterial({ color: ink(), transparent: true, opacity: 0.55 }));
    card.add(face, rear, frame);
    const angle = i / rows.length * Math.PI * 2, y = i % 2 ? 0.16 : -0.16;
    card.userData = { row, angle, y, drift: new THREE.Vector3((Math.random() - 0.5) * 2.4, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3), spin: (Math.random() - 0.5) * 0.6 };
    face.userData.card = card; rear.userData.card = card;
    ring.add(card);
    return card;
  });

  // ---------- Snow that rushes up past him: he is falling ----------
  const COUNT = phone ? 220 : 600;
  const flakes = new THREE.BufferGeometry(), spots = new Float32Array(COUNT * 3), speed = new Float32Array(COUNT);
  for (let i = 0; i < COUNT; i++) { spots[i * 3] = (Math.random() - 0.5) * 18; spots[i * 3 + 1] = (Math.random() - 0.5) * 14; spots[i * 3 + 2] = (Math.random() - 0.5) * 12 - 2; speed[i] = 0.6 + Math.random() * 1.6; }
  flakes.setAttribute("position", new THREE.BufferAttribute(spots, 3));
  const snow = new THREE.Points(flakes, new THREE.PointsMaterial({ color: ink(), size: phone ? 0.035 : 0.028, transparent: true, opacity: 0.45, depthWrite: false }));
  scene.add(snow);
  const light = new THREE.DirectionalLight(0xffffff, 1.9); light.position.set(-3, 6, 8); scene.add(light, new THREE.AmbientLight(0xffffff, 1.9));

  // ---------- Size, scroll, pointer ----------
  let width = 1, height = 1;
  function size() {
    const box = stage.getBoundingClientRect();
    width = Math.max(1, box.width); height = Math.max(1, box.height);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // On a wide screen he stands right of the middle, where the name leaves room; on a phone in the middle.
    // There the list of the projects takes the foot of the screen, so the scene stands higher.
    camera.setViewOffset(width, height, width > 999 ? -width * 0.22 : 0, width > 999 ? height * 0.075 : 0, width, height);
    camera.updateProjectionMatrix();
    draw();
  }
  let scroll = 0, zero = false, hover = null;
  const pointer = new THREE.Vector2(9, 9), ray = new THREE.Raycaster();
  addEventListener("scroll", () => { scroll = Math.min(1.2, Math.max(0, scrollY / Math.max(1, hero.offsetHeight))); if (calm) draw(); }, { passive: true });
  const label = document.createElement("p");
  label.className = "card-label label"; label.hidden = true;
  document.body.append(label);
  if (fine) {
    canvas.addEventListener("pointermove", (event) => {
      const box = canvas.getBoundingClientRect();
      pointer.set((event.clientX - box.left) / box.width * 2 - 1, -(event.clientY - box.top) / box.height * 2 + 1);
      label.style.setProperty("--x", `${event.clientX + 18}px`); label.style.setProperty("--y", `${event.clientY + 14}px`);
      if (calm) pick();
    });
    canvas.addEventListener("pointerleave", () => { pointer.set(9, 9); pick(); });
  }
  canvas.addEventListener("click", () => { if (hover) location.hash = hover.userData.row.href.replace(/^#/, ""); });
  function pick() {
    ray.setFromCamera(pointer, camera);
    const hit = ray.intersectObjects(cards.flatMap((card) => card.children.filter((child) => child.isMesh)))[0];
    const card = hit?.object.userData.card ?? null;
    if (card === hover) return;
    hover = card;
    canvas.style.cursor = card ? "pointer" : "";
    label.hidden = !card;
    if (card) label.textContent = `${card.userData.row.num} — ${card.userData.row.title} · ${card.userData.row.one}`;
    draw();
  }

  // "Zero gravity": the page turns dark (html.zero, work/simple-site.mjs) and the ring lets go of its cards.
  const toggle = $(".zero-toggle");
  toggle?.removeAttribute("hidden");
  toggle?.addEventListener("click", () => {
    zero = !zero;
    document.documentElement.classList.toggle("zero", zero);
    toggle.setAttribute("aria-pressed", String(zero));
    snow.material.color.set(ink());
    for (const card of cards) card.children[2].material.color.set(ink());
    draw();
  });

  // ---------- The loop ----------
  const clock = new THREE.Clock();
  let time = 0, shown = true, queued = false;
  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05);
    if (!calm) time += dt;
    // The camera falls with him as the page scrolls, and looks a little down.
    camera.position.set(0, 0.5 - scroll * 2.2, phone ? 10.5 : 11);
    camera.lookAt(0, -scroll * 2.6, 0);
    // He falls face down, arms up; in zero gravity he floats upright.
    const fall = zero ? 0 : 1;
    figure.rotation.set(THREE.MathUtils.lerp(0, -0.45, fall) + Math.sin(time * 0.7) * 0.05, Math.sin(time * 0.33) * 0.55, Math.sin(time * 0.5) * 0.08); // sways and never turns his back: his arms hid his face
    figure.position.y = Math.sin(time * 0.9) * 0.12 - scroll * 2.4;
    armR.rotation.z = THREE.MathUtils.lerp(-0.25, -2.6, fall) + Math.sin(time * 1.3) * 0.12;
    armL.rotation.z = THREE.MathUtils.lerp(0.25, 2.6, fall) - Math.sin(time * 1.1) * 0.12;
    legR.rotation.x = Math.sin(time * 1.2) * 0.25 * fall; legL.rotation.x = -Math.sin(time * 1.2) * 0.25 * fall;
    legR.rotation.z = -0.18 * fall; legL.rotation.z = 0.18 * fall;
    head.rotation.x = 0.35 * fall;
    // The ring: each card at its place on it, facing out; the one under the pointer comes forward a little. It turns by the
    // places of the cards and not as a whole, because it is tilted towards the camera and not towards him.
    const turned = time * 0.12 + scroll * Math.PI * 1.4;
    for (const card of cards) {
      const { angle, y, drift, spin } = card.userData, now = angle + turned, near = Math.cos(now);
      const home = new THREE.Vector3(Math.sin(now) * RADIUS, y - near * RADIUS * TILT - scroll * 2.4, near * RADIUS);
      const away = home.clone().add(drift.clone().multiplyScalar(0.35 + Math.sin(time * 0.4 + angle) * 0.15));
      card.position.lerp(zero ? away : home, calm || !card.userData.set ? 1 : 0.12);
      card.userData.set = true;
      card.rotation.y = now + (zero ? time * spin : 0);
      card.rotation.z = zero ? Math.sin(time * 0.3 + angle) * 0.4 : 0;
      const grow = card === hover ? 1.12 : 1;
      card.scale.lerp(new THREE.Vector3(grow, grow, grow), calm ? 1 : 0.15);
    }
    // Snow rushes up (slowly drifts in zero gravity).
    const position = flakes.attributes.position;
    for (let i = 0; i < COUNT; i++) {
      let y = position.array[i * 3 + 1] + speed[i] * dt * (zero ? 0.08 : 2.2);
      if (y > 7) y -= 14;
      position.array[i * 3 + 1] = y;
    }
    position.needsUpdate = true;
    if (fine && !calm) pick();
    renderer.render(scene, camera);
  }
  function draw() {
    if (!calm) return; // the loop draws
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; frame(); });
  }
  function loop() {
    if (!shown) return;
    frame();
    requestAnimationFrame(loop);
  }
  // Only while the first screen is in view.
  new IntersectionObserver(([entry]) => {
    const was = shown;
    shown = entry.isIntersecting;
    if (shown && !was && !calm) { clock.getDelta(); loop(); }
  }).observe(stage);
  new ResizeObserver(size).observe(stage);
  size();
  document.documentElement.classList.add("has3d");
  if (calm) draw(); else loop();
}
