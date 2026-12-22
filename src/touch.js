// Touch controls laid out as in Minecraft Pocket Edition and drawn with its own sprites:
// D-pad on the left (slide between the arrows, the corners appear while walking forward,
// the middle sneaks), jump on the right (twice = fly), chat and menu at the top.
const TEXTURES = "./assets/minecraft/textures/";
const DOUBLE_TAP = 300; // ms
const TAP_TIME = 300, TAP_SLOP = 12; // a finger that stays longer holds, one that goes further drags

const PAD = [
  ["gui/controls/up_left", "gui/controls/up_left_pressed", -1, 1],
  ["gui/controls/up", "gui/controls/up_pressed", 0, 1],
  ["gui/controls/up_right", "gui/controls/up_right_pressed", 1, 1],
  ["gui/controls/left", "gui/controls/left_pressed", -1, 0],
  ["gui/controls/sneak_dpad", "gui/controls/sneak_dpad_pressed", 0, 0],
  ["gui/controls/right", "gui/controls/right_pressed", 1, 0],
  null,
  ["gui/controls/down", "gui/controls/down_pressed", 0, -1],
  null
];

// The two buttons at the top, pixel by pixel: the game's own pictures of them are not in the
// public pack. # outline, a face, d its lower edge, b and c the corners, o the sign on it.
const FRAME = [".################.", "##aaaaaaaaaaaaaa##", ...Array(12).fill("#aaaaaaaaaaaaaaaa#"), "#baaaaaaaaaaaaaac#", "#bddddddddddddddc#", "##dddddddddddddd##", ".################."];
const SIGNS = {
  chat: ["..oooooooooo..", ".oo........oo.", ".o..........o.", ".o.o..oo..o.o.", ".o.o..oo..o.o.", ".o..........o.", ".oo........oo.", "..ooo.oooooo..", "....ooo.......", "....oo........"],
  pause: ["..............", "...ooo..ooo...", "...ooo..ooo...", "...ooo..ooo...", "...ooo..ooo...", "...ooo..ooo...", "...ooo..ooo...", "...ooo..ooo...", "...ooo..ooo...", ".............."],
  view: ["..............", "....oooo......", "..oooooooooo..", "..o........o..", "..o..oooo..o..", "..o..o..o..o..", "..o..oooo..o..", "..o........o..", "..oooooooooo..", ".............."], // F5: the camera
  who: ["..............", "......oooo....", ".....o....o...", ".....o....o...", "......oooo....", "....oooooooo..", "...o........o.", "...o........o.", "...oooooooooo.", ".............."], // who is on the island (src/features/company.js)
  map: ["..............", ".ooooo...oooo.", ".o...ooooo..o.", ".o...o...o..o.", ".o...o.o.o..o.", ".o...o...o..o.", ".o...o...o..o.", ".ooooo...oooo.", ".....ooooo....", ".............."] // M: the island map, a sheet folded in three
};
const PAINT = { up: { "#": "#000", a: "#808080", b: "#505051", c: "#111113", d: "#39393c", o: "#000" }, down: { "#": "#000", a: "#a8a8a8", b: "#808081", c: "#5c5c5e", d: "#77777a", o: "#fff" } };
export function drawButton(sign, state) {
  const canvas = Object.assign(document.createElement("canvas"), { width: 18, height: 18 }), context = canvas.getContext("2d");
  const rows = (lines, dx, dy) => lines.forEach((line, y) => [...line].forEach((letter, x) => { if (PAINT[state][letter]) { context.fillStyle = PAINT[state][letter]; context.fillRect(x + dx, y + dy, 1, 1); } }));
  rows(FRAME, 0, 0);
  rows(SIGNS[sign], 2, 3);
  return `url("${canvas.toDataURL()}")`;
}

// What a tap does, also by a second finger: the browser makes a click of the first one only. The click stays for that
// one, because only then an iPhone shows its keyboard.
export function onTap(node, fn) {
  let last = -1000;
  node.addEventListener("pointerup", (event) => {
    if (event.isPrimary || event.pointerType !== "touch") return;
    const { left, right, top, bottom } = node.getBoundingClientRect(), { clientX: x, clientY: y } = event;
    if (x < left - 8 || x > right + 8 || y < top - 8 || y > bottom + 8) return;
    last = event.timeStamp;
    fn(event);
  });
  node.addEventListener("click", (event) => { if (event.timeStamp - last > 700) fn(event); });
}

