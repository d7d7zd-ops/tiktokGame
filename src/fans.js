// 点赞与关注的奖励。点赞：给自己的黑洞挠痒痒；全场点赞攒满召唤巨型母鸡。关注：送一只保镖鸭
import { TUNE } from './gifts.js';
import { IDLE, GONE, EDGE } from './city.js';
const F = TUNE.FANS, hyp = Math.hypot;
export class Fans {
  constructor(game, sfx) { this.g = game; this.city = game.city; this.sfx = sfx; this.likes = 0; this.need = F.hen[0]; this.by = new Map(); this.followers = new Map(); this.ducks = []; this.hen = null; }

  /* ---------- 点赞 ---------- */
  like(ev) {
    const n = Math.max(1, Math.min(100, Math.floor(+ev.count || 1))), h = this.g.find(ev.user.id); if (this.g.phase === 'ready') this.g.lobby.likes += n; else this.likes += n; this.g.skills.hasten(ev.user.id, n); const o = this.by.get(ev.user.id) || { user: ev.user, n: 0 }; o.n += n; if (this.by.size < 3000 || o.n > n) this.by.set(ev.user.id, o);
    if (h && this.g.phase !== 'ready') h.tk = Math.min(F.tickle * 3, (h.tk || 0) + n); this.g.emit('like', { user: ev.user, hole: h, n });
  }
  tickle(h) {
    h.tk -= F.tickle; h.tkcd = F.gap; h.laugh = 1.5; h.zip = F.zip; h.spit = { n: F.candy, t: 0.25 }; this.sfx('giggle', h); this.g.emit('tickle', { hole: h });
  }
  callHen() {
    const Z = this.g.zone, a = Math.random() * 6.283, R = Math.min(Z.r * 0.9, 95), L = EDGE - 8, c = v => Math.max(-L, Math.min(L, v)), top = [...this.by.values()].sort((p, q) => q.n - p.n)[0]; this.likes -= this.need; this.need = Math.min(F.hen[2], this.need + F.hen[1]); this.by.clear();
    const it = this.city.prop('hen', Z.x, Z.z, { s: 3.2 }); this.hen = { it, t: 0, T: Math.max(6.5, R / 11), lay: 0, eggs: this.city.loot.filter(l => l.theme === 9 && l.state === GONE).sort(() => Math.random() - 0.5), p: [c(Z.x + Math.cos(a) * R), c(Z.z + Math.sin(a) * R)], q: [c(Z.x - Math.cos(a) * R), c(Z.z - Math.sin(a) * R)], bend: (Math.random() < 0.5 ? -1 : 1) * R * 0.35 }; [it.x, it.z] = this.hen.p; this.sfx('cluck'); this.g.emit('hen', { obj: it, user: top?.user });
  }
  stepHen(dt) {
    const e = this.hen, it = e.it; e.t += dt; const u = e.t / e.T; if (u >= 1) { this.city.drop(it); this.hen = null; return; }
    const dx = e.q[0] - e.p[0], dz = e.q[1] - e.p[1], l = hyp(dx, dz) || 1, w = Math.sin(u * 6.283) * e.bend, x = e.p[0] + dx * u - dz / l * w, z = e.p[1] + dz * u + dx / l * w; it.rot = Math.atan2(x - it.x, z - it.z); it.x = x; it.z = z; it.hop = Math.abs(Math.sin(e.t * 9)) * 2.2; it.tiltZ = Math.sin(e.t * 9) * 0.16; it.lift = Math.max(0, 1 - u * 9) * 40 + Math.max(0, u * 9 - 8) * 60; it.dirty = true;
    if (u > 0.1 && u < 0.92 && (e.lay -= dt) <= 0 && e.eggs.length) { e.lay = e.T * 0.8 / F.eggs; const g = e.eggs.pop(), a = Math.random() * 6.283, d = 1 + Math.random() * 7, gx = x + Math.cos(a) * d, gz = z + Math.sin(a) * d; if (this.g.zone.inside(gx, gz) > 2) this.g.loot.toss(g, gx, gz, 0, 7); it.sy = 0.82; if (e.eggs.length % 5 === 0) this.sfx(e.eggs.length % 10 ? 'pop' : 'cluck', null, 3); this.g.fx.burst(x, 4, z, '#ffffff', 3, 0.9); } it.sy += (1 - it.sy) * Math.min(1, dt * 14);
  }

