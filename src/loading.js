// The red start-up screen: a bar that fills while the world loads, then a fade to the title.
export function createLoadingScreen() {
  const el = document.querySelector("#loading-screen");
  const fill = document.querySelector("#loading-bar-fill");
  const state = { loaded: 0, total: 1, done: false };

  function render() {
    const percent = Math.round(Math.max(0, Math.min(1, state.loaded / state.total)) * 100);
    fill.style.width = `${percent}%`;
    el.setAttribute("aria-valuenow", percent);
  }

  return {
    setTotal(total) {
      state.total = Math.max(1, total);
      render();
    },
    tick() {
      state.loaded += 1;
      render();
    },
    finish() {
      if (state.done) return;
      state.done = true;
      state.loaded = state.total;
      render();
      window.setTimeout(() => {
        document.querySelector("#loading-bar").classList.add("done");
        el.classList.add("hidden");
        window.setTimeout(() => { el.hidden = true; }, 800);
      }, 300);
    }
  };
}
