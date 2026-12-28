// 城市：地表、摆件布局、实例化渲染、车流行人、坠落与重生
import { TUNE } from './gifts.js';
import { THEMES } from './loot.js';
import * as THREE from 'three';
import { Kit, TYPES, buildModel, GRASS, SAND, TILE, WATER, WHEEL_Y, CABINS } from './models.js';
import { toyMaterial, seaMaterial, U } from './toon.js';

export const N = 6, BLOCK = 36, ROAD = 10, PITCH = BLOCK + ROAD, HALF = (N * PITCH + ROAD) / 2, BEACH = 22, EDGE = HALF + BEACH;
const bc = i => -HALF + ROAD + BLOCK / 2 + i * PITCH;   // 街区中心
const rc = k => -HALF + ROAD / 2 + k * PITCH;           // 道路中心
export const ARENA = { x: bc(1), z: bc(4), R: 14 };       // 准备阶段的擂台：左下公园
export const GONE = 2, IDLE = 0, FALL = 1, POP = 3, HELD = 4; // HELD：被某个技能预留，其他黑洞不可争抢

const GAGS = ['chook', 'goose', 'flamer', 'speaker', 'capy', 'toilet', 'chook', 'goose', 'capy'];

export function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// 分区：D 市中心 A 公寓 S 商业街 H 住宅 P 公园 F 摩天轮 C 钟楼广场
const PLAN = ['HSHAHH', 'HASDPH', 'PDDCAS', 'SADDDA', 'HPDAFH', 'HHASHH'];

function rr(w, d, r) { const s = new THREE.Shape(), x = -w / 2, y = -d / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + d - r); s.absarc(x + w - r, y + d - r, r, 0, Math.PI / 2); s.lineTo(x + r, y + d); s.absarc(x + r, y + d - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); return s; }

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _ax = new THREE.Vector3(), _c = new THREE.Color(), _sp = new THREE.Sphere();

export class City {
  constructor(scene, seed = 7) { this.parties = [];
    this.scene = scene; this.rand = rng(seed); this.items = []; this.loot = []; this.cars = []; this.peds = []; this.byType = {}; this.t = 0;
    this.buildGround(); this.layout(); this.traffic(); this.extra(); this.funny(); this.stock(); this.decor(); this.instantiate();
  }
  add(type, x, z, rot = 0, o = {}) {
    const T = TYPES[type];
    const it = { type, T, x, y: o.y ?? 0.13, z, rot, s: o.s ?? 1, r: T.r * (o.s ?? 1), h: T.h, pts: T.pts, state: IDLE, t: 0, sx: 1, sy: 1, tiltX: 0, tiltZ: 0, wob: 0, spin: 0, dirty: true, m: new Float32Array(16), hx: x, hz: z, hrot: rot, solid: o.solid ?? T.pts > 0, parent: o.parent, tint: null };
    _c.set(o.tint ?? (T.tints ? T.tints[this.rand() * T.tints.length | 0] : '#ffffff')); it.tint = [_c.r, _c.g, _c.b];
    this.items.push(it); (this.byType[type] ||= []).push(it); return it;
  }

