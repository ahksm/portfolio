// Collects the public GitHub activity of one account. Used by the Worker route
// /api/github and by the build (for the snapshot the static page falls back to).
export const USER = "ahksm";
const REPOS_WITH_COMMITS = 4; // the most recently pushed repositories to read
const DAY = 86400000;

const cut = (value, max) => {
  const text = String(value ?? "").replace(/[\p{Cc}\p{Cf}\s]+/gu, " ").trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
};
const iso = (value) => {
  const time = Date.parse(value);
  if (Number.isNaN(time)) throw new Error(`not a date: ${String(value).slice(0, 40)}`);
  return new Date(time).toISOString();
};

async function get(fetcher, url, headers = {}) {
  const response = await fetcher(url, {
    headers: { "User-Agent": "portfolio-site", ...headers },
    signal: AbortSignal.timeout(5000)
  });
  if (!response.ok) throw new Error(`${response.status} from ${new URL(url).pathname}`);
  return response.text();
}

// "Merge pull request #7 from …" says nothing; GitHub puts the title of the
// pull request below it. Returns "" for a merge without one.
export function commitTitle(message) {
  const [first, ...rest] = String(message ?? "").split("\n").map((line) => line.trim()).filter(Boolean);
  const merge = /^Merge pull request #\d+ from /.test(first ?? "");
  if (merge) return cut(rest[0], 120);
  return /^Merge (remote-tracking )?branch /.test(first ?? "") ? "" : cut(first, 120);
}

export function parseCalendar(html) {
  const days = new Map();
  const ids = new Map();
  for (const [tag] of html.matchAll(/<td[^>]*\bdata-date=[^>]*>/g)) {
    const date = /data-date="(\d{4}-\d\d-\d\d)"/.exec(tag)?.[1];
    const id = /\bid="([\w-]+)"/.exec(tag)?.[1];
    if (date && id) { ids.set(id, date); days.set(date, 0); }
  }
  for (const [, id, count] of html.matchAll(/<tool-tip[^>]*\bfor="([\w-]+)"[^>]*>\s*([\d,]+) contribution/g)) {
    if (ids.has(id)) days.set(ids.get(id), Number(count.replaceAll(",", "")));
  }
  const dates = [...days.keys()].sort();
  const total = Number(/([\d,]+)\s+contributions?\s+in the last year/.exec(html)?.[1]?.replaceAll(",", "") ?? NaN);
  const whole = (Date.parse(dates.at(-1)) - Date.parse(dates[0])) / DAY + 1 === dates.length;
  if (dates.length < 350 || !whole || !Number.isInteger(total)) throw new Error("the contribution calendar has changed its format");
  return { total, start: dates[0], counts: dates.map((date) => days.get(date)) };
}

async function fetchRepos(fetcher, api) {
  const list = JSON.parse(await get(fetcher, `https://api.github.com/users/${USER}/repos?sort=pushed&per_page=30`, api));
  return list
    .filter((repo) => repo.private === false && repo.fork === false && /^[\w.-]+$/.test(repo.name))
    .slice(0, 12)
    .map((repo) => ({ name: cut(repo.name, 60), language: cut(repo.language, 20), pushed: iso(repo.pushed_at), url: `https://github.com/${USER}/${repo.name}` }));
}

const unescape = (text) => text
  .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");

async function fetchCommits(fetcher, repo, api) {
  let list;
  try {
    list = JSON.parse(await get(fetcher, `https://api.github.com/repos/${USER}/${repo}/commits?author=${USER}&per_page=15`, api))
      .filter((item) => item.author?.login === USER)
      .map((item) => ({ message: item.commit.message, date: item.commit.author.date, sha: item.sha }));
  } catch {
    // Without a token the API allows 60 requests an hour per address, and Workers
    // share addresses. The public feed has the same commits and no such limit.
    const feed = await get(fetcher, `https://github.com/${USER}/${repo}/commits.atom?author=${USER}`);
    list = [...feed.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, entry]) => ({
      message: unescape(/<pre[^>]*>([\s\S]*?)<\/pre>/.exec(unescape(entry))?.[1] ?? ""),
      date: /<updated>([^<]+)</.exec(entry)?.[1],
      sha: /Commit\/([0-9a-f]{40})/.exec(entry)?.[1]
    }));
  }
  return list
    .map(({ message, date, sha }) => ({ repo, message: commitTitle(message), date: iso(date), url: `https://github.com/${USER}/${repo}/commit/${sha}` }))
    .filter((commit) => commit.message && /\/[0-9a-f]{40}$/.test(commit.url));
}

// `last` is the previous answer: whatever cannot be fetched now is taken from it.
export async function collect(fetcher, { last = null, token = "" } = {}) {
  const api = { Accept: "application/vnd.github+json", ...(token && { Authorization: `Bearer ${token}` }) };
  const problems = [];
  const or = (fallback) => (error) => { problems.push(error.message); return fallback; };
  const [calendar, repos] = await Promise.all([
    get(fetcher, `https://github.com/users/${USER}/contributions`).then(parseCalendar).catch(or(last?.calendar)),
    fetchRepos(fetcher, api).catch(or(last?.repos))
  ]);
  const read = (repos ?? []).slice(0, REPOS_WITH_COMMITS).map((repo) => repo.name);
  const lists = await Promise.all(read.map((repo) => fetchCommits(fetcher, repo, api)
    .catch(or((last?.commits ?? []).filter((commit) => commit.repo === repo)))));
  const commits = lists.flat().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 12);
  return { data: { user: USER, fetched: new Date().toISOString(), calendar, repos, commits }, problems };
}

export const complete = (data) => Boolean(data?.calendar?.counts?.length && data.repos?.length && data.commits?.length);
