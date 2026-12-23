// Draws the panels of the portfolio as Minecraft screens on a canvas.
//
// All positions are in GUI pixels: one pixel of the game's font and sprites. The
// canvas has `scale` real pixels per GUI pixel, so everything stays on one grid.

import { age } from "./age.js";
import { pick } from "./lang.js";

const LINE = 9; // line height of the game's font
const WHITE = "#ffffff", GRAY = "#aaaaaa", GOLD = "#ffaa00", YELLOW = "#ffff55", AQUA = "#55ffff", TITLE = "#404040";

const plural = (lang, n, forms) => `${n} ${forms[new Intl.PluralRules(lang).select(n)] ?? forms.other}`;
const WORDS = {
  en: {
    loading: "Loading…", offline: "GitHub isn't responding right now.", hold: "On hold", was: "formerly", flip: "Scroll or ← → to turn the page",
    open: "Open", intro: "For work or just to say hi. Message me wherever you like.", live: "Live projects:", resume: "Résumé (PDF)",
    latest: "Latest commits", repos: "Public repositories", profile: "GitHub profile", pushed: "updated", day: "a day",
    total: (n) => `${plural("en", n, { one: "contribution", other: "contributions" })} in the last year`,
    weeks: (n) => `the last ${n} weeks`,
    born: (date) => `Born on ${date}`, birthday: "It's my birthday today!",
    age: ({ years, days, clock }) => `${plural("en", years, { one: "year", other: "years" })}, ${plural("en", days, { one: "day", other: "days" })} and ${clock}`,
    onDay: (date, n) => `${date}: ${n ? plural("en", n, { one: "contribution", other: "contributions" }) : "no contributions"}`
  },
  ru: {
    loading: "Загрузка…", offline: "GitHub сейчас не отвечает.", hold: "На паузе", was: "ранее", flip: "Листать: колесо или ← →",
    open: "Открыть", intro: "По работе или просто так. Пишите, где удобнее.", live: "Живые проекты:", resume: "Резюме (PDF)",
    latest: "Последние коммиты", repos: "Открытые репозитории", profile: "Профиль GitHub", pushed: "обновлён", day: "в день",
    total: (n) => `${plural("ru", n, { one: "коммит", few: "коммита", other: "коммитов" })} за год`,
    weeks: (n) => `последние ${plural("ru", n, { few: "недели", other: "недель" })}`,
    born: (date) => `Родился ${date}`, birthday: "Сегодня у меня день рождения!",
    age: ({ years, days, clock }) => `${plural("ru", years, { one: "год", few: "года", other: "лет" })}, ${plural("ru", days, { one: "день", few: "дня", other: "дней" })} и ${clock}`,
    onDay: (date, n) => `${date}: ${n ? plural("ru", n, { one: "коммит", few: "коммита", other: "коммитов" }) : "без коммитов"}`
  }
};

const BACKGROUNDS = {
  about: "gui/advancements/backgrounds/adventure", projects: "gui/advancements/backgrounds/stone", experience: "gui/advancements/backgrounds/husbandry",
  skills: "gui/advancements/backgrounds/nether", contact: "gui/advancements/backgrounds/end", github: "gui/advancements/backgrounds/stone"
};
// Icons beside the texts of the portfolio object, in the same order.
const ABOUT_ICONS = ["item/name_tag", "item/diamond_pickaxe", "item/nether_star", "item/writable_book", "item/emerald"];
const SKILL_ICONS = ["item/enchanted_book", "item/painting", "block/furnace_front_on", "block/bookshelf", "item/ender_eye", "item/redstone", "item/iron_pickaxe", "item/lead"];
const JOB_ICONS = ["item/brewing_stand", "item/ender_eye", "item/brush", "item/painting", "item/emerald", "item/wooden_pickaxe", "item/book"];
const CAKE = "item/cake", XP = "gui/sprites/hud/experience_bar_background", XP_FULL = "gui/sprites/hud/experience_bar_progress", GREEN = "#80ff20";
const HOLD_ICON = "item/clock_00";
// One block per day: the more contributions, the rarer the ore.
export const ORES = [[0, "block/stone"], [1, "block/coal_ore"], [3, "block/iron_ore"], [6, "block/gold_ore"], [10, "block/emerald_ore"], [20, "block/diamond_ore"]];
const FRAME = "gui/sprites/advancements/task_frame_unobtained", FRAME_LIT = "gui/sprites/advancements/task_frame_obtained";
const WINDOW = "gui/advancements/window", SLOT = "gui/sprites/container/slot";
const BUTTON = "gui/sprites/widget/button", BUTTON_LIT = "gui/sprites/widget/button_highlighted";
const BACK = "gui/sprites/widget/page_backward", BACK_LIT = "gui/sprites/widget/page_backward_highlighted";
const NEXT = "gui/sprites/widget/page_forward", NEXT_LIT = "gui/sprites/widget/page_forward_highlighted";
const CROSS = "gui/sprites/widget/cross_button", CROSS_LIT = "gui/sprites/widget/cross_button_highlighted";

const art = new Map();
const load = (name) => new Promise((resolve, reject) => {
  const image = new Image();
  image.onload = () => { art.set(name, image); resolve(); };
  image.onerror = () => reject(new Error(`texture ${name} is missing`));
  image.src = `./assets/minecraft/textures/${name}.png`;
});

