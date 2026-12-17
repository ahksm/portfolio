// Everything that lives in the world. Order matters only where a feature uses another one's
// additions to `game`.
import { welcome } from "./welcome.js";
import { footsteps } from "./footsteps.js";
import { ambience } from "./ambience.js";
import { noteblocks } from "./noteblocks.js";
import { travel } from "./travel.js";

export const features = [welcome, footsteps, ambience, noteblocks, travel];
