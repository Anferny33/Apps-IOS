// Aussehen: Stimmungen, Licht, Dunst, Himmel, Wolkenmeer, ferne Gipfel, Schnee und Fels.
import * as THREE from '../vendor/three.min.js';
import DATA from '../assets/modelle.js';

// Fünf Stimmungen nacheinander. Farben sind fertige Bildschirmfarben, nur sun, sky und ground sind Lichtfarben mit Stärke.
// cool/warm: Dunst und Horizont, von der Sonne weg und zu ihr hin. lit/shade: Wolkenmeer im Licht und im Schatten.
const TIMES = [
  { name: 'Sonnenaufgang', dir: [0.46, 0.30, -0.84], sun: ['#ffd2a0', 5.0], sky: '#9fb2ea', ground: '#8d7fb4', fill: 1.55, cool: [0.63, 0.55, 0.66], warm: [1, 0.76, 0.47], mid: [0.44, 0.45, 0.66], midWarm: [0.86, 0.66, 0.56], top: [0.085, 0.17, 0.40], glow: [1, 0.72, 0.38], lit: [1, 0.86, 0.73], shade: [0.47, 0.40, 0.56], hills: [0.30, 0.31, 0.48], air: [1, 0.93, 0.88], night: 0, storm: 0.05 },
  { name: 'Vormittag', dir: [0.62, 0.52, -0.58], sun: ['#ffeccf', 3.9], sky: '#9abff6', ground: '#869fcb', fill: 1.3, cool: [0.70, 0.81, 0.92], warm: [0.97, 0.93, 0.84], mid: [0.38, 0.60, 0.86], midWarm: [0.62, 0.76, 0.90], top: [0.05, 0.22, 0.54], glow: [1, 0.91, 0.70], lit: [1, 0.985, 0.955], shade: [0.55, 0.64, 0.80], hills: [0.38, 0.49, 0.66], air: [1, 1, 1], night: 0, storm: 0 },
  { name: 'Schneesturm', dir: [-0.35, 0.62, -0.70], sun: ['#e6ecf5', 2.5], sky: '#c3cedd', ground: '#a7b3c6', fill: 2.5, cool: [0.67, 0.72, 0.79], warm: [0.79, 0.81, 0.84], mid: [0.56, 0.62, 0.70], midWarm: [0.68, 0.71, 0.76], top: [0.38, 0.44, 0.53], glow: [0.55, 0.56, 0.56], lit: [0.84, 0.87, 0.91], shade: [0.54, 0.60, 0.69], hills: [0.50, 0.56, 0.64], air: [0.90, 0.93, 0.98], night: 0, storm: 1 },
  { name: 'Abendrot', dir: [-0.60, 0.24, -0.76], sun: ['#ff9f6e', 5.0], sky: '#8f86d6', ground: '#77609f', fill: 1.45, cool: [0.52, 0.38, 0.58], warm: [1, 0.58, 0.36], mid: [0.42, 0.29, 0.56], midWarm: [0.86, 0.46, 0.46], top: [0.10, 0.085, 0.28], glow: [1, 0.50, 0.24], lit: [1, 0.70, 0.56], shade: [0.34, 0.25, 0.46], hills: [0.23, 0.17, 0.36], air: [0.98, 0.84, 0.86], night: 0.3, storm: 0.1 },
  { name: 'Polarlicht', dir: [0.36, 0.55, -0.75], sun: ['#a9c6ff', 2.5], sky: '#4f78bd', ground: '#34508c', fill: 1.35, cool: [0.085, 0.16, 0.29], warm: [0.17, 0.28, 0.43], mid: [0.045, 0.10, 0.22], midWarm: [0.09, 0.17, 0.31], top: [0.012, 0.028, 0.085], glow: [0.55, 0.70, 1], lit: [0.40, 0.52, 0.74], shade: [0.075, 0.125, 0.25], hills: [0.05, 0.09, 0.19], air: [0.44, 0.56, 0.82], night: 1, storm: 0 },
];
const SPAN = 900; // Meter je Stimmung
const CLOUD = 88, WIDE = 3400; // Meter: so tief unter dem Fahrer liegt das Wolkenmeer, so weit reicht es