// The sprites and the game's font; draw panels only after it has resolved.
export const panelArt = Promise.all([
  ...new Set([
    WINDOW, SLOT, CAKE, XP, XP_FULL, FRAME, FRAME_LIT, BUTTON, BUTTON_LIT, BACK, BACK_LIT, NEXT, NEXT_LIT, CROSS, CROSS_LIT,
    ...Object.values(BACKGROUNDS), ...ABOUT_ICONS, ...SKILL_ICONS, ...JOB_ICONS, HOLD_ICON, ...ORES.map(([, block]) => block)
  ])
].map(load).concat(
  new FontFace("Minecraft", "url(./assets/minecraft/font/minecraft.woff2)").load().then((face) => document.fonts.add(face))
));

const ruler = document.createElement("canvas").getContext("2d");
const measure = (text) => { ruler.font = "8px Minecraft"; return Math.ceil(ruler.measureText(text).width); };

// Splits a text into lines no wider than `width`; a word that is too long is cut.
function wrap(text, width) {
  const lines = [];
  let line = "";
  for (let word of text.split(" ")) {
    if (line && measure(`${line} ${word}`) <= width) { line += ` ${word}`; continue; }
    if (line) lines.push(line);
    while (measure(word) > width) {
      let end = word.length - 1;
      while (measure(word.slice(0, end)) > width) end -= 1;
      lines.push(word.slice(0, end));
      word = word.slice(end);
    }
    line = word;
  }
  if (line) lines.push(line);
  return lines;
}
function fit(text, width) {
  if (measure(text) <= width) return text;
  let end = text.length - 1;
  while (end > 0 && measure(`${text.slice(0, end).trimEnd()}…`) > width) end -= 1;
  return `${text.slice(0, end).trimEnd()}…`;
}
const shade = (hex) => `#${[1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) >> 2).toString(16).padStart(2, "0")).join("")}`;

class Painter {
  constructor(width, height, scale) {
    this.canvas = document.createElement("canvas");
    this.canvas.width = width * scale;
    this.canvas.height = height * scale;
    this.scale = scale;
    this.ctx = this.canvas.getContext("2d");
    this.ctx.imageSmoothingEnabled = false;
    this.ctx.scale(scale, scale);
    this.rects = []; // { x, y, w, h (canvas pixels), href | action, tip, lit }
  }

  rect(x, y, w, h, color) { this.ctx.fillStyle = color; this.ctx.fillRect(x, y, w, h); }
  sprite(name, x, y, w, h) {
    const image = art.get(name);
    if (image) this.ctx.drawImage(image, x, y, w ?? image.width, h ?? image.height);
  }

  // Cuts a sprite at the given source lines and stretches the pieces to the target lines.
  slices(name, sx, sy, dx, dy) {
    const image = art.get(name);
    if (!image) return;
    for (let i = 0; i + 1 < sx.length; i += 1) {
      for (let j = 0; j + 1 < sy.length; j += 1) {
        const w = dx[i + 1] - dx[i], h = dy[j + 1] - dy[j];
        if (w > 0 && h > 0) this.ctx.drawImage(image, sx[i], sy[j], sx[i + 1] - sx[i], sy[j + 1] - sy[j], dx[i], dy[j], w, h);
      }
    }
  }

  text(text, x, y, color = WHITE, { shadow = true, size = 1 } = {}) {
    // Pixel glyphs: the font size must be a multiple of 8 and the position whole.
    this.ctx.font = `${8 * size}px Minecraft`;
    this.ctx.textBaseline = "alphabetic";
    const base = Math.round(y) + 7 * size;
    if (shadow) { this.ctx.fillStyle = shade(color); this.ctx.fillText(text, Math.round(x) + size, base + size); }
    this.ctx.fillStyle = color;
    this.ctx.fillText(text, Math.round(x), base);
  }
  lines(list, x, y, color) { list.forEach((line, i) => this.text(line, x, y + i * LINE, color)); }

  icon(name, x, y) { this.sprite(SLOT, x, y); this.sprite(name, x + 1, y + 1, 16, 16); }

  // Registers a place to click. `lit` draws its look under the crosshair.
  hot(x, y, w, h, target, lit) {
    const s = this.scale;
    this.rects.push({ x: x * s, y: y * s, w: w * s, h: h * s, lit: lit ?? (() => this.outline(x, y, w, h)), ...target });
  }
  outline(x, y, w, h) {
    this.rect(x, y, w, 1, WHITE); this.rect(x, y + h - 1, w, 1, WHITE);
    this.rect(x, y, 1, h, WHITE); this.rect(x + w - 1, y, 1, h, WHITE);
  }

  button(label, x, y, w, target, h = 20) {
    const draw = (name) => {
      this.slices(name, [0, 3, 197, 200], [0, 3, 17, 20], [x, x + 3, x + w - 3, x + w], [y, y + 3, y + h - 3, y + h]);
      const text = fit(label, w - 8);
      this.text(text, x + Math.floor((w - measure(text)) / 2), y + Math.floor(h / 2) - 4);
    };
    draw(BUTTON);
    this.hot(x, y, w, h, target, () => draw(BUTTON_LIT));
  }
  // `around` widens the place to hit, for fingers.
  spriteButton(name, lit, x, y, w, h, target, around = 0) {
    this.sprite(name, x, y, w, h);
    this.hot(x - around, y - around, w + 2 * around, h + 2 * around, target, () => this.sprite(lit, x, y, w, h));
  }
}

// ---- Sections: each returns its pages as { title, draw(painter, box) } ----
// env: { lang, portfolio, github, imageOf(project), show(pageOf) }, box: { x, y, w, h } of the free area.

