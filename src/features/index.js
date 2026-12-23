// Everything that lives in the world. Order matters only where a feature uses another one's
// additions to `game`.
import { games } from "../games.js";
import { life } from "./life.js";
import { daytime } from "./daytime.js";
import { weather } from "./weather.js";
import { powers } from "./powers.js";
import { things } from "./things.js";
import { compass } from "./compass.js";
import { consoleCommands } from "./console.js";
import { talk } from "./talk.js";
import { where } from "./where.js";
import { visits } from "./visits.js";
import { welcome } from "./welcome.js";
import { footsteps } from "./footsteps.js";
import { ambience } from "./ambience.js";
import { noteblocks } from "./noteblocks.js";
import { travel } from "./travel.js";
import { villagers } from "./villagers.js";
import { owner } from "./owner.js";
import { cats } from "./cats.js";
import { animals } from "./animals.js";
import { companion } from "./companion.js";
import { deeds } from "./deeds.js";
import { minecart } from "./minecart.js";
import { fireworks } from "./fireworks.js";
import { snowballs } from "./snowballs.js";
import { drops } from "./drops.js";
import { presents } from "./presents.js";
import { elytra } from "./elytra.js";
import { blocks } from "./blocks.js";
import { stage } from "./stage.js";
import { pavilion } from "./pavilion.js";
import { smari } from "./smari.js";
import { forge } from "./forge.js";
import { lush } from "./lush.js";
import { genesis } from "./genesis.js";
import { stands } from "./stands.js";
import { study } from "./study.js";
import { playlist } from "./playlist.js";
import { onsen } from "./onsen.js";
import { guides } from "./guides.js";
import { birthday } from "./birthday.js";
import { signs } from "./signs.js";
import { commits } from "./commits.js";
import { parkour } from "./parkour.js";
import { dropper } from "./dropper.js";
import { tntrun } from "./tntrun.js";
import { range } from "./range.js";
import { leaderboards } from "./leaderboards.js";
import { builder } from "./builder.js";
import { creative } from "./creative.js";
import { pictures } from "./pictures.js";
import { lucky } from "./lucky.js";
import { herobrine } from "./herobrine.js";
import { memories } from "./memories.js";
import { watchlist } from "./watchlist.js";
import { simpleView } from "./simple.js";
import { sit } from "./sit.js";
import { view } from "./view.js";
import { health } from "./health.js";
import { inside } from "./inside.js";
import { districts } from "./districts.js";
import { overview } from "./overview.js";
import { multi } from "./multi.js";
import { company } from "./company.js";
import { rounds } from "./rounds.js";

export const features = [
  life, daytime, weather, powers, welcome, footsteps, ambience, noteblocks, travel, villagers, owner, cats, animals,
  companion, minecart, snowballs, fireworks, games, drops, presents, elytra, signs, guides, blocks, stage, pavilion, smari, forge, lush, onsen, genesis, stands, study, playlist, birthday, commits, parkour, dropper, tntrun, range, leaderboards, builder, creative, pictures, lucky, herobrine, memories, things, deeds, compass, districts, overview, where, talk, consoleCommands, visits, watchlist, simpleView,
  sit, view, // after everything that has seats or targets of its own
  health, inside, // after view: they look through game.sight, and health asks powers, games and the minecart
  multi, company, rounds // the others on the island: after the body of the view, the commands, the snowballs and the games
];
