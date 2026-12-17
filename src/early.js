// The built page asks for its large files before the code is there (work/build-site.mjs). early(url) is fetch(url) that
// takes such an answer if there is one. <link rel="preload"> would not do: Safari fetches those files a second time.
export function early(url) {
  const path = new URL(url, window.location).pathname, answer = window.early?.[path];
  if (answer) delete window.early[path];
  return answer ?? fetch(url);
}
