// Aussehen: Morgenlicht, Dunst, Himmel, Schnee und die Oberfläche der Modelle.
import * as THREE from '../vendor/three.min.js';
import DATA from '../assets/modelle.js';

// Vier Tageszeiten. Farben sind fertige Bildschirmfarben, nur sun, sky und ground sind Lichtfarben mit Stärke.
export const TIMES = [
  { name: 'Morgen', dir: [-0.72, 0.42, -0.55], sun: ['#ffe8cd', 3.25], sky: '#cfe0ff', ground: '#b9c4e2', fill: 2.35, cool: [0.80, 0.868, 0.955], warm: [1, 0.925, 0.835], mid: [0.66, 0.83, 0.955], midWarm: [0.98, 0.90, 0.80], top: [0.30, 0.60, 0.885], glow: [1, 0.78, 0.45], hills: [1, 1, 1], air: [1, 1, 1], night: 0 },
  { name: 'Mittag', dir: [-0.50, 0.74, -0.42], sun: ['#fff4e2', 3.4], sky: '#d6e7ff', ground: '#c0cdea', fill: 2.4, cool: [0.78, 0.875, 0.97], warm: [0.93, 0.95, 0.965], mid: [0.56, 0.79, 0.97], midWarm: [0.80, 0.90, 0.97], top: [0.17, 0.49, 0.87], glow: [1, 0.93, 0.75], hills: [0.93, 0.98, 1.06], air: [1, 1, 1], night: 0 },
  { name: 'Abend', dir: [0.70, 0.33, -0.60], sun: ['#ffbb86', 3.3], sky: '#cdc6f4', ground: '#aba3d2', fill: 2.05, cool: [0.80, 0.74, 0.88], warm: [1, 0.77, 0.60], mid: [0.86, 0.70, 0.80], midWarm: [1, 0.73, 0.50], top: [0.36, 0.42, 0.76], glow: [1, 0.60, 0.30], hills: [1.03, 0.87, 0.90], air: [1, 0.90, 0.89], night: 0.25 },
  { name: 'Nacht', dir: [0.42, 0.60, -0.62], sun: ['#b4caff', 1.9], sky: '#6d8cd0', ground: '#4a609f', fill: 1.75, cool: [0.22, 0.31, 0.53], warm: [0.35, 0.45, 0.68], mid: [0.14, 0.22, 0.44], midWarm: [0.27, 0.37, 0.62], top: [0.04, 0.08, 0.22], glow: [0.62, 0.72, 1], hills: [0.30, 0.38, 0.62], air: [0.46, 0.56, 0.84], night: 1 },
];
export const SPAN = 800; // Meter je Tageszeit

const v3 = a => ({ value: new THREE.Vector3(...a) }), M = TIMES[0];
export const SUN = new THREE.Vector3(...M.dir).normalize();
/** Werte, die sich alle Schattierer teilen. */
const LOOK = { sunDir: { value: SUN }, cool: v3(M.cool), warm: v3(M.warm), mid: v3(M.mid), midWarm: v3(M.midWarm), top: v3(M.top), glow: v3(M.glow), hills: v3(M.hills), air: v3(M.air), night: { value: 0 } };
export const share = uniforms => Object.assign(uniforms, LOOK);

// Dunst: kühl und hell, zur Sonne hin warm. Gilt für alles in der Szene, auch für den Himmel am Horizont.
const HAZE = `
uniform vec3 sunDir, cool, warm;
vec3 haze(vec3 d) {
  float s = max(dot(normalize(vec3(d.x, d.y * 0.6 + 0.1, d.z)), normalize(vec3(sunDir.x, 0.18, sunDir.z))), 0.0);
  return mix(cool, warm, pow(s, 3.0) * 0.92);
}`;
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vFogDir;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vFogDepth = -mvPosition.z; vFogDir = (vec4(mvPosition.xyz, 0.0) * viewMatrix).xyz;\n#endif';
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG\n uniform vec3 fogColor; varying float vFogDepth; varying vec3 vFogDir; uniform float fogNear; uniform float fogFar;\n${HAZE}\n#endif`;
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
 float fogFactor = pow(smoothstep(fogNear, fogFar, vFogDepth), 1.15);
 gl_FragColor.rgb = mix(gl_FragColor.rgb, haze(normalize(vFogDir)) * fogColor, fogFactor);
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

