// Projects: a card for every project winds round him, and right after it the project's house, cut from the island
// (src/stage/models.js). The two share a place in the list and a click: either opens the project's sheet.
import { makeHush } from "../beside.js";
import { cardSheet, makeCard } from "../cards.js";
import { makeHelix } from "../helix.js";
import { BUILDINGS, loadBuildings } from "../models.js";
import { endSkin } from "../looks.js";
import { END, SNOW } from "../palettes.js";

const smooth = (v) => { const k = Math.max(0, Math.min(1, v)); return k * k * (3 - 2 * k); };

export default {
  id: "projects",
  palette: SNOW, zero: END,
  look: {}, zeroLook: { skin: endSkin, glow: 0.1, rim: "#b77dff", rimLight: 0.5 },
  words: ({ data, say }) => ({ strip: { name: say.owner, label: say.stripLabel, words: say.strip }, listLabel: say.sections.projects, list: data.projects.map(({ title }) => title) }),

  async build(stage) {
    const { data, view, say } = stage, count = data.projects.length;
    const sheet = cardSheet(view.radius), helix = makeHelix({ slots: count, view }), hush = makeHush(stage);
    const bump = [0, 0.24, -0.2, 0.12, -0.26, 0.28, -0.1, 0.2, -0.18, 0.06]; // not all at one height, or it looks like a screw
    const cards = data.projects.map((project, i) => {
      const card = makeCard(sheet, stage.phone ? project.small : project.card, { aniso: stage.phone ? 2 : 8 });
      const one = helix.add({ mesh: card.mesh, at: i, up: bump[i % bump.length], card, project, kind: "card", scale: view.cardScale });
      card.mesh.userData.thing = one; card.loaded.then(() => stage.arrived());
      return one;
    });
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
          const one = helix.add({ mesh, at: i + 0.5, up: bump[i % bump.length] * 0.5 - 0.02, out: -0.12, project, kind: "house", scale: size, spin: 0.22, flat: true, tip: 0.24, born: 0 });
          mesh.userData.thing = one; mesh.material.uniforms.uGone.value = 1; stage.arrived();
        } catch (error) { console.warn(error.message); return; } // the cards alone are enough
        await new Promise((done) => { setTimeout(done, 60); });
      }
    }

    return {
      group: helix.group, slots: count, feel: { rest: true, touch: 0.6, start: view.narrow ? -0.16 : 0.06 }, // so that the first card is whole at once, above the lower edge
      ready: Promise.all(cards.slice(0, 4).map(({ card }) => card.loaded)),
      enter() { target = 1; setTimeout(bringHouses, stage.first ? 900 : 200); },
      leave() { target = 0; },
      size() { hush.over([stage.strip, stage.list]); },
      get current() { return ((Math.round(stage.turn.aim - 0.12) % count) + count) % count; },
      frame(dt) {
        shown += Math.max(-dt * 2.6, Math.min(dt * 1.15, target - shown));
        cards.forEach((one, i) => { one.card.uniforms.uShow.value = Math.max(0, Math.min(1, shown * 1.9 - 0.9 * ((i * 7) % count) / count)); one.grow = one.card.uniforms.uShow.value > 0.01 ? 1 : 0; });
        for (const one of helix.things) {
          one.lift += ((one === stage.hover ? 1 : 0) - one.lift) * (1 - Math.exp(-dt * 9));
          if (one.kind === "house") { one.born = Math.min(1, one.born + dt * 1.3); one.grow = Math.min(one.born, shown) > 0.02 ? 1 : 0; }
        }
      },
      // Puts everything where it belongs, in this world or in the other one (for the little window).
      pose(zero, palette, time) {
        helix.place(stage.turn.at, zero, time);
        for (const one of helix.things) {
          if (one.kind === "card") {
            const { uFar, uPaper, uNegative, uLift, uDim } = one.card.uniforms;
            uDim.value = (0.78 + 0.17 * palette.night) * hush.of(one.mesh, 0.72 * view.cardScale, { high: 0.5 * view.cardScale, flat: true }) * (1 - one.lift); uFar.value = one.far; uPaper.value = palette.paper; uNegative.value = palette.negative * (1 - one.lift * 0.9); uLift.value = one.lift;
          } else {
            const u = one.mesh.material.uniforms, { x, y, z } = one.mesh.position;
            // Before it would pass in front of his hat it crumbles, block by block, and is whole again at the other end.
            // Where nothing moves by itself it is either there or not: half a house would stand there for good.
            const crumbled = 1.05 * (1 - zero) * smooth(z / 0.5) * smooth((1.5 - Math.abs(x)) / 0.5) * smooth((y / view.tall - 0.25) / 0.12);
            u.uGone.value = Math.max(1 - Math.min(one.born, shown), stage.calm ? Math.round(crumbled) : crumbled);
            // At the upper edge a house sinks into the snow before it is torn, or it would leave a brown smear there.
            u.uFar.value = Math.max(one.far * 0.4, 0.86 * smooth((y / view.tall - 0.24) / 0.16), (0.86 + 0.1 * palette.night) * hush.of(one.mesh, view.house * 0.42) * (1 - one.lift)); u.uPale.value.copy(palette.paper); u.uLight.value.copy(palette.light); u.uNight.value = palette.night;
          }
        }
      },
      // The three cards that throw the most colour on him.
      glows: () => cards.map((one) => ({ at: one.mesh.position, colour: one.card.glow, power: one.mesh.visible ? Math.max(0, one.mesh.position.z / view.radius + 0.35) * Math.max(0, 1 - Math.abs(one.mesh.position.y) / 2.6) * one.card.uniforms.uShow.value : 0 })),
      targets: () => helix.things.filter((one) => one.mesh.visible && one.grow > 0.5 && !(one.kind === "house" && one.mesh.material.uniforms.uGone.value > 0.5)),
      hint: (one) => (one.kind === "house" && one.project.house ? { text: `${one.project.title} · ${say.house}`, pixel: true } : { text: `${say.open}: ${one.project.title}` }),
      tap(one) { stage.open(one.project.slug); },
      go(place) { stage.input.bring(place, count); },
      openCurrent(place) { stage.open(data.projects[place].slug); },
      place: (slug) => data.projects.findIndex((project) => project.slug === slug),
      dispose() { gone = true; sheet.dispose(); for (const { card } of cards) card.dispose(); }
    };
  }
};
