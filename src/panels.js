// Draws the lantern panels as Minecraft screens on a canvas.
//
// All positions are in GUI pixels: one pixel of the game's font and sprites. The
// canvas has `scale` real pixels per GUI pixel, so everything stays on one grid.

const LINE = 9; // line height of the game's font
const WHITE = "#ffffff", GRAY = "#aaaaaa", GOLD = "#ffaa00", YELLOW = "#ffff55", AQUA = "#55ffff", TITLE = "#404040";

const WORDS = {
  en: {
    loading: "Loading…", offline: "GitHub is not answering right now.", hold: "On hold", flip: "Scroll or ← → to turn the page",
    open: "Open", intro: "Let's build something together.", live: "Live work:", latest: "Latest commits", repos: "Public repositories",
    total: (n) => `Contributions in the last year: ${n}`, weeks: (n) => `Last ${n} weeks, one block per day`,
    profile: "GitHub profile", pushed: "updated", day: "a day"
  },
  ru: {
    loading: "Загрузка…", offline: "GitHub сейчас не отвечает.", hold: "На паузе", flip: "Колесо или ← → — листать",
    open: "Открыть", intro: "Давайте создадим что-то вместе.", live: "Работают сейчас:", latest: "Последние коммиты", repos: "Открытые репозитории",
    total: (n) => `Вкладов за последний год: ${n}`, weeks: (n) => `Последние недели: ${n}, один блок — один день`,
    profile: "Профиль GitHub", pushed: "обновлён", day: "в день"
  }
};

const BACKGROUNDS = {
  about: "gui/advancements/backgrounds/adventure", projects: "gui/advancements/backgrounds/stone", experience: "gui/advancements/backgrounds/husbandry",
  skills: "gui/advancements/backgrounds/nether", contact: "gui/advancements/backgrounds/end", github: "gui/advancements/backgrounds/stone"
};
// Icons beside the texts of the portfolio object, in the same order.
const ABOUT_ICONS = ["item/name_tag", "item/nether_star", "item/diamond_pickaxe", "item/writable_book", "item/emerald"];
const SKILL_ICONS = ["item/enchanted_book", "item/painting", "block/furnace_front_on", "block/bookshelf", "item/ender_eye", "item/redstone", "item/iron_pickaxe", "item/lead"];
const JOB_ICONS = ["item/compass_16", "item/brush", "item/goat_horn", "item/emerald", "item/book"];
// One block per day: the more contributions, the rarer the ore.
const ORES = [[0, "block/stone"], [1, "block/coal_ore"], [3, "block/iron_ore"], [6, "block/gold_ore"], [10, "block/diamond_ore"]];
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
    WINDOW, SLOT, FRAME, FRAME_LIT, BUTTON, BUTTON_LIT, BACK, BACK_LIT, NEXT, NEXT_LIT, CROSS, CROSS_LIT,
    ...Object.values(BACKGROUNDS), ...ABOUT_ICONS, ...SKILL_ICONS, ...JOB_ICONS, ...ORES.map(([, block]) => block)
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

  button(label, x, y, w, target) {
    const draw = (name) => {
      this.slices(name, [0, 3, 197, 200], [0, 20], [x, x + 3, x + w - 3, x + w], [y, y + 20]);
      const text = fit(label, w - 8);
      this.text(text, x + Math.floor((w - measure(text)) / 2), y + 6);
    };
    draw(BUTTON);
    this.hot(x, y, w, 20, target, () => draw(BUTTON_LIT));
  }
  spriteButton(name, lit, x, y, w, h, target) {
    this.sprite(name, x, y);
    this.hot(x, y, w, h, target, () => this.sprite(lit, x, y));
  }
}

// ---- Sections: each returns its pages as { title, draw(painter, box) } ----
// env: { lang, portfolio, github, imageOf(project), show(pageOf) }, box: { x, y, w, h } of the free area.

const inLang = (value, lang) => (value && typeof value === "object" && !Array.isArray(value) ? value[lang] ?? value.en : value);
const host = (url) => url.replace(/^(https?:\/\/|mailto:)/, "").replace(/\/$/, "");

