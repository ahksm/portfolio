// Bakes real Minecraft block models (assets/minecraft/models/**) into Three.js
// geometry: resolves the parent chain, builds each element's cuboid faces with
// correct atlas UVs and rotations, and bakes Minecraft's fixed directional face
// shading (top brightest, sides medium, bottom dark) into vertex colors.

import { early } from "./early.js";

const MODELS_BASE = "./assets/minecraft/models";
const TEXTURES_BASE = "./assets/minecraft/textures";

// Minecraft's per-face brightness multipliers ("ambientocclusion off" shading).
const FACE_SHADE = {
  up: 1.0,
  down: 0.5,
  north: 0.8,
  south: 0.8,
  east: 0.6,
  west: 0.6
};

// Outward face definitions: 4 corners (model space) + their (u,v) fraction in
// [0,1] before the face's uv rectangle is applied.
const FACES = {
  up: {
    normal: [0, 1, 0],
    corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]],
    uvs: [[0, 0], [1, 0], [1, 1], [0, 1]]
  },
  down: {
    normal: [0, -1, 0],
    corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]],
    uvs: [[0, 0], [1, 0], [1, 1], [0, 1]]
  },
  north: {
    normal: [0, 0, -1],
    corners: [[1, 1, 0], [0, 1, 0], [0, 0, 0], [1, 0, 0]],
    uvs: [[0, 0], [1, 0], [1, 1], [0, 1]]
  },
  south: {
    normal: [0, 0, 1],
    corners: [[0, 1, 1], [1, 1, 1], [1, 0, 1], [0, 0, 1]],
    uvs: [[0, 0], [1, 0], [1, 1], [0, 1]]
  },
  west: {
    normal: [-1, 0, 0],
    corners: [[0, 1, 0], [0, 1, 1], [0, 0, 1], [0, 0, 0]],
    uvs: [[0, 0], [1, 0], [1, 1], [0, 1]]
  },
  east: {
    normal: [1, 0, 0],
    corners: [[1, 1, 1], [1, 1, 0], [1, 0, 0], [1, 0, 1]],
    uvs: [[0, 0], [1, 0], [1, 1], [0, 1]]
  }
};