const v3 = a => ({ value: new THREE.Vector3(...a) }), M = TIMES[0], COLORS = ['cool', 'warm', 'mid', 'midWarm', 'top', 'glow', 'lit', 'shade', 'hills', 'air'];
const SUN = new THREE.Vector3(...M.dir).normalize();
/** Werte, die sich alle Schattierer teilen. sea: Höhe des Wolkenmeers, tip und tail: von tail bis tip (Streckenmeter) ist der Berg gebaut. */
export const LOOK = { sunDir: { value: SUN }, night: { value: 0 }, storm: { value: 0 }, time: { value: 0 }, sea: { value: -CLOUD }, tip: { value: 1e6 }, tail: { value: -1e6 }, ...Object.fromEntries(COLORS.map(k => [k, v3(M[k])])) };
export const share = uniforms => { LOOK.puffs ??= { value: puffs() }; return Object.assign(uniforms, LOOK); };

/** Mischung der Stimmungen nach gefahrenen Metern: lange gleich, dann ein weicher Übergang. */
function mood(meters) {
  const f = Math.max(0, meters) / SPAN, i = Math.floor(f), t = Math.max(0, (f - i - 0.62) / 0.38), n = TIMES.length;
  return { a: TIMES[i % n], b: TIMES[(i + 1) % n], k: t * t * (3 - 2 * t), key: i + t };
}
/** Richtung zur Sonne an einer Stelle der Strecke. */
export function sunAt(meters) { const { a, b, k } = mood(meters); return new THREE.Vector3(...a.dir).normalize().lerp(new THREE.Vector3(...b.dir).normalize(), k).normalize(); }

// Dunst: kühl, zur Sonne hin warm. Weiter unten verschwindet alles im Wolkenmeer, in der Ferne etwas früher; so endet auch die Piste in den Wolken.
const HAZE = `
uniform vec3 sunDir, cool, warm, lit, shade, glow; uniform float sea, time; uniform sampler2D puffs;
vec3 haze(vec3 d) {
  float s = max(dot(normalize(vec3(d.x, d.y * 0.6 + 0.1, d.z)), normalize(vec3(sunDir.x, 0.18, sunDir.z))), 0.0);
  return mix(cool, warm, pow(s, 3.0) * 0.92);
}
/* Farbe des Wolkenmeers an der Stelle p (x/z in Metern), gesehen aus Richtung d und Entfernung far */
vec3 clouds(vec2 p, vec2 dx, vec2 dy, vec3 d, float far) {
  vec2 w = time * vec2(1.6, 0.7);
  vec4 z = textureGrad(puffs, (p + w) / 620.0, dx / 620.0, dy / 620.0), a = textureGrad(puffs, (p + w * 1.3) / 223.0 + 0.3, dx / 223.0, dy / 223.0), b = textureGrad(puffs, (p - w * 0.4) / 71.0 + 0.6, dx / 71.0, dy / 71.0);
  float h = z.r * 0.46 + a.r * 0.36 + b.r * 0.18;
  vec2 g = (z.gb - 0.5) * 2.3 + (a.gb - 0.5) * 2.3 + (b.gb - 0.5) * 1.15;
  float l = dot(normalize(vec3(-g.x, 0.66, -g.y)), normalize(vec3(sunDir.x, max(sunDir.y * 0.75, 0.16), sunDir.z)));
  vec3 c = mix(shade * 0.84, lit, smoothstep(-0.25, 0.85, l) * (0.32 + 0.68 * smoothstep(0.16, 0.62, h)));
  c += glow * pow(max(dot(d, sunDir), 0.0), 5.0) * smoothstep(0.25, 0.7, h) * 0.22;
  return mix(c, haze(d), 1.0 - exp(-max(far - 150.0, 0.0) / 1500.0));
}
/* Blendet c zu dem über, was man in Richtung d ohne den Berg sähe: Wolkenmeer oder Dunst. So löst er sich nach unten und hinten nahtlos auf. */
vec3 fade(vec3 c, vec3 d, float k) {
  float far = (sea - cameraPosition.y) / min(d.y, -0.004); vec2 p = cameraPosition.xz + d.xz * far, dx = dFdx(p), dy = dFdy(p);
  if (k < 0.003) return c; // die meisten Bildpunkte brauchen die Wolken nicht
  return mix(c, d.y > -0.004 ? haze(d) : clouds(p, dx, dy, d, far), k);
}`;
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vFogDir;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vFogDir = (vec4(mvPosition.xyz, 0.0) * viewMatrix).xyz;\n#endif';
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG\n uniform vec3 fogColor; varying vec3 vFogDir; uniform float fogNear; uniform float fogFar;\n${HAZE}\n#endif`;
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
 float fogLen = length(vFogDir); vec3 fogRay = vFogDir / fogLen;
 gl_FragColor.rgb = mix(gl_FragColor.rgb, haze(fogRay), pow(smoothstep(fogNear, fogFar, fogLen), 1.3) * fogColor.r);
 float fogUp = smoothstep(150.0, 282.0, fogLen) * 78.0;
 gl_FragColor.rgb = fade(gl_FragColor.rgb, fogRay, smoothstep(sea + 20.0 + fogUp, sea - 8.0 + fogUp * 0.72, cameraPosition.y + vFogDir.y));
