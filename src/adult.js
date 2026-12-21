// Whether this browser may see what is kept apart for adults (the 18+ builds of src/features/builder.js, the nicknames
// the AI marked 18+): localStorage "voxelAdult" is "1" only after the visitor has said they are 18 or older on the screen
// "adult" of src/gui.js. src/settings.js keeps the key, so that a change is heard by whoever listens to the settings.
import { settings, setSetting } from "./settings.js";

export const adult = () => settings.adult;
export const setAdult = (yes) => setSetting("adult", Boolean(yes));
