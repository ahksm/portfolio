// Everything that lives in the world. Order matters only where a feature uses another one's
// additions to `game`.
import { life } from "./life.js";
import { daytime } from "./daytime.js";
import { weather } from "./weather.js";
import { powers } from "./powers.js";
import { things } from "./things.js";
import { compass } from "./compass.js";
import { consoleCommands } from "./console.js";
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
import { minecart } from "./minecart.js";
import { signs } from "./signs.js";
import { commits } from "./commits.js";

export const features = [
  life, daytime, weather, powers, welcome, footsteps, ambience, noteblocks, travel,
  villagers, owner, cats, animals, companion, minecart, signs, commits, things, compass, consoleCommands
];
