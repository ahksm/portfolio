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
      en: ["Hrmm. A haircut? Book in Telegram, in the app or on the site.", "At night the assistant answers the clients. I sleep.", "The sign used to say Orin."],
      ru: ["Хрм. Подстричься? Записаться можно в Telegram, в приложении или на сайте.", "Ночью клиентам отвечает ассистент. А я сплю.", "Раньше на вывеске было написано Orin."]
    }
  },
  ayalito: {
    skin: "villager/butcher", name: { en: "Ayalito barista", ru: "Бариста Ayalito" },
    says: {
      en: ["One coffee, one emerald.", "I hand out cartridges by QR code. No code, no cartridge.", "Machine number three is running low. A car is on its way."],
      ru: ["Один кофе — один изумруд.", "Картриджи выдаю по QR. Нет кода — нет картриджа.", "В третьем автомате кончается кофе. Машина уже едет."]
    }
  },
  anilay: {
    skin: "villager/librarian", name: { en: "Anilay keeper", ru: "Хранитель Anilay" },
    says: {
      en: ["Shh, the episode is on.", "You can talk about it in the chat. No spoilers.", "You get coins for being active. I do not change them for emeralds."],
      ru: ["Тише, серия идёт.", "Обсудить можно в чате. Только без спойлеров.", "За активность дают монеты. На изумруды не меняю."]
    }
  },
  montix: {
    skin: "villager/cartographer", name: { en: "Montix director", ru: "Режиссёр Montix" },
    says: {
      en: ["Describe a picture and I will draw it.", "I do videos too. Those take a little longer.", "I drew the nose myself."],
      ru: ["Опишите картинку словами, а я нарисую.", "Видео тоже могу. Это чуть дольше.", "Нос себе я нарисовал сам."]
    }
  },
  ironlab: {
    skin: "villager/armorer", name: { en: "IronLab smith", ru: "Кузнец IronLab" },
    says: {
      en: ["A site, a CRM, a bot. What shall we make?", "Need a call? I will send you the link to Zoom.", "No password needed. Come in."],
      ru: ["Сайт, CRM, бот. Что куём?", "Нужен созвон? Ссылку на Zoom пришлю.", "Пароль не нужен, заходите."]
    }
  },
  kartext: {
    skin: "villager/none", asleep: true, name: { en: "Kartext seller", ru: "Продавец Kartext" },
    says: {
      en: ["Zzz... hrmm? We are closed for now.", "One photo and the listing is ready. Not today, though.", "Leave the cobwebs, please."],
      ru: ["Хр-р... а? Мы пока закрыты.", "Одно фото — и карточка товара готова. Но не сегодня.", "Паутину не трогайте, пожалуйста."]
    }
  },
  yours: {
    skin: "villager/farmer", title: { en: "Your project", ru: "Ваш проект" }, name: { en: "Estate agent", ru: "Риелтор" },
    says: {
      en: ["The house is free. Quiet neighbours, except for the cats.", "The windows face the plaza. The snow gets cleared.", "If you need it for a project, write to akasymov."],
      ru: ["Дом свободен. Соседи тихие, если не считать кошек.", "Окна на площадь, снег чистим.", "Если нужен под проект, пишите akasymov."]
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