/** Oberfläche für Figur und Kulisse: weiches Licht mit warmem Saum gegen die Sonne; `lamp` lässt Fenster nachts leuchten, `fill` hellt von der Kamera her auf. */
export function paint(opts = {}, rim = 0.5, lamp = false, fill = 0) {
  const m = new THREE.MeshLambertMaterial(opts);
  m.onBeforeCompile = s => {
    share(s.uniforms);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n uniform vec3 glow, air; uniform float night;').replace('#include <opaque_fragment>', `
      ${lamp ? 'outgoingLight += diffuseColor.rgb * smoothstep(0.55, 0.8, diffuseColor.r) * smoothstep(0.10, 0.28, diffuseColor.r - diffuseColor.b) * night * vec3(2.2, 1.7, 1.0);' : ''}
      float edge = 1.0 - max(dot(normalize(normal), normalize(vViewPosition)), 0.0);
      outgoingLight += diffuseColor.rgb * air * (1.0 - edge) * ${fill.toFixed(2)};
      vec3 sunView = normalize((viewMatrix * vec4(sunDir, 0.0)).xyz);
      outgoingLight += air * (glow * smoothstep(-0.1, 0.8, dot(normal, sunView)) + vec3(0.16, 0.24, 0.42)) * pow(max(edge, 0.0), 3.0) * ${rim.toFixed(2)} * (0.35 + diffuseColor.rgb);
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `paint${rim}${lamp}${fill}`;
  return m;
}

// ---- Schnee ----

/** Kachelbares Bild aus Rauschen: r = Pinselflecken, g/b = Neigung der Oberfläche, a = feines Korn. */
function grain() {
  const n = 256, h = new Float32Array(n * n), blot = new Float32Array(n * n); let a = 7; const rnd = () => (a = a * 16807 % 2147483647) / 2147483647;
  const layer = (into, cx, cy, amp) => {
    const v = Array.from({ length: cx * cy }, rnd), f = t => t * t * (3 - 2 * t);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const u = x / n * cx, w = y / n * cy, i = u | 0, j = w | 0, s = f(u - i), t = f(w - j), at = (p, q) => v[(q % cy) * cx + p % cx];
      into[y * n + x] += amp * ((at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t - 0.5);
    }
  };
  layer(h, 5, 4, 3.6); layer(h, 11, 9, 1.4); layer(h, 34, 28, 0.26); layer(h, 128, 120, 0.08);
  layer(blot, 5, 4, 1.1); layer(blot, 12, 9, 0.5); layer(blot, 34, 26, 0.12);
  const px = new Uint8Array(n * n * 4), b = v => Math.max(0, Math.min(255, Math.round(v)));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, dx = h[y * n + (x + 1) % n] - h[y * n + (x + n - 1) % n], dy = h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x];
    px.set([b(128 + blot[i] * 110), b(128 + dx * 260), b(128 + dy * 260), b(rnd() * 255)], i * 4);
  }
  const t = new THREE.DataTexture(px, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

/** Schnee: bläuliche Schatten, gewalzte Rillen, Pinselflecken und Glitzern. uv in Metern (quer, längs). */
export function snow(opts = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, ...opts }), tex = grain();
  m.onBeforeCompile = s => {
    s.uniforms.grain = { value: tex }; share(s.uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n varying vec2 vM;').replace('#include <uv_vertex>', '#include <uv_vertex>\n vM = uv;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vM; uniform sampler2D grain; uniform vec3 air;
        float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }`)
      .replace('#include <map_fragment>', `
        float far = length(vViewPosition), piste = smoothstep(10.9, 10.2, abs(vM.x));
        vec4 g1 = texture2D(grain, vM / vec2(7.0, 9.5)), g2 = texture2D(grain, vM.yx / vec2(23.0, 17.0) + 0.37);
        float blot = (g1.r - 0.5) * 0.7 + (g2.r - 0.5) * 0.9;
        diffuseColor.rgb *= mix(vec3(0.90, 0.94, 1.0), vec3(1.0), smoothstep(-0.38, 0.30, blot));`)
      .replace('#include <normal_fragment_maps>', `
        vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 st0 = dFdx(vM), st1 = dFdy(vM);
        vec3 T = normalize(q0 * st1.t - q1 * st0.t) * sign(st0.s * st1.t - st1.s * st0.t + 1e-9), B = normalize(cross(normal, T));
        vec2 bump = (g1.gb - 0.5) * 1.1 * smoothstep(60.0, 12.0, far) + (g2.bg - 0.5) * 0.8;
        float ribs = sin(vM.x * 21.0) * piste * smoothstep(22.0, 4.0, far) * 0.055;
        normal = normalize(normal - T * (bump.x + ribs) - B * bump.y * 0.8);`)
      .replace('#include <opaque_fragment>', `
        #if NUM_DIR_LIGHTS > 0
        vec2 cell = vM * 7.0, id = floor(cell), f = fract(cell) - 0.5; float h1 = hash(id);
        vec3 look = normalize(vFogDir);
        float tw = sin(h1 * 40.0 + dot(look, vec3(h1 * 90.0, 70.0, 60.0 - h1 * 50.0)));
        float lit = smoothstep(0.35, 0.8, outgoingLight.b);
        outgoingLight += air * vec3(1.0, 0.95, 0.85) * smoothstep(0.93, 1.0, tw) * smoothstep(0.20, 0.02, length(f + vec2(h1 - 0.5, fract(h1 * 7.0) - 0.5) * 0.5)) * lit * smoothstep(30.0, 6.0, far) * 1.3;
        #endif
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'snow';
  return m;
}

