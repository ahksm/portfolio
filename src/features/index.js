// Everything that lives in the world. Order matters only where a feature uses another one's
// additions to `game`.
import { life } from "./life.js";
import { welcome } from "./welcome.js";
import { footsteps } from "./footsteps.js";
import { travel } from "./travel.js";

export const features = [life, welcome, footsteps, travel];
