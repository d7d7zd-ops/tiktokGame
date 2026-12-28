// 小弟：满员后加入的观众跟着某个黑洞一起吃，帮它扩大磁吸范围；一有空位就转正
import { TUNE } from './gifts.js';
export class Crew {
  constructor(game, sfx) { this.g = game; this.city = game.city; this.sfx = sfx; this.list = []; }
  of(id) { return this.list.find(m => m.user.id === id); }
  count(h) { let n = 0; for (const m of this.list) if (m.h === h) n++; return n; }
  // 找一个小弟没满的主人：真人优先，其次体型大的
  host() { return this.g.alive().map(h => ({ h, n: this.count(h) })).filter(o => o.n < TUNE.CREW.per).sort((a, b) => a.n - b.n || (b.h.user.demo === false) - (a.h.user.demo === false) || b.h.score - a.h.score)[0]?.h; }
  join(user) {
    const old = this.of(user.id); if (old) { this.g.skills.say(user, 'crewed', old.h.user.name); return old; }
    const h = this.host(); if (!h) { this.g.emit('full', { user }); return null; }
    const m = { user, h, a: Math.random() * 6.283, t: Math.random() * 5, it: this.city.prop('mini', h.x, h.z, { s: 1 }) }; this.list.push(m); h.crew = this.count(h); this.sfx('pop', h, 4); this.g.emit('crew', { user, hole: h }); return m;
  }
  drop(m) { this.city.drop(m.it); this.list.splice(this.list.indexOf(m), 1); m.h.crew = this.count(m.h); }
  // 局末：下一局优先进场
  end() { for (const m of [...this.list]) { this.g.prev.add(m.user.id); this.drop(m); } }
  step(dt) {
    const g = this.g; if (g.phase !== 'rest' && g.zone.phase !== 'final' && this.list.length && g.alive().length + g.revs.length < g.max) { const m = this.list[0]; this.drop(m); const h = g.solid(g.join(m.user)); if (h && g.leader && !g.leader.dead) { h.score = Math.max(h.score, g.leader.score * TUNE.REVIVE.floor); h.tr = h.constructor.radius(h.score); } }
    for (const m of [...this.list]) {
      if (m.h.dead || m.h.gone) { const o = m.h; m.h = o.eater && !o.eater.dead ? o.eater : null; if (!m.h || this.count(m.h) > TUNE.CREW.per) m.h = this.host(); if (!m.h) { m.h = o; g.prev.add(m.user.id); this.drop(m); continue; } m.h.crew = this.count(m.h); }
      const h = m.h, it = m.it; m.t += dt; m.a += dt * 0.7; const d = h.r + 1.4, x = h.x + Math.cos(m.a) * d, z = h.z + Math.sin(m.a) * d, k = Math.min(1, dt * 7);
      if (Math.hypot(x - it.x, z - it.z) > 30) { it.x = x; it.z = z; } const vx = x - it.x, vz = z - it.z; it.x += vx * k; it.z += vz * k; it.rot = Math.atan2(vx, vz); it.lift = h.y; it.hop = Math.abs(Math.sin(m.t * 9)) * 0.7; it.sx = it.sy = Math.min(1.6, 0.8 + h.r * 0.07); it.tiltZ = Math.sin(m.t * 9) * 0.15; it.dirty = true;
    }
  }
}
