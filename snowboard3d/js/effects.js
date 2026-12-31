// Schneewolken: Lawine und Pulverfahne als gemalte Wolkenbilder, die sich zur Kamera drehen, dazu feine Flocken.
import * as THREE from '../vendor/three.min.js';
import { picture, share } from './look.js';

let sheet;
/** Viele Wolkenbilder in einem Zeichenaufruf. `set` füllt sie, `flush` überträgt sie sortiert von hinten nach vorn. */
export class Puffs {
  constructor(scene, max, { near = 2.5, order = 5 } = {}) {
    this.max = max; this.list = []; this.a = new Float32Array(max * 4); this.b = new Float32Array(max * 4);
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.pa = new THREE.InstancedBufferAttribute(this.a, 4); this.pb = new THREE.InstancedBufferAttribute(this.b, 4); g.setAttribute('at', this.pa); g.setAttribute('how', this.pb); // Ort+Größe, Kachel+Drehung+Deckkraft+Licht
    sheet ??= picture('wolken', { raw: true });
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { near: { value: near } }]), fog: true, transparent: true, depthWrite: false,
      vertexShader: `attribute vec4 at, how; varying vec2 vT; varying float vA, vL; uniform float near;
        #include <fog_pars_vertex>
        void main() {
          float c = cos(how.y), s = sin(how.y); vec2 q = mat2(c, s, -s, c) * position.xy;
          vec4 mvPosition = viewMatrix * vec4(at.xyz, 1.0); mvPosition.xy += q * at.w;
          float i = floor(how.x + 0.5); vT = (vec2(mod(i, 2.0), floor(i / 2.0)) + vec2(position.x, -position.y) * 0.49 + 0.5) * 0.5;
          vL = how.w * (0.94 + 0.07 * q.y); vA = how.z * smoothstep(near * 0.35, near, -mvPosition.z);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `uniform sampler2D sheet; uniform vec3 air; varying vec2 vT; varying float vA, vL;
        #include <fog_pars_fragment>
        void main() {
          vec4 t = texture2D(sheet, vT); if (t.a * vA < 0.01) discard;
          gl_FragColor = vec4(mix(vec3(0.80, 0.872, 0.985), vec3(1.0, 0.995, 0.99), clamp((t.r - 0.46) * 2.4, 0.0, 1.0)) * vL * air, t.a * vA);
          #include <fog_fragment>
        }`,
    }));
    this.mesh.material.uniforms.sheet = { value: sheet }; share(this.mesh.material.uniforms);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = order; scene.add(this.mesh); g.instanceCount = 0;
  }

  begin() { this.list.length = 0; }
  add(x, y, z, size, tile, turn, alpha, light = 1) { if (this.list.length < this.max && alpha > 0.01) this.list.push([x, y, z, size, tile, turn, alpha, light]); }
  flush(cam) {
    const e = cam.matrixWorld.elements, dx = -e[8], dy = -e[9], dz = -e[10], far = p => p[0] * dx + p[1] * dy + p[2] * dz;
    for (const p of this.list) p.d = far(p);
    this.list.sort((p, q) => q.d - p.d).forEach((p, i) => { this.a.set(p.slice(0, 4), i * 4); this.b.set(p.slice(4, 8), i * 4); });
    this.mesh.geometry.instanceCount = this.list.length; this.mesh.visible = this.list.length > 0; this.pa.needsUpdate = this.pb.needsUpdate = true;
  }
}

/** Pulverschnee hinter dem Board: weiche Wolken und spritzende Flocken. */
export class Powder {
  constructor(scene, clouds = 70, flakes = 260) {
    this.puffs = new Puffs(scene, clouds, { near: 3.4 }); this.clouds = []; this.nc = clouds;
    const g = new THREE.BufferGeometry(); this.n = flakes; this.pos = new Float32Array(flakes * 3).fill(-9999); this.size = new Float32Array(flakes); this.vel = new Float32Array(flakes * 3); this.life = new Float32Array(flakes); this.i = 0;
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('size', new THREE.BufferAttribute(this.size, 1));
    this.scale = { value: 400 };
    this.flakes = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: share({ scale: this.scale }), transparent: true, depthWrite: false,
      vertexShader: 'attribute float size; uniform float scale; varying float vA; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vA = smoothstep(0.6, 2.0, -p.z); gl_PointSize = min(size * scale / max(0.1, -p.z), 60.0); gl_Position = projectionMatrix * p; }',
      fragmentShader: 'varying float vA; uniform vec3 air; void main() { float r = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(1.0, 0.99, 0.97) * air, smoothstep(0.5, 0.22, r) * vA * 0.95); }' }));
    this.flakes.frustumCulled = false; this.flakes.renderOrder = 6; scene.add(this.flakes);
  }

  reset() { this.clouds.length = 0; this.life.fill(0); this.pos.fill(-9999); this.size.fill(0); }

  flake(p, v, size, life) { const i = this.i = (this.i + 1) % this.n; this.pos.set(p, i * 3); this.vel.set(v, i * 3); this.size[i] = size; this.life[i] = life; }

  cloud(p, v, size, life, alpha) { if (this.clouds.length >= this.nc) this.clouds.shift(); this.clouds.push({ p, v, size, life, full: life, alpha, tile: Math.random() * 4 | 0, turn: Math.random() * 6.3, spin: Math.random() - 0.5 }); }

  update(dt, cam) {
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) { this.size[i] = 0; this.pos[i * 3 + 1] = -9999; continue; } // weit weg: Punkte der Größe 0 zeichnen manche Geräte trotzdem
      this.life[i] -= dt; this.vel[i * 3 + 1] -= 7 * dt; if (this.life[i] < 0.2) this.size[i] *= Math.max(0, 1 - dt * 7);
      for (let k = 0; k < 3; k++) this.pos[i * 3 + k] += this.vel[i * 3 + k] * dt;
    }
    this.flakes.geometry.attributes.position.needsUpdate = this.flakes.geometry.attributes.size.needsUpdate = true;
    this.puffs.begin();
    this.clouds = this.clouds.filter(c => (c.life -= dt) > 0);
    for (const c of this.clouds) {
      const t = 1 - c.life / c.full, drag = Math.exp(-2.6 * dt); for (let k = 0; k < 3; k++) { c.v[k] *= drag; c.p[k] += c.v[k] * dt; } c.turn += c.spin * dt * 2;
      this.puffs.add(...c.p, c.size * (0.45 + 1.5 * Math.sqrt(t)), c.tile, c.turn, c.alpha * Math.min(1, t * 9) * (1 - t) ** 1.3, 1);
    }
    this.puffs.flush(cam);
  }
}
