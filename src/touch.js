// Touch controls laid out as in Minecraft Pocket Edition and drawn with its own sprites:
// D-pad on the left (slide between the arrows, the corners appear while walking forward,
// the middle sneaks), jump on the right (twice = fly), pause and sound at the top.
const TEXTURES = "./assets/minecraft/textures/";
const DOUBLE_TAP = 300; // ms
const TAP_TIME = 300, TAP_SLOP = 12; // longer or further is a drag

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

/**
 * root: an empty element over the whole screen. on: { look(dx, dy), tap(x, y), jump(), pause(), sound(), page(step), close() }.
 * The returned object holds what the fingers are doing: x, y (-1..1), jump, sneak, down, sprint.
 */
export function createTouch(root, on) {
  const state = { x: 0, y: 0, jump: false, sneak: false, down: false, sprint: false, show, setReading, setFlying, setMuted };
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

  // Calls down/move/up for one finger at a time and keeps it until it is lifted.
  function finger(node, { down, move, up }) {
    let id = null;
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

  function press(node, fn) {
    finger(node, {
      down() { node.classList.add("pressed"); },
      up(event, lifted) { node.classList.remove("pressed"); if (lifted) fn(); }
    });
    return node;
  }

  // ---- Looking around; a short tap uses what was tapped ----
  const look = document.createElement("div");
  look.className = "touch-look";
  let start = null, last = null;
  finger(look, {
    down(event) { start = last = event; },
    move(event) {
      if (start && Math.hypot(event.clientX - start.clientX, event.clientY - start.clientY) < TAP_SLOP) return;
      start = null;
      on.look(event.clientX - last.clientX, event.clientY - last.clientY);
      last = event;
    },
    up(event, lifted) { if (lifted && start && event.timeStamp - start.timeStamp < TAP_TIME) on.tap(event.clientX, event.clientY); }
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

  // ---- Top: pause and sound ----
  const top = document.createElement("div");
  top.className = "touch-top";
  const icon = (name) => { const node = document.createElement("span"); node.className = name; node.style.backgroundImage = sprite(name === "pause" ? "gui/controls/pause_icon" : "gui/sprites/icon/music_notes"); return node; };
  const pause = press(button("small", "Menu"), () => on.pause());
  const sound = press(button("small", "Sound"), () => on.sound());
  pause.append(icon("pause"));
  sound.append(icon("notes"));
  top.append(pause, sound);

  // ---- While a panel is open ----
  const reading = document.createElement("div");
  reading.className = "touch-reading";
  reading.append(
    press(button("previous", "Previous page", "gui/controls/left", "gui/controls/left_pressed"), () => on.page(-1)),
    press(button("next", "Next page", "gui/controls/right", "gui/controls/right_pressed"), () => on.page(1)),
    press(button("close", "Close", "gui/sprites/widget/cross_button", "gui/sprites/widget/cross_button_highlighted"), () => on.close())
  );

  root.replaceChildren(look, pad, right, top, reading);
  rest();

  // Buttons are 22 sprite pixels wide: about a seventh of the short side of the screen,
  // with every sprite pixel a whole number of screen pixels.
  function fit() {
    const ratio = window.devicePixelRatio || 1;
    const wanted = Math.min(66, Math.min(window.innerWidth, window.innerHeight) * 0.15) / 22;
    root.style.setProperty("--dot", `${Math.max(1, Math.round(wanted * ratio)) / ratio}px`);
  }
  fit();
  window.addEventListener("resize", fit);
  for (const name of ["blur", "pagehide"]) window.addEventListener(name, () => { state.jump = state.down = false; rest(); });

  function show(visible = true) { root.hidden = !visible; }
  // pages: 0 = no panel, 1 = one page, more = arrows as well
  function setReading(pages) {
    root.classList.toggle("reading", pages > 0);
    root.classList.toggle("paged", pages > 1);
    if (pages) { state.jump = state.down = false; rest(); }
  }
  function setFlying(flying) {
    root.classList.toggle("flying", flying);
    if (flying && state.sneak) { state.sneak = false; rest(); }
  }
  function setMuted(muted) { sound.classList.toggle("off", muted); }
  return state;
}
