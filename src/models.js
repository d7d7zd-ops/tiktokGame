// 程序化模型库：所有资产由圆角积木拼成，单一几何体 + 顶点色，便于实例化
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const TINT = 1, GLASS = 2, GLOW = 3, GRASS = 4, SAND = 5, TILE = 6, WATER = 7;
const W = '#ffffff';
const GL = '#4fb4e6', GLD = '#3f8fd6', WARM = '#ffd98a';
const TRUNK = '#a8683f', DARK = '#3b3a5c', CREAM = '#fff3df', STEEL = '#c9cfe6';

const _c = new THREE.Color(), _m = new THREE.Matrix4(), _e = new THREE.Euler(), _q = new THREE.Quaternion();

export class Kit {
  parts = []; ry = 0; ox = 0; oy = 0; oz = 0;
  add(geo, color, x = 0, y = 0, z = 0, k = 0, rx = 0, ry = 0, rz = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    _m.compose(new THREE.Vector3(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
    g.applyMatrix4(_m);
    if (this.ry) g.rotateY(this.ry);
    g.translate(this.ox, this.oy, this.oz);
    _c.set(color);
    this.parts.push({ p: g.attributes.position.array, n: g.attributes.normal.array, c: [_c.r, _c.g, _c.b], k });
    return this;
  }
  // 盒子：y 为底面高度
  box(w, h, d, color, x = 0, y = 0, z = 0, k = 0, r = 0.12, rx = 0, ry = 0, rz = 0) {
    r = Math.min(r, w / 2.01, h / 2.01, d / 2.01);
    const g = r > 0.02 ? new RoundedBoxGeometry(w, h, d, r > 0.3 ? 2 : 1, r) : new THREE.BoxGeometry(w, h, d);
    return this.add(g, color, x, y + h / 2, z, k, rx, ry, rz);
  }
  ball(r, color, x = 0, y = 0, z = 0, k = 0, sx = 1, sy = 1, sz = 1, det = 2) {
    const g = new THREE.IcosahedronGeometry(r, det); g.scale(sx, sy, sz); g.computeVertexNormals();
    if (sx === sy && sy === sz) { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) n.setXYZ(i, p.getX(i) / r, p.getY(i) / r, p.getZ(i) / r); }
    else { const p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.set(p.getX(i) / sx / sx, p.getY(i) / sy / sy, p.getZ(i) / sz / sz).normalize(); n.setXYZ(i, v.x, v.y, v.z); } }
    return this.add(g, color, x, y, z, k);
  }
  // 圆角圆柱
  cyl(rb, rt, h, color, x = 0, y = 0, z = 0, k = 0, seg = 12, bev = 0.08, rx = 0, rz = 0) {
    bev = Math.min(bev, h / 2.1, Math.max(rb, rt) * 0.5);
    const P = (a, b) => new THREE.Vector2(Math.max(a, 0), b);
    const g = new THREE.LatheGeometry([P(0, 0), P(rb - bev, 0), P(rb, bev), P(rt, h - bev), P(rt - bev, h), P(0, h)], seg);
    return this.add(g, color, x, y, z, k, rx, 0, rz);
  }
  torus(R, r, color, x, y, z, k = 0, rx = 0, ry = 0, seg = 20) { return this.add(new THREE.TorusGeometry(R, r, 8, seg), color, x, y, z, k, rx, ry); }
  // 三角屋顶（沿 x 方向的屋脊）
  gable(w, h, d, color, x, y, z, k = 0) {
    const s = new THREE.Shape(); s.moveTo(-d / 2, 0); s.lineTo(d / 2, 0); s.lineTo(0, h); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: true, bevelSize: 0.16, bevelThickness: 0.16, bevelSegments: 2 });
    g.translate(0, 0, -w / 2); g.rotateY(Math.PI / 2);
    return this.add(g, color, x, y, z, k);
  }
  at(x, y, z, ry, fn) { const o = [this.ox, this.oy, this.oz, this.ry]; this.ox = x; this.oy = y; this.oz = z; this.ry = ry; fn(this); [this.ox, this.oy, this.oz, this.ry] = o; return this; }
  // 四面重复
  sides(fn, n = 4) { for (let i = 0; i < n; i++) { this.ry = i * Math.PI / 2; fn(this, i); } this.ry = 0; return this; }
  win(w, h, x, y, z, glass = GL, frame = W, sill = true) {
    this.box(w + 0.3, h + 0.3, 0.16, frame, x, y - 0.15, z, 0, 0.05);
    this.box(w, h, 0.2, glass, x, y, z + 0.03, GLASS, 0);
    if (sill) this.box(w + 0.5, 0.16, 0.36, frame, x, y - 0.28, z + 0.08, 0, 0.05);
    return this;
  }
  awning(w, d, x, y, z, c1, c2 = W, n = 6) {
    const s = w / n;
    for (let i = 0; i < n; i++) {
      this.box(s, 0.14, d, i % 2 ? c2 : c1, x - w / 2 + s * (i + 0.5), y, z + d / 2, i % 2 ? 0 : TINT, 0.04, 0.42);
      this.cyl(s / 2, s / 2, 0.14, i % 2 ? c2 : c1, x - w / 2 + s * (i + 0.5), y - d * 0.2 + 0.02, z + d * 0.94, i % 2 ? 0 : TINT, 10, 0.03, Math.PI / 2);
    }
    return this;
  }
  build() {
    let n = 0; for (const p of this.parts) n += p.p.length;
    const P = new Float32Array(n), N = new Float32Array(n), C = new Float32Array(n), K = new Float32Array(n / 3);
    let o = 0;
    for (const p of this.parts) {
      for (let i = 0; i < p.n.length; i += 3) if (!(Math.hypot(p.n[i], p.n[i + 1], p.n[i + 2]) > 1e-3)) { p.n[i] = p.n[i + 2] = 0; p.n[i + 1] = 1; } // 零长度法线会让部分显卡算出 NaN
      P.set(p.p, o); N.set(p.n, o);
      for (let i = 0; i < p.p.length; i += 3) { C.set(p.c, o + i); K[(o + i) / 3] = p.k; }
      o += p.p.length;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(C, 3)); g.setAttribute('aKind', new THREE.BufferAttribute(K, 1));
    return g;
  }
}

/* ---------- 街头小物 ---------- */
const cone = k => k.box(0.8, 0.12, 0.8, '#ff7a3d', 0, 0, 0, 0, 0.05).cyl(0.3, 0.08, 0.95, '#ff7a3d', 0, 0.1).cyl(0.245, 0.18, 0.24, W, 0, 0.42);
const hydrant = k => k.cyl(0.34, 0.34, 0.15, '#e8453c').cyl(0.25, 0.25, 0.8, '#ff5a4d', 0, 0.1).ball(0.28, '#ff5a4d', 0, 0.92).cyl(0.08, 0.08, 0.2, CREAM, 0, 1.12)
  .cyl(0.12, 0.12, 0.75, CREAM, 0.375, 0.6, 0, 0, 8, 0.04, 0, Math.PI / 2).cyl(0.14, 0.14, 0.2, CREAM, 0, 0.6, 0.2, 0, 8, 0.04, Math.PI / 2);
const bin = k => k.cyl(0.36, 0.42, 1, '#38b48b', 0, 0.05).cyl(0.47, 0.4, 0.2, '#2a8f70', 0, 1).ball(0.12, '#2a8f70', 0, 1.25).box(0.4, 0.3, 0.1, W, 0, 0.5, 0.38, 0, 0.04);
const mailbox = k => k.box(0.16, 0.8, 0.16, DARK).box(0.62, 0.6, 0.85, '#ff5a6e', 0, 0.75, 0, 0, 0.28).box(0.4, 0.07, 0.06, DARK, 0, 1.08, 0.42, 0, 0).box(0.06, 0.45, 0.25, '#ffd35a', 0.35, 1.05, 0, 0, 0.02);
const flower = k => { k.ball(0.55, '#4fbf62', 0, 0.3, 0, 0, 1, 0.75, 1, 1); for (let i = 0; i < 6; i++) { const a = i * 1.05; k.ball(0.17, W, Math.cos(a) * 0.36, 0.62 + (i % 2) * 0.1, Math.sin(a) * 0.36, TINT, 1, 1, 1, 1); k.ball(0.07, '#ffd35a', Math.cos(a) * 0.4, 0.77 + (i % 2) * 0.1, Math.sin(a) * 0.4, 0, 1, 1, 1, 0); } };
const bush = k => k.ball(0.8, '#45b45c', 0, 0.55).ball(0.55, '#5cc968', 0.6, 0.42, 0.2).ball(0.5, '#38a354', -0.55, 0.4, 0.15);
const bench = k => { for (const x of [-0.8, 0.8]) k.box(0.14, 0.55, 0.7, DARK, x, 0, 0, 0, 0.04); for (const z of [-0.2, 0.08, 0.34]) k.box(2.1, 0.12, 0.22, '#e59a5c', 0, 0.52, z, 0, 0.05); k.box(2.1, 0.24, 0.1, '#e59a5c', 0, 0.8, -0.38, 0, 0.05, -0.2).box(2.1, 0.24, 0.1, '#e59a5c', 0, 1.1, -0.45, 0, 0.05, -0.2); };
const lamp = k => k.cyl(0.26, 0.2, 0.35, DARK).cyl(0.1, 0.08, 4.4, DARK, 0, 0.2).torus(0.35, 0.07, DARK, 0.35, 4.55, 0, 0, 0, 0, 14).cyl(0.42, 0.14, 0.26, DARK, 0.72, 4.35).ball(0.28, '#ffe9a8', 0.72, 4.3, 0, GLOW, 1, 0.8, 1);
const signal = k => { k.cyl(0.24, 0.2, 0.3, DARK).cyl(0.1, 0.09, 4.2, STEEL, 0, 0.2).box(0.62, 1.6, 0.45, '#ffc84a', 0, 3.2, 0.1, 0, 0.16); ['#ff5a4d', '#ffb938', '#46dd86'].forEach((c, i) => k.ball(0.18, c, 0, 4.45 - i * 0.47, 0.34, i === 2 ? GLOW : 0, 1, 1, 0.5, 1)); };
const parasol = k => { k.cyl(0.08, 0.08, 2.7, W); for (let i = 0; i < 8; i++) { const g = new THREE.SphereGeometry(1.75, 3, 5, i * Math.PI / 4, Math.PI / 4, 0, 1.05); g.scale(1, 0.75, 1); k.add(g, W, 0, 1.45, 0, i % 2 ? 0 : TINT); const u = new THREE.CircleGeometry(1.52, 2, i * Math.PI / 4, Math.PI / 4); u.rotateX(Math.PI / 2); k.add(u, '#e8dcd8', 0, 2.09, 0); } k.ball(0.13, W, 0, 2.8).cyl(0.7, 0.7, 0.1, CREAM, 0, 0.85, 0, 0, 16).cyl(0.3, 0.3, 0.1, DARK); for (const s of [-1, 1]) k.cyl(0.32, 0.32, 0.55, '#ff9f5a', s * 1.05, 0, 0.1, 0, 10); };
const lounger = k => k.box(0.9, 0.2, 1.5, W, 0, 0.25, 0.25, TINT, 0.08).box(0.9, 0.2, 1, W, 0, 0.55, -0.75, TINT, 0.08, 0.8).box(0.95, 0.12, 0.3, W, 0, 0.42, 0.5, 0, 0.04).box(0.7, 0.2, 0.9, TRUNK, 0, 0.05, 0.2, 0, 0.04);
const cart = k => { for (const s of [-1, 1]) k.cyl(0.38, 0.38, 0.16, DARK, s * 0.8, 0.38, 0, 0, 14, 0.05, 0, Math.PI / 2).cyl(0.16, 0.16, 0.2, W, s * 0.82, 0.38, 0, 0, 10, 0.03, 0, Math.PI / 2); k.box(1.9, 0.95, 1.1, W, 0, 0.45, 0, TINT, 0.16).box(2.05, 0.14, 1.25, CREAM, 0, 1.38, 0, 0, 0.06); for (const s of [-1, 1]) k.cyl(0.05, 0.05, 1.2, W, s * 0.85, 1.4); k.awning(2.3, 1, 0, 2.62, -0.05, W, W, 6); k.box(2.3, 0.14, 1, W, 0, 2.6, -0.5, TINT, 0.05, -0.42); k.at(0, 3.05, 0, 0.5, q => q.box(1.3, 0.34, 0.42, '#f4b266', 0, 0, 0, 0, 0.16).box(1.55, 0.24, 0.24, '#e8553f', 0, 0.2, 0, 0, 0.11).box(1.1, 0.06, 0.07, '#ffd84a', 0, 0.43, 0, 0, 0.02)); };
const person = k => { for (const s of [-1, 1]) k.box(0.2, 0.45, 0.24, '#4a4f8a', s * 0.14, 0, 0, 0, 0.08).box(0.15, 0.5, 0.17, W, s * 0.37, 0.52, 0, TINT, 0.07, 0, 0, s * 0.25).ball(0.1, '#ffcf9f', s * 0.44, 0.5, 0, 0, 1, 1, 1, 1); k.cyl(0.32, 0.22, 0.75, W, 0, 0.38, 0, TINT, 12, 0.14).ball(0.36, '#ffcf9f', 0, 1.38, 0).ball(0.385, '#5a3a35', 0, 1.47, -0.07, 0, 1, 0.92, 0.95).ball(0.055, '#33284a', -0.13, 1.38, 0.33, 0, 1, 1.3, 0.6, 1).ball(0.055, '#33284a', 0.13, 1.38, 0.33, 0, 1, 1.3, 0.6, 1); };
const person2 = k => { person(k); k.cyl(0.43, 0.36, 0.14, W, 0, 1.55, 0, TINT, 14).ball(0.33, W, 0, 1.66, 0, TINT, 1, 0.75, 1).box(0.36, 0.5, 0.22, '#ffb938', 0, 0.55, -0.32, 0, 0.1); };