  /* ---------- 关注 ---------- */
  follow(ev) { const id = ev.user.id; if (this.followers.has(id)) return; if (this.followers.size > 5000) this.followers.delete(this.followers.keys().next().value); this.followers.set(id, 0); const h = this.g.find(id); if (h) this.joined(h); const n = h || (this.g.phase !== 'rest' ? this.g.solid(this.g.join(ev.user, false, true)) : null); this.g.emit('follow', { user: ev.user, hole: n }); }
  joined(h) { if (!this.followers.has(h.user.id) || this.ducks.some(d => d.h === h)) return; const it = this.city.prop('duck', h.x + 2, h.z + 2, { s: 0.01 }); this.ducks.push({ it, h, t: Math.random() * 9, m: 'walk', wait: 3, a: Math.random() * 6 }); this.sfx('quack', h); }
  // 主人快被吸干：鸭子跳进对方嘴里堵住
  plug(b, a) { const d = this.ducks.find(d => d.h === b); if (!d || this.g.t < (this.followers.get(b.user.id) || 0) || d.m === 'plug') return false; this.letGo(d); this.followers.set(b.user.id, this.g.t + F.duck.cd); d.m = 'plug'; d.foe = a; d.t = 0; d.x0 = d.it.x; d.z0 = d.it.z; a.choke = F.duck.plug; b.hp = Math.max(b.hp, 0.6); b.guard = this.g.skills.t + F.duck.plug; b.by = null; this.sfx('quack', b); this.g.emit('plug', { hole: b, foe: a }); return true; }
  letGo(d) { if (d.get) { if (d.get.state === 4) this.city.release(d.get); d.get = null; } }
  stepDuck(d, dt) {
    const { it, h } = d, s = 0.75 + Math.min(12, h.r) * 0.2; d.t += dt; it.dirty = true; if (h.dead || h.gone) { this.letGo(d); this.city.drop(it); return false; }
    it.s += (s - it.s) * Math.min(1, dt * 4); const go = (x, z, v) => { const dx = x - it.x, dz = z - it.z, l = hyp(dx, dz); if (l > 0.15) { const m = Math.min(l, v * dt); it.x += dx / l * m; it.z += dz / l * m; if (l > 0.6) { let r = Math.atan2(dx, dz) - it.rot; it.rot += Math.atan2(Math.sin(r), Math.cos(r)) * Math.min(1, dt * 10); } } it.hop = Math.abs(Math.sin(d.t * 13)) * 0.35 * s * Math.min(1, l); it.tiltZ = Math.sin(d.t * 13) * 0.16 * Math.min(1, l); return l; };
    if (d.m === 'plug') {
      const a = d.foe, T = F.duck.plug; if (a.dead || a.gone) { d.m = 'walk'; it.lift = 0; return true; } const u = Math.min(1, d.t / 0.3), v = Math.min(1, Math.max(0, d.t - T) / 0.6); if (v <= 0) { it.x = d.x0 + (a.x - d.x0) * u; it.z = d.z0 + (a.z - d.z0) * u; it.lift = Math.sin(u * 3.14) * 6 + (u >= 1 ? a.r * 0.05 + Math.sin(d.t * 46) * 0.12 * a.r * 0.4 : 0); it.s = s + (a.r * 1.05 - s) * u; it.rot += dt * 3; it.tiltZ = Math.sin(d.t * 40) * 0.12; it.hop = 0; if (Math.random() < dt * 14) this.g.fx.burst(a.x, 2, a.z, '#ffd42e', 2, 1 + a.r * 0.1); } else { it.x = a.x + (h.x + h.r + 1 - a.x) * v; it.z = a.z + (h.z - a.z) * v; it.lift = Math.sin(v * 3.14) * 16; it.tiltX = v * 12.566; it.s = a.r * 1.05 + (s - a.r * 1.05) * v; if (v >= 1) { d.m = 'walk'; it.lift = it.tiltX = 0; this.sfx('quack', h); } } return true;
    }
    if (d.m === 'fetch') { const g = d.get; if (!g || g.state !== 4 || h.air || this.g.phase !== 'play') { this.letGo(d); d.m = 'walk'; return true; } if (go(g.x, g.z, 16 + h.r * 1.6) < 0.8 || d.t > 3.5) { d.m = 'back'; d.t = 0; } return true; }
    if (d.m === 'back') { const g = d.get; if (!g || g.state !== 4 || h.air || this.g.phase !== 'play') { this.letGo(d); d.m = 'walk'; return true; } const l = go(h.x, h.z, 15 + h.r * 1.8); g.x = it.x; g.z = it.z; g.lift = it.s * 1.9 + it.hop; g.dirty = true; if (l < h.r + it.r + 0.6 || d.t > 4) { d.get = null; d.m = 'walk'; d.wait = F.duck.every; g.x = h.x + (it.x - h.x) * 0.6; g.z = h.z + (it.z - h.z) * 0.6; this.g.swallow(h, g); this.sfx('pop', h, 4); } return true; }
    const v = hyp(h.vx, h.vz); if (v > 1.2) { let r = Math.atan2(-h.vz, -h.vx) + 0.6 - d.a; d.a += Math.atan2(Math.sin(r), Math.cos(r)) * Math.min(1, dt * 2.5); } const R = h.r * 1.12 + s * 1.1; go(h.x + Math.cos(d.a) * R, h.z + Math.sin(d.a) * R, hyp(it.x - h.x, it.z - h.z) > R + 25 ? 400 : v * 1.35 + 8);
    if (this.g.phase === 'play' && !h.air && !h.stuck && !h.giant && (d.wait -= dt) <= 0) { let b = null, bs = 0; for (const o of this.city.items) { if (!o.solid || o.state !== IDLE || o.r > h.r * 0.7 || o.v !== undefined || o.linked || o.safe > this.g.skills.t) continue; const q = hyp(o.x - h.x, o.z - h.z); if (q < h.r + 2 || q > h.r * 1.5 + 14) continue; const w = this.g.loot.worth(h, o) / (q + 4); if (w > bs) { bs = w; b = o; } } if (b) { this.city.hold(b); d.get = b; d.m = 'fetch'; d.t = 0; } else d.wait = 1; }
    return true;
  }
  end() { for (const d of this.ducks) this.letGo(d); if (this.hen) { this.city.drop(this.hen.it); this.hen = null; } }
  step(dt) {
    const g = this.g; if (this.hen) this.stepHen(dt); else if (this.likes >= this.need && g.phase === 'play' && g.time > 14) this.callHen();
    this.ducks = this.ducks.filter(d => this.stepDuck(d, dt));
    for (const h of g.holes) {
      if (h.dead) continue; h.choke = Math.max(0, (h.choke || 0) - dt); h.zip = Math.max(0, (h.zip || 0) - dt); h.tkcd = Math.max(0, (h.tkcd || 0) - dt); h.laugh = Math.max(0, (h.laugh || 0) - dt);
      if (g.phase === 'play' && h.tk >= F.tickle && !h.tkcd && !h.stuck && !h.air) this.tickle(h);
      if (h.laugh > 0) { h.sq.x = 1 + Math.sin(g.t * 34) * 0.16; h.sq.z = 1 - Math.sin(g.t * 34) * 0.16; }
      if (h.spit && g.phase === 'play' && (h.spit.t -= dt) <= 0) { h.spit.t = 0.2; g.skills.food(h, ['icecone', 'donut', 'burger'], Math.max(1, Math.round(F.pts[0] + h.score * F.pts[1]))); h.chomp = 1; if (--h.spit.n <= 0) h.spit = null; }
    }
  }
}