const inLang = (value, lang) => (value && typeof value === "object" && !Array.isArray(value) ? value[lang] ?? value.en : value);
const host = (url) => url.replace(/^(https?:\/\/|mailto:)/, "").replace(/\/$/, "");

// Puts blocks { h, gap (above it), draw(painter, y) } on as many pages as they need, spread out a little.
function paginate(blocks, height, gap) {
  const pages = [[]];
  let used = 0;
  for (const block of blocks) {
    const above = pages.at(-1).length ? block.gap ?? gap : 0;
    if (above && used + above + block.h > height || used && used + block.h > height) { pages.push([block]); used = block.h; continue; }
    used += above + block.h;
    pages.at(-1).push(block);
  }
  return pages.map((page) => {
    const free = height - page.reduce((sum, block, i) => sum + block.h + (i ? block.gap ?? gap : 0), 0);
    const extra = page.length > 1 ? Math.min(gap * 1.5, free / (page.length - 1)) : 0;
    const paint = (painter, top) => {
      let y = top;
      page.forEach((block, i) => {
        if (i) y += (block.gap ?? gap) + extra;
        block.draw(painter, Math.round(y));
        y += block.h;
      });
    };
    return Object.assign(paint, { height: Math.ceil(height - free + extra * (page.length - 1)) });
  });
}

function about({ lang, portfolio }, box) {
  const blocks = inLang(portfolio.about, lang).filter(Boolean).map((paragraph, i) => {
    const lines = wrap(paragraph, box.w - 26);
    const h = Math.max(18, lines.length * LINE);
    return { h, draw(p, y) {
      p.icon(ABOUT_ICONS[i] ?? "item/book", box.x, y);
      p.lines(lines, box.x + 26, y + Math.max(0, Math.floor((18 - lines.length * LINE) / 2)) + 1);
    } };
  });
  blocks.splice(1, 0, birth(lang, portfolio.born, box));
  return paginate(blocks, box.h, 6).map((draw) => ({ height: draw.height, ticking: true, draw: (p) => draw(p, box.y) }));
}

// The date of birth and the age, which grows every second: a level with its experience bar.
function birth(lang, born, box) {
  const words = WORDS[lang], x = box.x + 26, width = box.w - 26;
  const now = age();
  const date = new Date(`${born}T00:00:00Z`).toLocaleDateString(lang, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).replace(/\s*г\.$/, "");
  const lines = wrap(words.born(date), width);
  const counter = wrap(now.today ? words.birthday : words.age(now), width);
  const from = String(now.years), to = String(now.years + 1);
  const left = measure(from) + 4, bar = Math.min(182, width - left - measure(to) - 4);
  const text = (lines.length + counter.length) * LINE;
  return { h: text + 11, draw(p, y) {
    p.icon(CAKE, box.x, y + Math.floor((text + 11 - 18) / 2));
    p.lines(lines, x, y + 1, WHITE);
    p.lines(counter, x, y + 1 + lines.length * LINE, YELLOW);
    const top = y + text + 2;
    p.text(from, x, top, GREEN);
    p.text(to, x + left + bar + 4, top, GRAY);
    const full = Math.round(bar * now.progress);
    p.slices(XP, [0, 4, 178, 182], [0, 5], [x + left, x + left + 4, x + left + bar - 4, x + left + bar], [top + 1, top + 6]);
    p.ctx.save();
    p.ctx.beginPath(); p.ctx.rect(x + left, top + 1, full, 5); p.ctx.clip();
    p.slices(XP_FULL, [0, 4, 178, 182], [0, 5], [x + left, x + left + 4, x + left + bar - 4, x + left + bar], [top + 1, top + 6]);
    p.ctx.restore();
  } };
}

function skills({ lang, portfolio }, box) {
  const list = inLang(portfolio.skills, lang).map((line, i) => ({ icon: SKILL_ICONS[i] ?? "item/book", parts: line.split(" — ") }));
  const columns = box.w >= 300 ? 2 : 1;
  const w = Math.floor((box.w - 10 * (columns - 1)) / columns);
  const rows = [];
  for (let i = 0; i < list.length; i += columns) {
    const cards = list.slice(i, i + columns).map(({ icon, parts }) => ({ icon, name: parts[0], lines: wrap(parts[1] ?? "", w - 36) }));
    const h = Math.max(26, ...cards.map((card) => (card.lines.length + 1) * LINE + 2)) + 6;
    rows.push({ h, draw(p, y) {
      cards.forEach((card, column) => {
        const x = box.x + column * (w + 10);
        p.rect(x, y, w, h, "rgba(0,0,0,0.35)");
        p.sprite(FRAME_LIT, x + 2, y + 3);
        p.sprite(card.icon, x + 7, y + 8, 16, 16);
        p.text(fit(card.name, w - 36), x + 32, y + 4, YELLOW);
        p.lines(card.lines, x + 32, y + 15, WHITE);
      });
    } });
  }
  return paginate(rows, box.h, 4).map((draw) => ({ height: draw.height, draw: (p) => draw(p, box.y) }));
}