#endif`;

// ---- Modelle und Bilder ----

const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;

/** Netz der Kulisse aus assets/modelle.js. */
export const model = name => unpack(DATA[name]);

export function unpack(d) {
  const g = new THREE.BufferGeometry(), q = new Uint16Array(bytes(d.p)), pos = new Float32Array(d.n * 3);
  for (let i = 0; i < pos.length; i++) { const k = i % 3; pos[i] = d.lo[k] + (d.hi[k] - d.lo[k]) * q[i] / 65535; }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(bytes(d.u)), 2, true));
  g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(bytes(d.d)), 3, true));
  if (d.b) { g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(bytes(d.b)), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(bytes(d.w)), 4, true)); }
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(d.i)), 1));
  return g;
}

export const loading = []; // Bilder, auf die der Start wartet
export function picture(name, { repeat = false, raw = false } = {}) { // raw: für eigene Schattierer, die fertige Farben ausgeben
  let done; const ready = new Promise(r => { done = r; }); loading.push(ready);
  const t = new THREE.TextureLoader().load(new URL(`../assets/${name}.webp`, import.meta.url).href, () => done(true), undefined, () => done(false));
  t.colorSpace = raw ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = 4; if (repeat) t.wrapS = THREE.MirroredRepeatWrapping;
  t.flipY = false; t.ready = ready; // true, sobald das Bild da ist; false, wenn es fehlt
  return t;
}

/** Oberfläche für Figur und Kulisse: weiches Licht mit warmem Saum gegen die Sonne; `lamp` lässt Fenster nachts leuchten, `fill` hellt von der Kamera her auf, `wind` lässt Ecken mit dem Wert `sway` wehen. */
export function paint(opts = {}, rim = 0.5, lamp = false, fill = 0, wind = false) {
  const m = new THREE.MeshLambertMaterial(opts);
  m.onBeforeCompile = s => {
    share(s.uniforms);
    if (wind) s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n attribute float sway; uniform float time;').replace('#include <begin_vertex>', '#include <begin_vertex>\n { float w = position.x * 2.6 + position.y * 1.7 + time * 9.0; transformed.z += sway * (0.55 * sin(w) + 0.30 * sin(w * 2.3 + 1.0) - 0.35); transformed.y += sway * 0.22 * sin(w * 1.3); }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n uniform vec3 air; uniform float night;').replace('#include <opaque_fragment>', `
      ${lamp ? 'outgoingLight += diffuseColor.rgb * smoothstep(0.55, 0.8, diffuseColor.r) * smoothstep(0.10, 0.28, diffuseColor.r - diffuseColor.b) * night * vec3(2.2, 1.7, 1.0);' : ''}
      float edge = 1.0 - max(dot(normalize(normal), normalize(vViewPosition)), 0.0);
      outgoingLight += diffuseColor.rgb * air * (1.0 - edge) * ${fill.toFixed(2)};
      vec3 sunView = normalize((viewMatrix * vec4(sunDir, 0.0)).xyz);
      outgoingLight += air * (glow * smoothstep(-0.1, 0.8, dot(normal, sunView)) + vec3(0.16, 0.24, 0.42)) * pow(max(edge, 0.0), 3.0) * ${rim.toFixed(2)} * (0.35 + diffuseColor.rgb);
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `paint${rim}${lamp}${fill}${wind}`;
  return m;
}

// ---- Muster ----

const pattern = (n, px) => { const t = new THREE.DataTexture(px, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; };
const byte = v => Math.max(0, Math.min(255, Math.round(v))), dice = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;
/** Höhenfeld (0 bis 1) als Bild: r = Höhe, g/b = Neigung, a = feines Korn. */
function relief(n, h, steep) {
  const px = new Uint8Array(n * n * 4), rnd = dice(91);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, dx = h[y * n + (x + 1) % n] - h[y * n + (x + n - 1) % n], dy = h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x]; px.set([byte(h[i] * 255), byte(128 + dx * steep), byte(128 + dy * steep), byte(rnd() * 255)], i * 4); }
  return pattern(n, px);
}
/** Weiches, kachelbares Rauschen zu `into` hinzufügen. */
function soft(into, n, rnd, cx, cy, amp, fold = v => v - 0.5) {
  const v = Array.from({ length: cx * cy }, rnd), f = t => t * t * (3 - 2 * t);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n * cx, w = y / n * cy, i = u | 0, j = w | 0, s = f(u - i), t = f(w - j), at = (p, q) => v[(q % cy) * cx + p % cx];
    into[y * n + x] += amp * fold((at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t);
  }
}
let snowTex, rockTex, puffTex;
/** Schneeoberfläche: vom Wind gezogene Wellen, längs gestreckt. */
function drift() {
  if (snowTex) return snowTex;
  const n = 256, h = new Float32Array(n * n).fill(0.5), rnd = dice(7);
  soft(h, n, rnd, 5, 4, 0.42); soft(h, n, rnd, 13, 8, 0.28); soft(h, n, rnd, 36, 20, 0.12); soft(h, n, rnd, 96, 60, 0.05);
  return snowTex = relief(n, h, 1900);
}
/** Fels: scharfe Grate und Brüche. */
function crags() {
  if (rockTex) return rockTex;
  const n = 256, h = new Float32Array(n * n), rnd = dice(23), fold = v => 1 - Math.abs(v * 2 - 1);
  soft(h, n, rnd, 5, 4, 0.46, fold); soft(h, n, rnd, 12, 10, 0.28, fold); soft(h, n, rnd, 31, 23, 0.17, fold); soft(h, n, rnd, 84, 66, 0.09, fold);
  return rockTex = relief(n, h, 620);
}
/** Haufenwolken von oben: viele runde Kuppen verschiedener Größe. */
function puffs() {
  if (puffTex) return puffTex;
  const n = 384, h = new Float32Array(n * n), rnd = dice(5);
  for (const [c, amp] of [[6, 0.56], [14, 0.28], [31, 0.16]]) {
    const px = Array.from({ length: c * c }, rnd), py = Array.from({ length: c * c }, rnd), big = Array.from({ length: c * c }, () => 0.75 + rnd() * 0.5);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const u = x / n * c, v = y / n * c, i = u | 0, j = v | 0; let near = 9;
      for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const k = ((j + b + c) % c) * c + (i + a + c) % c, dx = i + a + px[k] - u, dy = j + b + py[k] - v, d = (dx * dx + dy * dy) * big[k]; if (d < near) near = d; }
      h[y * n + x] += amp * Math.max(0, 1 - near * 0.95);
    }
  }
  return puffTex = relief(n, h, 900);
}