// ---- Himmel ----

/** Kuppel: Morgenhimmel mit Sonne, zarten Wolken und der gemalten Bergkette. Zeichnet sich in einem Zug. */
export function sky() {
  const mat = new THREE.ShaderMaterial({
    uniforms: share({ berge: { value: picture('berge', { repeat: true, raw: true }) }, grain: { value: grain() } }), side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vDir; uniform sampler2D berge, grain; uniform vec3 mid, midWarm, top, glow, hills; uniform float night; ${HAZE}
      float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      void main() {
        vec3 d = normalize(vDir); float up = asin(clamp(d.y, -1.0, 1.0)), s = max(dot(d, sunDir), 0.0), near = pow(s, 2.5);
        vec3 low = haze(d), band = mix(mid, midWarm, near);
        vec3 c = mix(low, band, smoothstep(0.02, 0.24, up)); c = mix(c, top, smoothstep(0.16, 0.95, up) * (1.0 - near * 0.6));
        if (night > 0.3) { vec2 cell = vec2(atan(d.x, -d.z) * 34.0, up * 40.0), f = fract(cell) - 0.5; float h = hash(floor(cell)); c += vec3(0.9, 0.95, 1.0) * step(0.90, h) * smoothstep(0.13, 0.03, length(f + (vec2(h, fract(h * 57.0)) - 0.5) * 0.6)) * (night - 0.3) * smoothstep(0.12, 0.4, up) * 1.3; }
        float az = atan(d.x, -d.z), veil = textureLod(grain, vec2(az * 6.0 / 6.2831853, up * 3.2 + az * 2.0 / 6.2831853), 0.0).r * 0.65 + textureLod(grain, vec2(az * 2.0 / 6.2831853 + 0.4, up * 1.5), 0.0).r * 0.75;
        c = mix(c, mix(mix(vec3(0.97, 0.98, 1.0), vec3(1.0, 0.95, 0.88), near), warm, 0.25 + 0.75 * night), smoothstep(0.70, 0.98, veil) * 0.55 * (1.0 - night * 0.5) * smoothstep(0.10, 0.3, up) * smoothstep(1.2, 0.5, up));
        vec4 m = textureLod(berge, vec2(az / 1.5708 + 0.17, clamp((0.155 - up) / 0.44, 0.0, 1.0)), 0.0);
        if (up < 0.16) c = mix(c, mix(m.rgb * hills, low, 0.10 + 0.35 * near), m.a);
        c = mix(c, low, smoothstep(-0.13, -0.27, up));
        c += glow * (pow(s, 28.0) * 0.16 + pow(s, 260.0) * 0.45) + vec3(1.0, 0.95, 0.88) * smoothstep(0.99935, 0.9997, s);
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(500, 24, 16), mat); dome.frustumCulled = false; dome.renderOrder = -10;
  return dome;
}

/** Licht: warme Sonne mit Schatten, die dem Fahrer folgen, und blaues Himmelslicht. */
export class Light {
  constructor(scene, size = 2048) {
    this.sky = new THREE.HemisphereLight(M.sky, M.ground, M.fill); scene.add(this.sky);
    const l = this.sun = new THREE.DirectionalLight(...M.sun), c = l.shadow.camera, R = this.R = 46;
    l.castShadow = true; l.shadow.mapSize.set(size, size); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.06; l.shadow.radius = 3;
    c.left = c.bottom = -R; c.right = c.top = R; c.near = 1; c.far = 190; scene.add(l, l.target);
    this.right = new THREE.Vector3(); this.up = new THREE.Vector3(); this.time(0);
  }

  /** Tageszeit nach gefahrenen Metern: lange gleich, dann ein weicher Übergang. */
  time(meters) {
    const f = Math.max(0, meters) / SPAN, i = Math.floor(f), t = Math.max(0, (f - i - 0.7) / 0.3), key = i + t;
    if (key === this.key) return; this.key = key;
    const a = TIMES[i % 4], b = TIMES[(i + 1) % 4], k = t * t * (3 - 2 * t), num = (p, q) => p + (q - p) * k, c = new THREE.Color();
    for (const n of ['cool', 'warm', 'mid', 'midWarm', 'top', 'glow', 'hills', 'air']) LOOK[n].value.set(...a[n].map((v, j) => num(v, b[n][j])));
    SUN.set(...a.dir.map((v, j) => num(v, b.dir[j]))).normalize(); LOOK.night.value = num(a.night, b.night);
    this.sun.color.set(a.sun[0]).lerp(c.set(b.sun[0]), k); this.sun.intensity = num(a.sun[1], b.sun[1]);
    this.sky.color.set(a.sky).lerp(c.set(b.sky), k); this.sky.groundColor.set(a.ground).lerp(c.set(b.ground), k); this.sky.intensity = num(a.fill, b.fill);
    this.right.crossVectors(SUN, this.up.set(0, 1, 0)).normalize(); this.up.crossVectors(this.right, SUN);
  }

  /** Feinheit der Schatten; 0 schaltet sie ab, ohne dass die Grafik alle Oberflächen neu übersetzen muss. */
  detail(size) { const s = this.sun.shadow; s.autoUpdate = size > 0; s.intensity = size ? 1 : 0; if (size && s.mapSize.x !== size) { s.mapSize.set(size, size); s.map?.dispose(); s.map = null; } }

  /** Mitte des Schattenbereichs, in ganzen Bildpunkten verschoben, damit Kanten nicht flimmern. */
  follow(x, y, z) {
    const l = this.sun, px = 2 * this.R / l.shadow.mapSize.x, p = l.target.position.set(x, y, z), a = p.dot(this.right), b = p.dot(this.up);
    p.addScaledVector(this.right, Math.round(a / px) * px - a).addScaledVector(this.up, Math.round(b / px) * px - b);
    l.position.copy(p).addScaledVector(SUN, 95); l.target.updateMatrixWorld();
  }
}
