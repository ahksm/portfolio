// What the own model reads for one turn, counted in its own tokens (Ollama's prompt_eval_count, which counts the whole
// prompt every time). Builds the real messages with the variant's worker/talk.js (conversation() and prompt(), imported,
// never copied) for three villagers after a six-turn chat, then asks with num_predict 1 for parts of it, so that the
// differences give the share of the instructions, the history, the note about the place and the last message.
// usage: node work/npc-eval/budget.mjs [--variant <worktree>] [--max] [--sections] [--overflow]
//   --max       every message of the chat as long as the Worker lets it be (300 characters), the ceiling of today
//   --sections  the instructions of one villager cut by their headings, each counted
//   --overflow  a chat longer than num_ctx: does Ollama keep the system prompt, and what does it drop?
//   --no-chats  only the parts asked for above
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chat, LINE } from "./own.mjs";

const flags = Object.fromEntries(process.argv.slice(2).map((arg, i, all) => (arg.startsWith("--") ? [arg.slice(2), all[i + 1]?.startsWith("--") || all[i + 1] === undefined ? true : all[i + 1]] : null)).filter(Boolean));
const variant = resolve(typeof flags.variant === "string" ? flags.variant : new URL("../..", import.meta.url).pathname);
const { conversation, prompt } = await import(pathToFileURL(`${variant}/worker/talk.js`).href);
const { instructions } = await import(pathToFileURL(`${variant}/worker/people.js`).href);

// Three chats of six turns from the visitor, the villager's own five lines in between, as long as tidy() lets them be.
const CHATS = [
  { who: "sorevis", lang: "ru", now: ["day", "snow", "home"], here: { at: "у дома Sorevis на площади", near: ["дом Sorevis (4 м, впереди)", "новогодняя ёлка (9 м, слева)", "витрина с Sorevis в миниатюре (5 м, справа)", "кошка Мурка (3 м, сзади)", "указатель (6 м, справа)"], sees: "Сантехник Sorevis" },
    turns: [
      ["привет, меня зовут Тимур", "Привет, Тимур. Я тут трубы чиню, а заодно за домом Sorevis приглядываю."],
      ["а что такое Sorevis вообще?", "Платформа для любых услуг: выезд на дом, репетиторы, занятия, заказы. Запись, клиенты и деньги у мастера в одном месте, есть веб-кабинет, бот в Telegram и приложения."],
      ["а кто это сделал?", "akasymov, это его собственный продукт: архитектура, финансовая модель и код его. Раньше проект назывался Orin."],
      ["на чём написан?", "NestJS, PostgreSQL с PostGIS, Prisma, Redis с BullMQ, React, Next.js и React Native на Expo, плюс Telegram Mini App."],
      ["прикольно. а ты сам им пользуешься?", "Все мои вызовы там, как и уроки репетитора с соседями. Без него я бы до сих пор на бумажке записывал, кто где течёт."],
      ["слушай, а как меня зовут?", null]
    ] },
  { who: "smari", lang: "en", now: ["night", "clear", "home"], here: { at: "at the smari stall on the street", near: ["the tub with the fishing rod of smari (2 m, ahead)", "a campfire (4 m, left)", "the Anilay house (12 m, behind)", "stone lanterns (3 m, right)"], sees: "smari fisherman" },
    turns: [
      ["hey, what's this stall?", "The smari stall. Drop a link in the bot and it pulls the video, music or photos out of it, no watermarks."],
      ["is it free?", "Free, yes. Heavy things have limits, and a premium in Telegram stars raises them."],
      ["does it work with tiktok?", "TikTok, YouTube, Instagram and more. Works in groups too."],
      ["my favourite colour is green by the way", "Green, like the ice under a lantern. Noted."],
      ["who made the bot?", "akasymov did. Ask him about it through /hire if you want the details."],
      ["what colour did I say I like?", null]
    ] },
  { who: "allay", lang: "ru", now: ["sunset", "snow", "follow"], here: { at: "на площади у новогодней ёлки", near: ["новогодняя ёлка (3 м, впереди)", "часы до Нового года и дня рождения akasymov (7 м, справа)", "колокол на маленькой звоннице (10 м, слева)", "лаки-блок (5 м, сзади)", "дом Anilay (14 м, слева)"], sees: "новогодняя ёлка" },
    turns: [
      ["чё тут делать вообще", "Паркур на сорок прыжков /tp parkour, кинозал с его вотчлистом /tp cinema или лаки-блоки /tp lucky."],
      ["паркур сложный?", "Сорок прыжков, конец на башне. Падать не больно, только обидно."],
      ["а кто такой akasymov", "Full-stack инженер из Ташкента, этот остров его. Делает ERP, SaaS, мобильные приложения и ИИ-ассистентов."],
      ["сколько ему лет", "Двадцать один, родился пятого января 2005-го."],
      ["ладно веди на паркур", "Полетели, держись за мной. [lead parkour]"],
      ["стоп, а что я спрашивал в самом начале?", null]
    ] }
];

const body = (c, pad) => ({ who: c.who, lang: c.lang, now: c.now, here: c.here,
  messages: c.turns.flatMap(([q, a]) => [{ me: true, text: pad ? q.padEnd(300, q.startsWith("hey") || /^[a-z]/.test(q) ? " and more words" : " и ещё слова") : q }, ...(a ? [{ me: false, text: pad ? a.padEnd(300, " И ещё.") : a }] : [])]) });
const count = async (messages) => { const r = await chat(messages, { num_predict: 1 }); if (r.error) throw new Error(r.error); return r; };