export function createModelBaker(THREE) {
  const modelCache = new Map();
  const textureCache = new Map();
  const loader = new THREE.TextureLoader();
  let bundlePromise = null;

  function stripNamespace(ref) {
    return ref.replace(/^minecraft:/, "");
  }

  // Loads the prebuilt model bundle once (1 request instead of ~125 per-model).
  function ensureBundle() {
    if (!bundlePromise) {
      bundlePromise = early(`${MODELS_BASE}/block-bundle.json`)
        .then((r) => (r.ok ? r.json() : {}))
        .then((bundle) => {
          for (const [name, json] of Object.entries(bundle)) {
            if (!modelCache.has(name)) {
              modelCache.set(name, json);
            }
          }
        })
        .catch(() => {});
    }
    return bundlePromise;
  }

  async function loadModelJson(name) {
    name = stripNamespace(name);
    await ensureBundle();
    if (modelCache.has(name)) {
      return modelCache.get(name);
    }
    // Fallback: fetch an individual model not present in the bundle.
    const response = await fetch(`${MODELS_BASE}/${name}.json`, { cache: "no-cache" });
    const json = response.ok ? await response.json() : {};
    modelCache.set(name, json);
    return json;
  }

  // Loads a model plus all ancestors so resolution is synchronous afterwards.
  async function loadChain(name) {
    const json = await loadModelJson(name);
    if (json.parent) {
      await loadChain(json.parent);
    }
  }

  // Flattens parent chain into { textures, elements }.
  function resolve(name) {
    let textures = {};
    let elements = null;
    let current = stripNamespace(name);
    const guard = new Set();
    while (current && !guard.has(current)) {
      guard.add(current);
      const json = modelCache.get(current) || {};
      if (json.textures) {
        textures = { ...json.textures, ...textures };
      }
      if (!elements && json.elements) {
        elements = json.elements;
      }
      current = json.parent ? stripNamespace(json.parent) : null;
    }
    return { textures, elements: elements || [] };
  }

  function resolveTexture(ref, textures) {
    let value = ref;
    const guard = new Set();
    while (typeof value === "string" && value.startsWith("#") && !guard.has(value)) {
      guard.add(value);
      value = textures[value.slice(1)];
    }
    return value ? stripNamespace(value) : null;
  }

  function getTexture(path) {
    if (textureCache.has(path)) {
      return textureCache.get(path);
    }
    const texture = loader.load(`${TEXTURES_BASE}/${path}.png`, (loaded) => {
      // Animated textures are tall strips; show only the first frame.
      const image = loaded.image;
      if (image && image.height > image.width) {
        const frames = Math.round(image.height / image.width);
        loaded.repeat.set(1, 1 / frames);
        loaded.offset.set(0, 1 - 1 / frames);
        loaded.needsUpdate = true;
      }
    });
    texture.magFilter = THREE.NearestFilter; // crisp pixels up close
    texture.minFilter = THREE.NearestMipmapLinearFilter; // soften at distance/angles (less harsh aliasing)
    texture.generateMipmaps = true;
    texture.anisotropy = 4;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    textureCache.set(path, texture);
    return texture;
  }

  function rotateAroundAxis(point, origin, axis, angleDeg, rescale) {
    const rad = (angleDeg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const scale = rescale ? 1 / Math.cos(rad) : 1;
    let x = point[0] - origin[0];
    let y = point[1] - origin[1];
    let z = point[2] - origin[2];
    if (axis === "x") {
      const ny = y * cos - z * sin;
      const nz = y * sin + z * cos;
      y = ny * scale;
      z = nz * scale;
    } else if (axis === "y") {
      const nx = x * cos + z * sin;
      const nz = -x * sin + z * cos;
      x = nx * scale;
      z = nz * scale;
    } else {
      const nx = x * cos - y * sin;
      const ny = x * sin + y * cos;
      x = nx * scale;
      y = ny * scale;
    }
    return [x + origin[0], y + origin[1], z + origin[2]];
  }

  function rotateUv(uvs, rotation) {
    if (!rotation) {
      return uvs;
    }
    const steps = ((rotation / 90) % 4 + 4) % 4;
    let result = uvs;
    for (let s = 0; s < steps; s += 1) {
      // Rotate the corner ordering by one quarter turn.
      result = [result[3], result[0], result[1], result[2]];
    }
    return result;
  }

  function defaultUv(dir, from, to) {
    switch (dir) {
      case "up":
      case "down":
        return [from[0], from[2], to[0], to[2]];
      case "north":
      case "south":
        return [from[0], 16 - to[1], to[0], 16 - from[1]];
      case "east":
      case "west":
        return [from[2], 16 - to[1], to[2], 16 - from[1]];
      default:
        return [0, 0, 16, 16];
    }
  }

  // A synthetic full-cube model using one texture on every face.
  function cubeModel(texturePath) {
    const faces = {};
    for (const dir of Object.keys(FACES)) {
      faces[dir] = { texture: "#all", uv: [0, 0, 16, 16] };
    }
    return { textures: { all: texturePath }, elements: [{ from: [0, 0, 0], to: [16, 16, 16], faces }] };
  }

  // Bakes a block model name into { geometry, materials }. Falls back to a
  // full cube of `opts.fallbackTexture` if the model has no geometry.
  // opts: { tint:[r,g,b], emissive, transparent, opacity, cutout, firstElementOnly, fallbackTexture }.
  async function bake(name, opts = {}) {
    await loadChain(name);
    let model = resolve(name);
    if ((!model.elements || model.elements.length === 0) && opts.fallbackTexture) {
      model = cubeModel(opts.fallbackTexture);
    }
    return bakeResolved(model, opts);
  }

  // Bakes a synthetic cube directly from a texture path (for fluids/portal/etc.).
  function bakeCube(texturePath, opts = {}) {
    return bakeResolved(cubeModel(texturePath), opts);
  }

  function bakeResolved(model, opts = {}) {
    const tint = opts.tint || [1, 1, 1];

    // Group geometry data by resolved texture path.
    const groups = new Map(); // texPath -> { positions, normals, uvs, colors, indices, vcount }

    const elements = opts.firstElementOnly ? model.elements.slice(0, 1) : model.elements;
    for (const element of elements) {
      const from = element.from;
      const to = element.to;
      const rot = element.rotation;
      const shadeEnabled = element.shade !== false;
      for (const dir of Object.keys(FACES)) {
        const face = element.faces?.[dir];
        if (!face) {
          continue;
        }
        const texPath = resolveTexture(face.texture, model.textures);
        if (!texPath) {
          continue;
        }
        if (!groups.has(texPath)) {
          groups.set(texPath, { positions: [], normals: [], uvs: [], colors: [], indices: [], vcount: 0 });
        }
        const g = groups.get(texPath);
        const def = FACES[dir];
        const uvRect = face.uv || defaultUv(dir, from, to);
        let uvCorners = def.uvs.map(([uf, vf]) => [
          (uvRect[0] + (uvRect[2] - uvRect[0]) * uf) / 16,
          1 - (uvRect[1] + (uvRect[3] - uvRect[1]) * vf) / 16
        ]);
        uvCorners = rotateUv(uvCorners, face.rotation);

        const shade = (opts.emissive ? 1 : (shadeEnabled ? FACE_SHADE[dir] : 1));
        const tinted = face.tintindex !== undefined;
        const cr = shade * (tinted ? tint[0] : 1);
        const cg = shade * (tinted ? tint[1] : 1);
        const cb = shade * (tinted ? tint[2] : 1);

        for (let i = 0; i < 4; i += 1) {
          let point = def.corners[i].map((c, axis) => (c ? to[axis] : from[axis]));
          if (rot) {
            point = rotateAroundAxis(point, rot.origin, rot.axis, rot.angle, rot.rescale);
          }
          g.positions.push(point[0] / 16 - 0.5, point[1] / 16 - 0.5, point[2] / 16 - 0.5);
          g.normals.push(def.normal[0], def.normal[1], def.normal[2]);
          g.uvs.push(uvCorners[i][0], uvCorners[i][1]);
          g.colors.push(cr, cg, cb);
        }
        const base = g.vcount;
        g.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
        g.vcount += 4;
      }
    }

    // Assemble a single BufferGeometry with one group per texture.
    const positions = [];
    const normals = [];
    const uvs = [];
    const colors = [];
    const indices = [];
    const materials = [];
    const geometryGroupRecords = [];
    let groupStart = 0;
    let materialIndex = 0;

    for (const [texPath, g] of groups) {
      const vertexOffset = positions.length / 3;
      positions.push(...g.positions);
      normals.push(...g.normals);
      uvs.push(...g.uvs);
      colors.push(...g.colors);
      for (const index of g.indices) {
        indices.push(index + vertexOffset);
      }
      const geometryGroupCount = g.indices.length;
      const tex = getTexture(texPath);
      const material = new THREE.MeshLambertMaterial({
        map: tex,
        vertexColors: true,
        transparent: Boolean(opts.transparent),
        opacity: opts.opacity ?? 1,
        alphaTest: opts.cutout ? 0.5 : 0,
        // Render both sides so every cube face is visible regardless of winding.
        side: THREE.DoubleSide,
        // Light-emitting blocks (glowstone, lanterns, portal) glow with their texture.
        emissive: opts.emissive ? new THREE.Color(0xffffff) : new THREE.Color(0x000000),
        emissiveMap: opts.emissive ? tex : null,
        emissiveIntensity: opts.emissive ? 0.45 : 0
      });
      materials.push(material);
      geometryGroupRecords.push({ start: groupStart, count: geometryGroupCount, materialIndex });
      groupStart += geometryGroupCount;
      materialIndex += 1;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    for (const record of geometryGroupRecords) {
      geometry.addGroup(record.start, record.count, record.materialIndex);
    }
    return { geometry, materials };
  }

  // Pre-seed the model cache with a {name: json} map (the imported-world bundle)
  // so bake() resolves those models without any per-file fetch.
  function ingest(map) {
    for (const [name, json] of Object.entries(map || {})) {
      const key = stripNamespace(name);
      if (!modelCache.has(key)) {
        modelCache.set(key, json);
      }
    }
  }

  // The raw model with its parents merged, for the world mesher.
  async function model(name) {
    await loadChain(name);
    return resolve(name);
  }

  // The same at once, once the bundle is there: for kinds of blocks asked for one by one later (src/world.js, extend()).
  return { bake, bakeCube, getTexture, ingest, model, modelNow: resolve };
}
