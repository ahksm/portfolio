// A villager in front of every project: says something silly, then opens the project. The one in front of the
// free house opens the contacts.
import * as THREE from "three";
import { pick } from "../lang.js";
import { HOUSES } from "../places.js";
import { settings } from "../settings.js";
import { orders } from "./deeds.js";

// skin: the profession, name: who speaks in the chat, says: one line after another.
const PEOPLE = {
  sorevis: {
    skin: "villager/toolsmith", name: { en: "Sorevis plumber", ru: "Сантехник Sorevis" },
    says: {
      en: ["I'm off to fix a tap. The address and the time are in Sorevis.", "The tutor next door keeps her lessons in Sorevis too, and the baker his cake orders.", "When I'm under a sink, an AI assistant answers my clients."],
      ru: ["Еду чинить кран. Адрес и время у меня в Sorevis.", "У соседки-репетитора уроки тоже в Sorevis, а у пекаря — заказы на торты.", "Пока я под раковиной, клиентам отвечает ИИ-ассистент."]
    }
  },
  ayalito: {
    skin: "villager/butcher", name: { en: "Ayalito barista", ru: "Бариста Ayalito" },
    says: {
      en: ["The ERP says machine three is running low on coffee, so the van is on its way.", "I hand out the cartridges for the machines by QR code.", "Ask me how we refill the machines, there's a warehouse, routes and repairs behind it."],
      ru: ["ERP показывает, что в третьем автомате кончается кофе, туда уже едет машина.", "Картриджи для автоматов выдаю по QR-коду.", "Спросите, как мы пополняем автоматы: там и склад, и маршруты, и ремонт."]
    }
  },
  anilay: {
    skin: "villager/librarian", name: { en: "Anilay librarian", ru: "Библиотекарь Anilay" },
    says: {
      en: ["Shh, they're watching an episode. You can talk about it in the Anilay chat, just no spoilers.", "There are voice rooms too, like in Discord.", "If you're active there, you earn coins and rewards."],
      ru: ["Тише, тут серию смотрят. Обсудить её можно в чате Anilay, только без спойлеров.", "Ещё там есть голосовые комнаты, как в Discord.", "Кто там активный, тот получает монеты и награды."]
    }
  },
  montix: {
    skin: "villager/cartographer", name: { en: "Montix film director", ru: "Режиссёр Montix" },
    says: {
      en: ["Write at the lectern by the altar what to draw, and the picture hangs on that wall.", "Here pictures only come to life. Real videos Montix makes on its site."],
      ru: ["Напишите на кафедре у алтаря, что нарисовать, и картина повиснет на той стене.", "Здесь картины только оживают. Настоящие видео Montix делает на своём сайте."]
    }
  },
  ironlab: {
    skin: "villager/armorer", name: { en: "IronLab blacksmith", ru: "Кузнец IronLab" },
    says: {
      en: ["akasymov built the site, the CRM and the bot for IronLab on his own.", "Clients write on the site or on Telegram, and I get it all in one conversation.", "If you need a call, the Zoom or Meet link is created for you."],
      ru: ["Сайт, CRM и бота для IronLab akasymov сделал в одиночку.", "Клиент пишет на сайте или в Telegram, а у меня всё в одной переписке.", "Если нужен созвон, ссылка на Zoom или Meet создаётся сама."]
    }
  },
  genesis: {
    skin: "villager/nitwit", name: { en: "Genesis watcher", ru: "Смотритель Genesis" },
    says: {
      en: ["Those are the people of Genesis under the dome. They start from scratch, so don't tell them where the water is.", "The red berry is poisonous, but they'll only find out when somebody eats one.", "Run the same seed again and the history repeats bit for bit."],
      ru: ["Под куполом люди из Genesis. Они начинают с нуля, так что не подсказывайте им, где вода.", "Красная ягода ядовитая, но они узнают об этом, только когда её кто-нибудь съест.", "Если запустить тот же сид, история повторится бит в бит."]
    }
  },
  smari: {
    skin: "villager/fisherman", name: { en: "smari fisherman", ru: "Рыбак из smari" },
    says: {
      en: ["Throw me a link and I'll pull out the video, the music or the photos.", "Add \"audio\" after the link and I'll send you just the song.", "There's a fishing rod right here, cast it and see what bites."],
      ru: ["Кидайте ссылку, вытащу видео, музыку или фото.", "Допишите после ссылки «музон», и пришлю только песню.", "Тут рядом удочка, закиньте и посмотрите, что клюнет."]
    }
  },
  kartext: {
    skin: "villager/none", asleep: true, name: { en: "Kartext seller", ru: "Продавец Kartext" },
    says: {
      en: ["Huh? The Kartext shop is closed, the project is on hold for now.", "I used to make a finished Uzum listing from a single photo of a product."],
      ru: ["А? Магазин Kartext закрыт, проект пока на паузе.", "Я по одному фото товара собирал готовую карточку для Uzum."]
    }
  },
  yours: {
    skin: "villager/farmer", title: { en: "Your project", ru: "Ваш проект" }, name: { en: "Realtor", ru: "Риелтор" },
    says: {
      en: ["The house is free. What do you need it for: a website, a bot, an ERP?", "Tell akasymov what you want to build. I'll open his contacts now."],
      ru: ["Дом свободен. Вам под что: сайт, бот, ERP?", "Напишите akasymov, что хотите сделать. Сейчас открою его контакты."]
    }
  }
};
const PAUSED = { en: "on hold", ru: "на паузе" };