console.log(`variant ${variant}\nnum_ctx ${LINE.num_ctx}, num_predict ${LINE.num_predict} (room for the prompt: ${LINE.num_ctx - LINE.num_predict})\n`);
const rows = [];
for (const c of flags["no-chats"] ? [] : CHATS) {
  const talk = conversation(body(c, flags.max === true));
  const full = prompt(talk), [system] = full, last = full.at(-1);
  const sentTurns = talk.messages.filter((m) => m.role === "user").length;
  const all = await count(full);
  const empty = await count([{ role: "user", content: "x" }]);
  const sys = await count([system, { role: "user", content: "x" }]);
  const noHistory = await count([system, last]);
  const bare = await count([system, { role: "user", content: talk.messages.at(-1).content }]);
  const row = { who: c.who, lang: c.lang, total: all.prompt, system: sys.prompt - empty.prompt, history: all.prompt - noHistory.prompt, note: noHistory.prompt - bare.prompt,
    last: bare.prompt - (sys.prompt - empty.prompt), chars: { system: system.content.length, history: full.slice(1, -1).reduce((n, m) => n + m.content.length, 0), note: last.content.length - talk.messages.at(-1).content.length },
    kept: `${full.length - 2} of ${c.turns.length * 2 - 2} earlier messages (${sentTurns - 1} of ${c.turns.length - 1} visitor turns)`, promptMs: all.promptMs, ms: all.ms };
  rows.push(row);
  console.log(JSON.stringify(row));
}
if (rows.length) {
  const pct = (n, of) => `${n} (${Math.round((n / of) * 100)}%)`;
  console.log(`\n| villager | lang | total prompt | instructions | history | place+time note | last message | left of ${LINE.num_ctx - LINE.num_predict} | prompt eval ms |`);
  console.log("|---|---|---|---|---|---|---|---|---|");
  for (const r of rows) console.log(`| ${r.who} | ${r.lang} | ${r.total} | ${pct(r.system, LINE.num_ctx)} | ${pct(r.history, LINE.num_ctx)} | ${pct(r.note, LINE.num_ctx)} | ${r.last} | ${LINE.num_ctx - LINE.num_predict - r.total} | ${r.promptMs} |`);
  console.log(`\nchars per token: instructions ${rows.map((r) => (r.chars.system / r.system).toFixed(2)).join(", ")}; history ${rows.map((r) => (r.chars.history / Math.max(1, r.history)).toFixed(2)).join(", ")}`);
  console.log(rows.map((r) => `${r.who}: ${r.kept}`).join("\n"));
}

if (flags.sections) { // the instructions by their headings
  const text = instructions("sorevis", "ru"), empty = await count([{ role: "user", content: "x" }]);
  const parts = text.split(/\n(?=(?:HOW TO ANSWER|WHO YOU ARE|WHAT YOU KNOW|COMMANDS|WHAT YOU CAN DO|LIMITS)\b)/);
  console.log("\n| part of the instructions (sorevis, ru) | chars | tokens |\n|---|---|---|");
  for (const part of parts) { const r = await count([{ role: "user", content: `x\n${part}` }]); console.log(`| ${part.split("\n")[0].slice(0, 48)} | ${part.length} | ${r.prompt - empty.prompt} |`); }
  const about = /About akasymov[\s\S]*?(?=\n\nCOMMANDS)/.exec(text)?.[0] ?? "", deeds = /WHAT YOU CAN DO\n[\s\S]*?\n(?=- The visitor asks)/.exec(text)?.[0] ?? "";
  for (const [name, part] of [["of which: about akasymov, jobs, skills", about], ["of which: the list of deeds", deeds]]) { const r = await count([{ role: "user", content: `x\n${part}` }]); console.log(`| ${name} | ${part.length} | ${r.prompt - empty.prompt} |`); }
}

if (flags.overflow) { // longer than num_ctx: what survives?
  // A fact at the very start of the system prompt and one in the first message of the chat; then small talk until it no
  // longer fits. Which of the two facts does the model still have?
  const system = { role: "system", content: `Your favourite number is 4817. ${instructions("smari", "en")}` };
  const TALK = ["The ice held all night, though it creaked near the far hole.", "Pike were biting at dawn, then nothing for hours.", "Someone left a sled by the anvil again.",
    "The lanterns on the street went out twice in the wind.", "A fox stole a cod from the tub while I looked at the sky.", "The kettle by the fire boils slower when it snows.",
    "I traded two salmon for a jar of honey yesterday.", "The cinema played the same film three nights in a row.", "My boots are drying by the campfire, they smell of smoke."];
  const filler = (i) => [0, 1, 2, 3, 4].map((k) => TALK[(i * 5 + k) % TALK.length]).join(" ").slice(0, 300);
  const chatOf = (rounds) => { const h = [{ role: "user", content: "My name is Zarina, remember it." }, { role: "assistant", content: "Zarina. Got it." }]; for (let i = 1; i <= rounds; i += 1) h.push({ role: i % 2 ? "user" : "assistant", content: filler(i) }); return h; };
  const empty = await count([{ role: "user", content: "x" }]), sysAlone = await count([system, { role: "user", content: "x" }]);
  for (const rounds of [4, 14, 20]) {
    const history = chatOf(rounds % 2 ? rounds + 1 : rounds);
    for (const question of ["What is your favourite number? Only the number.", "What is my name? Only the name."]) {
      const ask = { role: "user", content: question }, histAlone = await count([...history, ask]);
      const said = await chat([system, ...history, ask], { num_predict: 24, temperature: 0 });
      console.log(`overflow: ${history.length} messages, true length ${sysAlone.prompt - empty.prompt + histAlone.prompt} tokens, Ollama read ${said.prompt} (num_ctx ${LINE.num_ctx}): ${question} -> ${JSON.stringify(said.text?.trim())}`);
    }
  }
}
