// How the figure is drawn. The colours are the pixels of his skin, one per tile; the light is a big soft lamp above his right
// shoulder with a shadow of his own, the sky and the snow below, a rim from behind, and up to three cards that pass close
// and leave their colour on him. What a section makes of him ("look") is a skin and a handful of numbers, see LOOK.
export const VERTEX = /* glsl */`
uniform mat4 uBones[BONES];
uniform sampler2D uSkinA, uSkinB;
uniform float uSweep, uBand, uTall, uSlip, uTime;
attribute vec3 aBone; // the part it follows, the joint, the part whose way it faces
attribute vec2 aFold; // where the joint is, how much of the bend it takes
attribute vec4 aTile; // the pixel of the skin, the corner of the tile
attribute vec4 aEdge; // how far from the middle of its box, half of that box
attribute float aKind;
varying vec3 vAt, vNormal, vU, vV;
varying vec2 vCorner;
varying vec4 vEdge;
flat varying vec3 vColourA, vColourB;
flat varying float vKind, vPart;
varying float vHigh;
float hash1(float n) { return fract(sin(n * 91.345) * 47453.5453); }
vec3 posed(vec3 p) {
  vec3 at = (uBones[int(aBone.x + 0.5)] * vec4(p, 1.0)).xyz;
  if (aFold.y > 0.0) at = mix(at, (uBones[int(aBone.y + 0.5)] * vec4(p.x, aFold.x, p.z, 1.0)).xyz, aFold.y);
  return at;
}
void main() {
  vec3 at = posed(position);
  mat3 turn = mat3(uBones[int(aBone.z + 0.5)]);
  vec3 u = abs(normal.y) > 0.5 ? vec3(1.0, 0.0, 0.0) : vec3(normal.z, 0.0, -normal.x), v = abs(normal.y) > 0.5 ? vec3(0.0, 0.0, normal.y) : vec3(0.0, -1.0, 0.0);
  vNormal = turn * normal; vU = turn * u; vV = turn * v;
  ivec2 pixel = ivec2(aTile.xy + 0.5);
  vColourA = texelFetch(uSkinA, pixel, 0).rgb; vColourB = texelFetch(uSkinB, pixel, 0).rgb;
  vCorner = aTile.zw; vEdge = aEdge; vKind = aKind; vPart = aBone.z;
  vHigh = 0.5 - at.y / uTall; // 0 at the top of him, 1 at his feet
  // While he falls apart the rows slip sideways round the line that goes down him.
  float near = 1.0 - clamp(abs(vHigh - uSweep) / (uBand * 1.6), 0.0, 1.0), row = floor(at.y * 9.0);
  at.x += (hash1(row + floor(uTime * 14.0)) - 0.5) * uSlip * near * near;
  vAt = at;
  gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
}`;

// For the shadow he throws on himself.
export const SHADOW = /* glsl */`
uniform mat4 uBones[BONES];
attribute vec3 aBone;
attribute vec2 aFold;
void main() {
  vec3 at = (uBones[int(aBone.x + 0.5)] * vec4(position, 1.0)).xyz;
  if (aFold.y > 0.0) at = mix(at, (uBones[int(aBone.y + 0.5)] * vec4(position.x, aFold.x, position.z, 1.0)).xyz, aFold.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
}`;

