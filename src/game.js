// 规则：入场、自动觅食、大吃小、回合。所有外部指令都走 handle()
import { Hole, COLORS } from './hole.js';
import { EDGE, IDLE } from './city.js';
import { Skills } from './skills.js';
import { parse, TUNE } from './gifts.js';

export const ROUND = 240, REST = 9, MAX_HOLES = 26;

export class Game {
  constructor(scene, city, fx, emit, opt = {}) { Object.assign(this, { scene, city, fx, emit }); this.holes = []; this.time = ROUND; this.phase = 'play'; this.t = 0; this.leader = null; this.round = 1; this.nc = 0; this.skills = new Skills(this, opt); }
  // 平台事件统一入口（格式见 README）。chat：评论指令；gift：礼物，id 用于断线重连后的去重
  handle(ev) {
    this.skills.touchUser(ev.user.id);
    if (ev.type === 'gift') return this.skills.gift(ev);
    if (ev.type !== 'chat') return; const c = parse(ev.text); if (!c) return;
    return c.cmd === 'join' ? this.join(ev.user) : this.skills.command(ev.user, c);
  }
  find(id) { return this.holes.find(h => h.user.id === id && !h.dead); }
  // 追赶加成：对所有人一视同仁，与送礼无关
  catchUp(h) { const L = this.leader && !this.leader.dead ? this.leader.score : 0; return h === this.leader || L <= h.score ? 1 : 1 + TUNE.CATCH * (1 - h.score / L) * Math.min(1, L / 300); }
  late(h) { return h.tr > TUNE.LATE.from ? Math.pow(TUNE.LATE.from / h.tr, TUNE.LATE.pow) : 1; }
  // gift：由礼物带来的进食，不受大体型放缓影响
  gain(h, p, gift = h.armor) { p *= this.catchUp(h) * (gift ? 1 : this.late(h)); h.gain(p); return p; }
  // 唯一的加分出口：物件真正落口才调用，道具不计分
  // mul：小礼物连送递减系数，给出即视为礼物所得
  swallow(h, it, mul = h.combo) { this.city.eat(it, h); if (it.prop && !it.pts) return; h.eaten++; const pts = this.gain(h, it.pts * (mul ?? 1) * (h.giant ? TUNE.SUPER.pts : 1), h.armor || it.prop || mul != null); this.emit('eat', { hole: h, item: it, pts }); if (it.pts >= 39) this.fx.dust(it.x, it.z, it.r, it.tint); else if (it.pts >= 5) this.fx.burst(it.x, 0.8, it.z, h.color, 5, 0.8); }
  alive() { return this.holes.filter(h => !h.dead); }
  join(user) {
    const old = this.holes.find(h => h.user.id === user.id && !h.dead); if (old) { this.emit('again', { hole: old }); return old; }
    if (this.phase !== 'play') { this.emit('wait', { user }); return null; }
    const live = this.alive(); if (live.length >= MAX_HOLES) { this.emit('full', { user }); return null; }
    const h = new Hole(this.scene, user, COLORS[this.nc++ % COLORS.length]);
    let best = -1; for (let i = 0; i < 24; i++) { const x = (Math.random() - 0.5) * 2 * (EDGE - 34), z = (Math.random() - 0.5) * 2 * (EDGE - 34); let d = 90; for (const o of live) d = Math.min(d, Math.hypot(o.x - x, o.z - z) - o.r * 3); if (d > best) { best = d; h.x = x; h.z = z; } }
    this.holes.push(h); this.fx.burst(h.x, 0.6, h.z, h.color, 26, 1.6); this.emit('join', { hole: h }); this.skills.joined(h); return h;
  }
  target(h) {
    let best = null, bs = 0; h.hunting = false; const lk = this.skills.lockOf(h);
    for (const o of this.holes) { if (o === h || o.dead) continue; const d = Math.hypot(o.x - h.x, o.z - h.z) - o.r - h.r; if ((o.giant || o.tr > h.tr * 1.15) && !h.busy && d < 9 + o.r) { const l = Math.hypot(h.x - o.x, h.z - o.z) || 1; return h.goal = { x: h.x + (h.x - o.x) / l * 20 + (Math.random() - 0.5) * 14, z: h.z + (h.z - o.z) / l * 20 + (Math.random() - 0.5) * 14, flee: 1 }; } }
    if (lk) return h.goal = lk;
    for (const o of this.holes) { if (o === h || o.dead || o.busy || h.tr < o.tr * 1.15 || o.born < 6) continue; const d = Math.hypot(o.x - h.x, o.z - h.z); if (d > 26 + h.r * 3) continue; const s = (o.score * 0.6 + 25) / Math.pow(d + 5, 1.5); if (s > bs) { bs = s; best = o; h.hunting = true; } }
    for (const it of this.city.items) { if (!it.solid || it.state !== IDLE || it.r * 1.06 > h.r || it.safe > this.skills.t) continue; const d = Math.hypot(it.x - h.x, it.z - h.z); const s = it.pts / Math.pow(d + 3 + h.r * 0.3, 1.5) * (it === h.goal ? 1.6 : 1); if (s > bs) { bs = s; best = it; h.hunting = false; } }
    h.goal = best;
  }
  step(dt, yaw) {
    this.t += dt;
    if (this.phase === 'play') { this.time -= dt; if (this.time <= 0) { this.skills.endRound(); this.phase = 'rest'; this.time = REST; this.emit('end', { top: this.alive().sort((a, b) => b.score - a.score).slice(0, 3), helper: this.alive().filter(h => h.assists).sort((a, b) => b.assists - a.assists)[0] }); } }
    else { this.time -= dt; if (this.time <= 0) { for (const h of this.holes) h.dispose(); this.holes = []; this.leader = null; this.city.reset(); this.phase = 'play'; this.time = ROUND; this.round++; this.emit('start', {}); } }
    this.skills.step(dt);
    const L = EDGE - 3;
    for (const h of this.holes) {
      if (h.dead) { if (h.r < 0.05) { h.dispose(); h.gone = true; } else { const k = h.eater; h.x += (k.x - h.x) * dt * 7; h.z += (k.z - h.z) * dt * 7; h.sink += dt * h.r * 2; } continue; }
      if (h.ctl) { const a = 1 - Math.exp(-dt * 14); h.vx += (h.ctl.x - h.vx) * a; h.vz += (h.ctl.z - h.vz) * a; }
      else if (this.phase === 'play') {
        h.think -= dt; if (h.think <= 0 || (h.goal && h.goal.state && h.goal.state !== IDLE)) { h.think = 0.3 + Math.random() * 0.25; this.target(h); }
        const g = h.goal, sp = (5.4 + h.r * 0.75) * h.speed; let dx = 0, dz = 0; if (g) { dx = g.x - h.x; dz = g.z - h.z; const d = Math.hypot(dx, dz) || 1, k = Math.min(1, d / (h.r * 0.5 + 0.4)); dx = dx / d * k; dz = dz / d * k; }
        const a = 1 - Math.exp(-dt * 3.2), f = g?.flee ? 1.12 : 1; h.vx += (dx * sp * f - h.vx) * a; h.vz += (dz * sp * f - h.vz) * a;
      } else { h.vx *= 0.92; h.vz *= 0.92; }
      h.x = Math.max(-L + h.r, Math.min(L - h.r, h.x + h.vx * dt)); h.z = Math.max(-L + h.r, Math.min(L - h.r, h.z + h.vz * dt));
      if (this.phase !== 'play' || h.noEat || h.stuck) continue;
      for (const it of this.city.items) {
        if (!it.solid || it.state !== IDLE || it.safe > this.skills.t) continue; const dx = it.x - h.x, dz = it.z - h.z, m = h.r + it.r; if (dx > m || dx < -m || dz > m || dz < -m) continue; const d = Math.hypot(dx, dz);
        if (h.r >= it.r * 1.06) { if (d < h.r - it.r * 0.35) this.swallow(h, it); }
        else if (d < h.r + it.r * 0.5) { if (it.h > 3) it.wob = 1; if (this.skills.contact(h, it)) break; }
      }
    }
    for (const a of this.holes) for (const b of this.holes) if (a !== b && !a.dead && !b.dead && !b.busy && !a.stuck && !a.air && !(b.guard > this.skills.t) && !a.giant && a.tr > b.tr * 1.12 && b.born > 3 && Math.hypot(a.x - b.x, a.z - b.z) < a.r * 0.95) { b.dead = true; b.eater = a; a.kills++; this.gain(a, b.score * 0.5 + 15); this.fx.burst(b.x, 1, b.z, b.color, 34, 1 + b.r * 0.3); this.emit('kill', { hole: a, victim: b }); }
    if (this.holes.some(h => h.gone)) this.holes = this.holes.filter(h => !h.gone);
    let top = null; for (const h of this.holes) if (!h.dead && (!top || h.score > top.score)) top = h; if (top && top.score > 10 && top !== this.leader && (!this.leader || this.leader.dead || top.score > this.leader.score * 1.04)) { this.leader = top; this.emit('leader', { hole: top }); }
    for (const h of this.holes) h.update(dt, yaw, h === this.leader, this.t);
  }
}
