// The time of year on the island. Apart from src/age.js, so that the first screen of the simple mode (src/simple-hero.js) can
// ask for it without the whole of src/portfolio.js.
export const ZONE = 5 * 3600e3; // Tashkent, UTC+5 all year round

// The New Year tree stands from December 1 to January 14.
export function festiveNow(now = Date.now()) {
  const here = new Date(now + ZONE), month = here.getUTCMonth();
  return month === 11 || (month === 0 && here.getUTCDate() <= 14);
}