const brolly = k => { for (let i = 0; i < 8; i++) { const g = new THREE.SphereGeometry(1, 3, 5, i * Math.PI / 4, Math.PI / 4, 0, 1.2); g.scale(1, 0.75, 1); k.add(g, W, 0, 1.9, 0, i % 2 ? 0 : TINT); } k.cyl(0.04, 0.04, 1.75, DARK, 0.44, 0.9, 0, 0, 6, 0.01, 0, 0.24).ball(0.09, W, 0, 2.68, 0, 0, 1, 1, 1, 1); };

/* ---------- 植物 ---------- */
const tree = k => k.cyl(0.3, 0.2, 1.7, TRUNK).ball(1.35, W, 0, 2.7, 0, TINT, 1, 0.95, 1).ball(0.95, W, 0.75, 2.25, 0.45, TINT).ball(0.9, W, -0.8, 2.35, 0.2, TINT).ball(0.85, '#fdffd8', 0.12, 3.6, 0.1, TINT);
const pine = k => { k.cyl(0.28, 0.22, 1, TRUNK); [[1.45, 1.7, 0.8], [1.15, 1.5, 1.9], [0.8, 1.4, 2.9]].forEach(([r, h, y], i) => k.cyl(r, 0.12, h, ['#2f9e6b', '#38b077', '#49c487'][i], 0, y, 0, 0, 12, 0.18)); };
const blossom = k => k.cyl(0.28, 0.18, 1.8, '#8a5a50').ball(1.25, '#ff9fc4', 0, 2.75, 0, 0, 1.1, 0.85, 1.1).ball(0.9, '#ffb9d4', 0.85, 2.5, 0.35).ball(0.85, '#ff8fb8', -0.8, 2.45, -0.1).ball(0.75, '#ffd3e3', 0.1, 3.4, 0.15);
const palm = k => { for (let i = 0; i < 6; i++) k.cyl(0.26 - i * 0.02, 0.21 - i * 0.02, 0.78, i % 2 ? '#c98d58' : '#b97c4a', Math.pow(i, 1.6) * 0.075, i * 0.68, 0, 0, 9, 0.06); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; k.at(1.32, 4.25, 0, a, q => q.box(0.62, 0.12, 1.15, '#3fb56a', 0, 0, 0.55, 0, 0.05, -0.25).box(0.55, 0.12, 1.15, '#4cc777', 0, -0.1, 1.45, 0, 0.05, 0.4).box(0.34, 0.1, 0.8, '#5ad685', 0, -0.62, 2.1, 0, 0.04, 0.95)); } for (let i = 0; i < 3; i++) k.ball(0.2, '#8a5636', 1.32 + Math.cos(i * 2.1) * 0.26, 4.05, Math.sin(i * 2.1) * 0.26, 0, 1, 1, 1, 1); };

/* ---------- 车辆（车头朝 +z） ---------- */
const wheels = (k, w, zs, r = 0.42) => { for (const z of zs) for (const s of [-1, 1]) k.cyl(r, r, 0.34, DARK, s * w + 0.17, r, z, 0, 14, 0.09, 0, Math.PI / 2).cyl(r * 0.5, r * 0.5, 0.38, '#f3f1ff', s * w + 0.19, r, z, 0, 10, 0.05, 0, Math.PI / 2); };
const lights = (k, w, y, zf, zb) => { for (const s of [-1, 1]) k.ball(0.17, '#fff6c9', s * w, y, zf, GLOW, 1, 1, 0.5, 1).box(0.3, 0.18, 0.1, '#ff4d55', s * w, y - 0.05, zb, GLOW, 0.04); };
const sedan = (k, body = W, kd = TINT) => { k.box(1.9, 0.75, 4, body, 0, 0.35, 0, kd, 0.3).box(1.62, 0.78, 2.1, body, 0, 0.98, -0.2, kd, 0.34).box(1.66, 0.42, 1.6, GL, 0, 1.12, -0.2, GLASS, 0.05).box(1.38, 0.46, 2.16, GL, 0, 1.1, -0.2, GLASS, 0.05).box(1.96, 0.2, 0.3, STEEL, 0, 0.38, 1.92, 0, 0.09).box(1.96, 0.2, 0.3, STEEL, 0, 0.38, -1.92, 0, 0.09); wheels(k, 0.86, [1.2, -1.2]); lights(k, 0.62, 0.8, 1.98, -1.98); };
const taxi = k => { sedan(k, '#ffc52e', 0); k.box(0.85, 0.3, 0.4, '#fffbe8', 0, 1.72, -0.2, GLOW, 0.1); for (let i = 0; i < 8; i++) k.box(0.24, 0.13, 1.94, i % 2 ? W : DARK, 0, 0.72, -0.84 + i * 0.24, 0, 0, 0, Math.PI / 2); };
const van = k => { k.box(2.05, 1.8, 3.1, CREAM, 0, 0.45, -0.75, 0, 0.26).box(2.08, 0.4, 3, W, 0, 0.8, -0.75, TINT, 0.05).box(1.95, 1.4, 1.6, W, 0, 0.42, 1.35, TINT, 0.34).box(1.7, 0.55, 1.3, GL, 0, 1.15, 1.55, GLASS, 0.05).box(1.99, 0.5, 0.75, GL, 0, 1.18, 1.35, GLASS, 0.05); wheels(k, 0.92, [1.35, -1.4], 0.45); lights(k, 0.68, 0.78, 2.13, -2.3); };
const icevan = k => { van(k); k.cyl(0.12, 0.5, 1, '#f0ad62', 0, 2.2, -0.75, 0, 10).ball(0.6, '#ffb3cf', 0, 3.4, -0.75).ball(0.45, '#fff3df', 0, 3.95, -0.75).ball(0.16, '#e8455a', 0, 4.42, -0.75); };
const bus = k => { k.box(2.5, 2.3, 7.4, W, 0, 0.45, 0, TINT, 0.36).box(2.56, 0.85, 6.3, GL, 0, 1.45, -0.2, GLASS, 0.05).box(2.1, 1, 7.46, GL, 0, 1.35, 0, GLASS, 0.05).box(2.57, 0.18, 7, W, 0, 0.95, 0, 0, 0.05); for (let i = 0; i < 6; i++) k.box(2.6, 0.95, 0.16, W, 0, 1.4, -3.3 + i * 1.2, TINT, 0.03); k.box(1.5, 0.25, 2, CREAM, 0, 2.7, -1, 0, 0.1).box(1.5, 0.3, 0.1, '#ffd84a', 0, 2.38, 3.7, GLOW, 0.04); wheels(k, 1.12, [2.3, -2.3], 0.5); lights(k, 0.9, 0.85, 3.7, -3.7); };

