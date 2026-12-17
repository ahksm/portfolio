// The owner's age, counted like a level of the game: the bar fills up until the next birthday. And New Year, which
// is the same midnight. Both by the clock of Tashkent, wherever the visitor is.
import { portfolio } from "./portfolio.js";

const ZONE = 5 * 3600e3; // Tashkent, UTC+5 all year round
const DAY = 86400e3;
const [YEAR, MONTH, DATE] = portfolio.born.split("-").map(Number);
// Midnight in Tashkent at the start of the birthday in that year.
const birthday = (year) => Date.UTC(year, MONTH - 1, DATE) - ZONE;

// { years, days, clock "07:05:09" since the last birthday, progress 0..1, next (ms), today }
export function age(now = Date.now()) {
  let year = new Date(now + ZONE).getUTCFullYear();
  if (now < birthday(year)) year -= 1;
  const last = birthday(year), next = birthday(year + 1);
  return { years: year - YEAR, progress: (now - last) / (next - last), next, today: now - last < DAY, ...split(now - last) };
}

// The New Year tree stands from December 1 to January 14.
export function festiveNow(now = Date.now()) {
  const here = new Date(now + ZONE), month = here.getUTCMonth();
  return month === 11 || (month === 0 && here.getUTCDate() <= 14);
}

// A stretch of time as { days, clock }.
export function split(ms) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const two = (n) => String(n).padStart(2, "0");
  return { days: Math.floor(seconds / 86400), clock: [seconds / 3600 % 24, seconds / 60 % 60, seconds % 60].map((n) => two(Math.floor(n))).join(":") };
}

// { year, left (ms) } until the next New Year; celebrating: the first two weeks of a year, year is the new one then.
export function newYear(now = Date.now()) {
  const here = new Date(now + ZONE), year = here.getUTCFullYear();
  if (here.getUTCMonth() === 0 && here.getUTCDate() <= 14) return { year, celebrating: true, left: Infinity };
  return { year: year + 1, celebrating: false, left: Math.max(0, Date.UTC(year + 1, 0, 1) - ZONE - now) };
}