// ---- Schnee, Fels und Eis ----

/**
 * Der Berg. uv in Metern (quer, längs); `kind`: x = Eis, y = hier darf Fels durchbrechen, z = Sonne (0 im Schatten großer Wände).
 * Wo es steil ist, bricht dunkler Fels durch den Schnee.
 */
export function snow(opts = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, ...opts });
  m.onBeforeCompile = s => {
    s.uniforms.drift = { value: drift() }; s.uniforms.crags = { value: crags() }; share(s.uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n attribute vec3 kind; varying vec3 vK; varying vec2 vM; uniform float tail;').replace('#include <begin_vertex>', `#include <begin_vertex>
#ifndef USE_INSTANCING
      transformed.y -= smoothstep(tail + 45.0, tail, uv.y) * 150.0; // hinten sinkt der Berg weg wie hinter einer Kuppe, statt abgeschnitten zu enden
#endif`).replace('#include <uv_vertex>', '#include <uv_vertex>\n vM = uv; vK = kind;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vM; varying vec3 vK; uniform sampler2D drift, crags; uniform vec3 air; uniform float storm, tip;
        float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }`)
      .replace('#include <map_fragment>', `
        float far = length(vViewPosition);
        vec4 g1 = texture2D(drift, vM / vec2(4.6, 11.0)), g2 = texture2D(drift, vM / vec2(17.0, 46.0) + 0.37), r1 = texture2D(crags, vM / vec2(11.0, 14.0)), r2 = texture2D(crags, vM.yx / vec2(47.0, 39.0) + 0.2);
        float ice = vK.x, rock = 0.0, blue = 0.0;`)
      .replace('#include <normal_fragment_maps>', `
        vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 st0 = dFdx(vM), st1 = dFdy(vM);
        vec3 T = normalize(q0 * st1.t - q1 * st0.t) * sign(st0.s * st1.t - st1.s * st0.t + 1e-9), B = normalize(cross(normal, T));
        float up = (vec4(normal, 0.0) * viewMatrix).y;
        rock = vK.y * smoothstep(0.80, 0.70, up + (r1.r - 0.45) * 0.34 + (r2.r - 0.45) * 0.50) * (1.0 - ice);
        vec2 soft = (g1.gb - 0.5) * 1.5 * smoothstep(70.0, 8.0, far) + (g2.gb - 0.5) * 1.25, hard = (r1.gb - 0.5) * 2.6 + (r2.bg - 0.5) * 1.9;
        vec2 bump = mix(soft * (1.0 - ice * 0.75), hard, rock);
        normal = normalize(normal - T * bump.x - B * bump.y);
        vec3 stone = mix(vec3(0.075, 0.066, 0.082), vec3(0.24, 0.20, 0.185), smoothstep(0.25, 0.85, r1.r * 0.6 + r2.r * 0.5));
        vec3 white = diffuseColor.rgb * mix(vec3(0.84, 0.90, 1.0), vec3(1.0), smoothstep(0.25, 0.65, g1.r * 0.4 + g2.r * 0.6));
        blue = texture2D(crags, vM / vec2(5.0, 26.0) + 0.11).r * 0.6 + texture2D(crags, vM / vec2(1.7, 9.0)).r * 0.4;
        vec3 frost = diffuseColor.rgb * mix(vec3(0.035, 0.27, 0.52), vec3(0.42, 0.80, 0.94), smoothstep(0.22, 0.80, blue));
        diffuseColor.rgb = mix(mix(white, stone, rock), frost, ice);`)
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= vK.z;'))
      .replace('#include <opaque_fragment>', `
        outgoingLight += air * frost * ice * (0.24 + 0.3 * blue) + diffuseColor.rgb * rock * shade * 0.55; // Fels im Schatten säuft nicht ab
        float edge = 1.0 - max(dot(normal, normalize(vViewPosition)), 0.0);
        outgoingLight += air * vec3(0.35, 0.5, 0.75) * ice * pow(edge, 4.0) * 0.5;
        vec2 cell = vM * 6.0, id = floor(cell), f = fract(cell) - 0.5; float h1 = hash(id); vec3 look = normalize(vFogDir);
        float tw = sin(h1 * 40.0 + dot(look, vec3(h1 * 90.0, 70.0, 60.0 - h1 * 50.0)));
        outgoingLight += air * vec3(1.0, 0.95, 0.85) * smoothstep(0.90, 1.0, tw) * smoothstep(0.20, 0.02, length(f + vec2(h1 - 0.5, fract(h1 * 7.0) - 0.5) * 0.5)) * smoothstep(0.25, 0.6, outgoingLight.r) * smoothstep(36.0, 6.0, far) * (1.0 - rock) * (1.0 - ice) * 1.6;
        #include <opaque_fragment>`)
      // Treibschnee: helle Schleier, die über die Piste jagen
      .replace('#include <fog_fragment>', `
        float veil = texture2D(drift, vec2(vM.x / 9.0 + vM.y / 60.0, vM.y / 34.0 - time * 0.55)).r * 0.6 + texture2D(drift, vec2(vM.x / 3.1, vM.y / 13.0 - time * 1.25)).r * 0.4;
        gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(shade, lit, 0.75), smoothstep(0.56, 0.86, veil) * (0.16 + 0.42 * storm) * (1.0 - ice) * smoothstep(90.0, 20.0, far));
        #include <fog_fragment>
        gl_FragColor.rgb = fade(gl_FragColor.rgb, fogRay, smoothstep(tip - 75.0, tip, vM.y)); // wo das Netz aufhört, ist es schon unsichtbar`);
  };
  m.customProgramCacheKey = () => 'berg';
  return m;
}

