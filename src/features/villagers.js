// A villager in front of every project: says something silly, then opens the project. The one in front of the
// free house opens the contacts.
import * as THREE from "three";
import { pick } from "../lang.js";
import { HOUSES } from "../places.js";
import { settings } from "../settings.js";

// skin: the profession, name: who speaks in the chat, says: one line after another.
const PEOPLE = {
  sorevis: {
    skin: "villager/shepherd", name: { en: "Sorevis barber", ru: "Мастер Sorevis" },
    says: {
      en: ["Hrmm. A haircut? Book on the web, in Telegram or in the app. It is all one API anyway.", "The AI answers the clients. I only cut. And say \"hrmm\".", "We used to be Orin. New sign, same scissors."],
      ru: ["Хрм. Подстричься? Запись на сайте, в Telegram или в приложении. API всё равно один.", "Клиентам отвечает ИИ. Я только стригу. Ну и говорю «хрм».", "Раньше мы назывались Orin. Вывеска новая, ножницы те же."]
    }
  },
  ayalito: {
    skin: "villager/butcher", name: { en: "Ayalito barista", ru: "Бариста Ayalito" },
    says: {
      en: ["One coffee, one emerald. The machine has already updated the stock.", "Cartridges only by QR code. Puppy eyes do not scan.", "Route planned, crate packed, lot written down. Coffee is logistics, hrmm."],
      ru: ["Один кофе — один изумруд. Автомат уже пересчитал остатки.", "Картридж отдам только по QR. Красивые глаза не сканируются.", "Маршрут построен, ящик собран, партия записана. Кофе — это логистика, хрм."]
    }
  },
  anilay: {
    skin: "villager/librarian", name: { en: "Anilay keeper", ru: "Хранитель Anilay" },
    says: {
      en: ["Hush, the episode is on. But do write in the chat: it survives even a deploy.", "Our SQL is raw. Like fish. Wait, that is for the cats.", "Coins for being active. No, I do not exchange them for emeralds."],
      ru: ["Тише, серия идёт. Хотя в чат пишите: он переживёт даже деплой.", "SQL у нас сырой. Как рыба. Хотя нет, рыба — это к кошкам.", "За активность даём монеты. На изумруды не меняю, хрм."]
    }
  },
  montix: {
    skin: "villager/cartographer", name: { en: "Montix director", ru: "Режиссёр Montix" },
    says: {
      en: ["Gold on black, nineteen pages. Hrmm, tasteful.", "Describe a picture and the AI will draw it. That is how I got my nose.", "Credits accepted. Emeralds... let us call that a partner program."],
      ru: ["Золото на чёрном, девятнадцать страниц. Хрм, со вкусом.", "Опишите картинку, и ИИ её нарисует. Нос мне так и сделали.", "Принимаю кредиты. Изумруды... назовём это партнёрской программой."]
    }
  },
  ironlab: {
    skin: "villager/armorer", name: { en: "IronLab smith", ru: "Кузнец IronLab" },
    says: {
      en: ["Site, portal, CRM and bot, all forged by one man. The anvil is still warm.", "The scheduler knows every time zone. Even that of the Nether.", "A password? The Mini App has none. Come right in."],
      ru: ["Сайт, портал, CRM и бот. Всё выковал один человек, наковальня ещё тёплая.", "Планировщик знает все часовые пояса. Даже Незер.", "Пароль? В Mini App его нет. Проходите так."]
    }
  },
  kartext: {
    skin: "villager/none", asleep: true, name: { en: "Kartext seller", ru: "Продавец Kartext" },
    says: {
      en: ["Zzz... hrmm? Sorry, closed. The project is on pause.", "One photo, and the listing writes itself. Only not today, sorry.", "Please leave the cobwebs. They are load-bearing."],
      ru: ["Хр-р... а? Простите, закрыто. Проект на паузе.", "Одно фото — и карточка товара готова. Только не сегодня, извините.", "Паутину не трогайте, на ней всё держится."]
    }
  },
  yours: {
    skin: "villager/farmer", title: { en: "Your project", ru: "Ваш проект" }, name: { en: "Estate agent", ru: "Риелтор" },
    says: {
      en: ["Hrmm. The house is free. Your project could live here.", "Bright, warm, with a view of production. The deadline is negotiable.", "Moving in is quick: one message and the keys are yours."],
      ru: ["Хрм. Дом свободен. Здесь может жить ваш проект.", "Светло, тепло, окна на прод. Дедлайн обсудим.", "Заселяем быстро: одно сообщение, и ключи ваши."]
    }
  }
};
const PAUSED = { en: "on pause", ru: "на паузе" };

export function villagers(game) {
  const { mobs, particles, portfolio } = game;
  if (!mobs) return;
  let opening = 0;
  game.villagers = HOUSES.map(({ project, villager }) => {
    const who = PEOPLE[project], { title, paused } = portfolio.projects.find((p) => p.slug === project) ?? who;
    const called = (lang) => `${title[lang] ?? title}${paused ? ` (${PAUSED[lang]})` : ""}`;
    const mob = new mobs.Mob("villager", { skin: who.skin, feet: villager.feet, yaw: villager.yaw, roam: 0 });
    const home = mob.body.yaw, head = new THREE.Vector3();
    let said = 0, awake = 0, sound = 5 + Math.random() * 30, answer = { name: "", left: 0 };
    mob.touchable({
      label: () => called(settings.lang),
      tag: { en: called("en"), ru: called("ru") }, range: 16,
      use() {
        const lines = pick(who.says), wait = who.asleep && awake <= 0 ? 1900 : 1500;
        game.say(pick(who.name), lines[said++ % lines.length]);
        mob.say(who.asleep ? "villager_no" : "villager_yes");
        awake = 12;
        answer = { name: who.asleep ? "no" : "yes", left: 1.6 };
        if (!who.asleep) particles.burst("glint", [mob.pos.x, mob.pos.y + 1.2, mob.pos.z], { count: 8, spread: [0.5, 0.8, 0.5] });
        window.clearTimeout(opening);
        opening = window.setTimeout(() => { if (game.gui.screen) return; if (who.title) game.open("contact"); else game.open("projects", project); }, wait); // time to read the line
      }
    });
    let breath = 0;
    mob.body.think = (delta) => {
      const { visitor } = mobs, far = mob.distanceTo(visitor.pos), close = far < 8;
      awake -= delta;
      answer.left -= delta;
      const sleeping = who.asleep && awake <= 0;
      mob.body.skin = sleeping ? "villager/none_asleep" : who.skin;
      mob.pose({ sleep: sleeping ? 1 : 0, [answer.name || "yes"]: answer.left > 0 ? 1 : 0, talk: answer.left > 0 ? 1 : 0 });
      mob.gaze = close && !sleeping ? visitor.eyes : null;
      if (close && !sleeping) mob.faceTo(visitor.pos); else mob.wantYaw = home;
      mob.idle(delta);
      if (sleeping) { mob.glance = null; breath -= delta; if (breath < 0 && far < 14) { breath = 2.6; mob.body.partAt("head", head, [0, -4, -6]); particles.burst("poof", head, { count: 1, spread: 0.05, speed: 0.01, size: 0.5, rise: 0.02 }); } }
      sound -= delta;
      if (sound < 0) { sound = 15 + Math.random() * 35; if (far < 12 && !sleeping) mob.say("villager_ambient", { volume: 0.5 }); }
      mob.step(delta);
    };
    return Object.assign(mob, { project, title });
  });
}