  buildGround() {
    const k = new Kit(); k.ry = 0;
    const slab = (w, d, r, top, h, color, kind, x = 0, z = 0) => { const g = new THREE.ExtrudeGeometry(rr(w, d, r), { depth: h, bevelEnabled: false, curveSegments: 8 }); g.rotateX(-Math.PI / 2); k.add(g, color, x, top - h, z, kind); };
    slab(EDGE * 2, EDGE * 2, 46, -0.06, 2.4, '#ffe2a6', SAND);
    slab(HALF * 2 + 5, HALF * 2 + 5, 14, -0.02, 0.6, '#f4e6d8', TILE);
    slab(HALF * 2, HALF * 2, 12, 0, 0.6, '#7a7fa8', 0);
    const mark = (w, d, x, z, c = '#fdf6ff') => k.add(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), c, x, 0.02, z);
    for (let a = 0; a <= N; a++) {
      for (let b = 0; b < N; b++) {
        for (let i = 0; i < 6; i++) { const o = bc(b) - 12.5 + i * 5; mark(0.28, 2.6, rc(a), o, '#ffd86b'); mark(2.6, 0.28, o, rc(a), '#ffd86b'); }
        for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const u = -3.9 + i * 1.3, v = bc(b) + s * 16.4; mark(0.7, 2.3, rc(a) + u, v); mark(2.3, 0.7, v, rc(a) + u); }
      }
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const z = PLAN[j][i], x = bc(i), y = bc(j);
      slab(BLOCK, BLOCK, 3.4, 0.12, 0.5, '#fff1e2', TILE, x, y);
      const green = 'HPF'.includes(z);
      slab(BLOCK - 6.4, BLOCK - 6.4, 2.2, 0.17, 0.3, '#ffffff', 0, x, y);
      slab(BLOCK - 7, BLOCK - 7, 2, 0.19, 0.3, green ? '#86cf78' : z === 'C' ? '#ffd9bd' : z === 'S' ? '#ffe3cf' : '#e6defa', green ? GRASS : TILE, x, y);
      if (z === 'P') {
        const disc = (r, c, kd, dx, dz, t, sx = 1) => { const g = new THREE.CylinderGeometry(r, r, 0.1, 40); g.scale(sx, 1, 1); k.add(g, c, x + dx, t - 0.05, y + dz, kd); };
        slab(BLOCK - 7, 3, 0.4, 0.21, 0.1, '#ffe8c9', TILE, x, y); slab(3, BLOCK - 7, 0.4, 0.21, 0.1, '#ffe8c9', TILE, x, y); disc(6.4, '#ffe8c9', TILE, 0, 0, 0.22);
        disc(4.7, '#fff6e6', 0, 8.4, 8.2, 0.215, 1.15); disc(4.2, '#43c6e8', WATER, 8.4, 8.2, 0.235, 1.15);
      }
      if (z === 'H') slab(3, BLOCK - 7, 0.4, 0.21, 0.1, '#ffe8c9', TILE, x, y);
    }
    const g = k.build(); this.ground = new THREE.Mesh(g, toyMaterial({ ground: true })); this.ground.receiveShadow = true; this.ground.frustumCulled = false;
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2), seaMaterial(EDGE, 46)); sea.position.y = -1.3;
    this.scene.add(this.ground, sea);
  }

  layout() {
    const R = this.rand, pick = a => a[R() * a.length | 0], PI = Math.PI;
    const TREES = ['tree', 'tree', 'pine', 'blossom'];
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const z = PLAN[j][i], cx = bc(i), cz = bc(j), A = (t, x, y, r, o) => this.add(t, cx + x, cz + y, r, o);
      const small = () => 0.85 + R() * 0.35;
      if (z === 'H') {
        for (const s of [-1, 1]) for (const x of [-9.2, 9.2]) for (const q of [0, 1]) {
          // 每个街区四户，院子里塞满小东西
          if (q) { A(pick(TREES), x + (R() - 0.5) * 3 + 6 * Math.sign(R() - 0.5) * 0.75, s * 1.8, R() * 6, { s: small() }); continue; }
          A(pick(['houseA', 'houseB']), x, s * 7.6, s > 0 ? 0 : PI);
          for (const u of [-4.6, 4.6]) A(pick(['bush', 'flower', 'flower']), x + u * 0.98, s * 12.8, R() * 6, { s: small() }); A('mailbox', x + 2, s * 13.4, s > 0 ? 0 : PI);
        }
        A('bench', 2.6, 0, PI / 2); A(pick(TREES), -3.4, 0, 0, { s: 1.1 });
      } else if (z === 'S') {
        for (const s of [-1, 1]) for (const x of [-9.4, 9.4]) {
          A(pick(['shopBurger', 'shopDonut', 'shopCafe']), x, s * 7.8, s > 0 ? 0 : PI);
          A('parasol', x - 3.6, s * 13.2, R()); A(pick(['parasol', 'cart']), x + 0.6, s * 13.2, s > 0 ? 0 : PI);
        }
        for (const x of [-6, 0, 6]) A(pick(TREES), x, 0, R() * 6, { s: small() }); A('cart', 0, 9, PI / 2); A('bin', 1.8, 12); A('bin', -1.8, -12); A('bench', -11, 0); A('bench', 11, 0);
      } else if (z === 'A') {
        const o = R() < 0.5 ? 1 : -1;
        A('aptA', -7.6, 7.6, 0); A('aptB', 7.6, -7.6, PI); A('aptB', -7.6, -7.6, PI); A(o > 0 ? 'aptA' : 'clock', 7.6, 7.6, 0);
        for (const [x, y] of [[0, 13], [0, -13], [13.6, 0], [-13.6, 0], [0, 0]]) A(pick(TREES), x, y, R() * 6, { s: small() }); for (let q = 0; q < 5; q++) A(pick(['bush', 'flower', 'bin']), -12 + q * 6, 0.9 * (q % 2 ? 1 : -1), R() * 6);
      } else if (z === 'D') {
        const t = [pick(['towerA', 'towerB']), 'towerC']; if (R() < 0.5) t.reverse();
        A(t[0], -7.4, -7, PI); A(t[1], 7.4, 7.2, 0); A('fountain', -8, 8.4, 0); A('shopCafe', 8.8, -9.4, PI);
        for (const [x, y] of [[-13, 3.4], [-3, 3.4], [-13, 13], [-3, 13]]) A('blossom', x, y, R() * 6, { s: 0.9 }); for (const [x, y] of [[-8, 13.2], [-13, 8.4]]) A('bench', x, y, y > 10 ? 0 : PI / 2 * 3); A('cart', 1.2, -3.4, 0.6);
      } else if (z === 'C') {
        A('clock', 0, 0, 0); for (let q = 0; q < 8; q++) { const a = q * PI / 4; A('blossom', Math.cos(a) * 7.8, Math.sin(a) * 7.8, a, { s: 1 }); A('bench', Math.cos(a + 0.39) * 9.4, Math.sin(a + 0.39) * 9.4, PI / 2 - a - 0.39); A('parasol', Math.cos(a + 0.39) * 12.6, Math.sin(a + 0.39) * 12.6, 0); }
        for (const [x, y] of [[-12.6, -12.6], [12.6, 12.6], [12.6, -12.6], [-12.6, 12.6]]) A('cart', x, y, x > 0 ? -0.8 : 0.8);
      } else if (z === 'P') {
        A('fountain', 0, 0, 0); for (let q = 0; q < 26; q++) { let x, y; do { x = (R() - 0.5) * 26; y = (R() - 0.5) * 26; } while (Math.abs(x) < 3 || Math.abs(y) < 3 || Math.hypot(x, y) < 8 || Math.hypot(x - 8.4, y - 8.2) < 7); A(q < 15 ? pick(TREES) : pick(['bush', 'flower', 'flower']), x, y, R() * 6, { s: small() }); }
        for (let q = 0; q < 4; q++) { const a = q * PI / 2 + PI / 4; A('bench', Math.cos(a) * 5.4, Math.sin(a) * 5.4, -a + PI / 2 + PI); } A('cart', -4, 11, 0.3); A('parasol', 11, -4.5, 0);
      } else if (z === 'F') {
        const f = A('ferris', 0, -4, 0), w = A('wheel', 0, -4, 0, { y: WHEEL_Y + 0.13, solid: false, parent: f }); this.wheel = w; this.cabins = [];
        for (let q = 0; q < CABINS; q++) this.cabins.push(A('cabin', 0, -4, 0, { solid: false, parent: f, tint: ['#ff6b5a', '#ffc52e', '#3fc7a0', '#4a9bff', '#b58cff'][q % 5] }));
        f.linked = [w, ...this.cabins]; for (const x of [-11, -5.5, 0, 5.5, 11]) A('cart', x, 8, 0); for (const x of [-9, -3, 3, 9]) A('parasol', x, 12.4, 0); for (const [x, y] of [[-12, -11], [12, -11], [-12, -3], [12, -3], [12, 3]]) A(pick(TREES), x, y, 0);
      }
      // 人行道
      const E = 16.4;
      for (const s of [-1, 1]) for (const u of [-10, 0, 10]) { A('lamp', u, s * E, s > 0 ? -PI / 2 : PI / 2); A('lamp', s * E, u, s > 0 ? 0 : PI); }
      for (const [x, y, r] of [[-1, 1, PI], [1, -1, 0]]) A('signal', x * 15.4, y * 15.4, r);
      for (let q = 0; q < 7; q++) { const s = R() < 0.5 ? -1 : 1, u = (R() - 0.5) * 26, a = R() < 0.5; A(pick(['hydrant', 'bin', 'mailbox', 'flower', 'cone', 'flower']), a ? u : s * E, a ? s * E : u, a ? (s > 0 ? 0 : PI) : s * PI / 2); }
      for (let q = 0; q < 9; q++) { const s = R() < 0.5 ? -1 : 1, u = (R() - 0.5) * 30, a = R() < 0.5; const p = A(pick(['person', 'person2']), a ? u : s * 15.6, a ? s * 15.6 : u); Object.assign(p, { cx, cz, dir: R() < 0.5 ? 1 : -1, corner: R() * 4 | 0, sp: 1.3 + R() * 0.9, ph: R() * 9 }); this.addPed(p); }
    }
    // 路面施工锥桶
    for (let q = 0; q < 14; q++) { const x = rc(1 + (R() * 5 | 0)) + (R() - 0.5) * 2, z = bc(R() * N | 0); for (let i = 0; i < 4; i++) this.add('cone', x + (i % 2) * 1.3, z + i * 1.2, 0, { y: 0 }); }
    // 沙滩
    for (let q = 0; q < 210; q++) {
      const s = R() < 0.5 ? -1 : 1, u = (R() - 0.5) * 2 * (HALF + 2), d = HALF + 5 + R() * 11; const [x, z] = R() < 0.5 ? [u, s * d] : [s * d, u];
      const t = pick(['palm', 'palm', 'parasol', 'lounger', 'lounger', 'bush', 'person2']);
      if (this.items.some(o => Math.abs(o.x - x) < o.r + 1.6 && Math.abs(o.z - z) < o.r + 1.6)) continue;
      const b = this.add(t, x, z, t === 'lounger' ? (Math.abs(x) > Math.abs(z) ? (x > 0 ? PI / 2 : -PI / 2) : (z > 0 ? 0 : PI)) : R() * 6, { y: -0.06, s: 0.9 + R() * 0.3 }); if (t === 'person2') { Object.assign(b, { stay: 1, sp: 1.5, ph: R() * 9 }); this.addPed(b); }
    }
  }

  // 加料：马路上成排的糖豆，街区空档里塞满新玩意
  extra() {
    const R = this.rand, C = ['#ff5f8f', '#ffc52e', '#3fc7a0', '#4a9bff', '#b58cff', '#ff9447'], grid = new Map(), key = (x, z) => (Math.floor(x / 8) + 50) * 200 + Math.floor(z / 8) + 50; for (const o of this.items) { const k = key(o.x, o.z); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(o); }
    const free = (x, z, r) => { const n = Math.ceil((r + 9) / 8); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (const o of grid.get(key(x + i * 8, z + j * 8)) || []) if (!o.person && o.v === undefined && Math.hypot(o.x - x, o.z - z) < o.r * 1.12 + r) return false; return true; };
    const put = (t, x, z, rot, o) => { const it = this.add(t, x, z, rot, o), k = key(x, z); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(it); return it; };
    for (let a = 0; a <= N; a++) for (let b = 0; b < N; b++) for (const v of [0, 1]) { const tint = C[(a * 2 + b * 3 + v) % 6]; for (let i = 0; i < 9; i++) { const u = bc(b) - 14 + i * 3.5, w = rc(a); put('candy', v ? u : w, v ? w : u, 0, { y: 0.35, tint }); } }
    const small = ['crate', 'melon', 'bike', 'booth', 'gumball', 'crate', 'melon'], big = ['teddy', 'dino', 'rocket', 'teddy', 'dino'];
    for (let q = 0, n = 0; q < 900 && n < 8; q++) { const s = n % 2 ? -1 : 1, u = (R() - 0.5) * 2 * (HALF - 20), d = s * (HALF + 11), [x, z] = n % 4 < 2 ? [u, d] : [d, u]; if (free(x, z, 4.4)) { put('castle', x, z, n % 4 < 2 ? (s > 0 ? 0 : Math.PI) : s * Math.PI / 2, { y: -0.06 }); n++; } }
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      for (let q = 0, n = 0; q < 60 && n < 2; q++) { const t = big[R() * big.length | 0], r = TYPES[t].r, L = 13.6 - r * 0.6, x = bc(i) + (R() - 0.5) * 2 * L, z = bc(j) + (R() - 0.5) * 2 * L; if (free(x, z, r + 0.3)) { put(t, x, z, (R() * 4 | 0) * Math.PI / 2); n++; } }
      for (let q = 0, n = 0; q < 90 && n < 13; q++) { const t = small[R() * small.length | 0], r = TYPES[t].r, x = bc(i) + (R() - 0.5) * 32, z = bc(j) + (R() - 0.5) * 32; if (free(x, z, r + 0.15)) { put(t, x, z, R() * 6.28, { s: 0.9 + R() * 0.3 }); n++; } }
    }
  }

  // 搞笑物件：每个街区两件
  funny() { const R = this.rand; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) for (let q = 0, n = 0; q < 90 && n < 2; q++) { const t = GAGS[R() * GAGS.length | 0], r = TYPES[t].r, x = bc(i) + (R() - 0.5) * 32, z = bc(j) + (R() - 0.5) * 32; if (this.items.every(o => o.person || o.v !== undefined || Math.hypot(o.x - x, o.z - z) > o.r * 1.12 + r)) { this.add(t, x, z, R() * 6.28); n++; } } }

  // 空投库存：平时不在场上，由 loot.js 投放
  stock() {
    const put = (t, theme, s) => { const it = this.add(t, 0, 0, this.rand() * 6.28, { s }); it.state = GONE; it.loot = true; it.theme = theme; this.loot.push(it); };
    THEMES.forEach((l, i) => { for (let q = 0; q < TUNE.LOOT.n[i]; q++) put(l[q % l.length], i, 1 + i * 0.12); }); for (let q = 0; q < TUNE.FANS.eggs + 4; q++) put(q % 9 ? 'egg' : 'goldegg', 9, 1); for (let q = 0; q < TUNE.ROOM * TUNE.READY.gags; q++) put(GAGS[q % GAGS.length], 8, 1);
  }

  /* 车流：沿路网右行，路口贝塞尔转弯 */
  traffic() {
    const R = this.rand; const kinds = ['sedan', 'sedan', 'sedan', 'taxi', 'taxi', 'van', 'icevan', 'bus'];
    for (let i = 0; i < 74; i++) {
      const car = this.add(kinds[R() * kinds.length | 0], 0, 0, 0, { y: 0.02 }); const d = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      let a, b, v; do { a = R() * (N + 1) | 0; b = R() * (N + 1) | 0; v = d[R() * 4 | 0]; } while (!this.ok(a + v[0], b + v[1]));
      Object.assign(car, { a, b, dx: v[0], dz: v[1], sp: 7 + R() * 3, v: 0, turn: null, u: R() }); this.seg(car); car.u *= car.len; this.cars.push(car);
    }
  }
  ok(a, b) { return a >= 0 && b >= 0 && a <= N && b <= N; }
  seg(c) { // 从节点 (a,b) 沿 (dx,dz) 的直行段
    const L = 2.3; c.turn = null; c.p0 = [rc(c.a) + c.dx * 5.5 - c.dz * L, rc(c.b) + c.dz * 5.5 + c.dx * L]; c.p1 = [rc(c.a + c.dx) - c.dx * 5.5 - c.dz * L, rc(c.b + c.dz) - c.dz * 5.5 + c.dx * L]; c.len = PITCH - 11; c.u = 0;
  }
  moveCar(c, dt) {
    let gap = 99;
    for (const o of this.cars) if (o !== c && o.state === IDLE) { const x = o.x - c.x, z = o.z - c.z, f = x * c.fx + z * c.fz; if (f > 0 && f < 12 && Math.abs(x * c.fz - z * c.fx) < 1.6 && o.fx * c.fx + o.fz * c.fz > -0.3) gap = Math.min(gap, f - o.r - c.r); }
    const want = gap < 1.2 ? 0 : gap < 5 ? c.sp * 0.4 : c.sp; c.v += (want - c.v) * Math.min(1, dt * 4);
    c.stuck = c.v < 0.3 ? (c.stuck || 0) + dt : 0; if (c.stuck > 5) c.v = 3;
    c.u += c.v * dt;
    if (c.u >= c.len) {
      if (c.turn) { c.dx = c.turn[0]; c.dz = c.turn[1]; this.seg(c); }
      else {
        c.a += c.dx; c.b += c.dz;
        const o = [[c.dx, c.dz], [c.dx, c.dz], [-c.dz, c.dx], [c.dz, -c.dx]].filter(d => this.ok(c.a + d[0], c.b + d[1])); const n = o[Math.random() * o.length | 0];
        const s = c.p1; c.dx0 = c.dx; c.dz0 = c.dz; const L = 2.3; const e = [rc(c.a) + n[0] * 5.5 - n[1] * L, rc(c.b) + n[1] * 5.5 + n[0] * L];
        const st = n[0] === c.dx; c.p0 = s; c.p1 = e; c.pc = st ? [(s[0] + e[0]) / 2, (s[1] + e[1]) / 2] : c.dx ? [e[0], s[1]] : [s[0], e[1]]; c.len = st ? 11 : Math.hypot(s[0] - e[0], s[1] - e[1]) * 1.12; c.u = 0; c.turn = n;
      }
    }
    const t = Math.min(1, c.u / c.len), i = 1 - t; let fx, fz;
    if (c.turn) { const { p0, pc, p1 } = c; c.x = i * i * p0[0] + 2 * i * t * pc[0] + t * t * p1[0]; c.z = i * i * p0[1] + 2 * i * t * pc[1] + t * t * p1[1]; fx = i * (pc[0] - p0[0]) + t * (p1[0] - pc[0]); fz = i * (pc[1] - p0[1]) + t * (p1[1] - pc[1]); const l = Math.hypot(fx, fz) || 1; fx /= l; fz /= l; }
    else { c.x = c.p0[0] + c.dx * c.u; c.z = c.p0[1] + c.dz * c.u; fx = c.dx; fz = c.dz; }
    c.fx = fx; c.fz = fz; c.rot = Math.atan2(fx, fz); c.sy = 1 + Math.sin(this.t * 14 + c.sp * 9) * 0.012; c.dirty = true;
  }
  addPed(p) { p.person = 1; p.brolly = this.add('brolly', p.x, p.z, 0, { solid: false, parent: p }); p.brolly.state = GONE; this.peds.push(p); }
  // 找一个不在洞里、不在楼里、不在海里的落脚点
  safeSpot(p, h, holes) {
    const a0 = Math.atan2(p.z - h.z, p.x - h.x); let best = null, bs = -1e9;
    for (let i = 0; i < 24; i++) {
      const a = a0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.262, d = h.r + 5 + (i % 3) * 2, x = h.x + Math.cos(a) * d, z = h.z + Math.sin(a) * d; let s = -i * 0.25 - (Math.cos(a) * h.vx + Math.sin(a) * h.vz) * 0.4;
      if (Math.abs(x) > EDGE - 5 || Math.abs(z) > EDGE - 5) s -= 1000; for (const o of holes) if (!o.dead && Math.hypot(o.x - x, o.z - z) < o.r + 2) s -= 500;
      for (const o of this.items) if (o.solid && o.h > 6 && o.state !== GONE && Math.abs(o.x - x) < o.r + 0.5 && Math.abs(o.z - z) < o.r + 0.5) { s -= 50; break; }
      if (s > bs) { bs = s; best = [x, z]; }
    }
    return best;
  }
  movePed(p, dt, holes) {
    const u = p.brolly;
    if (!p.leap) for (const h of holes) if (!h.dead && Math.hypot(p.x - h.x, p.z - h.z) < h.r * 1.15 + 0.9) { const [x, z] = this.safeSpot(p, h, holes), d = Math.hypot(x - p.x, z - p.z); p.leap = { x0: p.x, z0: p.z, x, z, t: 0, T: 0.7 + d * 0.035, H: 3 + d * 0.22 }; u.state = IDLE; break; }
    if (p.leap) {
      const l = p.leap; l.t = Math.min(1, l.t + dt / l.T); { let dr = Math.atan2(l.x - l.x0, l.z - l.z0) - p.rot; p.rot += Math.atan2(Math.sin(dr), Math.cos(dr)) * Math.min(1, dt * 12); } p.x = l.x0 + (l.x - l.x0) * l.t; p.z = l.z0 + (l.z - l.z0) * l.t; p.hop = 4 * l.H * l.t * (1 - l.t) + 0.12; p.tiltZ = Math.sin(this.t * 9) * 0.12; p.dirty = true;
      u.x = p.x; u.z = p.z; u.y = p.y; u.hop = p.hop; u.rot = p.rot; u.tiltZ = p.tiltZ; u.sx = u.sy = Math.min(1, l.t * 7, 0.1 + (1 - l.t) * 6); u.dirty = true;
      if (l.t >= 1) { p.leap = null; p.vx = p.vz = 0; p.panic = 0; u.state = GONE; } return;
    }
    const pa = this.parties.length && this.dancer(p.x, p.z); if (pa && holes.every(h => h.dead || Math.hypot(p.x - h.x, p.z - h.z) > h.r + 5)) { const w = Math.sin(pa.ph * Math.PI + p.ph * 0.2); p.hop = Math.abs(w) * (0.5 + pa.heat * 0.9); p.tiltZ = w * 0.25; p.rot += dt * (p.sp > 1.7 ? 5 : -5) * pa.heat; p.dirty = true; return; }
    // 受惊与恢复用两个半径（滞回），速度带惯性，步伐相位累加：避免在边界上来回抽搐
    let ax = 0, az = 0, sp = p.sp, wait = false; const near = p.panic > 0 ? 7.5 : 5;
    for (const h of holes) { if (h.dead) continue; const x = p.x - h.x, z = p.z - h.z, d = Math.hypot(x, z), rr = h.r + near; if (d < rr && d > 0.01) { const k = 1.02 - d / rr; ax += x / d * k; az += z / d * k; } }
    const l = Math.hypot(ax, az);
    if (l > 0.01) { ax /= l; az /= l; sp = 4.4; p.panic = 0.5; }
    else if (p.panic > 0) { p.panic -= dt; ax = p.vx || 0; az = p.vz || 0; const q = Math.hypot(ax, az) || 1; ax /= q; az /= q; sp = 4.4 * Math.max(0, p.panic * 2); }
    else {
      const C = p.stay ? 0 : [[1, 1], [-1, 1], [-1, -1], [1, -1]][p.corner], x = (p.stay ? p.hx : p.cx + C[0] * 15.7) - p.x, z = (p.stay ? p.hz : p.cz + C[1] * 15.7) - p.z, d = Math.hypot(x, z) || 1; ax = x / d; az = z / d;
      if (p.stay) wait = d < (p.rest ? 1.4 : 0.5); else if (d < 0.6) p.corner = (p.corner + p.dir + 4) % 4;
      p.rest = wait; if (!wait) for (const h of holes) if (!h.dead) { const hx = h.x - p.x, hz = h.z - p.z; if (hx * ax + hz * az > 0 && Math.hypot(hx, hz) < h.r + (p.hold ? 9.5 : 8)) { wait = true; break; } } p.hold = wait && !p.rest; // 前面有洞：原地等它走开
    }
    if (wait) sp = 0; const a = 1 - Math.exp(-dt * (p.panic > 0 ? 9 : 6)); p.vx = (p.vx || 0) + (ax * sp - (p.vx || 0)) * a; p.vz = (p.vz || 0) + (az * sp - (p.vz || 0)) * a;
    const v = Math.hypot(p.vx, p.vz); p.x += p.vx * dt; p.z += p.vz * dt; if (v > 0.25) { let dr = Math.atan2(p.vx, p.vz) - p.rot; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); p.rot += dr * Math.min(1, dt * 9); }
    const m = Math.min(1, v / 1.2), r = Math.max(0, Math.min(1, (v - 2.3) / 2)); p.gait = (p.gait ?? p.ph) + dt * (8 + 9 * r) * m; const f = p.gait; p.hop = Math.abs(Math.sin(f)) * (0.12 + 0.28 * r) * m; p.tiltZ = Math.sin(f) * (0.09 + 0.13 * r) * m; p.dirty = true;
  }

  decor() {
    const R = this.rand;
    this.floaters = [];
    for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283 + R() * 0.25, d = EDGE + 32 + R() * 70, q = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))); const b = this.add('boat', Math.cos(a) * d * Math.min(q, 1.25), Math.sin(a) * d * Math.min(q, 1.25), R() * 6, { y: -1.2, solid: false, s: 1 + R() * 0.6 }); b.fl = 1; this.floaters.push(b); }
    for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283 + R() * 0.2, d = EDGE + 95 + R() * 130; const c = this.add('cloud', Math.cos(a) * d * 1.15, Math.sin(a) * d * 1.15, a, { y: 14 + R() * 34, solid: false, s: 1.6 + R() * 2 }); c.fl = 2; c.by = c.y; this.floaters.push(c); }
    [[-205, 30, -120], [120, 40, -215], [215, 26, 90], [-160, 44, 190]].forEach(([x, y, z]) => { const b = this.add('balloon', x, z, 0, { y, solid: false, s: 1.5 }); b.fl = 3; b.by = y; this.floaters.push(b); });
  }

  instantiate() {
    const mat = toyMaterial(); this.meshes = {};
    for (const [name, list] of Object.entries(this.byType)) {
      const g = buildModel(name), n = list.length, t = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('aTint', t); g.computeBoundingSphere();
      const im = new THREE.InstancedMesh(g, mat, n); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false; im.castShadow = name !== 'cloud'; im.receiveShadow = name !== 'cloud'; im.userData.tint = t; im.userData.cy = g.boundingSphere.center.y; im.userData.rad = g.boundingSphere.radius; this.scene.add(im); this.meshes[name] = im;
    }
    // 柔和接触阴影
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'), gr = x.createRadialGradient(32, 32, 4, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.55, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    const bm = new THREE.MeshBasicMaterial({ color: '#3a2f7a', alphaMap: null, map: null, transparent: true, opacity: 0.34, depthWrite: false }); bm.alphaMap = new THREE.CanvasTexture(cv); bm.stencilWrite = true; bm.stencilRef = 1; bm.stencilFunc = THREE.NotEqualStencilFunc;
    // alphaMap 取绿色通道，需要不透明底
    const c2 = document.createElement('canvas'); c2.width = c2.height = 64; const y = c2.getContext('2d'); y.fillStyle = '#000'; y.fillRect(0, 0, 64, 64); y.drawImage(cv, 0, 0); bm.alphaMap = new THREE.CanvasTexture(c2);
    this.blob = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), bm, this.items.length); this.blob.frustumCulled = false; this.blob.renderOrder = 1; this.scene.add(this.blob);
  }

  /* 演出道具：接口与物件一致，但不在 items 里，永不进入排名 */
  prop(type, x, z, o = {}) {
    const T = TYPES[type]; this.geo ||= {}; this.pmat ||= toyMaterial();
    if (!this.geo[type]) { const g = this.geo[type] = buildModel(type), a = g.attributes.aColor, k = g.attributes.aKind; if (T.tints) { _c.set(T.tints[0]); for (let i = 0; i < k.count; i++) if (k.getX(i) === 1) a.setXYZ(i, a.getX(i) * _c.r, a.getY(i) * _c.g, a.getZ(i) * _c.b); } }
    const mesh = new THREE.Mesh(this.geo[type], this.pmat); mesh.castShadow = mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.frustumCulled = false; this.scene.add(mesh);
    const s = o.s ?? 1, it = { prop: true, type, T, mesh, x, z, y: o.y ?? 0.13, rot: o.rot ?? 0, s, r: T.r * s, h: T.h * s, pts: 0, state: HELD, t: 0, sx: 1, sy: 1, tiltX: 0, tiltZ: 0, drop: 0, wob: 0, m: new Float32Array(16), hx: x, hz: z, label: o.label, tint: [1, 0.85, 0.7] }; (this.props ||= []).push(it); return it;
  }
  drop(p) { p.state = GONE; this.scene.remove(p.mesh); }
  // 释放预留：放回原处，不结算
  release(it) { if (it.prop) return this.drop(it); if (it.state !== HELD) return; it.state = IDLE; it.tiltX = it.tiltZ = it.drop = it.ox2 = it.oz2 = 0; it.lift = 0; it.sx = it.sy = 1; if (it.keep) { it.x = it.keep[0]; it.z = it.keep[1]; it.rot = it.keep[2]; } it.dirty = true; }
  hold(it) { if (it.dn) this.still(it); it.keep = [it.x, it.z, it.rot]; it.state = HELD; it.wob = 0; it.dirty = true; }

  // 全城蹦迪：范围内的物件跟着节拍扭
  dancer(x, z) { for (const a of this.parties) if (a.ph && a.range && !a.boomed && Math.hypot(x - a.x, z - a.z) < a.range + 14) return a; return null; }
  still(it) { it.dn = false; it.tiltX = it.tiltZ = it.hop = 0; it.sx = it.sy = 1; it.dirty = true; }
  groove(it, a) { it.dn = true; const s = it.id0 ??= (Math.round(it.hx * 7 + it.hz * 13) & 1) ? 1 : -1, w = Math.sin(a.ph * Math.PI) * s, k = (0.5 + a.heat * 0.7) * Math.min(0.2, 1.5 / Math.max(it.h, 3) + 0.035), b = Math.abs(w); it.tiltZ = w * k; it.tiltX = Math.sin(a.ph * Math.PI / 2) * k * 0.4; it.sy = 0.95 + b * (0.08 + a.heat * 0.05); it.sx = 1.03 - b * 0.05; it.hop = b * b * (0.15 + a.heat * 0.5); it.dirty = true; }

  /* 被黑洞吃掉 */
  eat(it, hole) { if (it.dn) this.still(it); it.x += it.ox2 || 0; it.z += it.oz2 || 0; it.ox2 = it.oz2 = 0; it.state = FALL; it.t = 0; it.vy = 0; it.hole = hole; it.ox = it.x - hole.x; it.oz = it.z - hole.z; it.rad = hole.r; it.quick = !!hole.giant; it.ang = Math.atan2(it.oz, it.ox); it.spin = (Math.random() - 0.5) * 3; it.drop = (it.drop || 0) - (it.lift || 0); it.lift = 0; if (it.linked) for (const l of it.linked) { l.state = GONE; } }
  regrow(it) { it.big = 1; it.ox2 = it.oz2 = it.lift = 0; it.state = POP; it.t = 0; it.x = it.hx; it.z = it.hz; it.rot = it.hrot; it.tiltX = it.tiltZ = 0; it.drop = 0; it.dirty = true; if (this.cars.includes(it)) { if (it.turn) [it.dx, it.dz] = it.turn; this.seg(it); it.u = Math.random() * it.len; it.v = 0; } if (it.linked) for (const l of it.linked) { l.state = POP; l.t = 0; l.dirty = true; } }
  reset() { for (const it of this.items) if (it.loot) it.state = GONE; else if (!it.parent && (it.state !== IDLE || (it.v === undefined && !it.person && !it.ph && (it.x !== it.hx || it.z !== it.hz)))) this.regrow(it); }

  update(dt, holes) {
    this.t += dt; U.uTime.value += dt; this.parties = holes.filter(h => !h.dead && h.party).map(h => h.party);
    for (const c of this.cars) if (c.state === IDLE) this.moveCar(c, dt);
    for (const p of this.peds) if (p.state === IDLE) this.movePed(p, dt, holes);
    const R = 9, sp = this.t * 0.16;
    if (this.wheel.state !== GONE) { this.wheel.tiltZ = sp; this.wheel.dirty = true; this.cabins.forEach((c, i) => { const a = sp + i * Math.PI * 2 / CABINS; c.x = c.hx + Math.cos(a) * R; c.y = WHEEL_Y + Math.sin(a) * R; c.dirty = true; }); }
    for (const f of this.floaters) { f.y = (f.fl === 1 ? -1.2 : f.by) + Math.sin(this.t * (f.fl === 1 ? 1.4 : 0.35) + f.hx) * (f.fl === 1 ? 0.25 : 1.4); if (f.fl === 1) f.tiltZ = Math.sin(this.t * 1.1 + f.hz) * 0.07; f.dirty = true; }
    if (this.props) { for (const p of this.props) if (p.state === FALL) this.fall(p, dt); this.props = this.props.filter(p => { if (p.state === GONE) this.scene.remove(p.mesh); return p.state !== GONE; }); }
    for (const it of this.items) {
      if (it.state === FALL) this.fall(it, dt);
      else if (it.state === IDLE && (it.dn || this.parties.length) && it.solid && !it.linked && !it.parent && !it.person) { const a = this.parties.length ? this.dancer(it.x, it.z) : null; if (a) this.groove(it, a); else if (it.dn) this.still(it); }

      else if (it.state === GONE && !it.parent && !it.loot) {
        it.t -= dt; if (it.t < 0) { if (holes.every(h => Math.hypot(h.x - it.hx, h.z - it.hz) > h.r + it.r + 5)) this.regrow(it); else it.t = 4; }
      } else if (it.state === POP) {
        it.t += dt; const u = Math.min(1, it.t / 0.75), e = 1 - Math.pow(2, -9 * u) * Math.cos(u * 11); it.sy = Math.max(0.01, e); it.sx = Math.max(0.01, 0.55 + 0.45 * u + (e - 1) * -0.35); it.dirty = true; if (u >= 1) { it.sx = it.sy = 1; it.state = IDLE; }
      } else if (it.state === IDLE && it.T.idle && !(it.wob > 0)) { const a = this.t * it.T.idle[0] + it.hx * 1.7, k = it.T.idle[1]; it.tiltZ = Math.sin(a) * k; it.tiltX = Math.cos(a * 0.7) * k * 0.6; it.sy = 1 + Math.sin(a * 2) * it.T.idle[2]; it.dirty = true;
      } else if (it.wob > 0) { it.wob = Math.max(0, it.wob - dt * 2); const a = it.wob * 0.05; it.tiltZ = Math.sin(this.t * 34 + it.hx) * a; it.tiltX = Math.cos(this.t * 29 + it.hz) * a; it.dirty = true; }
    }
  }

  fall(it, dt) {
    it.t += dt; const h = it.hole, big = Math.min(1, it.h / 14);
    it.vy += dt * (34 - big * 14) * (it.t < 0.12 + big * 0.25 + (it.T.gag ? 0.3 : 0) ? (it.T.gag ? 0.1 : 0.25) : 1); it.drop += it.vy * dt; const k = Math.exp(-it.t * 2.6); const lim = Math.max(0, it.rad - it.r * 0.8); const d = Math.min(Math.hypot(it.ox, it.oz), lim + 3 * k) * k;
    it.x = h.x + Math.cos(it.ang) * d; it.z = h.z + Math.sin(it.ang) * d; const tl = Math.min(1.25 - big * 0.65, it.t * (1.9 - big)); it.tiltX = -Math.sin(it.ang) * tl; it.tiltZ = Math.cos(it.ang) * tl; it.rot += it.spin * dt; it.sx = it.sy = (1 - Math.min(0.45, it.t * 0.35)) * (it.big || 1); it.dirty = true;
    if (it.T.gag) { const f = it.t * 42; it.tiltZ += Math.sin(f) * 0.35; it.sy *= it.type === 'chook' ? 1.35 + Math.sin(f) * 0.3 : 1 + Math.sin(f * 0.8) * 0.22; } // 边掉边挣扎
    if (it.drop > it.h + it.rad * 1.9 + 2 || it.t > 3) { it.state = GONE; it.t = it.quick ? TUNE.SUPER.regrow * (0.8 + Math.random() * 0.5) : (it.type === 'candy' ? 8 : it.r < 1.2 ? 12 : 22) + Math.random() * 10; }
  }
  compose(it) {
    _q.setFromEuler(_e.set(it.tiltX, 0, it.tiltZ, 'YXZ')); _q2.setFromAxisAngle(_ax.set(0, 1, 0), it.rot); _q.multiply(_q2);
    _m.compose(_p.set(it.x + (it.ox2 || 0), it.y - (it.drop || 0) + (it.hop || 0) + (it.lift || 0), it.z + (it.oz2 || 0)), _q, _s.set(it.s * it.sx, it.s * it.sy, it.s * it.sx)); _m.toArray(it.m); it.dirty = false;
  }
  // 逐帧剔除并压缩实例数据，只上传可见部分
  sync(frustum) {
    if (this.props) for (const p of this.props) { this.compose(p); p.mesh.matrix.fromArray(p.m); p.mesh.matrixWorldNeedsUpdate = true; }
    let bn = 0; const B = this.blob.instanceMatrix.array;
    for (const name in this.byType) {
      const im = this.meshes[name], M = im.instanceMatrix.array, Tn = im.userData.tint.array, rad = im.userData.rad + 6; let n = 0;
      for (const it of this.byType[name]) {
        if (it.state === GONE) continue;
        _sp.center.set(it.x, it.y + im.userData.cy, it.z); _sp.radius = rad * it.s; if (!frustum.intersectsSphere(_sp)) continue;
        if (it.dirty) this.compose(it); M.set(it.m, n * 16); Tn.set(it.tint, n * 3); if (it.state === HELD || it.state === FALL) Tn[n * 3] += 8; n++;
        if ((it.solid || it.person) && it.state !== FALL && it.state !== HELD) { const s = it.r * 1.42 * it.sx + 0.25, o = bn++ * 16; B.fill(0, o, o + 16); const c = Math.cos(it.rot) * s, q = Math.sin(it.rot) * s, w = it.T === TYPES.bus ? 0.6 : name === 'sedan' || name === 'taxi' || name.endsWith('van') ? 0.72 : 1; B[o] = c * w; B[o + 2] = -q * w; B[o + 5] = 1; B[o + 8] = q; B[o + 10] = c; B[o + 12] = it.x; B[o + 13] = it.y < 0.1 ? 0.04 : 0.24; B[o + 14] = it.z; B[o + 15] = 1; }
      }
      im.count = n; im.visible = n > 0; const a = im.instanceMatrix, t = im.userData.tint; a.clearUpdateRanges(); a.addUpdateRange(0, n * 16); a.needsUpdate = true; t.clearUpdateRanges(); t.addUpdateRange(0, n * 3); t.needsUpdate = true;
    }
    this.blob.count = bn; this.blob.instanceMatrix.clearUpdateRanges(); this.blob.instanceMatrix.addUpdateRange(0, bn * 16); this.blob.instanceMatrix.needsUpdate = true;
  }
}