/* ---------- 建筑（正面朝 +z） ---------- */
const door = (k, x, z, c = '#ff8a5a', h = 2.1) => k.box(1.6, h + 0.2, 0.18, W, x, 0, z, 0, 0.05).box(1.2, h, 0.24, c, x, 0, z + 0.03, 0, 0.05).ball(0.09, '#ffd84a', x + 0.4, h * 0.48, z + 0.18, 0, 1, 1, 1, 0).box(1.9, 0.25, 0.9, '#d9d3ea', x, 0, z + 0.4, 0, 0.08);
const houseA = k => {
  k.box(7.2, 0.4, 6.4, '#cfc6e4', 0, 0, 0, 0, 0.1).box(6.8, 4.2, 6, W, 0, 0.3, 0, TINT, 0.18).gable(7.6, 2.9, 7.3, '#e8604f', 0, 4.4, 0);
  k.gable(6.7, 2.35, 5.6, W, 0, 4.42, 0, TINT);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) k.box(7.95, 0.1, 0.16, '#d14f45', 0, 4.85 + i * 0.62, s * (3.28 - i * 0.78), 0, 0.03);
  door(k, 0, 3.02); k.awning(2.4, 1.2, 0, 2.75, 3, W, W, 4);
  k.win(1.3, 1.3, -2.2, 1.7, 3.02).win(1.3, 1.3, 2.2, 1.7, 3.02);
  k.sides((q, i) => { if (i % 2) { const z = 3.42; q.win(1.3, 1.3, -1.4, 1.7, z).win(1.3, 1.3, 1.4, 1.7, z).cyl(0.55, 0.55, 0.25, W, 0, 5.4, z - 0.02, 0, 16, 0.05, Math.PI / 2).cyl(0.42, 0.42, 0.3, GL, 0, 5.4, z, GLASS, 16, 0.02, Math.PI / 2); } if (i === 2) q.win(1.4, 1.3, -1.6, 1.7, 3.02).win(1.4, 1.3, 1.6, 1.7, 3.02); });
  k.box(0.95, 2.4, 0.95, '#fff0e0', 2.1, 5.3, -1.3, 0, 0.08).box(1.2, 0.3, 1.2, '#e8604f', 2.1, 7.6, -1.3, 0, 0.08);
  for (const x of [-2.2, 2.2]) { k.box(1.7, 0.35, 0.5, TRUNK, x, 1.05, 3.3, 0, 0.06); for (let i = 0; i < 4; i++) k.ball(0.2, i % 2 ? '#ff7ba5' : '#ffd84a', x - 0.6 + i * 0.4, 1.5, 3.35, 0, 1, 1, 1, 1); }
};
const houseB = k => {
  k.box(7, 0.4, 6.6, '#cfc6e4', 0, 0, 0, 0, 0.1).box(6.4, 5.8, 5.8, W, 0, 0.3, 0, TINT, 0.2).box(6.6, 0.3, 6, W, 0, 3.1, 0, 0, 0.08);
  const roof = new THREE.ConeGeometry(5.3, 3, 4, 1); roof.rotateY(Math.PI / 4); k.add(roof, '#5b7be0', 0, 7.55, 0).box(7.55, 0.35, 7.55, '#4a67cc', 0, 5.9, 0, 0, 0.14);
  k.cyl(1.5, 1.5, 7.4, W, 2.7, 0, 2.5, TINT, 18, 0.15).cyl(1.85, 0.1, 2.9, '#5b7be0', 2.7, 7.3, 2.5, 0, 18, 0.15).ball(0.2, '#ffd84a', 2.7, 10.3, 2.5);
  k.at(2.7, 0, 2.5, 0, q => { q.win(0.9, 1.2, 0, 4.2, 1.45).win(0.9, 1.2, 0, 1.5, 1.45); }); k.at(2.7, 0, 2.5, Math.PI / 2, q => { q.win(0.9, 1.2, 0, 4.2, 1.45).win(0.9, 1.2, 0, 1.5, 1.45); });
  door(k, -0.6, 2.92, '#4fbf9a'); k.win(1.2, 1.3, -2.3, 1.5, 2.92).win(1.2, 1.3, -2.1, 4, 2.92).win(1.2, 1.3, -0.2, 4, 2.92);
  k.sides((q, i) => { if (i) for (const x of [-1.5, 1.5]) q.win(1.2, 1.3, x, 1.5, i % 2 ? 3.22 : 2.92).win(1.2, 1.3, x, 4, i % 2 ? 3.22 : 2.92); });
};
const shopBase = (k) => {
  k.box(8.4, 0.35, 7.4, '#cfc6e4', 0, 0, 0, 0, 0.1).box(8, 4.4, 7, W, 0, 0.2, 0, TINT, 0.24).box(8.5, 0.6, 7.5, W, 0, 4.4, 0, 0, 0.18).box(7.5, 0.3, 6.5, '#d8d2ec', 0, 4.78, 0, 0, 0.05);
  k.win(4.2, 2.3, -1.5, 0.9, 3.52, GL).box(0.14, 2.3, 0.3, W, -1.5, 0.9, 3.55, 0, 0.03); door(k, 2.5, 3.52, '#ff7a6b', 2.4);
  k.awning(8, 1.7, 0, 3.55, 3.45, W, W, 8);
  k.sides((q, i) => { if (i) for (const x of [-1.8, 1.8]) q.win(1.7, 1.6, x, 1.6, i % 2 ? 4.02 : 3.52); });
  k.box(1.4, 0.9, 1.2, STEEL, 2.6, 5, -2, 0, 0.12).cyl(0.4, 0.4, 0.1, DARK, 2.6, 5.9, -2, 0, 12);
};
const shopBurger = k => { shopBase(k); k.at(-0.6, 5.1, 0.6, 0.3, q => { q.cyl(0.5, 0.5, 0.6, DARK).cyl(2.1, 2.25, 0.8, '#f0a04b', 0, 0.5, 0, 0, 22, 0.35).cyl(2.4, 2.4, 0.3, '#69c950', 0, 1.25, 0, 0, 14, 0.12).cyl(2.25, 2.25, 0.6, '#8a4a35', 0, 1.5, 0, 0, 22, 0.25); q.box(3.5, 0.12, 3.5, '#ffd23e', 0, 2.08, 0, 0, 0.05, 0, 0.6); q.cyl(2.2, 2.2, 0.28, '#ff5a4d', 0, 2.18, 0, 0, 22, 0.12); const d = new THREE.SphereGeometry(2.3, 22, 8, 0, 6.2832, 0, 1.571); d.scale(1, 0.72, 1); q.add(d, '#f5a94f', 0, 2.42, 0); for (let i = 0; i < 14; i++) { const a = i * 2.4, r = 0.35 + (i / 14) * 1.35; q.ball(0.13, '#fff0c4', Math.cos(a) * r, 2.42 + 1.66 * Math.sqrt(1 - (r / 2.3) ** 2), Math.sin(a) * r, 0, 1, 0.6, 1.4, 1); } }); };
const shopDonut = k => { shopBase(k); k.at(-0.4, 7.4, 0.8, 0.15, q => { q.box(0.5, 1.6, 0.5, DARK, 0, -2.6, 0, 0, 0.1).torus(1.65, 0.85, '#e9a45c', 0, 0.1, -0.1, 0, 0, 0, 26).torus(1.65, 0.82, '#ff86b5', 0, 0.1, 0.16, 0, 0, 0, 26); const cs = ['#fff', '#ffe15a', '#6fd6ff', '#8cf0a0']; for (let i = 0; i < 20; i++) { const a = i * 0.314, r = 1.65 + Math.sin(i * 7) * 0.42; q.box(0.12, 0.36, 0.12, cs[i % 4], Math.cos(a) * r, 0.1 + Math.sin(a) * r - 0.18, 0.93, 0, 0.05, 0, 0, i * 1.7); } }); };
const shopCafe = k => { shopBase(k); k.at(-0.6, 5.1, 0.6, -0.4, q => { q.cyl(2.2, 2.5, 0.35, W, 0, 0, 0, 0, 24, 0.14).cyl(1.25, 1.75, 2.3, W, 0, 0.3, 0, TINT, 24, 0.2).cyl(1.52, 1.52, 0.1, '#7a4630', 0, 2.52, 0, 0, 24, 0.02).torus(0.62, 0.2, W, 2, 1.55, 0, TINT, 0, 0, 16); q.ball(0.36, '#fff3df', -0.18, 2.66, 0, 0, 1, 0.3, 1).ball(0.36, '#fff3df', 0.22, 2.66, 0.05, 0, 1, 0.3, 1).ball(0.33, '#fff3df', 0.02, 2.66, 0.32, 0, 1, 0.3, 1); q.ball(0.4, W, 0.2, 3.7, 0).ball(0.3, W, -0.15, 4.35, 0).ball(0.2, W, 0.2, 4.85, 0); }); };
const aptA = k => {
  k.box(11.4, 0.4, 9.6, '#cfc6e4', 0, 0, 0, 0, 0.12).box(10.8, 16, 9, W, 0, 0.2, 0, TINT, 0.28).box(11.3, 0.7, 9.5, W, 0, 15.9, 0, 0, 0.2).box(11, 3, 9.2, CREAM, 0, 0.3, 0, 0, 0.2);
  door(k, 0, 4.62, '#5b7be0', 2.3); k.win(2.4, 1.6, -3.4, 0.9, 4.62).win(2.4, 1.6, 3.4, 0.9, 4.62); k.awning(3, 1.4, 0, 2.95, 4.55, W, W, 6);
  for (let f = 0; f < 4; f++) {
    const y = 4.2 + f * 3;
    for (const s of [0, Math.PI]) k.at(0, 0, 0, s, q => { for (const x of [-3.3, 3.3]) { q.win(2, 1.9, x, y, 4.52, (f + (x > 0)) % 3 ? GL : WARM, W, false).box(3, 0.22, 1.3, W, x, y - 0.45, 5.05, 0, 0.08).box(3, 0.85, 0.14, W, x, y - 0.35, 5.62, TINT, 0.05).box(0.14, 0.85, 1.1, W, x - 1.43, y - 0.35, 5.1, TINT, 0.04).box(0.14, 0.85, 1.1, W, x + 1.43, y - 0.35, 5.1, TINT, 0.04).ball(0.34, '#4fc06a', x - 0.9, y + 0.6, 5.25, 0, 1.3, 1, 0.9, 1); } q.win(1.1, 1.6, 0, y + 0.1, 4.52); });
    for (const s of [Math.PI / 2, -Math.PI / 2]) k.at(0, 0, 0, s, q => { for (const x of [-2.6, 0, 2.6]) q.win(1.3, 1.6, x, y, 5.42, (f * 3 + x) % 4 > 2.5 ? WARM : GL); });
  }
  for (const [x, z] of [[2.2, -1.6], [4.2, -1.6], [2.2, 0.4], [4.2, 0.4]]) k.cyl(0.12, 0.12, 1.4, DARK, x, 16.5, z, 0, 6); k.cyl(1.6, 1.6, 2.4, '#d98d5a', 3.2, 17.8, -0.6, 0, 18, 0.12).torus(1.62, 0.09, '#a8683f', 3.2, 18.5, -0.6, 0, Math.PI / 2).torus(1.62, 0.09, '#a8683f', 3.2, 19.6, -0.6, 0, Math.PI / 2).cyl(1.9, 0.1, 1.2, '#e8604f', 3.2, 20.1, -0.6, 0, 18, 0.1);
  k.box(1.8, 1, 1.4, STEEL, -3, 16.5, -2, 0, 0.14).box(3, 1.9, 2.6, CREAM, -2.8, 16.5, 1.4, 0, 0.14);
};
const aptB = k => {
  k.box(11, 0.4, 10, '#cfc6e4', 0, 0, 0, 0, 0.12).box(10.4, 11, 9.4, W, 0, 0.2, 0, TINT, 0.6).box(7.4, 6, 6.8, CREAM, -1, 11, -0.8, 0, 0.5).box(7.8, 0.5, 7.2, W, -1, 16.8, -0.8, TINT, 0.2);
  k.box(10.8, 0.5, 9.8, W, 0, 11, 0, 0, 0.2).box(10, 0.3, 9, '#7ed07a', 0, 11.28, 0, 0, 0.05);
  for (const [x, z] of [[4, 3.4], [4, 0.6], [3.8, -2.8], [-3.6, 3.7], [0, 3.8]]) k.cyl(0.12, 0.1, 0.8, TRUNK, x, 11.5, z, 0, 7).ball(0.85, '#3fae5f', x, 12.7, z);
  door(k, 2.8, 4.72, '#ff7a6b', 2.4); k.win(5, 2, -1.8, 0.9, 4.72).awning(9.6, 1.5, 0, 3.3, 4.65, W, W, 10);
  k.sides((q, i) => { const z = i % 2 ? 5.22 : 4.72; for (let f = 0; f < (i ? 3 : 2); f++) for (const x of [-3, 0, 3]) q.win(1.8, 1.7, x, (i ? 1.6 : 4.6) + f * 3.1, z, (f + x + i) % 5 === 1 ? WARM : GL); });
  k.at(-1, 11, -0.8, 0, () => { }); for (let i = 0; i < 4; i++) k.at(-1, 0, -0.8, i * Math.PI / 2, q => { const z = i % 2 ? 3.72 : 3.42; for (const x of [-1.8, 1.8]) q.win(2, 3.4, x, 12.3, z, GLD, W); });
};
const towerA = k => {
  k.box(13, 0.5, 13, '#cfc6e4', 0, 0, 0, 0, 0.14).box(11.6, 26, 11.6, W, 0, 0.3, 0, TINT, 0.7).box(8.6, 9, 8.6, W, 0, 26, 0, TINT, 0.6).box(12.2, 0.7, 12.2, W, 0, 25.9, 0, 0, 0.3).box(9.2, 0.7, 9.2, W, 0, 34.6, 0, 0, 0.3);
  k.box(12.1, 3.4, 12.1, CREAM, 0, 0.3, 0, 0, 0.3);
  k.sides((q) => { for (let f = 0; f < 7; f++) q.box(10, 1.9, 0.3, f % 3 === 1 ? GLD : GL, 0, 4.6 + f * 3, 5.75, GLASS, 0); for (let i = 0; i < 6; i++) q.box(0.26, 21.4, 0.55, W, -5 + i * 2, 4, 5.8, 0, 0.08); for (let f = 0; f < 3; f++) q.box(7.2, 1.7, 0.3, GL, 0, 27.4 + f * 2.4, 4.25, GLASS, 0); for (let i = 0; i < 4; i++) q.box(0.26, 7, 0.5, W, -3.6 + i * 2.4, 27, 4.3, 0, 0.08); q.box(3.4, 2.4, 0.3, GL, 0, 0.6, 6, GLASS, 0).box(4.2, 0.35, 1.8, '#ffd84a', 0, 3.1, 6.6, 0, 0.12); });
  k.cyl(1.7, 1.4, 1.6, STEEL, 0, 35.2, 0, 0, 14).cyl(0.35, 0.12, 6, W, 0, 36.6).ball(0.55, '#ff5a5a', 0, 42.8, 0, GLOW).torus(0.8, 0.12, '#ff7a6b', 0, 38.8, 0, 0, Math.PI / 2);
  for (const [x, z] of [[4.9, 4.9], [-4.9, 4.9], [4.9, -4.9], [-4.9, -4.9]]) k.ball(0.75, '#4fc06a', x, 27, z, 0, 1, 1, 1, 1);
};
const towerB = k => {
  k.box(13, 0.5, 13, '#cfc6e4', 0, 0, 0, 0, 0.14).cyl(6.3, 6.3, 3.6, CREAM, 0, 0.3, 0, 0, 32, 0.3).cyl(5.5, 5.5, 27, GL, 0, 3.6, 0, GLASS, 32, 0.1);
  for (let f = 0; f < 9; f++) k.cyl(5.9, 5.9, 0.95, W, 0, 3.7 + f * 3, 0, TINT, 32, 0.3); k.cyl(6.1, 6.1, 0.9, W, 0, 30.4, 0, 0, 32, 0.35);
  const d = new THREE.SphereGeometry(4.8, 28, 10, 0, 6.2832, 0, 1.571); k.add(d, GLD, 0, 31.2, 0, GLASS); for (let i = 0; i < 4; i++) k.add(new THREE.TorusGeometry(4.82, 0.16, 6, 24, Math.PI), W, 0, 31.2, 0, 0, 0, i * Math.PI / 4); k.cyl(0.6, 0.2, 2.6, W, 0, 35.8).ball(0.45, '#ffd84a', 0, 38.6, 0, GLOW);
  k.sides(q => q.box(2.6, 2.4, 0.4, GL, 0, 0.5, 6.15, GLASS, 0).box(3.4, 0.35, 1.8, '#ff7a6b', 0, 3, 6.7, 0, 0.12)); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + 0.39; k.ball(0.6, '#4fc06a', Math.cos(a) * 6.4, 0.9, Math.sin(a) * 6.4, 0, 1, 1, 1, 1); }
};
const towerC = k => {
  k.box(13.4, 0.5, 12, '#cfc6e4', 0, 0, 0, 0, 0.14);
  const blocks = [[-3, 24, 6, 9.6, 0], [3.2, 17, 6, 9, 0.2]];
  blocks.forEach(([x, h, w, d], j) => { k.box(w, h, d, W, x, 0.3, 0, j ? 0 : TINT, 0.6).box(w + 0.4, 0.6, d + 0.4, j ? '#ffd9a0' : W, x, h, 0, 0, 0.2); for (const s of [0, Math.PI]) k.at(x * (s ? 1 : 1), 0, 0, s, q => { for (let f = 0; f < h / 2.9 - 2; f++) for (const u of [-1.4, 1.4]) q.box(1.9, 1.7, 0.25, (f * 2 + u + j * 3 | 0) % 5 === 2 ? WARM : GL, u, 4 + f * 2.9, d / 2, GLASS, 0); }); });
  k.sides((q, i) => { if (i % 2) { const h = i === 1 ? 17 : 24; for (let f = 0; f < h / 2.9 - 2; f++) q.box(7, 1.6, 0.25, f % 2 ? GLD : GL, 0, 4 + f * 2.9, 6.05 + (i === 1 ? 0.15 : -0.05), GLASS, 0); } });
  k.awning(11.6, 1.8, 0, 3.4, 4.6, W, W, 12); k.win(3.6, 2.2, -3, 0.7, 4.85).win(3.6, 2.2, 3.2, 0.7, 4.6);
  k.cyl(2.3, 2.3, 0.25, '#6a6f9e', 3.2, 17.5, 0, 0, 24).torus(1.7, 0.1, W, 3.2, 17.78, 0, 0, Math.PI / 2).box(0.25, 0.08, 1.4, W, 2.8, 17.74, 0, 0, 0).box(0.25, 0.08, 1.4, W, 3.6, 17.74, 0, 0, 0).box(0.8, 0.08, 0.25, W, 3.2, 17.74, 0, 0, 0);
  k.box(3.6, 2.6, 0.4, '#ff86b5', -3, 25.4, 2.6, 0, 0.3).ball(0.62, W, -3.55, 26.9, 2.85, GLOW, 1, 1, 0.4).ball(0.62, W, -2.45, 26.9, 2.85, GLOW, 1, 1, 0.4).ball(0.8, W, -3, 26.45, 2.85, GLOW, 1, 0.8, 0.3); for (const s of [-1, 1]) k.cyl(0.12, 0.12, 1.2, DARK, -3 + s * 1.3, 24.4, 2.5, 0, 6);
};
const clock = k => { k.box(6.4, 0.6, 6.4, '#cfc6e4', 0, 0, 0, 0, 0.14).box(5, 3.4, 5, CREAM, 0, 0.4, 0, 0, 0.2).box(4, 13, 4, '#ff9d7a', 0, 3.5, 0, 0, 0.2).box(4.9, 4.6, 4.9, CREAM, 0, 15.5, 0, 0, 0.3).box(5.4, 0.5, 5.4, W, 0, 20, 0, 0, 0.16); const r = new THREE.ConeGeometry(3.9, 5, 4); r.rotateY(Math.PI / 4); k.add(r, '#3fa7a0', 0, 22.9, 0).ball(0.45, '#ffd84a', 0, 25.6, 0); k.sides(q => { q.cyl(1.75, 1.75, 0.3, '#ffd84a', 0, 17.8, 2.4, 0, 24, 0.08, Math.PI / 2).cyl(1.45, 1.45, 0.36, W, 0, 17.8, 2.42, 0, 24, 0.04, Math.PI / 2).box(0.2, 1.1, 0.1, DARK, 0, 17.75, 2.78, 0, 0.03).box(0.2, 0.85, 0.1, DARK, 0.33, 17.55, 2.78, 0, 0.03, 0, 0, -1.2); for (let i = 0; i < 3; i++) q.win(1.1, 2, 0, 4.8 + i * 3.5, 2.02, GL); q.box(1.5, 2.2, 0.3, '#8a5a50', 0, 0.5, 2.45, 0, 0.1); }); };
const fountain = k => { k.cyl(3.6, 3.6, 0.8, CREAM, 0, 0, 0, 0, 32, 0.2).cyl(3.2, 3.2, 0.1, '#5fd0f0', 0, 0.78, 0, WATER, 32, 0.02).cyl(0.5, 0.35, 2, CREAM, 0, 0.7, 0, 0, 14).cyl(0.7, 1.7, 0.6, CREAM, 0, 2.4, 0, 0, 24, 0.15).cyl(1.45, 1.45, 0.08, '#5fd0f0', 0, 2.98, 0, WATER, 24, 0.02).cyl(0.25, 0.2, 0.9, CREAM, 0, 2.9).ball(0.4, '#a8ecff', 0, 4, 0, WATER, 1, 1.2, 1); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; k.cyl(0.16, 0.1, 2.2, '#a8ecff', Math.cos(a) * 1.75, 0.8, Math.sin(a) * 1.75, WATER, 7, 0.05); } };
const ferris = k => { k.box(12, 0.5, 7, '#cfc6e4', 0, 0, 0, 0, 0.14); for (const z of [-1.9, 1.9]) for (const s of [-1, 1]) k.box(0.6, 13.4, 0.6, '#fff6ee', s * 2.6, 0, z, 0, 0.14, 0, 0, s * 0.42); k.cyl(0.7, 0.7, 4.8, '#ffd84a', 0, 12, -2.4, 0, 18, 0.12, Math.PI / 2); k.box(3, 2.2, 2, W, -4, 0.4, 2.2, 0, 0.2).awning(3.2, 1, -4, 2.4, 3.1, '#ff7a6b', W, 6); };
// 摩天轮轮盘：以轮轴为原点
export const WHEEL_Y = 12, CABINS = 10;
const wheel = k => { for (const z of [-1.25, 1.25]) { k.torus(9, 0.24, '#ff7ba5', 0, 0, z, 0, 0, 0, 40).torus(6, 0.14, W, 0, 0, z, 0, 0, 0, 32); for (let i = 0; i < CABINS; i++) k.box(0.2, 9, 0.2, W, 0, 0, z, 0, 0.05).parts.length && rotLast(k, i * Math.PI * 2 / CABINS); } for (let i = 0; i < CABINS; i++) { const a = i * Math.PI * 2 / CABINS; k.cyl(0.12, 0.12, 2.5, W, Math.cos(a) * 9, Math.sin(a) * 9, -1.25, 0, 6, 0.02, Math.PI / 2); } };
function rotLast(k, a) { const p = k.parts[k.parts.length - 1], c = Math.cos(a), s = Math.sin(a); for (const arr of [p.p, p.n]) for (let i = 0; i < arr.length; i += 3) { const x = arr[i], y = arr[i + 1]; arr[i] = x * c - y * s; arr[i + 1] = x * s + y * c; } }
const cabin = k => k.cyl(0.95, 1.05, 0.95, W, 0, -2.1, 0, TINT, 14, 0.2).cyl(0.9, 0.9, 0.85, GL, 0, -1.25, 0, GLASS, 14, 0.02).cyl(1.15, 0.4, 0.65, W, 0, -0.5, 0, TINT, 14, 0.16);