// Puts blocks { h, draw(painter, y) } on as many pages as they need, spread out a little.
function paginate(blocks, height, gap) {
  const pages = [[]];
  let used = 0;
  for (const block of blocks) {
    const page = pages.at(-1);
    if (page.length && used + gap + block.h > height) { pages.push([block]); used = block.h; continue; }
    used += (page.length ? gap : 0) + block.h;
    page.push(block);
  }
  return pages.map((page) => {
    const free = height - page.reduce((sum, block) => sum + block.h, 0);
    const space = Math.min(gap * 2.5, page.length > 1 ? free / (page.length - 1) : 0);
    return (painter, top) => {
      let y = top;
      for (const block of page) { block.draw(painter, Math.round(y)); y += block.h + space; }
    };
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
  return paginate(blocks, box.h, 6).map((draw) => ({ draw: (p) => draw(p, box.y) }));
}

function skills({ lang, portfolio }, box) {
  const list = inLang(portfolio.skills, lang).map((line, i) => ({ icon: SKILL_ICONS[i] ?? "item/book", parts: line.split(" — ") }));
  const w = Math.floor((box.w - 10) / 2);
  const rows = [];
  for (let i = 0; i < list.length; i += 2) {
    const cards = list.slice(i, i + 2).map(({ icon, parts }) => ({ icon, name: parts[0], lines: wrap(parts[1] ?? "", w - 36) }));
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
  return paginate(rows, box.h, 4).map((draw) => ({ draw: (p) => draw(p, box.y) }));
}

function contact({ lang, portfolio }, box) {
  const words = WORDS[lang];
  const { telegram, email, github } = portfolio.links;
  const blocks = [{ h: LINE, draw: (p, y) => p.text(words.intro, box.x + Math.floor((box.w - measure(words.intro)) / 2), y, YELLOW) }];
  const w = Math.min(box.w, 300);
  for (const [label, href] of [["Telegram", telegram], ["Email", email], ["GitHub", github]]) {
    blocks.push({ h: 20, draw: (p, y) => p.button(`${label}: ${host(href)}`, box.x + Math.floor((box.w - w) / 2), y, w, { href }) });
  }
  const live = portfolio.projects.filter((project) => project.live && !project.paused);
  const cell = Math.min(90, Math.floor((box.w - 4 * (live.length - 1)) / live.length));
  blocks.push({ h: 32, draw(p, y) {
    const left = box.x + Math.floor((box.w - live.length * (cell + 4) + 4) / 2);
    p.text(words.live, left, y, GRAY);
    live.forEach((project, i) => p.button(host(project.live), left + i * (cell + 4), y + 12, cell, { href: project.live }));
  } });
  return paginate(blocks, box.h, 3).map((draw) => ({ draw: (p) => draw(p, box.y) }));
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

function projects({ lang, portfolio, imageOf }, box) {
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
  };
  return portfolio.projects.flatMap((project) => {
    const title = project.title;
    const links = project.live && !project.paused ? [{ label: `${words.open} ${host(project.live)}`, href: project.live }] : [];
    const textOf = (width) => wrap(inLang(project.blurb, lang), width);
    // Name, role and the pause mark; returns the height used.
    const head = (p, x, y, w) => {
      const size = measure(title) * 2 <= w ? 2 : 1;
      p.text(title, x, y, WHITE, { size });
      const role = wrap(inLang(project.role, lang), w);
      p.lines(role, x, y + size * 9, YELLOW);
      const hold = size * 9 + role.length * LINE + 2;
      if (project.paused) { p.icon("item/compass_16", x, y + hold); p.text(words.hold, x + 23, y + hold + 5, GOLD); }
      return hold + (project.paused ? 22 : 2);
    };
    // Wide panel: the screenshot with its tags on the left, the story on the right.
    const left = tags(project.tags, Math.floor(box.w * 0.54));
    const shotH = Math.min(box.h - left.h - 5, Math.floor(box.w * 0.54 / 1.5)), shotW = Math.floor(shotH * 1.5);
    const right = box.w - shotW - 10, blurb = textOf(right);
    const headH = 18 + wrap(inLang(project.role, lang), right).length * LINE + 4 + (project.paused ? 20 : 0);
    if (headH + blurb.length * LINE <= box.h && right > 150) {
      return [{ title, links, draw(p) {
        screenshot(p, project, box.x, box.y, shotW, shotH);
        tags(project.tags, shotW).draw(p, box.x, box.y + shotH + 5);
        const y = box.y + head(p, box.x + shotW + 10, box.y, right);
        p.lines(blurb, box.x + shotW + 10, y, WHITE);
      } }];
    }
    // Small panel: first the screenshot, then the story.
    const w = Math.min(Math.floor(box.h * 1.5), Math.floor(box.w * 0.62)), h = Math.floor(w / 1.5), side = box.w - w - 8;
    const story = paginate(textOf(box.w).map((line) => ({ h: LINE, draw: (p, y) => p.text(line, box.x, y) })), box.h, 0);
    return [{ title, links, draw(p) {
      screenshot(p, project, box.x, box.y, w, h);
      const top = head(p, box.x + w + 8, box.y, side);
      tags(project.tags, side).draw(p, box.x + w + 8, box.y + top);
    } }, ...story.map((draw) => ({ title, links, draw: (p) => draw(p, box.y) }))];
  });
}

function experience({ lang, portfolio, go }, box) {
  const jobs = portfolio.experience;
  const wide = box.w >= 400;
  const left = wide ? 142 : 26;
  const x = box.x + left + 12, w = box.w - left - 12;
  const step = Math.min(44, Math.floor((box.h - 26) / (jobs.length - 1)));
  const starts = [];
  const pages = [];
  jobs.forEach((job, index) => {
    const links = job.live ? [{ label: `${WORDS[lang].open} ${host(job.live)}`, href: job.live }] : [];
    const company = inLang(job.company, lang);
    const size = wide && measure(company) * 2 <= w ? 2 : 1;
    const head = size * 9 + (job.role ? LINE + 1 : 0) + (job.dates ? LINE + 1 : 0) + 4;
    const bullets = inLang(job.bullets, lang).map((text) => {
      const lines = wrap(text, w - 9);
      return { h: lines.length * LINE, draw(p, y) { p.text("•", x, y, GOLD); p.lines(lines, x + 9, y, WHITE); } };
    });
    starts.push(pages.length);
    for (const body of paginate(bullets, box.h - head, wide ? 4 : 2)) {
      pages.push({ title: company, links, draw(p) {
        timeline(p, index);
        let y = box.y;
        p.text(company, x, y, WHITE, { size }); y += size * 9;
        if (job.role) { p.text(fit(inLang(job.role, lang), w), x, y, YELLOW); y += LINE + 1; }
        if (job.dates) { p.text(fit(inLang(job.dates, lang), w), x, y, GRAY); y += LINE + 1; }
        body(p, y + 4);
      } });
    }
  });
  // The jobs as a chain of advancements, newest on top; the open one is lit.
  function timeline(p, current) {
    const last = box.y + step * (jobs.length - 1);
    p.rect(box.x + 12, box.y + 13, 3, last - box.y, "#000000"); p.rect(box.x + 13, box.y + 13, 1, last - box.y, WHITE);
    jobs.forEach((job, i) => {
      const y = box.y + i * step;
      p.sprite(i === current ? FRAME_LIT : FRAME, box.x, y);
      p.sprite(JOB_ICONS[i] ?? "item/book", box.x + 5, y + 5, 16, 16);
      if (wide) {
        const dates = job.dates ? inLang(job.dates, lang).replace(" — ", " —\n").split("\n") : [];
        const top = y + Math.floor((26 - LINE * (1 + dates.length)) / 2) + 1;
        p.text(fit(inLang(job.company, lang), left - 32), box.x + 32, top, i === current ? YELLOW : WHITE);
        p.lines(dates, box.x + 32, top + LINE, GRAY);
      }
      p.hot(box.x, y, wide ? left : 26, 26, { action: () => go(starts[i]) });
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

function github({ lang, portfolio, github: data }, box) {
  const words = WORDS[lang];
  const links = [{ label: words.profile, href: portfolio.links.github }];
  if (!data?.calendar) {
    const note = data === null ? words.loading : words.offline;
    return [{ links, draw: (p) => p.text(note, box.x + Math.floor((box.w - measure(note)) / 2), box.y + Math.floor(box.h / 2) - 4, GRAY) }];
  }
  links.push({ label: data.repos[0].name, href: data.repos[0].url });

  const commitRow = (p, commit, y) => {
    const when = ago(commit.date, lang), end = measure(when), repo = fit(commit.repo, Math.min(96, Math.floor(box.w / 4)));
    const start = measure(repo) + 6;
    p.text(repo, box.x, y, AQUA);
    p.text(fit(commit.message, box.w - start - end - 8), box.x + start, y, WHITE);
    p.text(when, box.x + box.w - end, y, GRAY);
    p.hot(box.x - 3, y - 2, box.w + 6, 12, { href: commit.url });
  };

  // ---- The wall: weeks from left to right, days from top to bottom ----
  const { start, counts, total } = data.calendar;
  const day = (i) => new Date(Date.parse(start) + i * 86400000);
  const allWeeks = Math.ceil(counts.length / 7); // the calendar starts on a Sunday
  const size = box.h >= 12 + 7 * 16 ? 16 : 8;
  const weeks = Math.min(allWeeks, Math.floor(box.w / size), 28);
  const months = box.h >= 24 + 7 * size;
  const wallX = box.x + Math.floor((box.w - weeks * size) / 2), wallY = box.y + (months ? 24 : 12);
  const oreOf = (count) => ORES.findLast(([from]) => count >= from)[1];
  const dayName = new Intl.DateTimeFormat(lang, { day: "numeric", month: "long", timeZone: "UTC" });
  const monthName = new Intl.DateTimeFormat(lang, { month: "short", timeZone: "UTC" });

  const wall = { title: words.weeks(weeks), links, draw(p) {
    const totalText = words.total(total);
    p.text(totalText, box.x, box.y, YELLOW);
    // Legend, as far as it fits on the same line.
    let x = box.x + box.w;
    for (const [i, [from, block]] of [...ORES.entries()].reverse()) {
      const next = ORES[i + 1]?.[0];
      const label = next === undefined ? `${from}+ ${words.day}` : next - from > 1 ? `${from}–${next - 1}` : `${from}`;
      const w = measure(label) + 18;
      if (x - w < box.x + measure(totalText) + 10) break;
      x -= w;
      p.sprite(block, x, box.y - 1, 8, 8);
      p.text(label, x + 10, box.y, GRAY);
    }
    const first = (allWeeks - weeks) * 7;
    p.rect(wallX - 1, wallY - 1, weeks * size + 2, 7 * size + 2, "#000000");
    let labelled = -1;
    for (let i = first; i < counts.length; i += 1) {
      const column = Math.floor((i - first) / 7), x0 = wallX + column * size, y0 = wallY + (i % 7) * size;
      p.sprite(oreOf(counts[i]), x0, y0, size, size);
      p.hot(x0, y0, size, size, { tip: `${dayName.format(day(i))}: ${counts[i]}` });
      const month = day(i).getUTCMonth();
      if (months && i % 7 === 0 && month !== labelled && day(i).getUTCDate() <= 7 && column < weeks - 1) {
        labelled = month;
        p.text(monthName.format(day(i)).replace(".", ""), x0, wallY - 11, GRAY);
      }
    }
    const below = wallY + 7 * size + 6;
    data.commits.slice(0, Math.max(0, Math.floor((box.y + box.h - below + 3) / 12))).forEach((commit, i) => commitRow(p, commit, below + i * 12));
  } };

  const list = (title, rows) => paginate(rows, box.h - 14, 3).map((draw) => ({ title, links, draw(p) {
    p.text(title, box.x, box.y, YELLOW);
    draw(p, box.y + 14);
  } }));
  const commits = list(words.latest, data.commits.map((commit) => ({ h: 11, draw: (p, y) => commitRow(p, commit, y + 1) })));
  const repos = list(words.repos, data.repos.map((repo) => ({ h: 11, draw(p, y) {
    const when = `${words.pushed} ${ago(repo.pushed, lang)}`, end = measure(when);
    const name = fit(repo.name, box.w - end - 60);
    p.text(name, box.x, y + 1, WHITE);
    p.text(fit(repo.language, box.w - end - measure(name) - 16), box.x + measure(name) + 8, y + 1, AQUA);
    p.text(when, box.x + box.w - end, y + 1, GRAY);
    p.hot(box.x - 3, y - 1, box.w + 6, 12, { href: repo.url });
  } })));
  return [wall, ...commits, ...repos];
}

const BUILDERS = { about, projects, experience, skills, contact, github };

// How big the panel is in GUI pixels, and how many device pixels one of them takes.
// width and height are those of the view in device pixels, ratio is devicePixelRatio.
export function panelSize(width, height, ratio, touch) {
  const px = Math.max(touch ? Math.ceil(1.5 * ratio) : 2, Math.floor(Math.min(width / 615, height / 342)));
  return {
    px,
    w: Math.max(240, Math.min(480, Math.floor(width * (touch ? 0.7 : 0.86) / px))),
    h: Math.max(150, Math.min(260, Math.floor(height * (touch ? 0.86 : 0.76) / px)))
  };
}

// Draws one page. section: an entry of LANTERN_SECTIONS. env: { lang, portfolio,
// github, imageOf(project), go(page), close() }; github is null while it loads and
// false when it failed. Returns { canvas, rects, pages, page, hover(rect | null) }.
export function drawPanel(section, page, env, { w, h, scale }) {
  const p = new Painter(w, h, scale);
  const words = WORDS[env.lang];
  const boxFor = (footer) => ({ x: 16, y: 24, w: w - 32, h: h - 39 - footer });
  // The footer is there only when there is something to put on it.
  let footer = 0;
  let pages = BUILDERS[section.id](env, boxFor(0));
  if (pages.length > 1 || pages[0].links?.length) { footer = 21; pages = BUILDERS[section.id](env, boxFor(footer)); }
  page = Math.min(page, pages.length - 1);
  const { title, links = [], draw } = pages[page];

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
  p.spriteButton(CROSS, CROSS_LIT, w - 18, 2, 14, 14, { action: env.close });

  if (footer) {
    let right = w - 7;
    if (pages.length > 1) {
      const count = `${page + 1}/${pages.length}`, room = measure(`${pages.length}/${pages.length}`);
      p.spriteButton(NEXT, NEXT_LIT, right - 23, h - 23, 23, 13, { action: () => env.go(page + 1) });
      p.text(count, right - 29 - room + Math.floor((room - measure(count)) / 2), h - 20, TITLE, { shadow: false });
      p.spriteButton(BACK, BACK_LIT, right - 58 - room, h - 23, 23, 13, { action: () => env.go(page - 1) });
      right -= 64 + room;
    }
    let x = 7;
    const widest = Math.floor((right - x - 4 * (links.length - 1)) / Math.max(1, links.length));
    for (const { label, href } of links) {
      const width = Math.min(widest, Math.max(80, measure(label) + 16));
      p.button(label, x, h - 26, width, { href });
      x += width + 4;
    }
    if (!links.length && measure(words.flip) < right - x) p.text(words.flip, x + 2, h - 20, TITLE, { shadow: false });
  }

  // Redraws only the place under the crosshair. Returns whether the canvas changed.
  let hovered = null, under = null;
  const hover = (rect) => {
    if (rect === hovered) return false;
    p.ctx.save(); p.ctx.resetTransform();
    if (hovered) p.ctx.drawImage(under, hovered.x, hovered.y);
    if (rect) {
      under = Object.assign(document.createElement("canvas"), { width: rect.w, height: rect.h });
      under.getContext("2d").drawImage(p.canvas, rect.x, rect.y, rect.w, rect.h, 0, 0, rect.w, rect.h);
    }
    p.ctx.restore();
    rect?.lit();
    hovered = rect;
    return true;
  };
  return { canvas: p.canvas, rects: p.rects, pages: pages.length, page, hover };
}
