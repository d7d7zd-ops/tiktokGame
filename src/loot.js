// 缩圈空投：每次缩圈掉一批新主题的可吞物，一半落在落后玩家身边；吃掉按与榜首的差距补分
import { TUNE } from './gifts.js';
import { IDLE, GONE, HELD, EDGE, HALF } from './city.js';
export const THEMES = [['strawberry', 'banana', 'pineapple', 'strawberry', 'melon'], ['ball', 'robot', 'teddy', 'ball', 'robot'], ['macaron', 'lolly', 'cake', 'macaron', 'lolly'], ['tissue', 'slipper', 'toilet', 'slipper', 'tissue'], ['goldbar', 'gem', 'goldtoilet', 'goldbar', 'gem']];
export class Loot {
  constructor(game) { this.g = game; this.city = game.city; this.fly = []; }
  behind(h) { const L = this.g.leader && !this.g.leader.dead ? this.g.leader.score : 0; return h === this.g.leader || L <= h.score ? 0 : 1 - h.score / L; }
  // 一件空投值多少分：榜首吃打四折，落后的按差距补
  worth(h, it) { if (!it.loot || it.theme === 8) return it.pts; const b = this.behind(h), C0 = TUNE.LOOT, C = C0.close, L = b ? this.g.leader.score - h.score : 0; return it.pts * (C0.lead + b * (1.4 - C0.lead)) + L * b * (it.r < 1 ? C[0] : it.r < 2 ? C[1] : C[2]); }
  clear() { this.fly = []; for (const it of this.city.loot) { if (it.dn) this.city.still(it); it.state = GONE; it.dirty = true; } }
  free(x, z, r) { if (Math.abs(x) > EDGE - 6 || Math.abs(z) > EDGE - 6) return false; for (const o of this.city.items) if (o.solid && o.r > 0.7 && o.state !== GONE && Math.abs(o.x - x) < 14 && Math.hypot(o.x - x, o.z - z) < (o.r + r) * 0.8) return false; return true; }
  // wave 1 缩圈时，一半落在后一半玩家身边；wave 2 补给，全部给后一半玩家
  drop(stage, wave = 1) {
    const Z = this.g.zone, [cx, cz, R] = Z.list[stage].b, pool = this.city.loot.filter(l => l.theme === stage && l.state === GONE), low = this.g.alive().sort((a, b) => a.score - b.score); low.length = Math.ceil(low.length / 2); this.near = new Map(); const Q = TUNE.LOOT, all = Math.min(pool.length, Q.base + Q.per * this.g.alive().length); pool.sort(() => Math.random() - 0.5); pool.length = Math.min(pool.length, Math.round(all * (wave === 1 ? Q.first : 1 - Q.first)));
    pool.forEach((it, i) => {
      for (let q = 0; q < 40; q++) {
        const a = Math.random() * 6.283, o = (i % 2 || wave === 2) && q < 25 && low.length ? low[(wave === 2 ? i : i >> 1) % low.length] : null; let x, z;
        if (o) { const d = o.tr * 1.2 + 3 + Math.random() * (8 + q * 0.5); x = o.x + Math.cos(a) * d; z = o.z + Math.sin(a) * d; const l = Math.hypot(x - cx, z - cz); if (l > R * 0.93) { const k = R * (0.72 + Math.random() * 0.2) / l; x = cx + (x - cx) * k; z = cz + (z - cz) * k; } }
        else { const d = Math.sqrt(Math.random()) * R * 0.92; x = cx + Math.cos(a) * d; z = cz + Math.sin(a) * d; }
        if (this.free(x, z, it.r)) { if (o) (this.near ||= new Map()).set(o, (this.near.get(o) || 0) + 1); this.toss(it, x, z, 0.5 + Math.random() * 2.6, 52); break; }
      }
    });
  }
  // 开局与进场：身边落几件搞笑物件
  welcome(h, n, wait) { const pool = this.city.loot.filter(l => l.theme === 8 && l.state === GONE && !this.fly.some(f => f.it === l)).sort(() => Math.random() - 0.5); for (const it of pool.slice(0, n)) for (let q = 0; q < 24; q++) { const a = Math.random() * 6.283, d = h.tr + 2.5 + Math.random() * (5 + q * 0.5), x = h.x + Math.cos(a) * d, z = h.z + Math.sin(a) * d; if (this.free(x, z, it.r)) { this.toss(it, x, z, wait + Math.random() * 0.6, 30); break; } } }
  // 镜头看哪里：分到空投最多的落后者（真人优先），没有就看圈心
  scene(stage) { const Z = this.g.zone, [cx, cz, R] = Z.list[stage].b, o = [...(this.near || [])].filter(([h]) => !h.dead && Math.hypot(h.x - cx, h.z - cz) < R).sort((a, b) => (b[0].user.demo === false) - (a[0].user.demo === false) || b[1] - a[1])[0]?.[0]; return o ? { x: o.x, z: o.z } : { x: cx, z: cz }; }
  // 从 up 米高处落下，落地弹一下才可以吃
  toss(it, x, z, wait, up) { it.x = it.hx = x; it.z = it.hz = z; it.y = Math.max(Math.abs(x), Math.abs(z)) > HALF ? -0.06 : 0.13; it.state = GONE; it.drop = it.hop = it.ox2 = it.oz2 = 0; it.lift = up; it.wob = 0; it.big = 1; this.fly.push({ it, t: -wait, up }); }
  step(dt) {
    this.fly = this.fly.filter(f => {
      const it = f.it; f.t += dt; if (f.t < 0) return true; const T = f.up > 20 ? 0.85 : 0.4, u = f.t / T; it.state = HELD; it.dirty = true;
      if (u < 1) { it.lift = f.up * (1 - u * u); it.tiltX = (1 - u) * 2.4; it.rot += dt * 5; return true; }
      if (!f.hit) { f.hit = true; it.lift = 0; it.tiltX = 0; if (f.up > 20) for (let i = 0; i < 3; i++) this.g.fx.add({ x: it.x, y: 0.4, z: it.z, vx: (Math.random() - 0.5) * 12, vz: (Math.random() - 0.5) * 12, vy: 4, g: 14, size: 0.2 + it.r * 0.14, life: 0.6, c: it.theme === 4 ? [1, 0.75, 0.1] : [1, 1, 1] }); }
      const q = (f.t - T) / 0.4; if (q >= 1) { it.sx = it.sy = 1; it.state = IDLE; return false; } const w = Math.sin(q * 9.4) * (1 - q) * 0.32; it.sy = 1 - w; it.sx = 1 + w * 0.6; return true;
    });
  }
}
