// The final picture: HDR scene -> bloom -> sun rays -> tone curve and grading.
import * as THREE from "three";

const quad = new THREE.Mesh(new THREE.BufferGeometry()
  .setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)));
quad.frustumCulled = false;
const quadCamera = new THREE.Camera();

const pass = (uniforms, fragmentShader, extra = {}) => new THREE.ShaderMaterial({
  uniforms, fragmentShader, depthTest: false, depthWrite: false, ...extra,
  vertexShader: "varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }"
});

const LEVELS = 5;

export function createPostFx(renderer) {
  const target = (options = {}) => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, ...options });
  let scene = null;
  const chain = Array.from({ length: LEVELS }, () => target());
  const rays = target();

  const down = pass({ uMap: { value: null }, uTexel: { value: new THREE.Vector2() }, uFirst: { value: 0 } }, /* glsl */`
    uniform sampler2D uMap; uniform vec2 uTexel; uniform float uFirst; varying vec2 vUv;
    vec3 tap(float x, float y) {
      vec3 c = min(texture2D(uMap, vUv + vec2(x, y) * uTexel).rgb, vec3(12.0));
      if (uFirst < 0.5) return c;
      float l = max(c.r, max(c.g, c.b)); // only light sources and glints bloom, not plain snow
      return c * smoothstep(1.5, 3.0, l);
    }
    void main() {
      vec3 c = tap(0.0, 0.0) * 0.25 + (tap(-1.0, -1.0) + tap(1.0, -1.0) + tap(-1.0, 1.0) + tap(1.0, 1.0)) * 0.1875;
      gl_FragColor = vec4(c, 1.0);
    }`);
  const up = pass({ uMap: { value: null }, uTexel: { value: new THREE.Vector2() } }, /* glsl */`
    uniform sampler2D uMap; uniform vec2 uTexel; varying vec2 vUv;
    void main() {
      vec3 c = texture2D(uMap, vUv).rgb * 0.25;
      for (int i = 0; i < 4; i++) {
        vec2 d = i < 2 ? vec2(float(i * 2 - 1), 0.0) : vec2(0.0, float((i - 2) * 2 - 1));
        c += texture2D(uMap, vUv + d * uTexel).rgb * 0.125;
        c += texture2D(uMap, vUv + (d + vec2(d.y, d.x)) * uTexel).rgb * 0.0625;
      }
      gl_FragColor = vec4(c, 1.0);
    }`, { blending: THREE.AdditiveBlending, transparent: true });
  const sunRays = pass({ uDepth: { value: null }, uScene: { value: null }, uSun: { value: new THREE.Vector2() }, uAspect: { value: 1 } }, /* glsl */`
    uniform sampler2D uDepth, uScene; uniform vec2 uSun; uniform float uAspect; varying vec2 vUv;
    void main() {
      vec2 stepTo = (uSun - vUv) * 0.8 / 28.0;
      float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      vec2 p = vUv + stepTo * jitter; float light = 0.0, k = 1.0;
      for (int i = 0; i < 28; i++) {
        float open = step(0.99999, texture2D(uDepth, clamp(p, 0.0, 1.0)).r);
        vec2 d = (p - uSun) * vec2(uAspect, 1.0);
        light += open * k * exp(-dot(d, d) * 5.0);
        k *= 0.955; p += stepTo;
      }
      gl_FragColor = vec4(vec3(light / 28.0), 1.0);
    }`);
  const final = pass({
    uScene: { value: null }, uBloom: { value: null }, uRays: { value: null }, uBloomAmount: { value: 0.09 },
    uRayColor: { value: new THREE.Color(0, 0, 0) }, uExposure: { value: 0.86 }
  }, /* glsl */`
    uniform sampler2D uScene, uBloom, uRays; uniform float uBloomAmount, uExposure; uniform vec3 uRayColor; varying vec2 vUv;
    // Keeps texture colours as they are and only bends highlights (after Khronos PBR Neutral).
    vec3 neutral(vec3 c) {
      float peak = max(c.r, max(c.g, c.b));
      const float start = 0.7;
      if (peak < start) return c;
      float d = 1.0 - start, to = 1.0 - d * d / (peak + d - start);
      c *= to / peak;
      return mix(c, vec3(to), 1.0 - 1.0 / (0.15 * (peak - to) + 1.0));
    }
    void main() {
      vec3 c = texture2D(uScene, vUv).rgb;
      c += texture2D(uBloom, vUv).rgb * uBloomAmount + texture2D(uRays, vUv).rgb * uRayColor;
      c = neutral(c * uExposure);
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, 1.06);
      vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * 0.32;
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
      gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
    }`);

  const draw = (material, to, keep) => {
    quad.material = material;
    renderer.setRenderTarget(to);
    const auto = renderer.autoClear;
    renderer.autoClear = !keep;
    renderer.render(quad, quadCamera);
    renderer.autoClear = auto;
  };
  const size = new THREE.Vector2(), sunPoint = new THREE.Vector3(), forward = new THREE.Vector3();

  function resize(samples) {
    renderer.getDrawingBufferSize(size);
    if (scene && scene.width === size.x && scene.height === size.y && scene.samples === samples) return;
    scene?.depthTexture?.dispose(); scene?.dispose();
    scene = target({ depthBuffer: true, samples });
    scene.depthTexture = new THREE.DepthTexture(size.x, size.y, THREE.UnsignedIntType);
    scene.setSize(size.x, size.y);
    let [w, h] = [size.x, size.y];
    for (const t of chain) { w = Math.max(1, w >> 1); h = Math.max(1, h >> 1); t.setSize(w, h); }
    rays.setSize(Math.max(1, size.x >> 1), Math.max(1, size.y >> 1));
  }

  // options: samples (anti-aliasing), rays (bool), sunDir, rayColor
  return function render(world, camera, { samples, rays: withRays, sunDir, rayColor }) {
    resize(samples);
    renderer.setRenderTarget(scene);
    renderer.render(world, camera);

    down.uniforms.uFirst.value = 1;
    let from = scene;
    for (const to of chain) {
      down.uniforms.uMap.value = from.texture;
      down.uniforms.uTexel.value.set(1 / from.width, 1 / from.height);
      draw(down, to);
      down.uniforms.uFirst.value = 0;
      from = to;
    }
    for (let i = LEVELS - 1; i > 0; i -= 1) {
      up.uniforms.uMap.value = chain[i].texture;
      up.uniforms.uTexel.value.set(1 / chain[i].width, 1 / chain[i].height);
      draw(up, chain[i - 1], true);
    }

    // Rays only when the sun is in front of the viewer, fading at the edges.
    camera.getWorldDirection(forward);
    const ahead = forward.dot(sunDir);
    const strength = withRays ? THREE.MathUtils.smoothstep(ahead, 0.15, 0.6) : 0;
    final.uniforms.uRayColor.value.copy(rayColor).multiplyScalar(strength);
    if (strength > 0) {
      sunPoint.copy(camera.position).addScaledVector(sunDir, 100).project(camera);
      sunRays.uniforms.uSun.value.set(sunPoint.x * 0.5 + 0.5, sunPoint.y * 0.5 + 0.5);
      sunRays.uniforms.uDepth.value = scene.depthTexture;
      sunRays.uniforms.uAspect.value = size.x / size.y;
      draw(sunRays, rays);
    }
    final.uniforms.uScene.value = scene.texture;
    final.uniforms.uBloom.value = chain[0].texture;
    final.uniforms.uRays.value = rays.texture;
    draw(final, null);
  };
}
