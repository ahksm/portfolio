// The address says what is open: #projects, #skills, #experience, #about, #contact, or #<project> for its sheet. Back and
// Forward go through what was opened; a link to a part that only the plain page has opens the plain page there.
export function makeAddress({ sections, projects, open, page }) {
  const ALSO = { stack: "skills", top: "projects", main: "projects", "": "projects" };
  const read = () => {
    let id = ""; try { id = decodeURIComponent(location.hash.slice(1)); } catch { /* a broken address */ }
    id = ALSO[id] ?? id;
    if (sections.includes(id)) return { section: id, project: null };
    if (projects.includes(id)) return { section: "projects", project: id };
    return document.getElementById(id) ? { page: id } : { section: "projects", project: null };
  };
  const follow = () => { const to = read(); if (to.page) page(to.page); else open(to); };
  addEventListener("hashchange", follow); addEventListener("popstate", follow);
  return {
    read,
    // A new step in the history; the same address again is no step.
    write(id, { instead = false } = {}) {
      const to = `#${id}`;
      if (location.hash === to || (!location.hash && id === "projects")) return;
      history[instead ? "replaceState" : "pushState"]({ stage: true }, "", to);
    },
    dispose() { removeEventListener("hashchange", follow); removeEventListener("popstate", follow); }
  };
}