export function villagers(game) {
  const { mobs, particles, portfolio } = game;
  if (!mobs) return;
  let opening = 0, asked = "";
  game.villagers = HOUSES.map(({ project, villager }) => {
    const who = PEOPLE[project], { title, paused } = portfolio.projects.find((p) => p.slug === project) ?? who;
    const called = (lang) => `${title[lang] ?? title}${paused ? ` (${PAUSED[lang]})` : ""}`;
    const mob = new mobs.Mob("villager", { skin: who.skin, feet: villager.feet, yaw: villager.yaw, roam: 0 });
    const home = mob.body.yaw, head = new THREE.Vector3();
    let said = 0, awake = 0, sound = 5 + Math.random() * 30, answer = { name: "", left: 0 };
    const opens = () => { window.clearTimeout(opening); opening = 0; if (game.gui.screen) return; if (who.title) game.open("contact"); else game.open("projects", project); };
    mob.touchable({
      label: () => called(settings.lang),
      tag: { en: called("en"), ru: called("ru") }, range: 9, // only near: from across the plaza the names of all of them floated over the street at once
      use() {
        if (opening && asked === project) { opens(); return; } // a second click does not wait for the line
        asked = project;
        const lines = pick(who.says), wait = who.asleep && awake <= 0 ? 2800 : 2400;
        game.say(pick(who.name), lines[said++ % lines.length]);
        mob.say(who.asleep ? "villager_no" : "villager_yes");
        awake = 12;
        answer = { name: who.asleep ? "no" : "yes", left: 1.6 };
        if (!who.asleep) particles.burst("glint", [mob.pos.x, mob.pos.y + 1.2, mob.pos.z], { count: 8, spread: [0.5, 0.8, 0.5] });
        window.clearTimeout(opening);
        opening = window.setTimeout(opens, wait); // time to read the line
      }
    });
    const told = orders(mob, { game, home: mob.pos.toArray(), yaw: home }); // what it has been asked to do in the chat
    let breath = 0;
    mob.body.think = (delta) => {
      const { visitor } = mobs, far = mob.distanceTo(visitor.pos), close = far < 8;
      awake -= delta;
      answer.left -= delta;
      const ordered = told.step(delta);
      if (ordered || told.doing !== "home") awake = Math.max(awake, 1);
      const sleeping = who.asleep && awake <= 0;
      mob.body.skin = sleeping ? "villager/none_asleep" : who.skin;
      mob.pose({ sleep: sleeping ? 1 : 0, [answer.name || "yes"]: answer.left > 0 ? 1 : 0, talk: answer.left > 0 ? 1 : 0 });
      mob.gaze = close && !sleeping && !told.turned ? visitor.eyes : null;
      if (ordered) { if (!mob.moving && /stay|follow/.test(told.doing)) mob.faceTo(visitor.pos); } else if (close && !sleeping) mob.faceTo(visitor.pos); else if (told.doing === "home") mob.wantYaw = home;
      mob.idle(delta);
      if (sleeping) { mob.glance = null; breath -= delta; if (breath < 0 && far < 14) { breath = 2.6; mob.body.partAt("head", head, [0, -4, -6]); particles.burst("poof", head, { count: 1, spread: 0.05, speed: 0.01, size: 0.5, rise: 0.02 }); } }
      sound -= delta;
      if (sound < 0) { sound = 15 + Math.random() * 35; if (far < 12 && !sleeping) mob.say("villager_ambient", { volume: 0.5 }); }
      mob.step(delta);
    };
    // In a talk (talk.js): it wakes up and turns to the visitor; then it answers.
    const listen = () => { window.clearTimeout(opening); opening = 0; awake = 30; };
    const reply = () => { awake = 30; answer = { name: "yes", left: 1.6 }; mob.say("villager_yes"); };
    const obey = (name) => { if (name === "no") answer = { name: "no", left: 1.6 }; else if (name === "sleep") awake = 0; else told.obey(name); };
    return Object.defineProperty(Object.assign(mob, { project, title, who: who.name, listen, answer: reply, obey }), "doing", { get: () => told.doing });
  });
}