/* ---------- 礼物演出道具（不计分） ---------- */
const duck = k => k.ball(0.62, '#ffd42e', 0, 0.5, 0, 0, 1, 0.8, 1.25).ball(0.42, '#ffd42e', 0, 1.2, 0.35).box(0.42, 0.16, 0.36, '#ff8a2b', 0, 1.06, 0.78, 0, 0.07).ball(0.07, DARK, -0.2, 1.32, 0.68, 0, 1, 1, 1, 1).ball(0.07, DARK, 0.2, 1.32, 0.68, 0, 1, 1, 1, 1).ball(0.28, '#ffbf14', 0.55, 0.6, -0.05, 0, 0.5, 0.7, 1.2, 1).ball(0.28, '#ffbf14', -0.55, 0.6, -0.05, 0, 0.5, 0.7, 1.2, 1);
const tyre = k => k.torus(0.55, 0.26, DARK, 0, 0.8, 0).cyl(0.36, 0.36, 0.2, '#f3f1ff', 0, 0.8, -0.1, 0, 14, 0.05, Math.PI / 2);
const pot = k => { k.cyl(0.42, 0.6, 0.8, '#e8744f').cyl(0.66, 0.66, 0.2, '#ff8a63', 0, 0.75).ball(0.5, '#4fbf62', 0, 1.3, 0); for (let i = 0; i < 5; i++) { const a = i * 1.257; k.ball(0.16, '#ff7ba5', Math.cos(a) * 0.36, 1.6, Math.sin(a) * 0.36, 0, 1, 1, 1, 1); } };
// 平放的巨型甜甜圈，单位半径
const donut = k => { k.torus(0.66, 0.34, '#e9a45c', 0, 0.32, 0, 0, Math.PI / 2, 0, 40).torus(0.66, 0.325, '#ff86b5', 0, 0.4, 0, 0, Math.PI / 2, 0, 40); const cs = ['#fff', '#ffe15a', '#6fd6ff', '#8cf0a0']; for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 0.66 + Math.sin(i * 5) * 0.17; k.box(0.05, 0.05, 0.14, cs[i % 4], Math.cos(a) * r, 0.69, Math.sin(a) * r, 0, 0.02, 0, i * 1.9); } };
const burger = k => { k.cyl(0.95, 1, 0.36, '#f0a04b', 0, 0, 0, 0, 22, 0.14).cyl(1.06, 1.06, 0.14, '#69c950', 0, 0.34, 0, 0, 12, 0.05).cyl(1, 1, 0.28, '#8a4a35', 0, 0.46, 0, 0, 22, 0.1).box(1.5, 0.06, 1.5, '#ffd23e', 0, 0.74, 0, 0, 0.02, 0, 0.6).cyl(0.98, 0.98, 0.12, '#ff5a4d', 0, 0.79, 0, 0, 22, 0.05); const d = new THREE.SphereGeometry(1, 22, 8, 0, 6.2832, 0, 1.571); d.scale(1, 0.7, 1); k.add(d, '#f5a94f', 0, 0.9, 0); for (let i = 0; i < 10; i++) { const a = i * 2.4, r = 0.2 + i * 0.055; k.ball(0.06, '#fff0c4', Math.cos(a) * r, 0.9 + 0.71 * Math.sqrt(1 - r * r), Math.sin(a) * r, 0, 1, 0.6, 1.4, 1); } };
const icecone = k => k.cyl(0.1, 0.62, 1.4, '#f0ad62', 0, 0, 0, 0, 14).ball(0.72, '#ffb3cf', 0, 1.65, 0).ball(0.55, '#fff3df', 0, 2.35, 0).ball(0.2, '#e8455a', 0, 2.95, 0);
const mic = k => k.cyl(0.075, 0.11, 0.62, '#5a3df0', 0, 0, 0, 0, 16, 0.03).cyl(0.17, 0.12, 0.09, '#ffd21f', 0, 0.6, 0, 0, 20, 0.02).ball(0.23, '#f4f0ff', 0, 0.83, 0).torus(0.232, 0.028, '#ff4fb8', 0, 0.83, 0, 0, Math.PI / 2, 0, 24).box(0.07, 0.12, 0.04, '#ff4fb8', 0, 0.3, 0.09, 0, 0.015);
const lid = k => k.cyl(0.47, 0.4, 0.2, '#2a8f70').ball(0.12, '#2a8f70', 0, 0.25);
const base = k => k.cyl(1, 1, 0.08, '#f6ead8', 0, 0, 0, 0, 40, 0.03).cyl(0.82, 0.82, 0.1, '#e3d3c4', 0, 0, 0, 0, 40, 0.03);

