// Blocks that come and go while a game is on: solid, pointed at, lit by the place they are in, and drawn as copies
// of one little mesh per kind, so that nothing of the world has to be built again. They may hang over the void too.
//
//   game.blocks.put(x, y, z, "sand")   state: one the map has asked for with map.need() (work/map/)
//   game.blocks.remove(x, y, z)        true if there was one
//   game.blocks.fall(x, y, z)          takes it out of the way and lets it drop, as sand does
//   game.blocks.at(x, y, z)            its state, undefined if there is none
//   game.blocks.clear(test)            all of them, or those test(x, y, z) is true for
//   game.blocks.float(state, [x, y, z])  one that moves through the air and is not solid: .move(x, y, z), .remove()
// A block of the world itself is changed with game.changeBlocks().
import * as THREE from "three";

const DEPTH = 45; // blocks a falling one falls before it is gone

export function createBlocks({ world, materials, group }) {
  const cells = new Map(); // "x,y,z" -> { state, at }
  const kinds = new Map(); // state -> { meshes, spots: where its copies are, dirty }
  const falling = [];
  const key = (x, y, z) => `${x},${y},${z}`, move = new THREE.Matrix4();

  function kindOf(state) {
    if (!kinds.has(state)) kinds.set(state, { shapes: world.shape(state), meshes: [], room: 0, spots: [] });
    return kinds.get(state);
  }
  // Room for more copies: twice as many as before.
  function grow(kind) {
    for (const mesh of kind.meshes) { mesh.removeFromParent(); mesh.geometry.dispose(); mesh.dispose(); }
    kind.room = Math.max(32, kind.room * 2);
    kind.meshes = kind.shapes.map(({ kind: name, geometry }) => {
      const own = new THREE.BufferGeometry().copy(geometry);
      own.setAttribute("aHere", new THREE.InstancedBufferAttribute(new Float32Array(kind.room * 2), 2));
      const mesh = new THREE.InstancedMesh(own, materials[name], kind.room);
      mesh.receiveShadow = true;
      mesh.frustumCulled = false; // few, and they move
      if (name === "blend") mesh.renderOrder = 2;
      group.add(mesh);
      return mesh;
    });
    kind.spots.forEach((spot, i) => write(kind, i));
  }
  function write(kind, i) {
    const { at: [x, y, z], light } = kind.spots[i];
    move.makeTranslation(x, y, z);
    for (const mesh of kind.meshes) {
      mesh.setMatrixAt(i, move);
      mesh.geometry.attributes.aHere.setXY(i, light[0], light[1]);
      mesh.instanceMatrix.needsUpdate = mesh.geometry.attributes.aHere.needsUpdate = true;
      mesh.count = kind.spots.length;
      mesh.visible = mesh.count > 0;
    }
  }
  function add(kind, spot) {
    spot.index = kind.spots.push(spot) - 1;
    if (kind.spots.length > kind.room) grow(kind); else write(kind, spot.index);
  }
  function take(kind, { index }) { // the last one takes its place
    const last = kind.spots.pop();
    if (last.index !== index) { last.index = index; kind.spots[index] = last; write(kind, index); }
    for (const mesh of kind.meshes) { mesh.count = kind.spots.length; mesh.visible = mesh.count > 0; }
  }

  const blocks = {
    put(x, y, z, state) {
      blocks.remove(x, y, z);
      if (!world.putLoose(x, y, z, state)) return false;
      const spot = { at: [x, y, z], light: world.lightAt(x, y, z), state };
      add(kindOf(state), spot);
      cells.set(key(x, y, z), spot);
      return true;
    },
    remove(x, y, z) {
      const spot = cells.get(key(x, y, z));
      if (!spot) return false;
      cells.delete(key(x, y, z));
      world.putLoose(x, y, z, null);
      take(kindOf(spot.state), spot);
      return true;
    },
    fall(x, y, z) {
      const state = blocks.at(x, y, z);
      if (!blocks.remove(x, y, z)) return false;
      const spot = { at: [x, y, z], light: world.lightAt(x, y, z), state, from: y, speed: 0 };
      add(kindOf(state), spot);
      falling.push(spot);
      return true;
    },
    float(state, [x, y, z]) {
      const spot = { at: [x, y, z], light: world.lightAt(x, y, z), state };
      add(kindOf(state), spot);
      return {
        at: spot.at,
        move(a, b, c) { spot.at[0] = a; spot.at[1] = b; spot.at[2] = c; if (spot.index >= 0) write(kindOf(state), spot.index); },
        remove() { if (spot.index >= 0) { take(kindOf(state), spot); spot.index = -1; } }
      };
    },
    at: (x, y, z) => cells.get(key(x, y, z))?.state,
    clear(test = () => true) {
      for (const { at } of [...cells.values()]) if (test(...at)) blocks.remove(...at);
      for (let i = falling.length - 1; i >= 0; i -= 1) if (test(...falling[i].at)) land(i);
    },
    get count() { return cells.size; },
    update(delta) {
      for (let i = falling.length - 1; i >= 0; i -= 1) {
        const spot = falling[i];
        spot.speed = Math.min(40, spot.speed + 16 * delta); // blocks per second, as the game's falling sand
        spot.at[1] -= spot.speed * delta;
        const [x, y, z] = spot.at.map(Math.round);
        if (spot.from - y > DEPTH || (y < spot.from - 1 && world.solidAt(x, y, z))) { land(i); continue; }
        write(kindOf(spot.state), spot.index);
      }
    }
  };
  function land(i) { const [spot] = falling.splice(i, 1); take(kindOf(spot.state), spot); }
  return blocks;
}
