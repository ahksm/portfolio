// The first screen of the simple mode (work/simple-site.mjs) as a 3D showcase: akasymov's figure in glass, the size and
// shape of his player in the game, falls slowly through the snow, and his projects turn round him in a helix. Scrolling
// turns the helix and takes the camera down with him; a card under the pointer says what it is, a click goes to its story.
// "Zero gravity" turns the page dark and lets everything float. The page reads its projects from the index of the first
// screen, so nothing here repeats the facts. Without WebGL, with reduced motion or with Save-Data the page keeps its picture
// of the island: this only adds.
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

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
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
  const ink = () => getComputedStyle(document.documentElement).getPropertyValue("--ink").trim() || "#141311";
  const accent = () => getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#b8301a";

  // ---------- The figure: the game's player, 32 units tall, in glass with an orange outline ----------
  const glass = phone
    ? new THREE.MeshStandardMaterial({ color: 0xd9e6ff, transparent: true, opacity: 0.35, roughness: 0.15, metalness: 0.1 })
    : new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 1, thickness: 3, roughness: 0.06, ior: 1.45, iridescence: 0.55, iridescenceIOR: 1.3, clearcoat: 1, attenuationColor: new THREE.Color(0xc9dcff), attenuationDistance: 14 });
  const outline = new THREE.LineBasicMaterial({ color: accent(), transparent: true, opacity: 0.9 });
  const body = new THREE.Group();
  const part = (w, h, d, x, y, z, pivot = [0, 0, 0], parent = body, origin = [0, 0, 0]) => {
    const holder = new THREE.Group();
    holder.position.set(pivot[0] - origin[0], pivot[1] - origin[1], pivot[2] - origin[2]);
    const box = new THREE.BoxGeometry(w, h, d), mesh = new THREE.Mesh(box, glass);
    mesh.position.set(x - pivot[0], y - pivot[1], z - pivot[2]);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(box), outline);
    edges.position.copy(mesh.position);
    holder.add(mesh, edges);
    parent.add(holder);
    return holder;
  };
  // Feet at y = 0; arms and legs turn at the shoulder and the hip.
  const head = part(8, 8, 8, 0, 28, 0, [0, 24, 0]);
  part(8.6, 1.4, 8.6, 0, 30.2, 0, [0, 24, 0], head, [0, 24, 0]); // the headband he wears in the game
  part(8, 12, 4, 0, 18, 0);
  const armR = part(4, 12, 4, -6, 18, 0, [-6, 23, 0]), armL = part(4, 12, 4, 6, 18, 0, [6, 23, 0]);
  const legR = part(4, 12, 4, -2, 6, 0, [-2, 12, 0]), legL = part(4, 12, 4, 2, 6, 0, [2, 12, 0]);
  body.position.y = -16; // turns round its middle
  const figure = new THREE.Group();
  figure.add(body);
  figure.scale.setScalar(phone ? 0.085 : 0.072);
  scene.add(figure);

  // ---------- The helix of projects, read from the index ----------
  const rows = [...document.querySelectorAll(".index li a")].map((link, i) => ({
    href: link.getAttribute("href"),
    num: link.querySelector(".ix-num")?.textContent ?? String(i + 1).padStart(2, "0"),
    title: link.querySelector(".ix-title")?.textContent ?? "",
    one: link.querySelector(".ix-one")?.textContent ?? "",
    image: link.dataset.peek ?? ""
  }));
  const loader = new THREE.TextureLoader();
  const helix = new THREE.Group();
  scene.add(helix);
  const RADIUS = phone ? 2.6 : 2.7, STEP = 0.62, RISE = 0.62, W = 1.2, H = 0.8;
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
    const angle = i * STEP * Math.PI, y = (rows.length / 2 - i) * RISE * 0.5;
    card.userData = { row, angle, y, drift: new THREE.Vector3((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3), spin: (Math.random() - 0.5) * 0.6 };
    face.userData.card = card; rear.userData.card = card;
    helix.add(card);
    return card;
  });

  // ---------- Snow that rushes up past him: he is falling ----------
  const COUNT = phone ? 220 : 600;
  const flakes = new THREE.BufferGeometry(), spots = new Float32Array(COUNT * 3), speed = new Float32Array(COUNT);
  for (let i = 0; i < COUNT; i++) { spots[i * 3] = (Math.random() - 0.5) * 18; spots[i * 3 + 1] = (Math.random() - 0.5) * 14; spots[i * 3 + 2] = (Math.random() - 0.5) * 12 - 2; speed[i] = 0.6 + Math.random() * 1.6; }
  flakes.setAttribute("position", new THREE.BufferAttribute(spots, 3));
  const snow = new THREE.Points(flakes, new THREE.PointsMaterial({ color: ink(), size: phone ? 0.035 : 0.028, transparent: true, opacity: 0.45, depthWrite: false }));
  scene.add(snow);
  const light = new THREE.DirectionalLight(0xffffff, 1.4); light.position.set(4, 8, 6); scene.add(light, new THREE.AmbientLight(0xffffff, 0.4));

  // ---------- Size, scroll, pointer ----------
  let width = 1, height = 1;
  function size() {
    const box = stage.getBoundingClientRect();
    width = Math.max(1, box.width); height = Math.max(1, box.height);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // On a wide screen he stands right of the middle, where the name leaves room; on a phone in the middle.
    camera.setViewOffset(width, height, width > 999 ? -width * 0.22 : 0, 0, width, height);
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

  // "Zero gravity": the page turns dark (html.zero, work/simple-site.mjs) and the helix lets go of its cards.
  const toggle = $(".zero-toggle");
  toggle?.removeAttribute("hidden");
  toggle?.addEventListener("click", () => {
    zero = !zero;
    document.documentElement.classList.toggle("zero", zero);
    toggle.setAttribute("aria-pressed", String(zero));
    outline.color.set(accent()); snow.material.color.set(ink());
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
    // He falls face down, arms up, turning slowly; in zero gravity he floats upright.
    const fall = zero ? 0 : 1;
    figure.rotation.set(THREE.MathUtils.lerp(0, -0.45, fall) + Math.sin(time * 0.7) * 0.05, time * 0.18, Math.sin(time * 0.5) * 0.08);
    figure.position.y = Math.sin(time * 0.9) * 0.12 - scroll * 2.4;
    armR.rotation.z = THREE.MathUtils.lerp(-0.25, -2.6, fall) + Math.sin(time * 1.3) * 0.12;
    armL.rotation.z = THREE.MathUtils.lerp(0.25, 2.6, fall) - Math.sin(time * 1.1) * 0.12;
    legR.rotation.x = Math.sin(time * 1.2) * 0.25 * fall; legL.rotation.x = -Math.sin(time * 1.2) * 0.25 * fall;
    legR.rotation.z = -0.18 * fall; legL.rotation.z = 0.18 * fall;
    head.rotation.x = 0.35 * fall;
    // The helix: each card on its turn, facing out; hovered one comes forward a little.
    helix.rotation.y = time * 0.12 + scroll * Math.PI * 1.4;
    for (const card of cards) {
      const { angle, y, drift, spin } = card.userData;
      const home = new THREE.Vector3(Math.sin(angle) * RADIUS, y - scroll * 2.4, Math.cos(angle) * RADIUS);
      const away = home.clone().add(drift.clone().multiplyScalar(0.35 + Math.sin(time * 0.4 + angle) * 0.15));
      card.position.lerp(zero ? away : home, calm ? 1 : 0.06);
      card.rotation.y = angle + (zero ? time * spin : 0);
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