function contact({ lang, portfolio, finger }, box) {
  const words = WORDS[lang], tall = finger || 20;
  const { telegram, email, github } = portfolio.links;
  const center = (w) => box.x + Math.floor((box.w - w) / 2);
  const intro = wrap(words.intro, box.w);
  const blocks = [{ h: intro.length * LINE, draw: (p, y) => intro.forEach((line, i) => p.text(line, center(measure(line)), y + i * LINE, YELLOW)) }];
  const pairs = finger && box.w > box.h * 1.5; // two in a row where the panel is low
  const w = pairs ? Math.floor((box.w - 4) / 2) : Math.min(box.w, 300);
  const main = [["Telegram", telegram], ["Email", email], ["GitHub", github]].filter(([, href]) => href).map(([name, href]) => {
    const label = `${name}: ${host(href)}`;
    return { label: measure(label) <= w - 8 ? label : host(href), href };
  });
  if (portfolio.resume) main.push({ label: words.resume, href: portfolio.resume });
  if (pairs) for (let i = 0; i < main.length; i += 2) blocks.push({ h: tall, draw: (p, y) => main.slice(i, i + 2).forEach(({ label, href }, k) => p.button(label, box.x + k * (w + 4), y, w, { href }, tall)) });
  else for (const { label, href } of main) blocks.push({ h: tall, draw: (p, y) => p.button(label, center(w), y, w, { href }, tall) });

  const live = portfolio.projects.filter((project) => project.live && !project.paused).map(({ live: href, title }) => ({ label: /^https:\/\/(t\.me|github\.com)\//.test(href) ? title : host(href), href }));
  const cell = Math.max(...live.map(({ label }) => measure(label))) + 16;
  const rows = Math.ceil(live.length / Math.floor((box.w + 4) / (cell + 4)));
  const columns = Math.ceil(live.length / rows);
  blocks.push({ h: 12 + rows * (tall + 4) - 4, gap: 8, draw(p, y) {
    const left = center(columns * (cell + 4) - 4);
    p.text(words.live, left, y, GRAY);
    live.forEach(({ label, href }, i) => p.button(label, left + (i % columns) * (cell + 4), y + 12 + Math.floor(i / columns) * (tall + 4), cell, { href }, tall));
  } });
  return paginate(blocks, box.h, 4).map((draw) => ({ height: draw.height, draw: (p) => draw(p, box.y) }));
}

function tags(list, width) {
  const rows = [[]];
  let used = 0;
  for (const tag of list) {
    const w = measure(tag) + 8;
    if (used && used + w > width) { rows.push([]); used = 0; }
    rows.at(-1).push({ tag, x: used, w });
    used += w + 3;
  }
  return { h: rows.length * 14 - 1, draw(p, x, y) {
    rows.forEach((row, i) => row.forEach((item) => {
      p.rect(x + item.x, y + i * 14, item.w, 13, "#555555");
      p.rect(x + item.x + 1, y + i * 14 + 1, item.w - 2, 11, "#1c1c1c");
      p.text(item.tag, x + item.x + 4, y + i * 14 + 3, "#dddddd");
    }));
  } };
}

function projects({ lang, portfolio, imageOf, finger }, box) {
  const words = WORDS[lang];
  const screenshot = (p, project, x, y, w, h) => {
    p.rect(x, y, w, h, "#373737"); p.rect(x + 1, y + 1, w - 1, h - 1, WHITE); p.rect(x + 1, y + 1, w - 2, h - 2, "#101010");
    const image = imageOf(project);
    if (!image) { p.text(words.loading, x + Math.floor((w - measure(words.loading)) / 2), y + Math.floor(h / 2) - 4, GRAY); return; }
    const k = Math.min((w - 2) / image.width, (h - 2) / image.height);
    const iw = image.width * k, ih = image.height * k;
    p.ctx.imageSmoothingEnabled = true; p.ctx.imageSmoothingQuality = "high";
    p.ctx.drawImage(image, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
    p.ctx.imageSmoothingEnabled = false;
    if (project.live && !project.paused) p.hot(x, y, w, h, { href: project.live });
  };
  // Name, role, former name, dates and the pause mark.
  const head = (project, w) => {
    const size = measure(project.title) * 2 <= w ? 2 : 1;
    const role = wrap(inLang(project.role, lang), w);
    const notes = [project.was && `${words.was} ${project.was}`, inLang(project.dates, lang)].filter(Boolean).flatMap((note) => wrap(note, w));
    const hold = size * 9 + (role.length + notes.length) * LINE + 1;
    return { h: hold + (project.paused ? 20 : 0), draw(p, x, y) {
      p.text(project.title, x, y, WHITE, { size });
      p.lines(role, x, y + size * 9, YELLOW);
      p.lines(notes, x, y + size * 9 + role.length * LINE, GRAY);
      if (project.paused) { p.icon(HOLD_ICON, x, y + hold); p.text(words.hold, x + 23, y + hold + 5, GOLD); }
    } };
  };
  const textLines = (project, gap) => wrap(inLang(project.blurb, lang), box.w)
    .map((line, i) => ({ h: LINE, gap: i ? 0 : gap, draw: (p, y) => p.text(line, box.x, y) }));

  return portfolio.projects.flatMap((project) => {
    const links = project.live && !project.paused ? [{ label: `${words.open} ${host(project.live)}`, href: project.live }] : [];
    const page = (draw) => ({ title: project.title, project: project.slug, links, draw });

    // Upright panel: everything in one column, the screenshot as large as the text allows.
    if (box.h > box.w) {
      const top = head(project, box.w), chips = tags(pick(project.tags), box.w), text = textLines(project, 6);
      const full = Math.floor(box.w / 1.5), room = box.h - top.h - chips.h - text.length * LINE - 17;
      const h = room >= full * 0.6 ? Math.min(full, room) : full, w = Math.floor(h * 1.5);
      return paginate([
        { h, draw: (p, y) => screenshot(p, project, box.x + Math.floor((box.w - w) / 2), y, w, h) },
        { h: top.h, gap: 6, draw: (p, y) => top.draw(p, box.x, y) },
        { h: chips.h, gap: 5, draw: (p, y) => chips.draw(p, box.x, y) },
        ...text
      ], box.h, 0).map((draw) => page((p) => draw(p, box.y)));
    }

    // Wide panel: the screenshot with its tags on the left, the story on the right.
    // Of all sizes of the screenshot, the largest that leaves room for both.
    for (let shotW = Math.floor(box.w * 0.6); shotW > box.w * (finger ? 0.27 : 0.4); shotW -= 6) {
      const shotH = Math.floor(shotW / 1.5), chips = tags(pick(project.tags), shotW), right = box.w - shotW - 10;
      const top = head(project, right), blurb = wrap(inLang(project.blurb, lang), right);
      if (shotH + 5 + chips.h > box.h || top.h + 4 + blurb.length * LINE > box.h) continue;
      return [page((p) => {
        screenshot(p, project, box.x, box.y, shotW, shotH);
        chips.draw(p, box.x, box.y + shotH + 5);
        top.draw(p, box.x + shotW + 10, box.y);
        p.lines(blurb, box.x + shotW + 10, box.y + top.h + 4, WHITE);
      })];
    }

    // Small panel: first the screenshot, then the story.
    const w = Math.min(Math.floor(box.h * 1.5), Math.floor(box.w * 0.6)), h = Math.floor(w / 1.5), side = box.w - w - 8;
    const top = head(project, side), chips = tags(pick(project.tags), side), beside = top.h + 3 + chips.h <= box.h;
    const below = tags(pick(project.tags), box.w);
    const story = paginate([...(beside ? [] : [{ h: below.h, draw: (p, y) => below.draw(p, box.x, y) }]), ...textLines(project, 5)], box.h, 0);
    return [page((p) => {
      screenshot(p, project, box.x, box.y, w, h);
      top.draw(p, box.x + w + 8, box.y);
      if (beside) chips.draw(p, box.x + w + 8, box.y + top.h + 3);
    }), ...story.map((draw) => page((p) => draw(p, box.y)))];
  });
}

// "Jul 2026 — Present" -> "2026 — Present", "Aug — Sep 2023" -> "2023"
function yearsOf(dates) {
  const [from, to = ""] = dates.split(" — ");
  const year = (text) => /\d{4}/.exec(text)?.[0];
  const first = year(from) ?? year(to), last = year(to) ?? to;
  return last && last !== first ? `${first} — ${last}` : first ?? "";
}

function experience({ lang, portfolio, go }, box) {
  const words = WORDS[lang];
  const jobs = portfolio.experience;
  const wide = box.w >= 400;
  // Seven jobs need room: frames as on the advancement screen, plain slots where it is tight.
  const framed = box.h >= jobs.length * 27, cell = framed ? 26 : 18;
  const left = wide ? 160 : cell;
  const x = box.x + left + 10, w = box.w - left - 10;
  const step = Math.min(44, Math.floor((box.h - cell) / (jobs.length - 1)));
  const starts = [];
  const pages = [];
  jobs.forEach((job, index) => {
    const links = [job.live ?? []].flat().map((href, i, all) => ({ label: all.length > 1 ? host(href) : `${words.open} ${host(href)}`, href }));
    const company = inLang(job.company, lang);
    const name = measure(company) * 2 <= w ? [company] : wrap(company, w), size = name.length === 1 && measure(company) * 2 <= w ? 2 : 1;
    const lines = [
      ...wrap(inLang(job.role, lang) ?? "", w).map((line) => [line, YELLOW]),
      ...wrap([inLang(job.dates, lang), job.was && `${words.was} ${job.was}`].filter(Boolean).join(" · "), w).map((line) => [line, GRAY])
    ];
    const head = name.length * size * 9 + lines.length * LINE + 6;
    const bullets = inLang(job.bullets, lang).map((text) => {
      const list = wrap(text, w - 9);
      return { h: list.length * LINE, draw(p, y) { p.text("•", x, y, GOLD); p.lines(list, x + 9, y, WHITE); } };
    });
    starts.push(pages.length);
    for (const body of paginate(bullets, box.h - head, 3)) {
      pages.push({ title: company, key: `job-${index}`, links, draw(p) {
        timeline(p, index);
        name.forEach((line, i) => p.text(line, x, box.y + i * 9, WHITE, { size }));
        lines.forEach(([line, color], i) => p.text(line, x, box.y + name.length * size * 9 + i * LINE + 1, color));
        body(p, box.y + head);
      } });
    }
  });
  // The jobs as a chain of advancements, newest on top; the open one is lit.
  function timeline(p, current) {
    const middle = box.x + Math.floor(cell / 2), last = step * (jobs.length - 1);
    p.rect(middle - 1, box.y + 9, 3, last, "#000000"); p.rect(middle, box.y + 9, 1, last, WHITE);
    jobs.forEach((job, i) => {
      const y = box.y + i * step;
      if (framed) p.sprite(i === current ? FRAME_LIT : FRAME, box.x, y); else p.sprite(SLOT, box.x, y);
      p.sprite(JOB_ICONS[i] ?? "item/book", middle - 8, y + cell / 2 - 8, 16, 16);
      if (!framed && i === current) p.outline(box.x, y, cell, cell);
      if (wide) {
        const years = yearsOf(inLang(job.dates, lang) ?? "");
        const top = y + Math.floor((cell - LINE * (years ? 2 : 1)) / 2) + 1;
        p.text(fit(inLang(job.company, lang), left - cell - 5), box.x + cell + 5, top, i === current ? YELLOW : WHITE);
        p.text(years, box.x + cell + 5, top + LINE, GRAY);
      }
      const room = Math.floor((step - cell) / 2); // no gaps between them for a finger
      p.hot(box.x - 4, y - room, left + 8, cell + 2 * room, { action: () => go(starts[i]) }, () => p.outline(box.x, y, left, cell));
    });
  }
  return pages;
}

const ago = (date, lang) => {
  const minutes = Math.max(0, (Date.now() - Date.parse(date)) / 60000);
  const [value, unit] = minutes < 60 ? [minutes, "minute"] : minutes < 1440 ? [minutes / 60, "hour"]
    : minutes < 43200 ? [minutes / 1440, "day"] : minutes < 525600 ? [minutes / 43200, "month"] : [minutes / 525600, "year"];
  return new Intl.RelativeTimeFormat(lang, { numeric: "auto" }).format(-Math.floor(value), unit);
};

function github({ lang, portfolio, github: data, finger }, box) {
  const words = WORDS[lang];
  const links = [{ label: words.profile, href: portfolio.links.github }];
  if (!data?.calendar) {
    const note = data === null ? words.loading : words.offline;
    return [{ links, draw: (p) => p.text(note, box.x + Math.floor((box.w - measure(note)) / 2), box.y + Math.floor(box.h / 2) - 4, GRAY) }];
  }
  const newest = data.repos.find(({ name }) => name !== data.user);
  if (newest) links.push({ label: `${words.open} ${newest.name}`, href: newest.url });

  const narrow = box.w < 300;
  const rowH = narrow ? 2 * LINE : LINE, air = finger ? finger - rowH : 3; // between two rows
  const commitRow = (p, commit, y) => {
    const when = ago(commit.date, lang), end = measure(when);
    const repo = fit(commit.repo, narrow ? box.w - end - 8 : Math.min(96, Math.floor(box.w / 4))), start = narrow ? 0 : measure(repo) + 6;
    const below = narrow ? LINE : 0;
    p.text(repo, box.x, y + below, AQUA);
    p.text(fit(commit.message, box.w - start - (narrow ? 0 : end + 8)), box.x + start, y, WHITE);
    p.text(when, box.x + box.w - end, y + below, GRAY);
    p.hot(box.x - 3, y - Math.ceil(air / 2), box.w + 6, rowH + air, { href: commit.url });
  };

  // ---- The wall: weeks from left to right, days from top to bottom ----
  const { start, counts, total } = data.calendar;
  const day = (i) => new Date(Date.parse(start) + i * 86400000);
  const allWeeks = Math.ceil(counts.length / 7); // the calendar starts on a Sunday
  const totalText = words.total(total);
  const gap = narrow ? 5 : 8;
  const legend = ORES.map(([from, block], i) => {
    const next = ORES[i + 1]?.[0];
    const label = next === undefined ? `${from}+ ${words.day}` : next - from > 1 ? `${from}–${next - 1}` : `${from}`;
    return { block, label, w: measure(label) + 10 + gap };
  });
  let legendW = legend.reduce((sum, { w }) => sum + w, -gap);
  if (legendW > box.w) { // "a day" does not fit on a narrow panel
    const last = legend.at(-1), w = measure(`${ORES.at(-1)[0]}+`) + 10 + gap;
    legendW += w - last.w;
    Object.assign(last, { label: `${ORES.at(-1)[0]}+`, w });
  }
  const beside = measure(totalText) + 12 + legendW <= box.w;
  const below = beside ? 0 : 15; // room for the legend below the wall
  const size = !narrow && box.h >= 12 + 7 * 16 + below ? 16 : 8;
  const weeks = Math.min(allWeeks, Math.floor(box.w / size / 2) * 2, 28);
  const months = box.h >= 24 + 7 * size + below;
  const wallX = box.x + Math.floor((box.w - weeks * size) / 2), wallY = box.y + (months ? 24 : 12);
  const dayName = new Intl.DateTimeFormat(lang, { day: "numeric", month: "long", timeZone: "UTC" });
  const monthName = new Intl.DateTimeFormat(lang, { month: "short", timeZone: "UTC" });

  const step = rowH + air, under = wallY + 7 * size + 6 + (beside ? 0 : 13) + (finger ? Math.floor(air / 2) - 2 : 0);
  const beneath = Math.max(0, Math.floor((box.y + box.h - under + 3) / step)); // so many commits have room under the wall

  const wall = { title: words.weeks(weeks), links, draw(p) {
    p.text(totalText, box.x, box.y, YELLOW);
    let x = box.x + box.w - legendW, y = box.y;
    if (!beside) { x = box.x; y = wallY + 7 * size + 6; }
    for (const { block, label, w } of legend) {
      p.sprite(block, x, y - 1, 8, 8);
      p.text(label, x + 10, y, GRAY);
      x += w;
    }
    const first = (allWeeks - weeks) * 7;
    p.rect(wallX - 1, wallY - 1, weeks * size + 2, 7 * size + 2, "#000000");
    let labelled = -1;
    for (let i = first; i < counts.length; i += 1) {
      const column = Math.floor((i - first) / 7), x0 = wallX + column * size, y0 = wallY + (i % 7) * size;
      p.sprite(ORES.findLast(([from]) => counts[i] >= from)[1], x0, y0, size, size);
      p.hot(x0, y0, size, size, { tip: words.onDay(dayName.format(day(i)), counts[i]) });
      const month = day(i).getUTCMonth();
      if (months && i % 7 === 0 && month !== labelled && day(i).getUTCDate() <= 7 && column < weeks - 1) {
        labelled = month;
        p.text(monthName.format(day(i)).replace(".", ""), x0, wallY - 11, GRAY);
      }
    }
    data.commits.slice(0, beneath).forEach((commit, i) => commitRow(p, commit, under + i * step));
  } };

  const list = (title, rows) => paginate(rows, box.h - 14, finger ? 0 : 3).map((draw) => ({ title, links, draw(p) {
    p.text(title, box.x, box.y, YELLOW);
    draw(p, box.y + 14);
  } }));
  const rest = data.commits.slice(beneath), alone = rest.length % Math.floor((box.h - 14) / finger) === 1; // no page for one of them
  const commits = list(words.latest, (finger ? rest.slice(0, rest.length - Number(alone)) : data.commits).map((commit) => ({ h: finger || rowH + 2, draw: (p, y) => commitRow(p, commit, y + (finger ? Math.ceil(air / 2) : 1)) })));
  const repos = list(words.repos, data.repos.map((repo) => ({ h: finger || rowH + 2, draw(p, top) {
    const y = top + (finger ? Math.ceil(air / 2) - 1 : 0);
    const date = ago(repo.pushed, lang), long = `${words.pushed} ${date}`;
    const when = narrow && measure(repo.language) + 8 + measure(long) > box.w ? date : long, end = measure(when), below = narrow ? LINE : 0;
    const name = fit(repo.name, narrow ? box.w : box.w - end - 60);
    p.text(name, box.x, y + 1, WHITE);
    p.text(repo.language, box.x + (narrow ? 0 : measure(name) + 8), y + 1 + below, AQUA);
    p.text(when, box.x + box.w - end, y + 1 + below, GRAY);
    p.hot(box.x - 3, y + 1 - Math.ceil(air / 2), box.w + 6, rowH + air, { href: repo.url });
  } })));
  return [wall, ...commits, ...repos];
}

const BUILDERS = { about, projects, experience, skills, contact, github };

// How big the panel is in GUI pixels, and how many pixels of the picture one of them takes.
// width and height are those of the picture, ratio is its number of pixels per CSS pixel.
export function panelSize(width, height, ratio, touch) {
  // On phones about 1.5 CSS pixels, also where the picture has been made coarser to keep it smooth.
  const whole = Math.max(1, Math.round(1.5 * ratio)), px = touch ? (Math.abs(whole / ratio - 1.5) < 0.2 ? whole : 1.5 * ratio) : Math.max(2, Math.floor(Math.min(width / 533, height / 300)));
  const upright = height > width;
  return {
    px, finger: touch ? Math.ceil(44 * ratio / px) : 0, // a finger needs 44 CSS pixels
    w: Math.max(200, Math.min(touch ? 540 : 480, Math.floor(width * (touch ? 0.94 : 0.86) / px))),
    h: Math.max(150, Math.min(upright ? 460 : 300, Math.floor(height * (touch ? (upright ? 0.82 : 0.9) : 0.74) / px)))
  };
}

// ---- Name tags in the world: { canvas, width, height }, sizes in font pixels ----
function tag(lines, pad) {
  const width = Math.max(...lines.map(({ text, size }) => measure(text) * size)) + 2 * pad;
  const height = lines.reduce((sum, { size }) => sum + LINE * size, 2 * pad - 1);
  const p = new Painter(width, height, 6);
  p.rect(0, 0, width, height, "rgba(0,0,0,0.45)");
  let y = pad;
  for (const { text, size, color } of lines) {
    p.text(text, (width - measure(text) * size) / 2, y, color, { size });
    y += LINE * size;
  }
  return { canvas: p.canvas, width, height };
}
export const nameTag = (text) => tag([{ text, size: 1, color: WHITE }], 2);
export const linesTag = (lines) => tag(lines.map((text) => ({ text, size: 1, color: WHITE })), 2); // what somebody says, over their head (src/features/multi.js)
export function namePlaque(portfolio, lang) {
  const { canvas, width, height } = tag([
    { text: inLang(portfolio.owner, lang), size: 3, color: YELLOW },
    { text: inLang(portfolio.role, lang), size: 2, color: WHITE },
    { text: "@akasymov", size: 2, color: AQUA }
  ], 5);
  return { canvas, width: width / 2, height: height / 2 };
}

// Draws one page. section: an entry of SECTIONS in main.js. env: { lang, portfolio,
// github, imageOf(project), go(page), close() }; github is null while it loads and
// false when it failed. Returns { canvas, rects, pages, page, project, key, hover(rect | null),
// ticking (it shows the time and wants to be drawn anew every second) }.
export function drawPanel(section, page, env, { w, h, scale, finger = 0 }) {
  env.finger = finger; // so high are buttons and rows on phones, 0 with a mouse
  const words = WORDS[env.lang];
  const boxFor = (footer) => ({ x: 16, y: 24, w: w - 32, h: h - 39 - footer });
  // The footer holds the link buttons and the page arrows: in one row, or in two on a
  // narrow panel. Without either there is none.
  const arrow = env.touch ? { w: 46, h: 26 } : { w: 23, h: 13 };
  const tall = finger || 20, rowH = finger ? finger + 4 : 21;
  let pages = BUILDERS[section.id](env, boxFor(0));
  const hasLinks = pages.some(({ links }) => links?.length), paged = pages.length > 1;
  const pager = 2 * arrow.w + 12 + measure("00/00");
  const linkW = ({ label }) => Math.max(80, measure(label) + 16);
  const stacked = hasLinks && pages.some(({ links = [] }) => links.reduce((sum, link) => sum + linkW(link) + 4, 0) > w - 14 - pager);
  const footer = hasLinks || paged ? (stacked ? rowH + tall + 2 : rowH) : 0;
  if (footer) pages = BUILDERS[section.id](env, boxFor(footer));
  else if (pages[0].height) { // a short text gets a low panel
    h -= boxFor(0).h - pages[0].height;
    pages = BUILDERS[section.id](env, boxFor(0));
  }
  const p = new Painter(w, h, scale);
  page = Math.min(page, pages.length - 1);
  const { title, project, key = project, links = [], ticking = false, draw } = pages[page];

  // Background tiles, darkened so that the text stands out; then the content; then
  // the window over both, as the game draws its advancement screen.
  const inner = { x: 9, y: 18, w: w - 18, h: h - 27 - footer };
  p.ctx.save();
  p.ctx.beginPath(); p.ctx.rect(inner.x, inner.y, inner.w, inner.h); p.ctx.clip();
  for (let x = inner.x; x < inner.x + inner.w; x += 16) for (let y = inner.y; y < inner.y + inner.h; y += 16) p.sprite(BACKGROUNDS[section.id], x, y);
  p.rect(inner.x, inner.y, inner.w, inner.h, "rgba(0,0,0,0.62)");
  p.ctx.restore();
  p.slices(WINDOW, [0, 15, 237, 252], [0, 24, 124, 133, 135, 140], [0, 15, w - 15, w], [0, 24, h - footer - 16, h - footer - 7, h - 5, h]);
  draw(p, boxFor(footer));

  const name = inLang(section.title, env.lang);
  p.text(fit(title && title !== name ? `${name}: ${title}` : name, w - 34), 8, 6, TITLE, { shadow: false });
  p.spriteButton(CROSS, CROSS_LIT, w - 18, 2, 14, 14, { action: env.close }, env.touch ? 9 : 0);

  let right = w - 7;
  if (paged) {
    const count = `${page + 1}/${pages.length}`, y = h - 5 - Math.ceil(rowH / 2) - Math.floor(arrow.h / 2), around = env.touch ? 3 : 2;
    const middle = stacked ? Math.floor(w / 2) : w - 7 - Math.floor(pager / 2);
    const from = middle - Math.floor(pager / 2), to = from + pager;
    p.spriteButton(BACK, BACK_LIT, from, y, arrow.w, arrow.h, { action: () => env.go(page - 1) }, around);
    p.spriteButton(NEXT, NEXT_LIT, to - arrow.w, y, arrow.w, arrow.h, { action: () => env.go(page + 1) }, around);
    p.text(count, middle - Math.floor(measure(count) / 2), y + Math.floor(arrow.h / 2) - 3, TITLE, { shadow: false });
    if (!stacked) right = from - 4;
  }
  if (links.length) {
    const y = h - 6 - footer + (stacked ? 0 : Math.floor((rowH - tall - 1) / 2)) + 1;
    const free = right - 7 - 4 * (links.length - 1), wanted = links.reduce((sum, link) => sum + linkW(link), 0);
    let x = 7;
    for (const link of links) {
      const width = Math.floor(stacked || wanted > free ? free / links.length : linkW(link));
      p.button(link.label, x, y, width, { href: link.href }, tall);
      x += width + 4;
    }
  } else if (paged && !env.touch && measure(words.flip) < right - 9) p.text(words.flip, 9, h - 20, TITLE, { shadow: false });

  // Redraws only the places that change. Returns whether the canvas changed.
  let hovered = null, clean = null, dirty = [];
  const tooltip = (rect) => {
    const tw = measure(rect.tip) + 8, x = Math.max(2, Math.min(w - tw - 2, Math.round(rect.x / scale) - 4)), y = Math.max(2, Math.round(rect.y / scale) - 19);
    p.rect(x, y + 1, tw, 14, "#100010"); p.rect(x + 1, y, tw - 2, 16, "#100010");
    p.rect(x + 1, y + 1, tw - 2, 1, "#2c0863"); p.rect(x + 1, y + 14, tw - 2, 1, "#24075a");
    p.rect(x + 1, y + 1, 1, 14, "#2c0863"); p.rect(x + tw - 2, y + 1, 1, 14, "#2c0863");
    p.text(rect.tip, x + 4, y + 4);
    return { x: x * scale, y: y * scale, w: tw * scale, h: 16 * scale };
  };
  const hover = (rect) => {
    if (rect === hovered) return false;
    if (!clean) {
      clean = Object.assign(document.createElement("canvas"), { width: p.canvas.width, height: p.canvas.height });
      clean.getContext("2d").drawImage(p.canvas, 0, 0);
    }
    p.ctx.save(); p.ctx.resetTransform();
    for (const d of dirty) { p.ctx.clearRect(d.x, d.y, d.w, d.h); p.ctx.drawImage(clean, d.x, d.y, d.w, d.h, d.x, d.y, d.w, d.h); }
    p.ctx.restore();
    dirty = rect ? [rect] : [];
    rect?.lit();
    if (rect?.tip) dirty.push(tooltip(rect));
    hovered = rect;
    return true;
  };
  return { canvas: p.canvas, rects: p.rects, pages: pages.length, page, project, key, ticking, hover, scale, inner };
}
