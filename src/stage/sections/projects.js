// Projects: a card for every project winds round him, and right after it the project's house, cut from the island
// (src/stage/models.js). The two share a place in the list and a click: either opens the project's sheet.
import { CARD, cardSheet, makeCard } from "../cards.js";
import { makeHelix } from "../helix.js";
import { BUILDINGS, loadBuildings } from "../models.js";
import { END, SNOW } from "../palettes.js";

// In the End he is carved from its pale stone: light and dark have changed places, what was green glows violet.
function endSkin(context) {
  const picture = context.getImageData(0, 0, 64, 64), { data } = picture;
  const steps = [[20, 12, 32], [74, 52, 104], [148, 128, 150], [219, 222, 158], [246, 243, 196]];
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue;
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    if (g > r * 1.4 && g > b * 1.3) { data[i] = 201; data[i + 1] = 92; data[i + 2] = 255; continue; }
    if (b > 200 && r < 120) { data[i] = 220; data[i + 1] = 130; data[i + 2] = 255; continue; }
    const k = Math.max(0, Math.min(3.999, (1 - (r * 0.3 + g * 0.59 + b * 0.11) / 255) * 4.9 - 0.9)), n = Math.floor(k), f = k - n;
    for (let c = 0; c < 3; c += 1) data[i + c] = steps[n][c] + (steps[n + 1][c] - steps[n][c]) * f;
  }
  context.putImageData(picture, 0, 0);
}

export default {
  id: "projects",
  palette: SNOW, zero: END,
  look: {}, zeroLook: { skin: endSkin, glow: 0.1, rim: "#b77dff", rimLight: 0.5 },
  words: ({ data, say }) => ({ strip: { label: say.stripLabel, words: say.strip }, listLabel: say.sections.projects, list: data.projects.map(({ title }) => title) }),

  async build(stage) {
    const { data, view, say } = stage, count = data.projects.length;
    const sheet = cardSheet(view.radius), helix = makeHelix({ slots: count, radius: view.radius, rise: view.rise, step: view.step, front: view.front });
    const bump = [0, 0.16, -0.14, 0.1, -0.18, 0.2, -0.06, 0.14, -0.12, 0.05]; // not all at one height, or it looks like a screw
    const cards = data.projects.map((project, i) => {
      const card = makeCard(sheet, project.card, { aniso: stage.phone ? 2 : 8 });
      const one = helix.add({ mesh: card.mesh, at: i, up: bump[i % bump.length], card, project, kind: "card", scale: view.cardScale });
      card.mesh.userData.thing = one;
      return one;
    });
    stage.world.add(helix.group);
    let shown = 0, target = 0, houses = false, gone = false;

    // The houses come after the first look, one after another, and grow out of their pixels.
    async function bringHouses() {
      if (houses) return;
      houses = true;
      for (let i = 0; i < count && !gone; i += 1) {
        const project = data.projects[i];
        if (!BUILDINGS.includes(project.slug)) continue;
        try {
          const mesh = (await loadBuildings([project.slug]))[project.slug];
          if (gone) return;
          const size = view.house / Math.max(1, mesh.userData.radius * 1.25);
          const one = helix.add({ mesh, at: i + 0.5, up: bump[i % bump.length] * 0.5 - 0.02, out: -0.12, project, kind: "house", scale: size, spin: 0.22, flat: true, born: 0 });
          mesh.userData.thing = one; mesh.material.uniforms.uGone.value = 1;
        } catch (error) { console.warn(error.message); return; } // the cards alone are enough
        await new Promise((done) => { setTimeout(done, 60); });
      }
    }

    return {
      helix, cards,
      ready: Promise.all(cards.slice(0, 4).map(({ card }) => card.loaded)),
      enter() { target = 1; setTimeout(bringHouses, stage.first ? 900 : 200); },
      leave() { target = 0; },
      get current() { return ((Math.round(stage.turn.aim - 0.12) % count) + count) % count; },
      frame(dt) {
        shown += Math.max(-dt * 2.6, Math.min(dt * 1.15, target - shown));
        cards.forEach((one, i) => { one.card.uniforms.uShow.value = Math.max(0, Math.min(1, shown * 1.9 - 0.9 * ((i * 7) % count) / count)); one.grow = one.card.uniforms.uShow.value > 0.01 ? 1 : 0; });
        for (const one of helix.things) {
          one.lift += ((one === stage.hover ? 1 : 0) - one.lift) * (1 - Math.exp(-dt * 9));
          if (one.kind === "house") { one.born = Math.min(1, one.born + dt * 1.3); one.mesh.material.uniforms.uGone.value = 1 - Math.min(one.born, shown); one.grow = Math.min(one.born, shown) > 0.02 ? 1 : 0; }
        }
      },
      // Puts everything where it belongs, in this world or in the other one (for the little window).
      pose(zero, palette, time) {
        helix.place(stage.turn.at, zero, time);
        for (const one of helix.things) {
          if (one.kind === "card") {
            const { uFar, uPaper, uNegative, uLift } = one.card.uniforms;
            uFar.value = one.far; uPaper.value = palette.paper; uNegative.value = palette.negative * (1 - one.lift * 0.9); uLift.value = one.lift;
          } else {
            const u = one.mesh.material.uniforms;
            u.uFar.value = one.far * 0.55; u.uPale.value.copy(palette.paper); u.uLight.value.copy(palette.light); u.uNight.value = palette.night;
          }
        }
      },
      // The three cards that throw the most colour on him.
      glows: () => cards.map((one) => ({ at: one.mesh.position, colour: one.card.glow, power: one.mesh.visible ? Math.max(0, one.mesh.position.z / view.radius + 0.35) * Math.max(0, 1 - Math.abs(one.mesh.position.y) / 2.6) * one.card.uniforms.uShow.value : 0 })),
      targets: () => helix.things.filter((one) => one.mesh.visible && one.grow > 0.5),
      hint: (one) => (one.kind === "house" ? { text: `${one.project.title} · ${say.house}`, pixel: true } : { text: `${say.open}: ${one.project.title}` }),
      tap(one) { stage.open(one.project.slug, one); },
      go(place) { stage.input.bring(place, count); },
      openCurrent(place) { stage.open(data.projects[place].slug); },
      place: (slug) => data.projects.findIndex((project) => project.slug === slug),
      dispose() { gone = true; stage.world.remove(helix.group); sheet.dispose(); for (const { card } of cards) card.dispose(); }
    };
  }
};