/* ---------- 装饰（不可吞） ---------- */
const boat = k => { k.box(2.4, 1.2, 6, W, 0, -0.3, 0, TINT, 0.55).box(2, 0.2, 5, '#e59a5c', 0, 0.8, 0, 0, 0.08).cyl(0.12, 0.1, 7.5, TRUNK, 0, 0.8, 0.3); const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(3, 0); s.quadraticCurveTo(1.8, 3, 0, 6); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false }); k.add(g, W, 0.05, 1.8, 0.1, 0, 0, Math.PI / 2).add(g.clone().scale(0.6, 0.75, 1), '#ff8a7a', -0.05, 1.8, 0.7, TINT, 0, -Math.PI / 2); };
const cloud = k => k.ball(4, W, 0, 0, 0, 0, 1.2, 0.7, 1, 3).ball(3, W, 4.2, -0.5, 0.5, 0, 1.2, 0.7, 1, 3).ball(2.8, W, -4.2, -0.5, 0, 0, 1.2, 0.7, 1, 3).ball(2.6, W, 1.4, 1.7, -0.6, 0, 1, 0.8, 1, 3);
const balloon = k => { for (let i = 0; i < 12; i++) { const g = new THREE.SphereGeometry(5, 3, 14, i * Math.PI / 6, Math.PI / 6, 0, 2.5); const p = g.attributes.position; for (let j = 0; j < p.count; j++) { const y = p.getY(j); if (y < 0) p.setY(j, y * 1.35); } k.add(g, W, 0, 11, 0, i % 2 ? TINT : 0); } k.box(2, 1.6, 2, '#c98d58', 0, 0, 0, 0, 0.2).box(2.3, 0.35, 2.3, '#8a5636', 0, 1.4, 0, 0, 0.12); for (const x of [-0.9, 0.9]) for (const z of [-0.9, 0.9]) k.box(0.08, 4.2, 0.08, TRUNK, x * 1.3, 1.6, z * 1.3, 0, 0, 0, 0, -x * 0.12); };

/* ---------- 加料：更多能吞的 ---------- */
const candy = k => k.ball(0.42, W, 0, 0.42, 0, TINT, 1, 1, 1, 1).ball(0.13, W, -0.13, 0.72, 0.13, 0, 1, 1, 1, 0);
const crate = k => k.box(1.1, 0.9, 1, '#d9a066', -0.2, 0, 0, 0, 0.06).box(1.12, 0.12, 0.24, '#fff0d0', -0.2, 0.8, 0, 0, 0.02).box(0.8, 0.7, 0.8, '#c98a52', 0.1, 0.9, 0.05, 0, 0.05, 0, 0.3).box(0.6, 0.55, 0.6, '#e8b57c', 0.62, 0, 0.35, 0, 0.05, 0, 0.5);
const melon = k => { for (const [x, y, z, r] of [[-0.45, 0.45, 0.2, 0.5], [0.45, 0.45, 0.25, 0.48], [0, 0.45, -0.45, 0.5], [0.02, 1.08, 0, 0.48]]) k.ball(r, '#3fae5a', x, y, z, 0, 1, 0.92, 1, 2).torus(r * 0.99, 0.045, '#1f7a3e', x, y, z, 0, 0, 0.5, 18).torus(r * 0.99, 0.045, '#1f7a3e', x, y, z, 0, 0, 1.9, 18); k.cyl(0.03, 0.03, 0.2, TRUNK, 0, 1.5, 0, 0, 6, 0.01); };
const bike = k => { for (const z of [-0.62, 0.62]) k.torus(0.4, 0.07, DARK, 0, 0.42, z, 0, 0, Math.PI / 2, 18).ball(0.09, W, 0, 0.42, z, 0, 1, 1, 1, 1); k.box(0.1, 0.1, 1.05, W, 0, 0.62, 0, TINT, 0.04).box(0.1, 0.62, 0.1, W, 0, 0.42, -0.2, TINT, 0.04).box(0.1, 0.78, 0.1, W, 0, 0.42, 0.52, TINT, 0.04).box(0.7, 0.09, 0.09, DARK, 0, 1.18, 0.52, 0, 0.04).box(0.26, 0.1, 0.42, DARK, 0, 1.04, -0.22, 0, 0.05).box(0.5, 0.32, 0.36, '#e8b57c', 0, 0.86, 0.82, 0, 0.06); };
const booth = k => { k.box(1.5, 0.2, 1.5, '#cf3348', 0, 0, 0, 0, 0.06).box(1.3, 2.5, 1.3, '#ff5a5f', 0, 0.2, 0, 0, 0.08).box(1.6, 0.35, 1.6, '#cf3348', 0, 2.7, 0, 0, 0.12).ball(0.35, '#ff5a5f', 0, 3.05, 0, 0, 1.6, 0.6, 1.6); k.sides(q => { q.box(0.95, 1.7, 0.1, GL, 0, 0.75, 0.64, GLASS, 0).box(0.06, 1.7, 0.14, W, 0, 0.75, 0.64, 0, 0).box(0.95, 0.06, 0.14, W, 0, 1.6, 0.64, 0, 0); }); };
const gumball = k => { k.cyl(0.5, 0.42, 0.9, '#ff4f6d', 0, 0, 0, 0, 18).cyl(0.55, 0.55, 0.16, '#ffd84a', 0, 0.88, 0, 0, 18, 0.05).ball(0.62, '#dff6ff', 0, 1.55, 0, GLASS).cyl(0.34, 0.26, 0.22, '#ff4f6d', 0, 2.08, 0, 0, 16, 0.06).box(0.3, 0.24, 0.12, '#ffd84a', 0, 0.42, 0.46, 0, 0.04); const c = ['#ff5f8f', '#ffc52e', '#3fc7a0', '#4a9bff', '#b58cff']; for (let i = 0; i < 12; i++) { const a = i * 2.4, h = -0.42 + i * 0.05, r = Math.sqrt(Math.max(0, 0.4 - h * h)); k.ball(0.17, c[i % 5], Math.cos(a) * r, 1.55 + h, Math.sin(a) * r, 0, 1, 1, 1, 1); } };
const teddy = k => { const b = '#c98a52', l = '#f3d3a4'; k.ball(1.75, W, 0, 1.75, 0, TINT, 1, 1.02, 0.9, 3).ball(1.15, l, 0, 1.7, 0.78, 0, 1, 1.05, 0.7).ball(1.3, W, 0, 4.1, 0.1, TINT, 1.06, 0.95, 0.95, 3).ball(0.55, l, 0, 3.8, 1.2, 0, 1.1, 0.8, 0.7).ball(0.17, DARK, 0, 4, 1.62, 0, 1.3, 1, 0.8, 1); for (const s of [-1, 1]) k.ball(0.5, W, s * 1, 5.1, 0, TINT).ball(0.28, l, s * 1, 5.12, 0.34, 0, 1, 1, 0.6).ball(0.15, DARK, s * 0.48, 4.35, 1.2, 0, 1, 1.2, 0.7, 1).ball(0.62, W, s * 1.75, 2.35, 0.35, TINT, 0.85, 1.35, 0.85).ball(0.75, W, s * 1.05, 0.6, 1.25, TINT, 0.9, 0.9, 1.25).ball(0.42, l, s * 1.05, 0.62, 2.08, 0, 1, 1, 0.4); k.box(0.7, 0.36, 0.3, '#ff4f6d', -0.42, 2.92, 1.02, 0, 0.12, 0, 0, 0.3).box(0.7, 0.36, 0.3, '#ff4f6d', 0.42, 2.92, 1.02, 0, 0.12, 0, 0, -0.3).ball(0.22, '#ffd84a', 0, 3.08, 1.14, 0, 1, 1, 1, 1); };
const dino = k => { k.ball(2, W, 0, 2.5, -0.3, TINT, 1, 1.05, 1.25, 3).ball(1.3, '#fff3d0', 0, 2.3, 0.85, 0, 0.95, 1.15, 0.9).ball(1.15, W, 0, 4.4, 0.7, TINT, 0.9, 1.3, 0.9, 3).ball(1.35, W, 0, 6, 1.1, TINT, 1, 0.85, 1.2, 3).ball(0.95, W, 0, 5.7, 2.1, TINT, 1, 0.7, 0.95, 3).ball(1, W, 0, 1.5, -2.3, TINT, 0.8, 0.75, 1.5).ball(0.55, W, 0, 1.1, -3.7, TINT, 0.8, 0.7, 1.4); for (const s of [-1, 1]) k.ball(0.8, W, s * 1.25, 0.75, 0.3, TINT, 0.85, 1, 1.25).ball(0.32, W, s * 1.25, 3.6, 1.7, TINT, 0.8, 0.8, 1.5).ball(0.3, W, s * 0.75, 6.5, 1.9, 0).ball(0.16, DARK, s * 0.82, 6.55, 2.14, 0, 1, 1, 1, 1).ball(0.09, DARK, s * 0.3, 5.95, 2.95, 0, 1, 1, 1, 1); for (const [y, z, r] of [[7, 0.3, 0.42], [5.7, -0.3, 0.5], [4.4, -1.4, 0.6], [3, -2.5, 0.52], [2, -3.4, 0.4]]) k.ball(r, '#ffd84a', 0, y, z, 0, 0.4, 1.2, 0.9); };
const rocket = k => { k.cyl(1.9, 1.9, 0.4, '#cfc6e4', 0, 0, 0, 0, 24).cyl(1, 1.45, 2.4, W, 0, 1.4, 0, 0, 22, 0.1).cyl(1.45, 1.35, 3, W, 0, 3.7, 0, 0, 22, 0.05).cyl(1.36, 1.05, 1.6, W, 0, 6.6, 0, 0, 22, 0.05).cyl(1.06, 0.08, 2.2, W, 0, 8.1, 0, TINT, 22, 0.05).ball(0.2, '#ffd84a', 0, 10.35, 0).cyl(0.75, 0.95, 0.7, '#6a6f9e', 0, 0.75, 0, 0, 18).torus(1.42, 0.12, W, 0, 3.6, 0, TINT, Math.PI / 2); for (const z of [1, -1]) k.ball(0.6, '#ffd84a', 0, 5.4, z * 1.12, 0, 1, 1, 0.35).ball(0.44, '#7fd8f5', 0, 5.4, z * 1.24, GLASS, 1, 1, 0.35); k.sides(q => q.box(0.28, 2.4, 1.3, W, 0, 0.5, 1.7, TINT, 0.12, 0.25)); };
const castle = k => { k.box(9, 0.9, 8.4, W, 0, 0, 0, TINT, 0.42).box(8.4, 0.3, 7.8, '#ffd84a', 0, 0.75, 0, 0, 0.14); const c = ['#ff7ba5', '#4a9bff', '#ffc52e', '#3fc7a0']; [[-3.7, -3.4], [3.7, -3.4], [-3.7, 3.4], [3.7, 3.4]].forEach(([x, z], i) => k.cyl(0.95, 0.95, z < 0 ? 4.6 : 3.2, W, x, 0.8, z, 0, 18, 0.3).cyl(1.15, 0.1, 1.7, c[i], x, (z < 0 ? 4.6 : 3.2) + 0.75, z, 0, 18, 0.05).ball(0.2, '#fff', x, (z < 0 ? 4.6 : 3.2) + 2.5, z, 0, 1, 1, 1, 1)); for (let i = 0; i < 6; i++) k.cyl(0.52, 0.52, 2.9, i % 2 ? '#ff7ba5' : '#fff', -2.5 + i, 0.9, -3.4, 0, 14, 0.4); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) k.cyl(0.5, 0.5, 1.7, i % 2 ? '#8fcaff' : '#fff', s * 3.7, 0.9, -2 + i, 0, 14, 0.4); k.box(3, 0.5, 1.6, '#ff7ba5', 0, 0.35, 4.4, 0, 0.24, 0.35); };