export const FRAGMENT = /* glsl */`
struct Look { vec4 tint; vec4 body; vec4 rim; };
uniform Look uA, uB;
uniform vec2 uThere; // is there anything above and below the line: he comes out of nothing at first
uniform float uSweep, uBand, uCell, uBlink, uTime, uGrow;
uniform vec3 uKey, uKeyWay, uSky, uGround, uBack, uEdge;
uniform vec4 uCaps[CAPS * 2];
uniform vec4 uGlow[3]; // place, strength
uniform vec3 uGlowColour[3];
uniform highp sampler2D uShade;
uniform mat4 uShadeAt;
varying vec3 vAt, vNormal, vU, vV;
varying vec2 vCorner;
varying vec4 vEdge;
flat varying vec3 vColourA, vColourB;
flat varying float vKind, vPart;
varying float vHigh;
float hash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }

float shade(vec3 at, vec3 n) {
  vec3 s = (uShadeAt * vec4(at + n * 0.035, 1.0)).xyz;
  float turn = hash2(gl_FragCoord.xy) * 6.283, lit = 0.0, c = cos(turn), d = sin(turn);
  mat2 m = mat2(c, d, -d, c);
  const vec2 spots[10] = vec2[10](vec2(-0.33, -0.12), vec2(0.21, 0.31), vec2(0.42, -0.38), vec2(-0.55, 0.45), vec2(0.05, -0.68), vec2(0.78, 0.17), vec2(-0.86, -0.31), vec2(0.36, 0.84), vec2(-0.25, 0.92), vec2(-0.6, -0.78));
  for (int i = 0; i < 10; i++) lit += step(s.z - 0.0012, texture2D(uShade, s.xy + m * spots[i] * 0.0085).r);
  return lit * 0.1;
}
// How much of the sky the other parts of his body take away: every part is a capsule here.
float open(vec3 at, vec3 n) {
  float sum = 1.0;
  for (int i = 0; i < CAPS; i++) {
    vec4 a = uCaps[i * 2], b = uCaps[i * 2 + 1];
    if (abs(b.w - vPart) < 0.5) continue;
    vec3 ba = b.xyz - a.xyz, pa = at - a.xyz;
    vec3 d = pa - clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0) * ba;
    float l = length(d);
    sum *= 1.0 - 0.85 * clamp(max(0.0, dot(-d, n)) * a.w * a.w / (l * l * l), 0.0, 1.0);
  }
  return sum;
}
vec3 around(vec3 way) { // what a smooth thing would mirror: the sky, the snow, a big window in front and a lamp above
  vec3 c = mix(uGround, uSky, smoothstep(-0.35, 0.45, way.y));
  float window = smoothstep(0.03, 0.0, max(abs(way.x + 0.42) - 0.26, abs(way.y - 0.42) - 0.3)) * step(0.0, way.z);
  return c + uKey * window * 0.9;
}
vec4 lit(Look look, vec3 skin) {
  // Every edge of a block is a little rounded, or the light would have nothing to catch on.
  vec2 off = clamp((abs(vEdge.xy) - vEdge.zw + 0.16) / 0.16, 0.0, 1.0) * sign(vEdge.xy) * step(0.01, vEdge.z);
  vec3 flatN = normalize(vNormal), n = normalize(flatN + normalize(vU) * off.x * 0.75 + normalize(vV) * off.y * 0.75), v = normalize(cameraPosition - vAt);
  float clear = look.body.x, gloss = look.body.y;
  if (vKind > 1.5) gloss = max(gloss, 0.5 * (1.0 - clear));
  vec2 seam = min(vCorner, 1.0 - vCorner);
  vec3 base = skin * look.tint.rgb * (1.0 - 0.09 * smoothstep(0.07, 0.0, min(seam.x, seam.y)));
  float facing = max(0.0, dot(n, v)), rim = pow(1.0 - facing, 3.0);
  float way = dot(n, uKeyWay), sun = clamp((way + 0.12) / 1.12, 0.0, 1.0);
  if (sun > 0.0) sun *= shade(vAt, flatN);
  float air = open(vAt, flatN);
  vec3 half1 = mix(uGround, uSky, n.y * 0.5 + 0.5);
  vec3 light = uKey * sun + half1 * air;
  vec3 c = base * light;
  // Cloth catches light at a grazing angle even where it is dark.
  c += (half1 * 0.05 + uBack * max(0.0, dot(n, normalize(vec3(0.5, 0.35, -0.8)))) * 0.35) * rim * air;
  c += look.rim.rgb * look.rim.a * rim;
  for (int i = 0; i < 3; i++) {
    vec3 to = uGlow[i].xyz - vAt; float far = length(to); to /= far;
    float falls = uGlow[i].w * clamp((dot(n, to) + 0.25) / 1.25, 0.0, 1.0) / (0.35 + far * far * 0.5);
    c += uGlowColour[i] * falls * air * (base * 1.5 + 0.055 + 0.12 * rim);
  }
  vec3 mirror = reflect(-v, n);
  c = mix(c, c * 0.8 + around(mirror) * (0.04 + 0.5 * rim), gloss);
  c += uKey * pow(max(0.0, dot(normalize(uKeyWay + v), n)), 60.0) * gloss * 0.5 * sun;
  c += base * look.body.z;
  float solid = 1.0;
  if (clear > 0.0) {
    vec3 through = around(refract(-v, n, 0.75)) * look.tint.rgb * (0.55 + 0.45 * facing) * mix(vec3(1.0), skin * 1.6 + 0.25, 0.35);
    c = mix(c, through * (0.75 + 0.25 * air) + around(mirror) * (0.08 + 0.75 * rim) + uKey * pow(max(0.0, dot(normalize(uKeyWay + v), n)), 90.0) * 0.7, clear);
    solid = mix(1.0, 0.45 + 0.55 * rim + 0.12 * (1.0 - air), clear);
  }
  c = c / (1.0 + max(vec3(0.0), c - 0.55) * 0.55); // bright things keep their colour
  return vec4(c, solid);
}
void main() {
  // The line that goes down him: above it he is already the new one, below still the old one, between them rows of pixels.
  vec2 cell = floor(gl_FragCoord.xy / uCell);
  float row = hash2(vec2(cell.y, 7.0)), run = 1.0 + floor(row * 5.0);
  float dust = hash2(vec2(floor(cell.x / run), cell.y + floor(uTime * 12.0) * 3.0)), step1 = (uSweep - vHigh) / uBand + 0.5;
  bool fresh = step1 > dust * 0.75 + 0.25 * row, old = step1 < dust * 0.6;
  if (step1 <= 0.0) { fresh = false; old = true; } else if (step1 >= 1.0) { fresh = true; old = false; }
  if (!fresh && !old) discard;
  if (fresh && uThere.x < 0.5) discard;
  if (old && uThere.y < 0.5) discard;
  vec3 skin = fresh ? vColourB : vColourA;
  vec4 c = fresh ? lit(uB, skin) : lit(uA, skin);
  if (vKind > 0.5 && vKind < 1.5) c.rgb = mix(c.rgb, skin * (uSky * 0.45 + 0.62), 0.7); // the eyes stay clear in the shadow of the hat
  if (vKind > 0.5 && vKind < 1.5) c.rgb *= 1.0 - 0.75 * uBlink * smoothstep(1.0 - uBlink, 1.0 - uBlink + 0.1, 1.0 - vCorner.y + uBlink * 0.2);
  float edge = 1.0 - smoothstep(0.0, 0.62, abs(step1 - 0.5));
  if (step1 > 0.0 && step1 < 1.0) { c.rgb = mix(c.rgb, uEdge * (0.55 + dust * 0.9), edge * 0.85); c.a = max(c.a, edge); }
  gl_FragColor = c;
  #include <colorspace_fragment>
}`;