/**
 * root: an empty element over the whole screen. labels: { chat, pause, view } for screen readers.
 * on: { look(dx, dy), tap(x, y), jump(), pause(), chat(), view() }.
 * The returned object holds what the fingers are doing: x, y (-1..1), jump, sneak, down, sprint, and
 * hold: where on the screen a finger rests ({ x, y } in pixels) or null. Whoever does something with it sets hold.used.
 */
export function createTouch(root, on, labels = { chat: "Chat", pause: "Menu" }) {
  const state = { x: 0, y: 0, jump: false, sneak: false, down: false, sprint: false, hold: null, show, stop, setReading, setFlying, setRiding };
  const loaded = []; // keeps the pressed sprites in memory, so the first press does not flicker

  function sprite(name) {
    const picture = new Image();
    picture.src = `${TEXTURES}${name}.png`;
    loaded.push(picture);
    return `url("${picture.src}")`;
  }

  function button(className, label, normal, pressed) {
    const node = document.createElement("button");
    node.type = "button";
    node.className = `touch-button ${className}`;
    node.setAttribute("aria-label", label);
    if (normal) {
      node.style.setProperty("--normal", sprite(normal));
      node.style.setProperty("--pressed", sprite(pressed));
    }
    return node;
  }

  // Calls down/move/up for one finger at a time and keeps it until it is lifted, or until stop() forgets it.
  const fingers = [];
  function finger(node, { down, move, up }) {
    let id = null;
    fingers.push(() => { id = null; });
    node.addEventListener("pointerdown", (event) => {
      if (id !== null) return;
      id = event.pointerId;
      node.setPointerCapture(id);
      down(event);
    });
    node.addEventListener("pointermove", (event) => { if (event.pointerId === id) move?.(event); });
    const end = (event) => {
      if (event.pointerId !== id) return;
      id = null;
      up?.(event, event.type === "pointerup");
    };
    node.addEventListener("pointerup", end);
    node.addEventListener("pointercancel", end);
    node.addEventListener("contextmenu", (event) => event.preventDefault());
  }

  function hold(node, key, pressed) {
    finger(node, {
      down() { node.classList.add("pressed"); state[key] = true; pressed?.(); },
      up() { node.classList.remove("pressed"); state[key] = false; }
    });
    return node;
  }

  // A button of the top row. It answers to the click, because only then an iPhone shows its keyboard.
  function press(name, fn) {
    const node = button(`small touch-${name}`, labels[name]), face = document.createElement("span");
    face.style.setProperty("--normal", drawButton(name, "up"));
    face.style.setProperty("--pressed", drawButton(name, "down"));
    node.append(face);
    for (const type of ["pointerdown", "pointerup", "pointercancel", "pointerleave"]) node.addEventListener(type, () => node.classList.toggle("pressed", type === "pointerdown"));
    onTap(node, fn);
    return node;
  }

  // ---- Looking around; a short tap uses what was tapped ----
  const look = document.createElement("div");
  look.className = "touch-look";
  let start = null, last = null, holding = 0;
  const letGo = () => { clearTimeout(holding); state.hold = null; };
  finger(look, {
    down(event) {
      start = last = event;
      holding = setTimeout(() => { if (start) state.hold = { x: start.clientX, y: start.clientY }; }, TAP_TIME); // a finger that stays digs, as in Pocket Edition
    },
    move(event) {
      if (start && Math.hypot(event.clientX - start.clientX, event.clientY - start.clientY) < TAP_SLOP) return;
      start = null;
      letGo();
      on.look(event.clientX - last.clientX, event.clientY - last.clientY);
      last = event;
    },
    up(event, lifted) { const used = state.hold?.used; letGo(); if (lifted && start && !used) on.tap(event.clientX, event.clientY); } // a slow tap is a tap as well, if the finger has not dug
  });

  // ---- D-pad ----
  const pad = document.createElement("div");
  pad.className = "touch-pad";
  const cells = PAD.map((cell) => {
    const node = cell ? button(cell[3] === 1 && cell[2] ? "corner" : "", "", cell[0], cell[1]) : document.createElement("span");
    node.tabIndex = -1;
    pad.append(node);
    return node;
  });
  const MIDDLE = 4;
  let downCell = -1, lastForward = 0, strayed = false;

  function cellAt(event) {
    const box = pad.getBoundingClientRect();
    const at = (value) => Math.max(0, Math.min(2, Math.floor(value * 3)));
    return at((event.clientY - box.top) / box.height) * 3 + at((event.clientX - box.left) / box.width);
  }
  function walk(index) {
    const [, , x, y] = PAD[index] ?? [null, null, index === 6 ? -1 : 1, -1]; // the two empty corners walk back diagonally
    state.x = x; state.y = y;
    if (y !== 1) state.sprint = false;
    pad.classList.toggle("forward", y === 1);
    cells.forEach((node, i) => node.classList.toggle("pressed", i === index || (i === MIDDLE && state.sneak)));
  }
  finger(pad, {
    down(event) {
      downCell = cellAt(event);
      strayed = false;
      if (downCell === 1) {
        if (event.timeStamp - lastForward < DOUBLE_TAP) state.sprint = true;
        lastForward = event.timeStamp;
      }
      walk(downCell);
    },
    move(event) { const index = cellAt(event); if (index !== downCell) strayed = true; walk(index); },
    up() {
      if (downCell === MIDDLE && !strayed) state.sneak = !state.sneak;
      rest();
    }
  });
  function rest() {
    walk(MIDDLE);
    state.sprint = false;
    cells[MIDDLE].classList.toggle("pressed", state.sneak);
  }

  // ---- Right side ----
  const right = document.createElement("div");
  right.className = "touch-right";
  right.append(
    hold(button("up", "Fly up", "gui/controls/flyingascend", "gui/controls/flyingascend_pressed"), "jump", () => on.jump()),
    hold(button("jump", "Jump", "gui/controls/jump", "gui/controls/jump_pressed"), "jump", () => on.jump()),
    hold(button("down", "Fly down", "gui/controls/flyingdescend", "gui/controls/flyingdescend_pressed"), "down")
  );

  // ---- Top: chat and menu ----
  const top = document.createElement("div");
  top.className = "touch-top";
  top.append(press("chat", () => on.chat()), press("pause", () => on.pause()));
  if (on.view) top.append(press("view", () => on.view())); // F5
  if (on.map) top.append(press("map", () => on.map())); // M

  root.replaceChildren(look, pad, right, top);

  // Safari: a finger from the edge would go back a page, two quick taps would bring the magnifying glass, two fingers
  // would zoom, and :active only works where somebody listens.
  for (const node of [look, pad, right]) node.addEventListener("touchstart", (event) => { if (event.cancelable) event.preventDefault(); }, { passive: false });
  document.addEventListener("gesturestart", (event) => event.preventDefault());
  document.addEventListener("touchstart", () => {}, { passive: true });
  rest();

  // Buttons are 22 sprite pixels wide: about a seventh of the short side of the screen,
  // with every sprite pixel a whole number of screen pixels.
  function fit() {
    const ratio = window.devicePixelRatio || 1;
    const wanted = Math.min(66, Math.min(window.innerWidth, window.innerHeight) * 0.15) / 22;
    document.documentElement.style.setProperty("--dot", `${Math.max(1, Math.round(wanted * ratio)) / ratio}px`); // the texts of an upright phone stay above the pad
  }
  fit();
  window.addEventListener("resize", fit);
  for (const name of ["blur", "pagehide", "visibilitychange"]) window.addEventListener(name, () => { state.jump = state.down = false; rest(); }, true);

  function show(visible = true) { root.hidden = !visible; }
  // The chat takes the screen: whatever the fingers held lets go, as the keys of a computer do, and a thumb left on the
  // pad no longer walks or looks around while one types. Sneaking stays, it is a switch.
  function stop() {
    fingers.forEach((forget) => forget());
    start = null;
    letGo();
    state.jump = state.down = false;
    for (const node of root.querySelectorAll(".pressed")) node.classList.remove("pressed");
    rest();
  }
  // pages of the open panel, 0 = none. It draws its own arrows and cross.
  function setReading(pages) {
    root.classList.toggle("reading", pages > 0);
    if (pages) { state.jump = state.down = false; rest(); }
  }
  function setFlying(flying) {
    root.classList.toggle("flying", flying);
    if (flying && state.sneak) { state.sneak = false; rest(); }
  }
  // In a vehicle there is nothing to walk with: only looking around, and a button of the vehicle's own.
  function setRiding(riding) {
    root.classList.toggle("riding", riding);
    state.sneak = state.jump = state.down = false;
    rest();
  }
  return state;
}