/* ---------- 缩圈空投 ---------- */
const GOLD = '#ffc21f';
const strawberry = k => { k.ball(0.62, '#ff3f55', 0, 0.62, 0, 0, 1, 1.1, 1, 2).cyl(0.4, 0.08, 0.2, '#4fbf62', 0, 1.18, 0, 0, 7, 0.03); for (let i = 0; i < 12; i++) { const a = i * 2.4, h = 0.25 + (i / 12) * 0.75, r = 0.62 * Math.sqrt(Math.max(0.1, 1 - ((h - 0.62) / 0.7) ** 2)); k.ball(0.06, '#ffe38a', Math.cos(a) * r, h, Math.sin(a) * r, 0, 1, 1, 1, 0); } };
const banana = k => { for (const s of [-0.5, 0, 0.5]) for (let i = 0; i < 6; i++) { const a = -0.9 + i * 0.36; k.ball(0.27 - Math.abs(i - 2.5) * 0.03, '#ffd93b', Math.sin(a) * 1.05, 1.25 - Math.cos(a) * 1 + Math.abs(s) * 0.05, s * (0.9 - i * 0.12), 0, 1.15, 1, 1, 1); } k.cyl(0.13, 0.17, 0.35, '#8a5a2b', 0.98, 0.75, 0, 0, 8, 0.03); };
const pineapple = k => { k.ball(0.85, '#ffb52e', 0, 1, 0, 0, 0.9, 1.2, 0.9, 2); for (let i = 0; i < 5; i++) k.torus(0.76 * Math.sqrt(Math.max(0.2, 1 - ((i - 2) / 3.1) ** 2)), 0.055, '#d9822b', 0, 0.42 + i * 0.29, 0, 0, Math.PI / 2, 0, 18); for (let i = 0; i < 7; i++) { const a = i * 0.9; k.cyl(0.17, 0.02, 0.85, i % 2 ? '#35a852' : '#5cc765', Math.cos(a) * 0.16, 1.85, Math.sin(a) * 0.16, 0, 6, 0.02, Math.sin(a) * 0.45, -Math.cos(a) * 0.45); } };
const ball = k => { k.ball(0.75, W, 0, 0.75, 0, 0, 1, 1, 1, 3); for (const [c, a] of [['#ff4f6d', 0], ['#3d8bff', 2.1], ['#ffc52e', 4.2]]) k.ball(0.5, c, Math.cos(a) * 0.3, 0.75, Math.sin(a) * 0.3, 0, 1, 1.42, 1, 2); k.ball(0.2, '#ff4f6d', 0, 1.44, 0, 0, 1, 0.5, 1, 1); };
const robot = k => { k.box(1.3, 1.2, 0.95, '#5ec7ff', 0, 0.55, 0, 0, 0.14).box(1.05, 0.8, 0.85, '#dfe6ff', 0, 1.85, 0, 0, 0.14).box(0.8, 0.4, 0.1, DARK, 0, 2.05, 0.42, 0, 0.05).ball(0.12, '#6dff9a', -0.2, 2.25, 0.48, GLOW, 1, 1, 1, 1).ball(0.12, '#6dff9a', 0.2, 2.25, 0.48, GLOW, 1, 1, 1, 1).cyl(0.04, 0.04, 0.4, DARK, 0, 2.6, 0, 0, 6, 0.01).ball(0.13, '#ff4f6d', 0, 3.05, 0, 0, 1, 1, 1, 1).box(0.5, 0.4, 0.08, '#ffd93b', 0, 0.95, 0.47, 0, 0.04); for (const s of [-1, 1]) k.box(0.4, 0.6, 0.5, '#8a8fd0', s * 0.35, 0, 0, 0, 0.08).box(0.28, 0.9, 0.35, '#8a8fd0', s * 0.85, 0.75, 0, 0, 0.08).ball(0.2, '#ff8a2b', s * 0.85, 0.7, 0, 0, 1, 1, 1, 1); };
const macaron = k => { k.cyl(0.62, 0.68, 0.32, W, 0, 0, 0, TINT, 20, 0.14).cyl(0.6, 0.6, 0.16, '#fff3df', 0, 0.3, 0, 0, 20, 0.05).cyl(0.68, 0.6, 0.34, W, 0, 0.44, 0, TINT, 20, 0.15); };
const lolly = k => { k.cyl(0.08, 0.08, 1.5, W, 0, 0, 0, 0, 8, 0.02).cyl(0.75, 0.75, 0.3, W, 0, 2, -0.15, TINT, 28, 0.1, Math.PI / 2); for (let i = 0; i < 22; i++) { const a = i * 0.55, r = 0.06 + i * 0.028; for (const z of [0.17, -0.17]) k.ball(0.09, '#fff', Math.cos(a) * r, 2 + Math.sin(a) * r, z, 0, 1, 1, 0.4, 0); } };
const cake = k => { k.cyl(1.3, 1.3, 0.12, W, 0, 0, 0, 0, 26, 0.04).cyl(1.12, 1.12, 0.75, '#ffb5cb', 0, 0.12, 0, 0, 26, 0.1).cyl(0.78, 0.78, 0.65, '#fff3df', 0, 0.86, 0, 0, 24, 0.1).cyl(0.46, 0.46, 0.5, '#8fd8ff', 0, 1.5, 0, 0, 20, 0.08).ball(0.24, '#ff3f55', 0, 2.15, 0, 0, 1, 1, 1, 1); for (let i = 0; i < 9; i++) { const a = i * 0.698; k.ball(0.17, '#fff', Math.cos(a) * 1.02, 0.88, Math.sin(a) * 1.02, 0, 1, 1, 1, 1).ball(0.13, ['#ff5f8f', '#ffc52e', '#3fc7a0'][i % 3], Math.cos(a) * 0.68, 1.54, Math.sin(a) * 0.68, 0, 1, 1, 1, 1); } };
const tissue = k => k.cyl(0.62, 0.62, 1.05, '#fbf8ff', 0, 0, 0, 0, 22, 0.1).cyl(0.24, 0.24, 0.08, '#b98a5a', 0, 1.02, 0, 0, 14, 0.02).box(0.9, 0.05, 1.1, '#fbf8ff', 0.18, 0.02, 0.95, 0, 0.02).box(0.9, 0.75, 0.05, '#fbf8ff', 0.18, 0.05, 0.6, 0, 0.02).ball(0.07, DARK, -0.18, 0.62, 0.6, 0, 1, 1.5, 0.5, 1).ball(0.07, DARK, 0.12, 0.62, 0.61, 0, 1, 1.5, 0.5, 1);
const slipper = k => { for (const s of [-1, 1]) k.box(0.68, 0.2, 1.6, '#ffc9dd', s * 0.45, 0, 0, 0, 0.09).ball(0.42, W, s * 0.45, 0.3, 0.36, TINT, 0.95, 0.75, 1.1).ball(0.13, W, s * 0.45 - 0.17, 0.62, 0.42, 0, 0.8, 2, 0.6, 1).ball(0.13, W, s * 0.45 + 0.17, 0.62, 0.42, 0, 0.8, 2, 0.6, 1).ball(0.05, DARK, s * 0.45 - 0.13, 0.45, 0.74, 0, 1, 1, 1, 0).ball(0.05, DARK, s * 0.45 + 0.13, 0.45, 0.74, 0, 1, 1, 1, 0); };
const wc = (c, seat, water) => k => { k.cyl(0.55, 0.42, 0.55, c, 0, 0, 0.1, 0, 18, 0.08).cyl(0.5, 0.92, 0.6, c, 0, 0.5, 0.2, 0, 24, 0.08).torus(0.72, 0.17, seat, 0, 1.12, 0.2, 0, Math.PI / 2, 0, 24).cyl(0.6, 0.6, 0.06, water, 0, 1.02, 0.2, WATER, 20, 0.01).box(1.5, 1.15, 0.55, c, 0, 1, -0.85, 0, 0.12).box(1.6, 0.16, 0.65, seat, 0, 2.12, -0.85, 0, 0.06).box(0.3, 0.12, 0.12, '#ffd84a', -0.45, 1.8, -0.55, 0, 0.04).cyl(0.74, 0.74, 0.12, seat, 0, 1.95, -0.52, 0, 22, 0.05, Math.PI / 2 - 0.15); };
const goldbar = k => k.box(1.3, 0.42, 0.62, GOLD, 0, 0, -0.36, 0, 0.1).box(1.3, 0.42, 0.62, GOLD, 0, 0, 0.36, 0, 0.1).box(1.3, 0.42, 0.62, '#ffdc5e', 0, 0.43, 0, 0, 0.1);
const gem = k => { const g = (y0, y1, r0, r1, c) => k.cyl(r0, r1, y1 - y0, c, 0, y0, 0, 0, 7, 0.01); g(0.05, 0.85, 0.06, 0.85, '#38d6ff'); g(0.85, 1.2, 0.85, 0.5, '#a8f1ff'); };
const egg = c => k => k.ball(0.55, c, 0, 0.68, 0, 0, 1, 1.28, 1, 3).ball(0.1, '#ffffff', -0.22, 0.98, 0.38, 0, 1, 1.4, 0.6, 1);
const hen = k => { k.ball(1.1, W, 0, 1.6, 0, 0, 1, 0.95, 1.25, 3).ball(0.62, W, 0, 2.75, 0.85, 0, 1, 1.15, 1, 3).cyl(0.2, 0.02, 0.5, '#ff9d2b', 0, 2.72, 1.35, 0, 8, 0.02, Math.PI / 2).ball(0.2, '#ff3f55', 0, 2.32, 1.38, 0, 0.8, 1.4, 0.7, 1); for (const [y, z, r] of [[3.5, 1, 0.22], [3.62, 0.72, 0.27], [3.48, 0.42, 0.22]]) k.ball(r, '#ff3f55', 0, y, z, 0, 0.6, 1.2, 1, 1); for (const s of [-1, 1]) k.ball(0.19, '#fff', s * 0.36, 2.95, 1.28, 0).ball(0.1, DARK, s * 0.4, 2.95, 1.44, 0, 1, 1, 1, 1).ball(0.62, '#ffe9d2', s * 1, 1.7, -0.1, 0, 0.35, 0.8, 1.15).cyl(0.09, 0.09, 0.8, '#ff9d2b', s * 0.42, 0, 0, 0, 7, 0.02).box(0.5, 0.1, 0.6, '#ff9d2b', s * 0.42, 0, 0.18, 0, 0.04); for (const a of [-0.5, 0, 0.5]) k.ball(0.42, '#ffe9d2', a * 0.9, 2.35, -1.35, 0, 0.45, 1.5, 0.6); };

