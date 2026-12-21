// The built page asks for its large files before the code is there (work/build-site.mjs). early(url) is fetch(url) that
// takes such an answer if there is one. <link rel="preload"> would not do: Safari fetches those files a second time.
// For a few seconds after a new version is put online some of its files can be missing, and phones lose their
// connection: what failed is asked for again (PAUSES, ms) before anybody gives up.
export const PAUSES = [700, 2000, 4500];
export const pause = (ms) => new Promise((done) => { setTimeout(done, ms); });

export async function early(url) {
  if (typeof window === "undefined") return fetch(url); // the checks in work/ run without a page
  const path = new URL(url, window.location).pathname;
  let answer = window.early?.[path] ?? fetch(url);
  if (window.early) delete window.early[path];
  for (const ms of PAUSES) {
    const response = await answer.catch(() => null);
    if (response?.ok) return response;
    await pause(ms);
    answer = fetch(url);
  }
  return answer;
}