// ---- Himmel, Wolkenmeer und Gipfel ----

/** Kuppel: Farbverlauf, Sonne, Schleierwolken, Sterne, Polarlicht und die fernste Gipfelkette am Horizont. */
export function sky() {
  const mat = new THREE.ShaderMaterial({
    uniforms: share({ drift: { value: drift() }, crags: { value: crags() } }), side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vDir; uniform sampler2D drift, crags; uniform vec3 mid, midWarm, top, hills, air; uniform float night, storm; ${HAZE}
      float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      void main() {
        vec3 d = normalize(vDir); float up = asin(clamp(d.y, -1.0, 1.0)), s = max(dot(d, sunDir), 0.0), near = pow(s, 2.5), az = atan(d.x, -d.z), turn = az / 6.2831853;
        vec3 low = haze(d), c = mix(low, mix(mid, midWarm, near), smoothstep(0.0, 0.20, up)); c = mix(c, top, smoothstep(0.10, 0.78, up) * (1.0 - near * 0.45));
        float clear = 1.0 - storm;
        if (night > 0.3) {
          vec2 cell = vec2(az * 40.0, up * 46.0), f = fract(cell) - 0.5; float h = hash(floor(cell));
          c += vec3(0.9, 0.95, 1.0) * step(0.86, h) * smoothstep(0.12, 0.02, length(f + (vec2(h, fract(h * 57.0)) - 0.5) * 0.6)) * (night - 0.3) * smoothstep(0.05, 0.35, up) * (0.7 + 0.6 * fract(h * 91.0)) * clear;
          // Polarlicht: wehende Vorhänge aus Grün und Violett
          for (int i = 0; i < 2; i++) {
            float k = float(i), wave = textureLod(drift, vec2(turn * 2.0 + k * 0.4 + time * 0.004, 0.3 + k * 0.33 + time * 0.003), 0.0).r, line = 0.20 + k * 0.17 + (wave - 0.5) * 0.55, rays = textureLod(drift, vec2(turn * 26.0 + wave * 3.0, time * 0.02 + k * 0.5), 0.0).r, over = up - line;
            float band = smoothstep(-0.015, 0.03, over) * exp(-max(over, 0.0) * (5.0 + rays * 5.0)) * (0.35 + 1.1 * rays) * smoothstep(0.30, 0.62, textureLod(drift, vec2(turn * 3.0 - time * 0.006, 0.7 + k * 0.2), 0.0).r + 0.12);
            c += mix(vec3(0.10, 0.85, 0.48), vec3(0.50, 0.22, 0.85), smoothstep(0.03, 0.30, over)) * band * (night - 0.3) * 0.95 * clear;
          }
        }
        float veil = textureLod(drift, vec2(turn * 6.0 + up * 0.6, up * 2.6 + turn), 0.0).r * 0.6 + textureLod(drift, vec2(turn * 15.0, up * 7.0 + turn * 2.0), 0.0).r * 0.4;
        c = mix(c, mix(mix(lit, vec3(1.0), 0.15), glow, near * 0.3), smoothstep(0.52, 0.86, veil) * (0.34 + storm * 0.3) * (1.0 - night * 0.75) * smoothstep(0.06, 0.25, up) * smoothstep(1.25, 0.5, up));
        // Gipfelketten am Horizont, zwei Lagen
        for (int i = 0; i < 2; i++) {
          float k = float(i), q = turn * (7.0 - k * 2.0) + k * 0.3, tall = textureLod(crags, vec2(q, 0.2 + k * 0.5), 0.0).r * 0.72 + textureLod(crags, vec2(q * 4.0, 0.7), 1.0).r * 0.28, line = -0.022 + (0.012 + 0.050 * k) * smoothstep(0.30, 0.95, tall) + 0.010 * (1.0 - k);
          float flank = textureLod(crags, vec2(q * 5.0 + up * 18.0, up * 9.0), 0.0).r;
          c = mix(c, mix(mix(hills, mix(lit, hills, 0.25), smoothstep(0.42, 0.62, flank)), low, 0.62 - k * 0.24 + near * 0.15 + storm * 0.3), smoothstep(0.003, -0.001, up - line));
        }
        c += (glow * (pow(s, 22.0) * 0.20 + pow(s, 220.0) * 0.55) + vec3(1.0, 0.95, 0.88) * smoothstep(0.99925, 0.9996, s)) * (1.0 - storm * 0.85);
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 24), mat); dome.frustumCulled = false; dome.renderOrder = -10;
  return dome;
}

/** Das Wolkenmeer, das den Berg auf allen Seiten umgibt. Wandert mit dem Fahrer, das Muster bleibt stehen. */
export function cloudSea() {
  const rings = 44, seg = 72, pos = [0, 0, 0], idx = [];
  for (let i = 1; i <= rings; i++) { const r = WIDE * (0.012 * i / rings + 0.988 * (i / rings) ** 2.6); for (let j = 0; j < seg; j++) { const a = (j + i % 2 * 0.5) / seg * Math.PI * 2; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); } }
  for (let j = 0; j < seg; j++) idx.push(0, 1 + (j + 1) % seg, 1 + j);
  for (let i = 0; i < rings - 1; i++) for (let j = 0; j < seg; j++) { const a = 1 + i * seg + j, b = 1 + i * seg + (j + 1) % seg, c = a + seg, d = b + seg; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: share({}), side: THREE.DoubleSide,
    vertexShader: `uniform sampler2D puffs; varying vec3 vP; uniform float time;
      void main() { vec3 p = (modelMatrix * vec4(position, 1.0)).xyz; p.y += (textureLod(puffs, (p.xz + time * vec2(1.6, 0.7)) / 620.0, 3.0).r - 0.45) * 46.0; vP = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `varying vec3 vP; ${HAZE}
      void main() { vec3 to = vP - cameraPosition; float d = length(to); vec2 p = vP.xz; gl_FragColor = vec4(clouds(p, dFdx(p), dFdy(p), to / d, d), 1.0); }`,
  }));
  m.frustumCulled = false; m.renderOrder = -5; return m;
}

/** Ferne Gipfel, die aus den Wolken ragen: drei Formen, je nach Gegend verteilt. */
export class Peaks {
  constructor(scene, n = 26) {
    this.group = new THREE.Group(); scene.add(this.group); this.n = n; this.o = new THREE.Object3D();
    const mat = new THREE.ShaderMaterial({ uniforms: share({ crags: { value: crags() } }), side: THREE.DoubleSide,
      vertexShader: 'varying vec3 vP, vN; varying float vT; void main() { vec4 p = modelMatrix * instanceMatrix * vec4(position, 1.0); vP = p.xyz; vT = position.y; vN = normalize(mat3(instanceMatrix) * (normal / vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz)))); gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: `varying vec3 vP, vN; varying float vT; uniform sampler2D crags; uniform vec3 hills; ${HAZE}
        void main() {
          vec3 to = vP - cameraPosition, n = normalize(vN); float d = length(to); to /= d;
          vec4 r = texture2D(crags, vec2(vP.x + vP.z, vP.y * 1.4) / 90.0), q = texture2D(crags, vec2(vP.x - vP.z, vP.y) / 260.0);
          float bare = smoothstep(0.70, 0.52, n.y + (r.r - 0.45) * 0.5 + (q.r - 0.45) * 0.5); n = normalize(n + vec3(r.g - 0.5, 0.0, r.b - 0.5) * 1.3);
          float l = smoothstep(-0.15, 0.8, dot(n, sunDir));
          vec3 c = mix(mix(shade, lit, l), mix(hills * 0.42, hills * 0.7 + glow * 0.16, l), bare);
          c = mix(c, haze(to), 1.0 - exp(-max(d - 200.0, 0.0) / 1900.0));
          gl_FragColor = vec4(fade(c, to, smoothstep(sea + 42.0, sea - 4.0, vP.y)), 1.0);
        }` });
    this.kinds = [3, 11, 19].map(seed => { const m = new THREE.InstancedMesh(peak(seed), mat, n); m.frustumCulled = false; m.count = 0; m.renderOrder = -4; this.group.add(m); return m; });
  }

  /** Stehen fest in der Landschaft; neu verteilt wird nur, wenn sich Gegend oder Blick (a = Winkel) ändern. Was ganz hinter der Kamera liegt, fehlt. */
  update(x, z, a) {
    this.group.position.y = LOOK.sea.value; const C = 560, i0 = Math.round(x / C), j0 = Math.round(z / C), turn = Math.round(a / 0.15), fx = Math.cos(turn * 0.15), fz = Math.sin(turn * 0.15), key = `${i0}/${j0}/${turn}`; if (key === this.key) return; this.key = key;
    for (const m of this.kinds) m.count = 0; const R = 5;
    for (let i = i0 - R; i <= i0 + R; i++) for (let j = j0 - R; j <= j0 + R; j++) {
      const rnd = dice(Math.abs(Math.imul(i, 73856093) ^ Math.imul(j, 19349663)) % 2147483000 + 1); rnd(); rnd();
      if (rnd() > 0.44) continue;
      const px = (i + (rnd() - 0.5) * 0.7) * C, pz = (j + (rnd() - 0.5) * 0.7) * C, far = Math.hypot(px - x, pz - z), m = this.kinds[Math.floor(rnd() * 3)]; if (far < 900) continue;
      const tall = 70 + rnd() ** 2 * 210; if (m.count >= this.n || (px - x) * fx + (pz - z) * fz < -tall * 2.2 - far * 0.08 - C * 0.75) continue;
      const o = this.o; o.position.set(px, -40, pz); o.rotation.y = rnd() * 6.3; o.scale.set(tall * (1.1 + rnd() * 0.9), tall + 40, tall * (1.0 + rnd() * 0.6)); o.updateMatrix(); m.setMatrixAt(m.count++, o.matrix);
    }
    for (const m of this.kinds) m.instanceMatrix.needsUpdate = true;
  }
}

/** Ein Berg: Höhe 1, mit Graten und Nebengipfeln. Was immer unter den Wolken liegt, fehlt. */
function peak(seed) {
  const n = 30, rnd = dice(seed * 977), hash = Array.from({ length: 64 }, rnd), g = new THREE.BufferGeometry(), pos = [], idx = [];
  const ridge = Array.from({ length: 5 }, (_, i) => [i / 5 * 6.283 + rnd() * 0.9, 0.6 + rnd() * 0.5]);
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const x = (i / n - 0.5) * 2, z = (j / n - 0.5) * 2, r = Math.hypot(x, z), a = Math.atan2(z, x); let h = 1 - r * 1.25;
    for (const [dir, k] of ridge) { const off = Math.abs(Math.atan2(Math.sin(a - dir), Math.cos(a - dir))) * r; h = Math.max(h, k * (1 - r * 0.95) - off * 1.15 + (1 - r) * 0.12); }
    h = h * 0.9 + (r > 0.02 ? 0.10 * (1 - Math.abs(Math.sin(x * 7.1 + hash[1] * 9) * Math.cos(z * 6.3 + hash[2] * 9)) * 2) * Math.min(1, r * 3) : 0) + (hash[(i * 7 + j * 13) % 64] - 0.5) * 0.07;
    pos.push(x, r >= 1 ? -0.2 : Math.max(-0.2, h), z);
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; if (Math.max(pos[a * 3 + 1], pos[b * 3 + 1], pos[a * 3 + 4], pos[b * 3 + 4]) > 0.09) idx.push(a, b, a + 1, a + 1, b, b + 1); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

// ---- Licht ----

/** Sonne mit Schatten, die dem Fahrer folgen, und Himmelslicht. */
export class Light {
  constructor(scene, size = 2048) {
    this.scene = scene; this.sky = new THREE.HemisphereLight(M.sky, M.ground, M.fill); scene.add(this.sky);
    const l = this.sun = new THREE.DirectionalLight(...M.sun), c = l.shadow.camera, R = this.R = 42;
    l.castShadow = true; l.shadow.mapSize.set(size, size); l.shadow.bias = -0.0008; l.shadow.normalBias = 0.07; l.shadow.radius = 3;
    c.left = c.bottom = -R; c.right = c.top = R; c.near = 1; c.far = 260; scene.add(l, l.target);
    this.right = new THREE.Vector3(); this.up = new THREE.Vector3(); this.time(0);
  }

  time(meters) {
    const { a, b, k, key } = mood(meters); if (key === this.key) return; this.key = key;
    const num = (p, q) => p + (q - p) * k, c = new THREE.Color();
    for (const n of COLORS) LOOK[n].value.set(...a[n].map((v, j) => num(v, b[n][j])));
    SUN.copy(sunAt(meters)); LOOK.night.value = num(a.night, b.night); LOOK.storm.value = num(a.storm, b.storm);
    this.sun.color.set(a.sun[0]).lerp(c.set(b.sun[0]), k); this.sun.intensity = num(a.sun[1], b.sun[1]);
    this.sky.color.set(a.sky).lerp(c.set(b.sky), k); this.sky.groundColor.set(a.ground).lerp(c.set(b.ground), k); this.sky.intensity = num(a.fill, b.fill);
    const st = LOOK.storm.value; if (this.scene.fog) { this.scene.fog.near = 60 * (1 - st * 0.85); this.scene.fog.far = 760 - st * 590; this.scene.fog.color.setScalar(0.75 + st * 0.2); }
    this.right.crossVectors(SUN, this.up.set(0, 1, 0)).normalize(); this.up.crossVectors(this.right, SUN);
  }

  /** Feinheit der Schatten; 0 schaltet sie ab, ohne dass die Grafik alle Oberflächen neu übersetzen muss. */
  detail(size) { const s = this.sun.shadow; s.autoUpdate = size > 0; s.intensity = size ? 1 : 0; if (size && s.mapSize.x !== size) { s.mapSize.set(size, size); s.map?.dispose(); s.map = null; } }

  /** Mitte des Schattenbereichs, in ganzen Bildpunkten verschoben, damit Kanten nicht flimmern. */
  follow(x, y, z) {
    const l = this.sun, px = 2 * this.R / l.shadow.mapSize.x, p = l.target.position.set(x, y, z), a = p.dot(this.right), b = p.dot(this.up);
    p.addScaledVector(this.right, Math.round(a / px) * px - a).addScaledVector(this.up, Math.round(b / px) * px - b);
    l.position.copy(p).addScaledVector(SUN, 130); l.target.updateMatrixWorld();
  }
}