// 搞笑物件：玩具化的动物和道具，被吞时有反应（见 gags.js）
const goggles = (k, y, z, w) => { k.cyl(w * 1.02, w * 1.02, 0.12, '#ff4f7b', 0, y - 0.06, z - w * 0.55, 0, 14, 0.03); for (const s of [-1, 1]) k.cyl(0.24, 0.24, 0.16, '#ff4f7b', s * 0.24, y, z + w * 0.3, 0, 14, 0.03, Math.PI / 2).cyl(0.18, 0.18, 0.2, '#8ff0ff', s * 0.24, y, z + w * 0.32, GLASS, 14, 0.03, Math.PI / 2); };
const swim = (k, y, r) => { for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5; k.ball(0.34, i % 2 ? '#ffffff' : '#ff5f7e', Math.cos(a) * r, y, Math.sin(a) * r, 0, 1.15, 0.9, 1.15, 1); } };
const goose = wet => k => { k.ball(0.8, W, 0, 1.05, -0.1, 0, 0.9, 0.85, 1.25, 3).cyl(0.26, 0.2, 1.35, W, 0, 1.3, 0.62, 0, 12, 0.08).ball(0.36, W, 0, 2.75, 0.7, 0, 1, 1, 1.1).ball(0.34, W, 0, 1.55, -1, 0, 0.7, 0.7, 1.1).cyl(0.17, 0.09, 0.5, '#ff8a2b', 0, 2.66, 1, 0, 8, 0.03, Math.PI / 2).ball(0.12, '#ff8a2b', 0, 2.9, 0.98, 0, 1, 1, 1, 1); for (const s of [-1, 1]) { k.ball(0.5, '#e9eefc', s * 0.68, 1.15, -0.2, 0, 0.32, 0.65, 1.2).cyl(0.08, 0.08, 0.4, '#ff8a2b', s * 0.3, 0, 0, 0, 7, 0.02).box(0.42, 0.09, 0.55, '#ff8a2b', s * 0.3, 0, 0.16, 0, 0.04); if (!wet) k.ball(0.075, DARK, s * 0.24, 2.86, 0.96, 0, 1, 1.2, 0.8, 1).box(0.24, 0.06, 0.08, DARK, s * 0.22, 2.98, 0.98, 0, 0.02, 0, 0, s * 0.45); } if (wet) { goggles(k, 2.84, 0.8, 0.36); swim(k, 0.95, 0.98); } };
const capy = wet => k => { const b = '#b87a48', d = '#94592f'; k.box(1.35, 1.15, 1.9, b, 0, 0.4, -0.15, 0, 0.5).box(0.95, 0.9, 1, b, 0, 1.25, 0.75, 0, 0.36).box(0.72, 0.5, 0.45, d, 0, 1.28, 1.2, 0, 0.2).ball(0.06, DARK, -0.13, 1.62, 1.43, 0, 1, 1, 1, 1).ball(0.06, DARK, 0.13, 1.62, 1.43, 0, 1, 1, 1, 1); for (const s of [-1, 1]) { k.ball(0.17, d, s * 0.4, 2.15, 0.45, 0, 0.9, 1, 0.6, 1); for (const z of [-0.75, 0.4]) k.cyl(0.18, 0.18, 0.5, d, s * 0.42, 0, z, 0, 8, 0.05); if (!wet) k.box(0.05, 0.05, 0.24, DARK, s * 0.48, 1.85, 0.95, 0, 0.02); } k.ball(0.3, '#ff9a2b', 0, 2.42, 0.7).box(0.2, 0.05, 0.12, '#46b85e', 0.08, 2.7, 0.7, 0, 0.02, 0, 0, 0.3); if (wet) { goggles(k, 1.85, 0.95, 0.5); swim(k, 0.75, 1.2); } };
const chook = k => { k.ball(0.55, '#ffd42e', 0, 0.75, 0, 0, 1, 1.25, 0.9, 3).cyl(0.3, 0.22, 0.9, '#ffd42e', 0, 1.2, 0.05, 0, 12, 0.08).ball(0.34, '#ffd42e', 0, 2.2, 0.1).cyl(0.17, 0.2, 0.3, '#ff8a2b', 0, 2.16, 0.36, 0, 10, 0.03, Math.PI / 2).ball(0.13, '#c22a45', 0, 2.16, 0.66, 0, 1, 1, 0.4, 1).ball(0.15, '#ff3f55', 0, 1.88, 0.34, 0, 0.8, 1.4, 0.6, 1); for (const [z, y] of [[0.28, 2.5], [0.08, 2.58], [-0.12, 2.5]]) k.ball(0.14, '#ff3f55', 0, y, z, 0, 0.7, 1.3, 1, 1); for (const s of [-1, 1]) k.ball(0.14, '#fff', s * 0.22, 2.34, 0.32, 0, 1, 1.2, 0.8).ball(0.06, DARK, s * 0.23, 2.35, 0.43, 0, 1, 1, 1, 1).ball(0.3, '#ffbf14', s * 0.52, 0.85, 0, 0, 0.35, 1.2, 0.8, 1).cyl(0.07, 0.07, 0.35, '#ff8a2b', s * 0.2, 0, 0, 0, 7, 0.02).box(0.3, 0.08, 0.42, '#ff8a2b', s * 0.2, 0, 0.12, 0, 0.03); };
const flamer = k => { k.box(1.1, 0.5, 1.1, DARK, 0, 0, 0, 0, 0.16); for (let i = 0; i < 6; i++) k.cyl(0.42, 0.42, 0.68, i % 2 ? '#ffd84a' : W, Math.sin(i * 0.9) * 0.12, 0.45 + i * 0.64, 0, i % 2 ? 0 : TINT, 14, 0.16); k.ball(0.55, W, 0.02, 4.5, 0, TINT, 1, 1.1, 1).box(0.5, 0.2, 0.12, DARK, 0, 4.2, 0.48, 0, 0.09); for (const s of [-1, 1]) { k.ball(0.15, '#fff', s * 0.22, 4.68, 0.44).ball(0.08, DARK, s * 0.22, 4.68, 0.57, 0, 1, 1, 1, 1).cyl(0.17, 0.2, 1.2, W, s * 0.4, 3.4, 0, TINT, 10, 0.07, 0, -s * 1.05); for (let i = -1; i < 2; i++) k.box(0.08, 0.5, 0.05, '#ffd84a', s * 1.5 + i * 0.12, 3.95, 0, 0, 0.02, 0, 0, i * 0.35); } for (let i = -1; i < 2; i++) k.box(0.1, 0.5, 0.06, '#ff5f7e', i * 0.18, 5, 0, 0, 0.02, 0, 0, -i * 0.35); };
const speaker = k => { k.box(1.3, 2.1, 0.95, '#3b3a5c', 0, 0.2, 0, 0, 0.16).cyl(0.48, 0.48, 0.14, '#ff4fa0', 0, 0.82, 0.46, 0, 20, 0.04, Math.PI / 2).cyl(0.34, 0.2, 0.16, '#ffe14d', 0, 0.82, 0.52, 0, 18, 0.03, Math.PI / 2).cyl(0.3, 0.3, 0.14, '#3fe0ff', 0, 1.65, 0.46, 0, 18, 0.04, Math.PI / 2).cyl(0.18, 0.1, 0.16, '#ffffff', 0, 1.65, 0.52, 0, 14, 0.03, Math.PI / 2).box(0.9, 0.12, 0.12, '#ffd84a', 0, 2.75, -0.2, 0, 0.05).ball(0.22, '#ff5fd0', 0, 2.42, 0.1, GLOW, 1, 0.8, 1, 1); for (const s of [-1, 1]) k.box(0.1, 0.6, 0.1, '#ffd84a', s * 0.42, 2.2, -0.2, 0, 0.04).cyl(0.2, 0.2, 0.14, '#1f1d3a', s * 0.55, 0.2, -0.3, 0, 12, 0.04, 0, Math.PI / 2); };
const mini = k => { k.ball(0.5, '#ffd93b', 0, 0.62, 0, 0, 1, 0.92, 1, 3).box(0.42, 0.08, 0.1, DARK, 0, 0.42, 0.44, 0, 0.03).cyl(0.36, 0.3, 0.16, '#ff4f7b', 0, 0.98, 0, 0, 14, 0.04).ball(0.1, '#fff', 0, 1.2, 0, 0, 1, 1, 1, 1); for (const s of [-1, 1]) k.ball(0.14, '#fff', s * 0.19, 0.76, 0.38).ball(0.07, DARK, s * 0.19, 0.76, 0.5, 0, 1, 1, 1, 1).ball(0.16, '#ff8a2b', s * 0.24, 0.1, 0.08, 0, 1, 0.6, 1.4, 1); };
const G = ['#5cc765', '#46b85e', '#7bcf5a', '#3dab68'];
const WALL = ['#ff9584', '#ffcb66', '#86d8cc', '#b3a5f5', '#ffb5cb', '#8fcaff', '#fff0d9', '#ffac6b'];
const CARS = ['#ff5f5f', '#4a9bff', '#3fc7a0', '#ff9ac0', '#f7f4ff', '#8b78f0', '#ff9447'];
// r 占地半径（吞噬门槛）、h 高度、pts 得分
export const TYPES = {
  cone: { f: cone, r: 0.4, h: 1, pts: 1 }, hydrant: { f: hydrant, r: 0.4, h: 1.2, pts: 1 }, bin: { f: bin, r: 0.45, h: 1.3, pts: 1 },
  mailbox: { f: mailbox, r: 0.45, h: 1.4, pts: 1 }, flower: { f: flower, r: 0.55, h: 0.8, pts: 1, tints: ['#ff7ba5', '#fff', '#ffb938', '#b58cff'] },
  // 人物永远不可吞（pts 0），黑洞靠近时撑伞跳开
  person: { f: person, r: 0.45, h: 1.8, pts: 0, tints: CARS }, person2: { f: person2, r: 0.45, h: 1.8, pts: 0, tints: CARS },
  brolly: { f: brolly, r: 1, h: 2.8, pts: 0, tints: ['#ff5f7e', '#ffc52e', '#3fc7a0', '#4a9bff'] },
  bush: { f: bush, r: 0.9, h: 1.3, pts: 2 }, bench: { f: bench, r: 1, h: 1.3, pts: 3 }, lamp: { f: lamp, r: 0.8, h: 4.8, pts: 3 }, signal: { f: signal, r: 0.75, h: 4.8, pts: 3 },
  lounger: { f: lounger, r: 1, h: 1.2, pts: 3, tints: WALL }, parasol: { f: parasol, r: 1.5, h: 2.9, pts: 5, tints: WALL }, cart: { f: cart, r: 1.4, h: 3.6, pts: 6, tints: WALL },
  tree: { f: tree, r: 1.4, h: 4.4, pts: 6, tints: G }, pine: { f: pine, r: 1.35, h: 4.3, pts: 6 }, blossom: { f: blossom, r: 1.4, h: 4, pts: 6 }, palm: { f: palm, r: 1.5, h: 5, pts: 6 },
  sedan: { f: sedan, r: 2, h: 1.8, pts: 12, tints: CARS }, taxi: { f: taxi, r: 2, h: 2, pts: 12 }, van: { f: van, r: 2.3, h: 2.4, pts: 16, tints: CARS }, icevan: { f: icevan, r: 2.3, h: 4.5, pts: 20, tints: ['#8fdcf0', '#ffb5cb'] }, bus: { f: bus, r: 3.4, h: 2.9, pts: 30, tints: ['#ff6b5a', '#4a9bff', '#3fc7a0'] },
  fountain: { f: fountain, r: 3.6, h: 4.4, pts: 40 }, houseA: { f: houseA, r: 4.2, h: 7.5, pts: 60, tints: WALL }, houseB: { f: houseB, r: 4.2, h: 10, pts: 65, tints: WALL },
  shopBurger: { f: shopBurger, r: 4.8, h: 9, pts: 80, tints: ['#ff9584', '#ffcb66'] }, shopDonut: { f: shopDonut, r: 4.8, h: 10, pts: 80, tints: ['#ffb5cb', '#8fcaff'] }, shopCafe: { f: shopCafe, r: 4.8, h: 9, pts: 80, tints: ['#86d8cc', '#ffac6b'] },
  clock: { f: clock, r: 4, h: 26, pts: 120 }, aptA: { f: aptA, r: 6.4, h: 21, pts: 160, tints: WALL }, aptB: { f: aptB, r: 6.2, h: 17.5, pts: 150, tints: WALL },
  ferris: { f: ferris, r: 6.8, h: 22, pts: 260 }, wheel: { f: wheel, r: 9, h: 10, pts: 0 }, cabin: { f: cabin, r: 1, h: 2, pts: 0, tints: WALL },
  towerA: { f: towerA, r: 7.6, h: 43, pts: 300, tints: ['#ff9584', '#8fcaff', '#ffcb66', '#fff0d9'] }, towerB: { f: towerB, r: 7.4, h: 39, pts: 280, tints: ['#fff', '#ffb5cb', '#86d8cc'] }, towerC: { f: towerC, r: 7.6, h: 28, pts: 260, tints: ['#b3a5f5', '#86d8cc', '#ffac6b', '#ffb5cb'] },
  strawberry: { f: strawberry, r: 0.62, h: 1.4, pts: 3 }, banana: { f: banana, r: 0.95, h: 1.3, pts: 4 }, pineapple: { f: pineapple, r: 0.9, h: 2.7, pts: 6 }, ball: { f: ball, r: 0.78, h: 1.5, pts: 5 }, robot: { f: robot, r: 1.1, h: 3.1, pts: 9 }, macaron: { f: macaron, r: 0.68, h: 0.8, pts: 6, tints: ['#ff9ac0', '#a9e8b0', '#c5b1ff', '#ffd98a'] }, lolly: { f: lolly, r: 0.78, h: 2.8, pts: 8, tints: ['#ff5f8f', '#4a9bff', '#ff9447'] }, cake: { f: cake, r: 1.3, h: 2.4, pts: 13 },
  tissue: { f: tissue, r: 0.8, h: 1.1, pts: 7 }, slipper: { f: slipper, r: 0.95, h: 0.9, pts: 9, tints: ['#ff7ba5', '#8fcaff', '#c5b1ff'] }, toilet: { f: wc('#ffffff', '#ffb5cb', '#5fd0f0'), r: 1.25, h: 2.3, pts: 15, gag: 'flush' }, goldbar: { f: goldbar, r: 0.85, h: 0.9, pts: 12 }, gem: { f: gem, r: 0.8, h: 1.3, pts: 14 }, goldtoilet: { f: wc('#ffc21f', '#ffe27a', '#8ff0ff'), r: 1.25, h: 2.3, pts: 26 }, egg: { f: egg('#fff6e6'), r: 0.6, h: 1.4, pts: 4 }, goldegg: { f: egg('#ffc21f'), r: 0.6, h: 1.4, pts: 18 }, hen: { f: hen, r: 1.4, h: 4, pts: 0 },
  // gag 被吞时的反应；idle 待机摇摆 [频率, 摆幅, 弹跳]；pops 从洞里弹出来的模型
  chook: { f: chook, r: 0.65, h: 2.6, pts: 5, gag: 'shriek', idle: [5, 0.07, 0.03] }, flamer: { f: flamer, r: 0.9, h: 5.4, pts: 8, gag: 'flap', idle: [3.4, 0.24, 0.05], tints: ['#ff5f7e', '#4a9bff', '#3fc7a0', '#ff9447'] }, speaker: { f: speaker, r: 1, h: 2.8, pts: 9, gag: 'song', idle: [7, 0.03, 0.07] },
  goose: { f: goose(false), r: 1, h: 3, pts: 7, gag: 'honk', idle: [4, 0.09, 0.02], pops: 'gooseW' }, capy: { f: capy(false), r: 1.15, h: 2.7, pts: 8, gag: 'chill', idle: [1.2, 0.02, 0.025], pops: 'capyW' }, gooseW: { f: goose(true), r: 1, h: 3, pts: 0 }, capyW: { f: capy(true), r: 1.15, h: 2.7, pts: 0 }, mini: { f: mini, r: 0.5, h: 1.3, pts: 0 },
  candy: { f: candy, r: 0.4, h: 0.9, pts: 1 }, crate: { f: crate, r: 0.8, h: 1.6, pts: 3 }, melon: { f: melon, r: 0.95, h: 1.6, pts: 4 }, bike: { f: bike, r: 0.8, h: 1.4, pts: 4, tints: CARS }, booth: { f: booth, r: 0.95, h: 3.3, pts: 6 }, gumball: { f: gumball, r: 0.65, h: 2.3, pts: 5 },
  teddy: { f: teddy, r: 2.2, h: 5.6, pts: 24, tints: ['#c98a52', '#ffb5cb', '#b3a5f5', '#8fcaff'] }, rocket: { f: rocket, r: 2.2, h: 10.5, pts: 26, tints: ['#ff5f5f', '#4a9bff', '#ffc52e'] }, dino: { f: dino, r: 2.8, h: 7.2, pts: 34, tints: ['#5cc765', '#3fc7a0', '#b58cff', '#ff9447'] }, castle: { f: castle, r: 5, h: 6.5, pts: 85, tints: ['#ff7ba5', '#8fcaff', '#b3a5f5'] },
  burger: { f: burger, r: 1, h: 1.6, pts: 0 }, icecone: { f: icecone, r: 0.8, h: 3, pts: 0 },
  duck: { f: duck, r: 0.8, h: 1.7, pts: 0 }, tyre: { f: tyre, r: 0.8, h: 1.6, pts: 0 }, pot: { f: pot, r: 0.6, h: 1.8, pts: 0 }, donut: { f: donut, r: 1, h: 0.8, pts: 0 }, mic: { f: mic, r: 0.4, h: 1, pts: 0 }, lid: { f: lid, r: 0.5, h: 0.4, pts: 0 }, base: { f: base, r: 1, h: 0.1, pts: 0 },
  boat: { f: boat, r: 3, h: 8, pts: 0, tints: WALL }, cloud: { f: cloud, r: 8, h: 4, pts: 0 }, balloon: { f: balloon, r: 5, h: 17, pts: 0, tints: ['#ff6b5a', '#ffc52e', '#4a9bff'] },
};
for (const T of Object.values(TYPES)) if (T.pts > 59) T.pts = Math.round(T.pts * 0.65); // 压住后期膨胀
export function buildModel(name) { const k = new Kit(); TYPES[name].f(k); return k.build(); }
