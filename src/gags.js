// 被吞时有反应的搞笑物件：尖叫鸡、充气人、音箱、马桶；大鹅和水豚会戴着泳镜从洞里弹出来
import { TUNE } from './gifts.js';
const R = (a, b) => a + Math.random() * (b - a);
export class Gags {
  constructor(game, sfx) { this.g = game; this.sfx = sfx; this.list = []; this.wait = []; }
  eaten(h, it) {
    const k = it.T.gag; if (!k) return; const fx = this.g.fx; this.sfx(k, h); this.g.emit('gag', { hole: h, key: k });
    if (k === 'flush') for (let i = 0; i < 26; i++) fx.add({ x: h.x, y: 0.6, z: h.z, vx: R(-6, 6), vz: R(-6, 6), vy: R(10, 20), g: 26, size: R(0.18, 0.4), life: 1.1, c: i % 3 ? [0.25, 0.75, 1] : [1, 1, 1] });
    if (k === 'song') for (let i = 0; i < 10; i++) fx.add({ x: h.x + R(-1, 1) * h.r, y: 1, z: h.z + R(-1, 1) * h.r, vx: R(-3, 3), vz: R(-3, 3), vy: R(5, 11), g: 7, size: R(0.2, 0.34), life: 1.1, c: [[1, 0.2, 0.5], [1, 0.8, 0.15], [0.2, 0.8, 1]][i % 3] });
    if (it.T.pops && this.list.length + this.wait.length < TUNE.GAG.max) this.wait.push({ h, type: it.T.pops, s: it.s, t: 0.75 });
  }
  clear() { for (const o of this.list) this.g.city.drop(o.it); this.list = []; this.wait = []; }
  step(dt) {
    this.wait = this.wait.filter(w => { if ((w.t -= dt) > 0) return true; const h = w.h; if (h.dead || h.gone || h.air) return false;
      const a = Math.random() * 6.283, d = h.r + 3.5 + Math.random() * 3, it = this.g.city.prop(w.type, h.x, h.z, { s: w.s }); this.list.push({ it, t: 0, x0: h.x, z0: h.z, dx: Math.cos(a) * d, dz: Math.sin(a) * d, up: 6 + h.r }); h.chomp = 1; h.sq.x = h.sq.z = 1.15; this.sfx('spit', h); this.g.emit('gagOut', { hole: h, type: w.type }); this.g.fx.burst(h.x, 1, h.z, '#7fdcff', 14, 1 + h.r * 0.12); return false; });
    this.list = this.list.filter(o => { // 弹出 → 落地弹一下 → 大摇大摆走掉
      const it = o.it; o.t += dt; it.dirty = true; const u = Math.min(1, o.t / 0.95), w = o.t - 0.95, ang = Math.atan2(o.dx, o.dz);
      if (u < 1) { it.x = o.x0 + o.dx * u; it.z = o.z0 + o.dz * u; it.lift = Math.sin(u * Math.PI) * o.up; it.rot = ang + u * 12.566; it.tiltX = (1 - u) * 1.2; return true; }
      if (!o.hit) { o.hit = 1; it.lift = 0; it.tiltX = 0; this.sfx('pop', null, 2); } const l = Math.hypot(o.dx, o.dz), v = w > 0.35 ? 4 : 0; it.x += o.dx / l * v * dt; it.z += o.dz / l * v * dt; it.rot = ang; it.tiltZ = Math.sin(w * 13) * 0.2; it.hop = v ? Math.abs(Math.sin(w * 13)) * 0.35 : 0; it.sy = w < 0.35 ? 1 - Math.sin(w * 9) * 0.25 : 1; const e = Math.max(0, 1 - Math.max(0, w - 2.4) / 0.4); it.sx = e || 0.01; it.sy *= e || 0.01;
      if (w > 2.8) { this.g.city.drop(it); return false; } return true;
    });
  }
}
