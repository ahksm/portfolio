// Public GitHub activity: /api/github on the live site (see worker/), otherwise
// the snapshot written by the build. Texts in it come from commits, so treat them
// as untrusted: textContent or canvas only.
let pending = null;

async function read(url, timeout) {
  const response = await fetch(url, { signal: AbortSignal.timeout(timeout) });
  const data = await response.json(); // throws on the HTML that a static server may answer with
  if (!response.ok || !data.calendar?.counts || !data.commits || !data.repos) throw new Error(`no GitHub data at ${url}`);
  return data;
}

// Resolves to { calendar: { total, start, counts }, commits, repos, fetched }.
export function loadGithub() {
  pending ??= read("./api/github", 12000).catch(() => read("./assets/github.json", 12000)).catch((error) => {
    pending = null; // let the next caller try again
    throw error;
  });
  return pending;
}

// The newest commits for the chat: [{ repo, message, date, url }], [] when there is no data.
export async function latestCommits(count = 3) {
  return (await loadGithub().catch(() => null))?.commits.slice(0, count) ?? [];
}
