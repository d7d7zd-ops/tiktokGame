// 礼物技能与免费挑战。原则：
//  · 物件先预留（HELD）再结算，每件最多结算一次；真正落口才加分，礼物从不直接给分
//  · 局末按完整时长提前停推，执行不完的礼物留到下一局
import { IDLE, HELD, GONE, N, PITCH, HALF, ROAD } from './city.js';
import { Hole } from './hole.js';
import { basic, STAGE_GEO } from './stage.js';
import * as THREE from 'three';
import { GIFTS, TUNE as T, NEED, CATS, BUFFS, giftKey } from './gifts.js';

const hyp = Math.hypot, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = u => u < 0.5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2, out = u => 1 - (1 - u) ** 3;
const BUILD = 35, node = k => -HALF + ROAD / 2 + k * PITCH;
const VEH = new Set(CATS.car);

export class Skills {
  constructor(game, opt) {
    this.g = game; this.city = game.city; this.fx = game.fx; this.stage = opt.stage; this.sfx = opt.sfx || (() => { }); this.onAir = opt.onAir || (() => true); this.yaw = opt.yaw || (() => 0.6);
    this.win = Math.max(T.WINDOW, (opt.delay || 0) + 3); this.voteT = Math.max(5, (opt.delay || 0) + 3);
    this.pend = new Map(); this.seen = new Set(); this.users = new Map(); this.cd = new Map(); this.open = []; this.no = 0; this.shows = []; this.t = 0;
  }
  emit(k, d) { this.g.emit(k, d); }
  dur(k) { return k === 'tour' ? GIFTS.tour.dur - 5 + this.voteT : k === 'gulp' ? this.win + 3 + BUFFS.gulp.T : GIFTS[k].dur; }
  touchUser(id) { this.users.set(id, this.t); }
  solo() { let n = 0; for (const t of this.users.values()) if (this.t - t <= T.SOLO) n++; return n <= 1; }
  // 冷却检查：可用则占用并返回 0，否则返回剩余秒数
  cool(id, k, s) { const key = k + '|' + id, r = (this.cd.get(key) ?? -1) - this.t; if (r > 0) return Math.ceil(r); this.cd.set(key, this.t + s); return 0; }
  say(user, key, ...args) { this.emit('say', { user, key, args }); }
  edible(h, it, k = 1) { return it.solid && it.state === IDLE && !(it.safe > this.t) && it.r * NEED <= h.r * k; }
  *near(h, R) { for (const it of this.city.items) if (it.solid && it.state === IDLE) { const d = hyp(it.x - h.x, it.z - h.z); if (d - it.r <= R) yield [it, d]; } }

  /* ---------- 入口 ---------- */
  gift(ev) {
    if (ev.id != null) { if (this.seen.has(ev.id)) return; this.seen.add(ev.id); if (this.seen.size > 5000) this.seen.delete(this.seen.values().next().value); }
    const key = giftKey(ev.gift), n = clamp(Math.floor(+ev.count || 1), 1, 99); if (!key) { this.emit('unmapped', { user: ev.user, gift: ev.gift }); return; }
    const h = this.g.find(ev.user.id);
    if (!h || this.g.phase !== 'play') { this.stash(ev.user, key, n); this.say(ev.user, h || this.g.phase !== 'play' ? 'giftNext' : 'giftJoin', key); return; }
    if (this.g.time < this.dur(key) + 0.5) { this.stash(ev.user, key, n); this.say(ev.user, 'giftNext', key); return; }
    this.queue(h, key, n); this.emit('gift', { hole: h, key, n });
  }
  stash(user, key, n) { const m = this.pend.get(user.id) || {}; m[key] = (m[key] || 0) + n; this.pend.set(user.id, m); }
  joined(h) { const m = this.pend.get(h.user.id); if (!m) return; this.pend.delete(h.user.id); for (const k in m) { this.queue(h, k, m[k], 1.2); this.emit('gift', { hole: h, key: k, n: m[k] }); } }
  S(h) { return h.sk ||= { q: [], on: {}, ch: null }; }
  queue(h, key, n, wait = 0) {
    const s = this.S(h); h.flash = Math.max(h.flash, 0.9); this.sfx('confirm');
    if (key === 'tongue' && s.on.tongue && !s.on.tongue.done) { s.on.tongue.n += n * T.GRABS; return; } // 连送并入同一次拉回
    const e = s.q.find(e => e.key === key); if (e) e.n += n; else s.q.push({ key, n, at: this.t + wait });
  }
  command(user, c) {
    if (c.cmd === 'help') return this.help(user, c.n); if (c.cmd === 'vote') return this.vote(user, c.side); if (c.cmd === 'bite') return this.bite(user); if (c.cmd === 'coup') return this.coup(user);
    const h = this.g.find(user.id); if (!h) return this.say(user, 'needJoin'); if (this.g.phase !== 'play') return;
    if (c.cmd === 'find') { const w = this.cool(user.id, 'find', T.FIND_CD); if (w) return this.say(user, 'cool', w); h.flash = 2.4; return this.emit('find', { hole: h }); }
    if (c.cmd === 'eat') return this.lock(h, c.cat);
    if (c.cmd === 'burst') return this.burst(h);
  }

  /* ---------- 持续增益 ---------- */
  buff(h, key, T0 = BUFFS[key].T) {
    const s = this.S(h), l = s.bufs ||= [], o = l.find(b => b.key === key); if (o) { o.t += T0; o.T = Math.max(o.T, o.t); return; } // 同类延长时间，不叠倍率
    const b = { key, ...BUFFS[key], t: T0, T: T0, m: 0.3, r: 0.4, aura: key === 'dash' ? null : this.stage.aura(h, key) }; l.push(b); if (key === 'pizza') { let n = 0; for (const [id, t] of this.users) if (id !== h.user.id && this.t - t <= T.SOLO) n++; b.foes = new Map(); b.age = 0; b.need = clamp(Math.ceil(n * T.COUP.share), T.COUP.min, T.COUP.max); this.fireworks(h); } if (key !== 'bite') { this.stage.wave(h, h.r, h.r * 3.2, 0.55, '#ffffff'); this.fx.burst(h.x, 1, h.z, h.color, 26, 1 + h.r * 0.25); this.sfx('power', h); h.chomp = 1; }
  }
  stepBuffs(h, s, dt) {
    if (!s.bufs) return; let boost = 1, speed = 1, dye = ''; const free = !s.ch && !s.go;
    for (const b of s.bufs) {
      b.t -= dt; if (b.foes && (b.age += dt) >= T.COUP.keep && b.foes.size >= b.need) this.dethrone(h, b); if (b.t <= 0) { this.stage.kill(b.aura); continue; } boost = Math.max(boost, b.boost); speed = Math.max(speed, b.speed || 1); dye = { gulp: 'volt', boom: 'love', pizza: 'rainbow' }[b.key] || dye;
      if (b.mag && free && (b.m -= dt) <= 0) { b.m = b.mag[0]; const R = T.suck(h.r) * b.mag[1]; let best = null, bs = -1e9; for (const [it, d] of this.near(h, R)) if (this.edible(h, it) && !it.linked && d > h.r * 0.7) { const q = it.pts * 1.5 - d; if (q > bs) { bs = q; best = it; } } if (best) this.pull(h, best, 0.6, 3 + h.r * 0.3); }
      if (b.rain && (b.r -= dt) <= 0 && b.t > 1.2) { b.r = b.rain[0]; this.food(h, b.key === 'pizza' || b.key === 'bite' ? ['pslice', 'pslice', 'burger'] : ['burger', 'donut', 'icecone'], Math.round(b.rain[1] + h.score * b.rain[2])); }
      if ((b.key === 'pizza' || b.key === 'dash') && (b.tr = (b.tr || 0) - dt) <= 0 && hyp(h.vx, h.vz) > 2) { b.tr = 0.09; b.hue = ((b.hue || 0) + 0.07) % 1; this.stage.trail(h, `hsl(${b.hue * 360 | 0},95%,62%)`); }
    }
    s.bufs = s.bufs.filter(b => b.t > 0); h.boost = boost; h.speed = speed; h.dye = h.hot ? 'hot' : dye; h.armor = s.bufs.some(b => b.armor);
  }
  // 天降美食：真正落口才计分
  food(h, types, pts) {
    const a = Math.random() * 6.283, d = h.r + 1.5 + Math.random() * 3, dx = Math.cos(a) * d, dz = Math.sin(a) * d, it = this.city.prop(types[Math.random() * types.length | 0], h.x + dx, h.z + dz, { s: 0.7 + h.r * 0.2, rot: Math.random() * 6 }); it.pts = pts; let t = 0, hit = false;
    (this.S(h).jobs ||= []).push({ it, step: dt => { t += dt; it.dirty = true; if (t < 0.55) { const u = t / 0.55; it.x = h.x + dx; it.z = h.z + dz; it.lift = 26 * (1 - u * u); it.rot += dt * 5; it.tiltX = (1 - u) * 1.2; return; } if (!hit) { hit = true; it.sy = 0.7; for (let i = 0; i < 6; i++) this.fx.add({ x: it.x, y: 0.4, z: it.z, vx: (Math.random() - 0.5) * 9, vz: (Math.random() - 0.5) * 9, vy: 4, g: 14, size: 0.12 + h.r * 0.03, life: 0.6, c: [1, 0.85, 0.3] }); this.sfx('pop', h, 2); } const u = clamp((t - 0.7) / 0.35, 0, 1), e = u * u; it.sy = 1; it.x = h.x + dx * (1 - e * 0.95); it.z = h.z + dz * (1 - e * 0.95); it.lift = Math.sin(u * 3.14) * 2; if (u >= 1) { it.lift = 0; this.g.swallow(h, it); return true; } } });
  }

  /* ---------- 推翻国王 ---------- */
  keep() { return T.COUP.keep; }
  king(h) { return h.sk?.bufs?.find(b => b.key === 'pizza'); }
  kings() { return this.g.holes.filter(h => !h.dead && this.king(h)); }
  coup(user) {
    const l = this.kings(); if (!l.length) return this.say(user, 'noKing'); const o = l.filter(h => h.user.id !== user.id); if (!o.length) return this.say(user, 'selfKing');
    const h = o.find(h => !this.king(h).foes.has(user.id)); if (!h) return this.say(user, 'coupDup'); const b = this.king(h); b.foes.set(user.id, user); const a = this.g.find(user.id); this.sfx('click'); h.flash = 0.3; h.chomp = Math.max(h.chomp, 0.5); this.emit('coupHit', { hole: h, user, color: a?.color, n: b.foes.size, need: b.need });
    if (a) { const m = this.stage.beam(a.color); m.life = 0.7; const an = Math.atan2(a.z - h.z, a.x - h.x); m.fn = (u, dt, q) => q.userData.set([h.x + Math.cos(an) * (h.r * 1.2 + 9), 1 + h.r * 0.4, h.z + Math.sin(an) * (h.r * 1.2 + 9)], [h.x + Math.cos(an) * h.r, 1, h.z + Math.sin(an) * h.r], (h.r * 0.05 + 0.1) * (1 - u)); m.fn(0, 0, m.obj); }
  }
  // 人数够且过了保底时间：国王提前退位，分数不扣，参与者各分到披萨
  dethrone(h, b) {
    b.t = 0; h.mood = 'wide'; h.sqT = { x: 1.25, z: 0.8 }; h.ring = 1.2; this.sfx('splash', h); this.sfx('box', h); this.stage.wave(h, h.r, h.r * 3, 0.7, '#ffd93b'); this.fx.burst(h.x, 2, h.z, '#ffd93b', 50, 2.4); let t = 0; (this.S(h).jobs ||= []).push({ it: null, step: dt => { t += dt; if (t > 0.5) { h.sqT = { x: 1, z: 1 }; h.mood = ''; return true; } } });
    const win = []; for (const id of b.foes.keys()) { const o = this.g.find(id); if (o) { win.push(o); o.guard = this.t + 4; for (let i = 0; i < 3; i++) this.food(o, ['pslice'], Math.round(12 + o.score * 0.03)); } } this.emit('dethrone', { hole: h, n: b.foes.size, win: win.length });
  }
  fireworks(h) { const o = new THREE.Group(); let k = 0; this.stage.anim(o, 3.4, u => { if (u * 3.4 > k * 0.3) { k++; const a = Math.random() * 6.283, d = h.r * (1 + Math.random()), c = ['#ff4f7b', '#ffd93b', '#35e08c', '#3fb8ff', '#b57bff'][k % 5]; this.fx.burst(h.x + Math.cos(a) * d, 7 + Math.random() * 7, h.z + Math.sin(a) * d, c, 26, 1.5 + h.r * 0.12); this.sfx('pop', h, k % 6); } }); }

  /* ---------- 免费指令 ---------- */
  lock(h, cat) {
    let ok = null, od = 90, big = null, bd = 90; for (const [it, d] of this.near(h, 90)) { if (!CATS[cat].includes(it.type)) continue; if (this.edible(h, it)) { if (d < od) { od = d; ok = it; } } else if (d < bd) { bd = d; big = it; } }
    h.pref = cat; const free = big && this.edible(h, big, T.FREE) && !this.peek(h.user.id, 'open');
    const it = ok || (free ? big : null); if (it) { h.lock = { it, until: this.t + T.LOCK }; h.think = 0; h.flash = 0.8; this.stage.route([[h.x, h.z], [it.x, it.z]], h.color, 2.2); return this.say(h.user, 'lock', it.type); }
    this.say(h.user, big ? 'tooBig' : 'noTarget', cat);
  }
  peek(id, k) { return (this.cd.get(k + '|' + id) ?? -1) > this.t; }
  lockOf(h) { const l = h.lock; if (!l) return null; if (this.t > l.until || l.it.state !== IDLE || !(this.edible(h, l.it, T.FREE))) { h.lock = null; return null; } return l.it; }
  burst(h) {
    const c = this.S(h).ch; if (c && c.phase !== 'ok' && c.phase !== 'fail') { if (c.self) return this.say(h.user, 'selfUsed', c.no); c.self = true; this.assist(c, h.user, h.color, true); return; }
    const w = this.cool(h.user.id, 'burst', T.BURST_CD); if (w) return this.say(h.user, 'cool', w);
    const R = T.suck(h.r) * 1.5, l = this.lockOf(h); let best = null, bs = -1; for (const [it, d] of this.near(h, R)) if (this.edible(h, it)) { const s = (it === l ? 1e4 : 0) + it.pts * 4 - d; if (s > bs) { bs = s; best = it; } }
    // 贴着能挑战的大件时，这一口算作自助
    if (best !== l || !l) for (const [it, d] of this.near(h, 2.5)) if (d < h.r + it.r + 2.5 && this.canOpen(h, it) && (it === l || !best)) { const ch = this.start(h, it, 'free'); ch.self = true; return this.assist(ch, h.user, h.color, true); }
    this.stage.wave(h, R, h.r, 0.5, h.color); this.sfx('inhale', h); h.chomp = 1; if (best) this.pull(h, best, 0.45); else this.say(h.user, 'noTarget', 'any');
  }
  // 预留 → 飞向洞口 → 落口结算
  pull(h, it, T0, lift = 1.2) { this.city.hold(it); const x = it.x, z = it.z, y0 = it.lift || 0, s = this.S(h); let t = 0; const job = { it, step: dt => { t += dt; const u = Math.min(1, t / T0), e = u * u; it.x = x + (h.x - x) * e * 0.9; it.z = z + (h.z - z) * e * 0.9; it.lift = y0 * (1 - e) + Math.sin(u * 3.14) * lift; const a = Math.atan2(z - h.z, x - h.x); it.tiltX = -Math.sin(a) * u * 0.8; it.tiltZ = Math.cos(a) * u * 0.8; it.dirty = true; if (u >= 1) { it.lift = 0; this.g.swallow(h, it); return true; } } }; (s.jobs ||= []).push(job); return job; }

  /* ---------- 挑战：差一口 / 蛇吞象 ---------- */
  canOpen(h, it) { return !h.armor && !it.linked && it.pts >= T.FREE_MIN_PTS && it.state === IDLE && it.r * NEED > h.r && it.r * NEED <= h.r * T.FREE && !this.S(h).ch && !h.ctl && !h.stuck && !this.peek(h.user.id, 'open') && this.g.time > this.win + 1; }
  contact(h, it) { if (!this.canOpen(h, it)) return false; if (this.open.filter(c => c.kind === 'free').length >= T.FREE_MAX && h.lock?.it !== it) return false; if (hyp(it.x - h.x, it.z - h.z) > h.r * 0.75 + it.r * 0.3) return false; this.start(h, it, 'free'); return true; }
  start(h, it, kind) {
    const solo = kind === 'free' && this.solo(); if (kind === 'free') this.cool(h.user.id, 'open', T.OPEN_CD); do { this.no = this.no % 99 + 1; } while (this.open.some(c => c.no === this.no));
    const c = { no: this.no, h, it, kind, need: solo ? 1 : 2, got: kind === 'gift' ? 1 : 0, by: new Set(), names: [], self: false, t: 0, left: this.win, phase: 'in', x0: it.x, z0: it.z };
    if (!it.prop) this.city.hold(it); this.S(h).ch = c; this.open.push(c); h.stuck = true; h.lock = null; h.mood = 'cross'; this.sfx('inhale', h); this.emit('challenge', { ch: c }); if (it.prop) it.label = 'prop'; return c;
  }
  help(user, n) {
    const c = this.open.find(c => c.no === n && (c.phase === 'in' || c.phase === 'wait')); if (!c) return this.say(user, 'noCh', n); if (c.h.user.id === user.id) return this.say(user, 'noSelf', n); if (c.by.has(user.id)) return this.say(user, 'dup', n);
    c.by.add(user.id); c.names.push(user); const o = this.g.find(user.id); if (o) o.assists++; this.assist(c, user, o?.color || '#ffffff', false, o); this.emit('assist', { ch: c, user, color: o?.color || '#ffffff' });
  }
  assist(c, user, color, self, from) {
    c.got++; this.sfx('click'); const h = c.h, i = c.got; const a = from ? Math.atan2(from.z - h.z, from.x - h.x) : self ? 1.2 : 2.4 + i * 1.9;
    const b = this.stage.beam(color); b.life = 1.3; b.fn = (u, dt, o) => { const R = h.r * 1.2 + 7 * (1 - out(u) * 0.35), y = 1 + h.r * 0.5; o.userData.set([h.x + Math.cos(a) * R, y, h.z + Math.sin(a) * R], [c.it.x + Math.cos(a) * c.it.r * 0.7, 1 + Math.sin(u * 20) * 0.1, c.it.z + Math.sin(a) * c.it.r * 0.7], h.r * 0.05 + 0.08); c.beam = [h.x + Math.cos(a) * R, y, h.z + Math.sin(a) * R]; }; b.fn(0, 0, b.obj); if (!self) c.helper = { user, until: this.t + 1.3 };
    if (c.got >= c.need && c.phase !== 'ok') c.won = true;
  }
  stepCh(c, dt) {
    const { h, it } = c; c.t += dt; const fit = clamp(it.r * 1.04 / h.r, 1, 1.65), fount = it.type === 'fountain', a = c.t * 5;
    if (c.phase === 'in' || c.phase === 'wait') {
      if (this.g.time > 0) c.left -= dt; const u = clamp((c.t - 0.35) / 0.75, 0, 1), e = ease(u); h.ctl = { x: 0, z: 0 };
      const sink = Math.min(it.h * 0.16, h.r * 0.4), bob = c.phase === 'wait' ? Math.abs(Math.sin(c.t * 2.6)) ** 3 * sink * 0.7 : 0;
      it.x = c.x0 + (h.x - c.x0) * e; it.z = c.z0 + (h.z - c.z0) * e; it.lift = Math.sin(u * 3.14) * (1 + it.r * 0.35); it.drop = sink * e + bob; const tl = Math.sin(u * 3.14) * 0.35 + (c.phase === 'wait' ? Math.sin(a) * 0.035 : 0), d = Math.atan2(c.z0 - h.z, c.x0 - h.x); it.tiltX = -Math.sin(d) * tl; it.tiltZ = Math.cos(d) * tl + (c.phase === 'wait' ? Math.sin(a * 0.7) * 0.03 : 0); it.dirty = true;
      const sq = c.t < 0.35 ? 0.86 : 1 + (fit - 1) * e; h.sqT.x = sq * (1 + Math.sin(a) * 0.02 * e); h.sqT.z = sq * (1 - Math.sin(a) * 0.02 * e); h.fat = c.t < 0.35 ? -0.3 : 0.25 * e;
      if (u >= 1 && c.phase === 'in') { c.phase = 'wait'; c.w = 0; h.mood = 'uneven'; h.chomp = 1; this.sfx('gulp', h); if (fount) c.jets = this.jets(h); }
      if (c.phase === 'wait') { const p = 0.32 + (it.h > 6 ? 0.2 : 0); h.up = [p + Math.sin(a * 1.3) * 0.09, p + Math.sin(a * 1.3 + 2.4) * 0.09]; if (fount && Math.random() < dt * 14) this.spray(h, it, 1); }
      if (c.won && c.t > 1.1) { c.phase = 'ok'; c.e = 0; it.lift = 0; h.mood = 'wide'; this.sfx('swallow', h); this.stage.kill(c.jets); this.g.swallow(h, it); it.spin = 5.2; this.emit('chWin', { ch: c }); }
      else if (c.left <= 0) { c.phase = 'fail'; c.e = 0; it.lift = 0; h.mood = 'shut'; h.ring = 1.3; this.stage.kill(c.jets); this.sfx('splash', h); c.fx = it.x; c.fz = it.z; c.d0 = it.drop; for (let i = 0; i < 26; i++) this.spray(h, it, 1.8, fount ? null : [1, 0.93, 0.86]); this.emit('chFail', { ch: c }); }
      return;
    }
    c.e += dt; h.up = [0, 0]; const k = Math.min(1, c.e / 0.5); h.fat = 0;
    if (c.phase === 'ok') {
      h.sqT.x = h.sqT.z = k < 1 ? fit : 1; if (k >= 1 && !c.spat) { c.spat = true; h.mood = ''; h.chomp = 1; this.spit(h, it); this.sfx('burp', h); if (!it.prop) this.pad(it); }
      if (c.e > 0.75) this.endCh(c);
    } else {
      h.sqT.x = h.sqT.z = 1.12; const u = Math.min(1, c.e / 0.8), e = ease(u);
      it.x = c.fx + (c.x0 - c.fx) * e; it.z = c.fz + (c.z0 - c.fz) * e; it.lift = Math.sin(u * 3.14) * (2 + it.r * 0.5); it.drop = c.d0 * (1 - e); it.tiltX = it.tiltZ = 0; it.dirty = true;
      if (u >= 1 && !c.freed) { c.freed = true; it.safe = this.t + 8; this.city.release(it); } if (c.e > 1.3) { h.mood = ''; this.endCh(c); }
    }
  }
  endCh(c) { const h = c.h; h.stuck = false; h.ctl = null; h.mood = ''; h.up = [0, 0]; h.sqT = { x: 1, z: 1 }; h.fat = 0; this.stage.kill(c.jets); this.S(h).ch = null; if (c.kind === 'gift' && (c.phase === 'ok' || c.phase === 'fail')) { this.buff(h, 'gulp', BUFFS.gulp.T * (c.phase === 'ok' ? 1 : 0.5)); } this.open = this.open.filter(o => o !== c); h.think = 0; }
  jets(h) { // 顶起双眼的水柱
    const g = new THREE.Group(), e = this.stage.anim(g, 99, null, h.face); for (const i of [0, 1]) { const m = this.stage.mesh(STAGE_GEO.rod, basic('#9deaff')); m.rotation.x = -Math.PI / 2; m.position.set((i ? 1 : -1) * 0.36, -0.1, -1); g.add(m); } e.fn = () => { g.children.forEach((m, i) => m.scale.set(0.15, 0.15, Math.max(0.05, h.eyes[i].e.position.y + 0.02))); }; e.fn(); return e;
  }
  spray(h, it, k, c) { const a = Math.random() * 6.283, v = (2 + Math.random() * 3) * k; this.fx.add({ x: h.x + Math.cos(a) * it.r * 0.9, y: 1, z: h.z + Math.sin(a) * it.r * 0.9, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: (5 + Math.random() * 5) * k ** 0.5, g: 15, size: 0.14 + h.r * 0.05 * Math.random(), life: 0.9, c: c || (Math.random() < 0.5 ? [0.5, 0.88, 1] : [0.85, 0.98, 1]) }); }
  // 打嗝吐出一件轻飘飘的小东西，落在两眼之间，随后滚落
  spit(h, it) {
    const ty = it.type === 'fountain' ? 'duck' : VEH.has(it.type) ? 'tyre' : 'pot'; this.stage.puff(h.x, h.r + 1, h.z, 0, 0.01, h.r * 0.5);
    this.stage.wear(this.city, h, ty, 3.6, (u, dt, m) => { const t = u * 3.6; if (t < 0.45) { const k = t / 0.45; m.position.set(0, 0.45 * k + Math.sin(k * 3.14) * 1.1, -1.05 * k); m.rotation.set(k * 6.28, 0, 0); } else if (t < 2.7) { m.rotation.set(0, Math.sin(t * 5) * 0.4, Math.sin(t * 7) * 0.16); m.position.y = 0.36; h.mood || (h.eyes.forEach(e => e.pu.rotation.set(-0.8, 0, 0))); } else { const k = (t - 2.7) / 0.9; m.position.set(1.7 * k, 0.36 + k * 0.5 - k * k * 1.2, -1.05 + k * 0.4); m.rotation.z = -k * 5; m.scale.setScalar(0.42 * (1 - Math.max(0, k - 0.7) * 3)); return; } m.scale.setScalar(0.42); });
    if (ty === 'duck') this.sfx('quack', h);
  }
  pad(it) { const p = this.city.prop('base', it.hx, it.hz, { s: it.r, y: 0.2 }); p.sy = 1 / it.r; this.pads = [...(this.pads || []), { p, it }]; }
  gulp(h) { // 蛇吞象：接手当前卡住的目标，否则找可越级目标，再没有就上巨型甜甜圈
    const c = this.S(h).ch; if (c) { if (c.phase !== 'in' && c.phase !== 'wait') return false; c.kind = 'gift'; c.got++; c.left = this.win; if (c.got >= c.need) c.won = true; this.emit('challenge', { ch: c }); return true; }
    let best = null, bs = -1; const R = 26 + h.r * 3; for (const [it, d] of this.near(h, R)) { const nd = it.r * NEED; if (it.linked || nd <= h.r || nd > h.r * T.GIFT || it.pts < 6) continue; const s = (it === h.lock?.it ? 900 : 0) + (h.pref && CATS[h.pref].includes(it.type) ? 500 : 0) + (it.type === 'fountain' ? 60 : 0) + it.pts - d; if (s > bs) { bs = s; best = it; } }
    if (!best) { best = this.city.prop('donut', h.x + h.r * 2.2, h.z + 1, { s: h.r * 1.16, label: 'prop' }); this.start(h, best, 'gift'); return true; }
    const it = best; this.city.hold(it); this.S(h).go = { it, t: 0, x: h.x, z: h.z }; h.noEat = true; this.stage.route([[h.x, h.z], [it.x, it.z]], h.color, 1.4); return true;
  }

  /* ---------- 礼物技能（返回 true 表示结束） ---------- */
  tongue(h, n) {
    const a = { n, t: 0, i: 0, first: true }; const next = () => { const R = T.suck(h.r) * 2, l = this.lockOf(h); let b = null, bs = -1e9; for (const [it, d] of this.near(h, R)) { if (!this.edible(h, it) || (it !== l && it.r > Math.max(0.95, h.r * 0.85))) continue; const s = (it === l ? 1e4 : 0) + it.pts * 3 - d; if (s > bs) { bs = s; b = it; } } if (b) this.city.hold(b); else { const an = Math.random() * 6.28; b = this.city.prop('lamp', h.x + Math.cos(an) * (h.r + 3), h.z + Math.sin(an) * (h.r + 3), { label: 'prop', s: 0.8 + h.r * 0.08 }); } a.it = b; a.x = b.x; a.z = b.z; a.t = 0; a.hit = false; a.y = Math.min(b.h * 0.55, 3); h.look = b; this.sfx('boing', h, a.i++); };
    a.obj = this.stage.tongue(h.color); next();
    a.step = dt => {
      a.t += dt; const quick = a.i > 1, t0 = quick ? 0 : 0.1, t1 = quick ? 0.1 : 0.35, t2 = quick ? 0.25 : 0.6, it = a.it, from = [h.x, 0.1, h.z], tw = [a.x, a.y, a.z]; let p;
      if (a.t < t1) { const u = out(clamp((a.t - t0) / (t1 - t0), 0, 1)); p = [h.x + (tw[0] - h.x) * u, 0.1 + tw[1] * u, h.z + (tw[2] - h.z) * u]; }
      else { const u = clamp((a.t - t1) / (t2 - t1), 0, 1), e = u * u; it.x = a.x + (h.x - a.x) * e; it.z = a.z + (h.z - a.z) * e; it.lift = Math.sin(u * 3.14) * 1.2; const an = Math.atan2(a.z - h.z, a.x - h.x); it.tiltX = Math.sin(an) * u * 1.1; it.tiltZ = -Math.cos(an) * u * 1.1; it.dirty = true; p = [it.x, a.y * (1 - e * 0.8) + it.lift, it.z]; }
      a.obj.obj.visible = a.t > t0 && !a.hit; a.obj.obj.userData.set(from, p, 0.16 + h.r * 0.075);
      if (a.t >= t2 && !a.hit) { a.hit = true; this.g.swallow(h, it); h.chomp = 1; if (it.type === 'lamp') { h.flash = 0.25; this.sfx('switch', h); } if (it.type === 'bin') this.stage.wear(this.city, h, 'lid', 1, (u, dt, m) => { m.scale.setScalar(0.7); m.rotation.y = u * 6; }); if (a.i === 3) this.stage.wave(h, h.r, h.r * 1.8, 0.3, '#ffffff'); if (--a.n % T.GRABS === 0) this.food(h, ['icecone'], Math.round(T.CANDY[0] + h.score * T.CANDY[1])); if (a.n > 0) { next(); return; } }
      if (a.t >= 0.8 || (a.hit && quick)) { a.done = true; return true; }
    };
    a.cancel = () => { this.stage.kill(a.obj); h.look = null; if (!a.hit) this.city.release(a.it); }; return a;
  }
  blocked(h, x, z, skip) { const dx = x - h.x, dz = z - h.z, L = dx * dx + dz * dz || 1; for (const o of this.city.items) { if (o === skip || !o.solid || o.state !== IDLE || o.pts < BUILD || o.r * NEED <= h.r) continue; const u = clamp(((o.x - h.x) * dx + (o.z - h.z) * dz) / L, 0, 1); if (hyp(h.x + dx * u - o.x, h.z + dz * u - o.z) < o.r * 0.85 + h.r * 0.35) return true; } return this.g.holes.some(o => o !== h && !o.dead && o.r > h.r * 1.15 && hyp(o.x - x, o.z - z) < o.r + h.r); }
  // 打嗝火箭：四个越来越大的嗝 → 憋红脸 → 崩上天 → 砸坑
  dash(h) {
    const BURPS = 4, HOLD = 0.45 + 0.85 * BURPS, UP = HOLD + 0.95, DOWN = UP + 1.15, END = DOWN + 0.8, a = { t: 0, leg: -1, it: null, end: END }; this.buff(h, 'dash'); h.ctl = { x: 0, z: 0 }; h.mood = 'shut'; let dir = [h.lx, h.lz];
    const plan = () => { const L = 15 + h.r * 2.6, l = this.lockOf(h), c = []; for (const [it, d] of this.near(h, L)) if (this.edible(h, it) && d < L && d > 0.5) c.push([it, d]); c.sort((p, q) => q[0].pts - p[0].pts); let b = null, bs = -1e9; for (const [it, d] of c.slice(0, 40)) { let den = 0; for (const [o] of c) if (o !== it && hyp(o.x - it.x, o.z - it.z) < 7) den += o.pts; const s = (it === l ? 1e4 : 0) + it.pts * 2 + den * 0.5 - d * 0.2; if (s > bs && !this.blocked(h, it.x, it.z, it)) { bs = s; b = it; } } a.next = b; if (b) this.stage.route([[h.x, h.z], [b.x, b.z]], h.color, 0.8); };
    // 落点：附近可吃分值最密的地方，避开更大的黑洞
    const spot = () => { const L = 24 + h.r * 2, R = h.r * T.SLAM.range, c = []; for (const [it, d] of this.near(h, L + R)) if (this.edible(h, it)) c.push(it); let b = [h.x, h.z], bs = -1; for (const p of c) { if (hyp(p.x - h.x, p.z - h.z) > L || this.g.holes.some(o => o !== h && !o.dead && o.tr > h.tr * 1.15 && hyp(o.x - p.x, o.z - p.z) < o.r + h.r + 3)) continue; let s = 0; for (const o of c) if (hyp(o.x - p.x, o.z - p.z) < R) s += o.pts; if (s > bs) { bs = s; b = [p.x, p.z]; } } return b; };
    plan();
    a.step = dt => {
      a.t += dt; const t = a.t;
      if (t < HOLD) {
        const leg = t < 0.45 ? -1 : Math.min(BURPS - 1, Math.floor((t - 0.45) / 0.85));
        if (leg > a.leg) { a.leg = leg; if (leg > 0) plan(); a.it = a.next?.state === IDLE ? a.next : null; a.lt = 0; if (a.it) { const x = a.it.x - h.x, z = a.it.z - h.z, l = hyp(x, z) || 1; dir = [x / l, z / l]; } h.mood = 'back'; for (let k = 0; k <= leg; k++) this.stage.puff(h.x - dir[0] * h.r * (1.1 + k * 0.5), h.r * 0.5 + 0.4, h.z - dir[1] * h.r * (1.1 + k * 0.5), -dir[0], -dir[1], h.r * (0.4 + leg * 0.17), ['#ffffff', '#fff3a8', '#ffd98a', '#c9f28a'][k]); this.sfx('burp', h, 3 - leg); h.chomp = 0.6; }
        if (leg >= 0) { a.lt += dt; const it = a.it, left = Math.max(0.05, 0.6 - a.lt); let v; if (it && it.state === IDLE) { const x = it.x - h.x, z = it.z - h.z, l = hyp(x, z) || 1; dir = [x / l, z / l]; v = Math.min(46, l / left); } else v = 16 * Math.max(0, 1 - a.lt / 0.85); h.ctl = { x: dir[0] * v, z: dir[1] * v }; h.look = { x: h.x + dir[0] * 9, z: h.z + dir[1] * 9 }; }
        const k = leg < 0 ? -0.16 : clamp(0.24 - a.lt * 0.3, 0, 1), sw = 1 + Math.max(0, leg) * 0.06, ax = Math.abs(dir[0]), az = Math.abs(dir[1]); h.sqT.x = sw * (1 + k * (ax - az * 0.5)); h.sqT.z = sw * (1 + k * (az - ax * 0.5)); h.fat = Math.max(0, leg) * 0.12;
      } else if (t < UP) { // 憋气：越胀越大、发红、发抖
        const u = (t - HOLD) / (UP - HOLD); if (!a.air) { a.air = h.air = true; h.noEat = true; h.hot = true; h.look = null; this.sfx('inhale', h); } h.ctl = { x: Math.sin(t * 70) * 7 * u, z: Math.cos(t * 61) * 7 * u }; h.mood = 'cross'; h.sqT.x = h.sqT.z = 1.2 + 0.35 * u + Math.sin(t * 50) * 0.03; h.fat = 0.5 + 0.9 * u; h.up = [0.1 * u, 0.1 * u];
        if (Math.random() < dt * 16) this.fx.add({ x: h.x + (Math.random() - 0.5) * h.r * 2, y: h.r, z: h.z, vx: (Math.random() - 0.5) * 3, vz: (Math.random() - 0.5) * 3, vy: 5, g: -2, size: h.r * 0.09, life: 0.6, c: [1, 1, 1] });
      } else if (t < DOWN) { // 升空
        const u = (t - UP) / (DOWN - UP); if (!a.fly) { a.fly = true; [a.tx, a.tz] = spot(); a.x0 = h.x; a.z0 = h.z; h.hot = false; h.mood = 'wide'; h.up = [0, 0]; h.fat = 0; this.sfx('bigburp', h); this.fx.dust(h.x, h.z, h.r * 1.4, [0.8, 0.95, 0.5]); for (let k = 0; k < 4; k++) this.stage.wave(h, h.r * (0.6 + k * 0.3), h.r * (2.4 + k * 0.7), 0.6 + k * 0.12, k % 2 ? '#fff3a8' : '#c9f28a'); this.stage.target(a.tx, a.tz, h.r * T.SLAM.range * 0.6, DOWN - UP); h.wall.material.side = THREE.DoubleSide; h.wall.material.needsUpdate = true; h.lip.visible = true; }
        const e = ease(u), H = 14 + h.r * 2.6; h.ctl = { x: 0, z: 0 }; h.vx = h.vz = 0; h.x = a.x0 + (a.tx - a.x0) * e; h.z = a.z0 + (a.tz - a.z0) * e; h.y = u < 0.72 ? H * out(u / 0.72) : H * (1 - ((u - 0.72) / 0.28) ** 2); h.sqT.x = h.sqT.z = u < 0.3 ? 0.78 : u > 0.72 ? 0.85 : 1.05; if (u > 0.6 && !a.wh) { a.wh = true; h.mood = 'back'; this.sfx('whistle', h); }
        if (u < 0.65 && (a.pf = (a.pf || 0) - dt) <= 0) { a.pf = 0.07; for (let k = 0; k < 2; k++) this.fx.add({ x: h.x + (Math.random() - 0.5) * h.r, y: Math.max(0.5, h.y - h.r), z: h.z + (Math.random() - 0.5) * h.r, vx: (Math.random() - 0.5) * 4, vz: (Math.random() - 0.5) * 4, vy: -4, g: 0, size: h.r * 0.24, life: 0.8, c: k ? [0.86, 0.97, 0.6] : [1, 0.98, 0.8], drag: 1.5 }); }
      } else { // 砸坑
        if (!a.hit) { a.hit = true; this.land(h); h.mood = 'dizzy'; const R = h.r * T.SLAM.range, c = []; for (const [it, d] of this.near(h, R)) { if (this.edible(h, it, 1.1) && !it.linked) c.push([it, d]); else if (it.h > 3) it.wob = 1; } c.sort((p, q) => q[0].pts - p[0].pts); c.slice(0, T.SLAM.max).forEach(([it], i) => this.pull(h, it, 0.35 + i * 0.035, 3 + h.r * 0.5)); a.n = Math.min(c.length, T.SLAM.max); this.stage.crater(h.x, h.z, h.r * 1.5); this.fx.dust(h.x, h.z, h.r * 1.8, [1, 0.9, 0.75]); this.stage.wave(h, h.r, R * 1.7, 0.55, '#ffffff'); this.sfx('slam', h); h.chomp = 1; this.emit('slam', { hole: h, n: a.n }); }
        const u = (t - DOWN) / (END - DOWN); h.ctl = { x: 0, z: 0 }; h.sqT.x = h.sqT.z = 1 + 0.4 * (1 - u) * Math.cos(u * 14); h.fat = -0.3 * (1 - u);
      }
      return t >= END;
    };
    a.cancel = () => { this.land(h); this.free(h); }; return a;
  }
  land(h) { h.y = 0; h.air = false; h.hot = false; h.noEat = false; h.up = [0, 0]; if (h.wall.material.side !== THREE.BackSide) { h.wall.material.side = THREE.BackSide; h.wall.material.needsUpdate = true; } }
  free(h) { h.noEat = false; h.look = null; h.mood = ''; h.sqT = { x: 1, z: 1 }; h.fat = 0; if (!h.stuck) h.ctl = null; }
  twin(h) { // 两只分身，各走一侧
    h.twins = []; const l = [this.one(h, 1), this.one(h, -1)]; let n = 0; this.sfx('split', h);
    return { step: dt => { for (const a of l) if (!a.over && a.step(dt)) { n += a.bag.length; a.cancel(); a.over = true; } if (l.every(a => a.over)) { this.emit('twinBack', { hole: h, n }); return true; } }, cancel: () => { for (const a of l) if (!a.over) { a.cancel(); a.over = true; } h.twins = null; } };
  }
  one(h, sd) {
    const w = new Hole(this.g.scene, { ...h.user, twin: true }, h.color), a = { t: 0, bag: [], it: null, w }; w.odd = true; w.x = h.x; w.z = h.z; w.owner = h; const R = Math.max(1.2, h.r * 0.72); h.twins.push(w); const an = Math.atan2(h.lx, h.lz) + 1.6 * sd;
    a.step = dt => {
      a.t += dt; const t = a.t; w.tr = t < 0.3 ? 0.4 : R; w.born = 9; let tx, tz, v;
      if (t < 0.9) { const u = clamp((t - 0.3) / 0.6, 0, 1); w.x = h.x + Math.sin(an) * (h.r + R + 1.5) * out(u); w.z = h.z + Math.cos(an) * (h.r + R + 1.5) * out(u); w.y = Math.sin(u * 3.14) * 2.4; }
      else if (t < 13.8) {
        w.y = 0; if ((!a.it || a.it.state !== IDLE) && a.bag.length < T.TWIN_BAG) { let bs = -1; a.it = null; for (const [it, d] of this.near(w, 42)) if (it.r * NEED <= h.r * 1.15 && !it.linked && !(it.safe > this.t) && hyp(it.x - h.x, it.z - h.z) > h.r + 1) { const s = it.pts / (d + 3); if (s > bs) { bs = s; a.it = it; } } }
        if (a.it) { tx = a.it.x; tz = a.it.z; v = 23; if (hyp(tx - w.x, tz - w.z) < Math.max(0.5, w.r - a.it.r * 0.35)) { const it = a.it; this.city.eat(it, w); w.chomp = 1; w.fat = Math.min(1.6, 0.2 * (a.bag.length + 1)); a.bag.push(it); a.it = null; this.sfx('pop', h, a.bag.length); } } else { tx = w.x + Math.sin(an) * 9; tz = w.z + Math.cos(an) * 9; v = 6; }
      } else { const left = 14.95 - t; if (!a.back) { a.back = true; this.stage.route([[w.x, w.z], [h.x, h.z]], h.color, 1); } w.y = 0; tx = h.x; tz = h.z; const d = hyp(tx - w.x, tz - w.z); v = d / Math.max(0.05, left); w.mood = h.mood || 'wide'; }
      if (tx != null) { const x = tx - w.x, z = tz - w.z, l = hyp(x, z) || 1, m = Math.min(l, v * dt); w.vx = x / l * v; w.vz = z / l * v; w.x += x / l * m; w.z += z / l * m; }
      if (t >= 15 || (t > 13.8 && hyp(h.x - w.x, h.z - w.z) < h.r * 0.5)) { a.home = true; for (const it of a.bag) { const pts = this.g.gain(h, it.pts); this.emit('eat', { hole: h, item: it, pts }); } h.chomp = 1; this.stage.wave(h, h.r, h.r * 1.7, 0.4, h.color); this.sfx('thud', h); h.eaten += a.bag.length; return true; }
    };
    a.cancel = () => { if (!a.home) for (const it of a.bag) this.city.regrow(it); a.bag = []; w.dispose(); }; return a;
  }
  // 恋爱脑：物件长出爱心眼，排成一队蹦着追黑洞，轮流跳进洞里
  boom(h) {
    const Q = T.LOVE, a = { t: 0, line: [], n: 0, rec: 0.6, jump: 1.7, trail: [[h.x, h.z]], love: true }; this.buff(h, 'boom'); h.mood = 'love'; this.sfx('kiss', h); for (let k = 0; k < 3; k++) this.stage.wave(h, h.r, T.suck(h.r) * Q.range * (0.6 + k * 0.2), 0.6 + k * 0.15, k % 2 ? '#ffb3d4' : '#ff4f8b');
    const charm = it => { if (!it.prop) this.city.hold(it); it.eyes = this.stage.loveEyes(it, this.yaw); a.line.push({ it, ph: Math.random() * 3, born: a.t }); for (let i = 0; i < 5; i++) this.fx.add({ x: it.x, y: Math.min(it.h, 6), z: it.z, vx: (Math.random() - 0.5) * 5, vz: (Math.random() - 0.5) * 5, vy: 5, g: 6, size: 0.12 + it.r * 0.06, life: 0.7, c: [1, 0.35, 0.6] }); };
    const free = o => { this.stage.kill(o.it.eyes); o.it.eyes = null; };
    // 沿黑洞走过的路往回数 d 米的位置
    const back = d => { const T0 = a.trail; let [x, z] = [h.x, h.z]; for (let i = T0.length - 1; i >= 0; i--) { const [px, pz] = T0[i], l = hyp(px - x, pz - z); if (l >= d && l > 0) return [x + (px - x) * d / l, z + (pz - z) * d / l]; d -= l; x = px; z = pz; } return [x - h.lx * d, z - h.lz * d]; };
    a.step = dt => {
      a.t += dt; const t = a.t, last = a.trail.at(-1); h.mood = 'love'; if (hyp(h.x - last[0], h.z - last[1]) > 1) { a.trail.push([h.x, h.z]); if (a.trail.length > 160) a.trail.shift(); }
      if (t > a.rec && t < Q.time - 2 && a.line.length < Q.line) { // 招募新的追求者，优先值钱的
        a.rec = t + (t < 1.6 ? 0.1 : Q.recruit); const R = T.suck(h.r) * Q.range, l = this.lockOf(h); let b = null, bs = -1e9; for (const [it, d] of this.near(h, R)) { if (it.linked || !this.edible(h, it, 1.2)) continue; const s = (it === l ? 1e4 : 0) + it.pts - d * 0.35; if (s > bs) { bs = s; b = it; } } if (b) charm(b);
      }
      if (t > 1.5 && !a.line.length && !a.n && !a.shown) { a.shown = true; for (let i = 0; i < 3; i++) charm(this.city.prop('cone', h.x + Math.cos(i * 2.1) * (h.r + 4), h.z + Math.sin(i * 2.1) * (h.r + 4), { s: 1.5, label: i ? null : 'prop' })); }
      const end = t > Q.time - 1.6; if (t > a.jump && a.line.length) { const o = a.line.find(o => !o.j && t - o.born > 0.8 && hyp(o.it.x - h.x, o.it.z - h.z) < h.r * 1.5 + o.it.r * (o.f || 1) + 5); if (o) { a.jump = t + (end ? 0.12 : Q.jump); o.j = 0.001; o.x = o.it.x; o.z = o.it.z; o.y = o.it.lift || 0; this.sfx('hop', h, 4); } }
      let d = h.r * 1.15 + 0.6;
      for (const o of [...a.line]) {
        const it = o.it; it.dirty = true; o.f = (o.f ?? 1) + (Math.min(1, h.r * 0.5 / it.r) - (o.f ?? 1)) * Math.min(1, dt * 5); const f = o.f, r = it.r * f; // 大件心动后缩成小号，队伍才看得清
        if (o.j) { o.j += dt / 0.55; const u = Math.min(1, o.j), H = 2.5 + r * 1.2 + h.r * 0.5; it.x = o.x + (h.x - o.x) * u; it.z = o.z + (h.z - o.z) * u; it.lift = o.y * (1 - u) + Math.sin(u * 3.14) * H; it.sy = f * (1 + Math.sin(u * 3.14) * 0.22); it.sx = f * (1 - Math.sin(u * 3.14) * 0.1); if (u >= 1) { it.big = f; it.lift = 0; free(o); a.line.splice(a.line.indexOf(o), 1); if (!it.prop) a.n++; this.g.swallow(h, it); this.fx.burst(h.x, 1, h.z, '#ff4f8b', 6, 0.7 + h.r * 0.12); } continue; }
        d += r; const [x, z] = back(d); d += r + 0.5; const w = t - o.born; if (w < 0.35) { it.sy = f * (1 + Math.sin(w * 18) * 0.15); it.sx = f; continue; } // 先愣一下，心动
        const dx = x - it.x, dz = z - it.z, l = hyp(dx, dz), v = Math.min(l, (13 + h.r * 1.4 + l * 1.3) * dt); if (l > 0.01) { it.x += dx / l * v; it.z += dz / l * v; }
        o.ph += dt * (7.5 - Math.min(3, r * 0.5)); const b = Math.abs(Math.sin(o.ph)); it.lift = b * (0.7 + r * 0.6); it.sy = f * (0.84 + b * 0.28); it.sx = f * (1.08 - b * 0.14); it.tiltZ = Math.sin(o.ph) * 0.09;
      }
      if (t >= Q.time || (end && !a.line.length && t > Q.time - 0.6)) { this.fx.burst(h.x, 2, h.z, '#ff4f8b', 40, 1.6 + h.r * 0.15); this.stage.wave(h, h.r, h.r * 3.5, 0.6, '#ff4f8b'); this.emit('boomEnd', { hole: h, n: a.n }); return true; }
    };
    a.cancel = () => { for (const o of a.line) { free(o); this.city.release(o.it); } a.line = []; this.free(h); }; return a;
  }
  tour(h) {
    const V = this.voteT, a = { t: 0, votes: new Map(), n: 0, V, h }; let b = null, bd = 1e9; for (let i = 1; i < N; i++) for (let j = 1; j < N; j++) { const d = hyp(node(i) - h.x, node(j) - h.z); if (d < bd) { bd = d; b = [i, j]; } }
    const y = this.yaw(), sx = Math.cos(y), sz = -Math.sin(y), axis = Math.abs(sx) >= Math.abs(sz) ? [Math.sign(sx), 0] : [0, Math.sign(sz)]; a.hub = [node(b[0]), node(b[1])];
    a.ends = [-1, 1].map(s => [a.hub[0] + axis[0] * s * PITCH, a.hub[1] + axis[1] * s * PITCH]); a.lines = [this.stage.route([[h.x, h.z], a.hub], h.color), ...a.ends.map((e, i) => this.stage.route([a.hub, e], i ? '#ff8a2b' : '#1fc4d6'))];
    a.food = s => { let n = 0; const [ex, ez] = a.ends[s]; for (const it of this.city.items) if (this.edible(h, it)) { const u = clamp(((it.x - a.hub[0]) * (ex - a.hub[0]) + (it.z - a.hub[1]) * (ez - a.hub[1])) / PITCH ** 2, 0, 1); if (hyp(it.x - a.hub[0] - (ex - a.hub[0]) * u, it.z - a.hub[1] - (ez - a.hub[1]) * u) < T.suck(h.r) * 1.5) n++; } return n; };
    a.count = () => { const c = [0, 0]; for (const s of a.votes.values()) c[s]++; return c; };
    a.hat = this.stage.wear(this.city, h, 'chef', 99, (u, dt, m) => { a.ht = (a.ht ?? 0) + (1 + a.n * 0.045 - (a.ht ?? 0)) * Math.min(1, dt * 9); const r = Math.min(1, a.t / 1.2); m.position.y = 0.42 - (1 - r) * 1.2; m.rotation.y = (1 - r) * 14; const f = clamp((a.t - V - 15) / 0.5, 0, 1); m.position.z = -1.05 + (f < 0.5 ? f : 0.5) * 0.9; m.position.y += f > 0.5 ? (f - 0.5) * 9 : -f * 0.3; m.scale.set(0.95, 0.95 * a.ht, 0.95); });
    a.go = (tx, tz, left) => { const x = tx - h.x, z = tz - h.z, l = hyp(x, z), v = Math.min(l / Math.max(0.08, left), 40); h.ctl = l > 0.05 ? { x: x / l * v, z: z / l * v } : { x: 0, z: 0 }; };
    a.step = dt => {
      a.t += dt; const t = a.t; if (t < 1.2) h.ctl = { x: 0, z: 0 }; else if (t < V) a.go(...a.hub, V - 0.4 - t);
      if (t >= V && a.side == null) { const c = a.count(); if (c[0] !== c[1]) a.side = c[0] > c[1] ? 0 : 1; else { const f = [a.food(0), a.food(1)]; a.side = f[1] > f[0] ? 1 : 0; }
        const s = a.side ? 1 : -1; let p = [b[0] + axis[0] * s, b[1] + axis[1] * s], d = [axis[0] * s, axis[1] * s]; a.path = [p]; while (a.path.length < 6) { const o = [d, [-d[1], d[0]], [d[1], -d[0]]].filter(q => p[0] + q[0] >= 0 && p[0] + q[0] <= N && p[1] + q[1] >= 0 && p[1] + q[1] <= N); d = o[a.path.length % 2 && o.length > 1 ? 1 + Math.floor(Math.random() * (o.length - 1)) : 0]; p = [p[0] + d[0], p[1] + d[1]]; a.path.push(p); } a.path = a.path.map(q => [node(q[0]), node(q[1])]); a.lines.push(this.stage.route(a.path, h.color)); a.e0 = h.eaten; this.buff(h, 'tour'); this.stage.kill(a.lines[0]); this.stage.kill(a.lines[2 - a.side]); this.sfx('bell', h); this.emit('tourGo', { hole: h, side: a.side, c }); }
      if (a.side != null) { const v = 13 + h.r * 0.5, q = a.path[0]; if (hyp(q[0] - h.x, q[1] - h.z) < 1.5 && a.path.length > 1) a.path.shift(); const [x, z] = a.path[0]; a.go(x, z, Math.max(0.1, hyp(x - h.x, z - h.z) / v)); a.n = Math.min(16, h.eaten - a.e0); }
      return t >= V + 15.5;
    };
    a.cancel = () => { a.lines.forEach(l => this.stage.kill(l)); this.stage.kill(a.hat); this.free(h); a.over = true; }; h.tour = a; return a;
  }
  vote(user, side) { let ok = 0; for (const h of this.g.holes) { const a = h.sk?.on.main; if (a?.votes && a.side == null) { a.votes.set(user.id, side); ok = 1; } } if (!ok) this.say(user, 'noVote'); else this.emit('voted', { user, side }); }
  pizza(h) {
    let b = null, bd = 1e9; for (let i = 1; i < N; i++) for (let j = 1; j < N; j++) { const x = node(i), z = node(j); if (this.shows.some(s => s.x === x && s.z === z)) continue; const d = hyp(x - h.x, z - h.z); if (d < bd) { bd = d; b = [x, z]; } }
    const [x, z] = b, Y = 6.5, a = { t: 0, x, z, h, by: new Map(), minis: [], props: [], user: h.user }; this.shows.push(a); const { city } = this;
    const add = (ty, i, r, da, s, dy = 0) => { const p = city.prop(ty, x, z, { s }); a.props.push(Object.assign(p, { i, pr: r, da, dy })); return p; };
    for (let i = 0; i < 6; i++) { add('slice', i, 0, 0, 1); add('crust', i, 0, 0, 1); add(['houseA', 'shopDonut', 'houseB', 'shopBurger', 'aptB', 'shopCafe'][i], i, 6.4, 0, 0.33); add('tree', i, 4, -0.3, 0.42); add('pine', i, 7.6, 0.4, 0.42); add('blossom', i, 7.6, -0.4, 0.4); }
    const mark = add('clock', 0, 0, 0, 0.42); mark.center = true; const boss = new Hole(this.g.scene, { ...h.user, twin: true }, h.color).onTray(); boss.x = x; boss.z = z; boss.tr = 0.05; boss.r = 0.05; boss.born = 9; a.boss = boss; this.sfx('box', h); this.emit('pizza', { show: a });
    a.bite = (user, color) => { if (a.t < 0.3 || a.t > 10 || a.by.has(user.id)) return false; a.by.set(user.id, { user, color }); if (a.minis.length < 12 && !a.minis.some(m => m.color === color && a.minis.length > 7)) { const m = new Hole(this.g.scene, { ...user, twin: true }, color).onTray(); m.tr = 1.05; m.k = a.minis.length; m.born = 9; a.minis.push(m); } this.sfx('pop', null, a.by.size); return true; };
    a.step = dt => {
      a.t += dt; const t = a.t, up = t < 0.5 ? out(t / 0.5) : t > 11.4 ? 1 - ease((t - 11.4) / 0.6) : 1, y = -3 + (Y + 3) * up, open = clamp((t - 0.5) / 1.1, 0, 1), sp = out(open) * 0.75, spin = (1 - out(Math.min(1, t / 1.6))) * 1.2; a.y = y;
      for (const p of a.props) { const an = p.i * Math.PI / 3 + p.da / 1 + spin, base = p.i * Math.PI / 3 + spin; if (p.center) { const g = clamp((t - 1.7) / 1, 0, 1); p.x = x; p.z = z; p.y = y + 0.1; p.drop = g * g * 13; p.rot = g * 5; p.sx = p.sy = 1 - g * 0.5; if (g >= 1) { p.sx = p.sy = 0.001; } continue; } const rr = p.pr; p.x = x + Math.sin(an) * rr + Math.sin(base) * sp; p.z = z + Math.cos(an) * rr + Math.cos(base) * sp; p.y = y + 0.05 + Math.sin(open * 3.14) * (0.3 + 0.25 * Math.sin(t * 9 + p.i)); p.rot = p.pr ? an : base; p.tiltZ = p.pr ? Math.sin(t * 10 + p.i * 2) * 0.12 * Math.sin(open * 3.14) : 0; const s = Math.min(1, t / 0.4) * (t > 11.4 ? up : 1); p.sx = p.sy = Math.max(0.01, s); }
      boss.tr = t < 1.5 ? 0.05 : t > 11.4 ? 0.05 : 2.5; boss.y = y + 0.1; if (t > 1.7 && !a.bit) { a.bit = true; boss.chomp = 1; boss.mood = 'wide'; this.sfx('swallow', h); } if (t > 2.8 && !a.star) { a.star = true; boss.mood = 'star'; h.star = true; this.fx.burst(x, y + 2, z, h.color, 30, 1.6); }
      if (t > 10 && !a.burp) { a.burp = true; if (!h.dead && this.g.phase === 'play') { this.buff(h, 'pizza'); this.emit('king', { hole: h }); } for (const id of a.by.keys()) { const o = this.g.find(id); if (o && o !== h) this.buff(o, 'bite'); } [boss, ...a.minis].forEach((m, i) => { m.chomp = 1; this.stage.puff(m.x, y + 1.5, m.z, 0, 0.01, m.r * 0.6); }); this.sfx('choir'); }
      a.minis.forEach((m, i) => { const n = Math.max(6, a.minis.length), an = i / n * 6.283 + 0.5, r = 8.1; m.x = x + Math.sin(an) * r; m.z = z + Math.cos(an) * r; m.y = y + 0.15; if (t > 11.4) m.tr = 0.05; m.look = boss; }); return t >= 12;
    };
    a.cancel = () => { for (const p of a.props) city.drop(p); boss.dispose(); a.minis.forEach(m => m.dispose()); this.shows = this.shows.filter(s => s !== a); }; return a;
  }
  bite(user) { const o = this.g.find(user.id); let ok = false; for (const s of [...this.shows].sort((a, b) => b.t - a.t)) if (s.bite(user, o?.color || ['#ff4f7b', '#1fc4d6', '#ffc91f', '#35cf7c'][user.id.length % 4])) { ok = true; if (o) o.star = true; break; } this.say(user, ok ? 'bit' : this.shows.length ? 'bitDup' : 'noBite'); }

  /* ---------- 调度 ---------- */
  // 需要被行人避让、参与绘制更新的额外黑洞
  extras() { const l = []; for (const h of this.g.holes) if (h.twins) for (const w of h.twins) if (w.group.parent) l.push(w); return l; }
  step(dt) {
    this.t += dt; const play = this.g.phase === 'play', { stage } = this;
    for (const h of this.g.holes) {
      const s = h.sk; if (!s) continue; if (h.dead) { this.clear(h, true); continue; } if (!play) continue;
      this.stepBuffs(h, s, dt); if (s.jobs) for (const j of [...s.jobs]) if (j.step(dt)) s.jobs.splice(s.jobs.indexOf(j), 1);
      if (s.go) { const g = s.go; g.t += dt; const u = Math.min(1, g.t / 0.9), d = hyp(g.it.x - h.x, g.it.z - h.z), stop = h.r * 0.55 + g.it.r * 0.6; h.look = g.it; const v = d > stop ? Math.min(60, (d - stop) / Math.max(0.05, 0.9 - g.t) + 3) : 0; h.ctl = { x: (g.it.x - h.x) / (d || 1) * v, z: (g.it.z - h.z) / (d || 1) * v }; if (d <= stop + 0.3 || g.t > 1.6) { s.go = null; h.noEat = !!s.on.main && !(s.on.main.votes && s.on.main.side == null); h.look = null; this.city.release(g.it); this.start(h, g.it, 'gift'); } }
      if (s.ch) this.stepCh(s.ch, dt); const stuck = !!(s.ch || s.go);
      for (const lane in s.on) { const a = s.on[lane]; if (!a || (stuck && lane !== 'twin')) continue; if (a.step(dt)) { a.cancel(); s.on[lane] = null; } }
      for (const e of [...s.q]) {
        const G = GIFTS[e.key]; if (this.t < e.at) continue; if (this.g.time < this.dur(e.key) + 0.4) { s.q.splice(s.q.indexOf(e), 1); this.stash(h.user, e.key, e.n); this.say(h.user, 'giftNext', e.key); continue; }
        if (!e.go && !(e.key === 'gulp' && s.ch) && !this.onAir(h) && this.t - e.at < 2.4) continue; e.go = true; s.rec ||= { tr: h.tr, n: h.eaten };
        if (e.key === 'gulp') { if (s.go || h.air || s.on.main?.t < 0.1 || !this.gulp(h)) continue; this.sfx('gift', h); if (--e.n <= 0) s.q.splice(s.q.indexOf(e), 1); continue; }
        if (s.on[G.lane] || (e.key === 'pizza' && this.shows.some(p => p.h === h)) || (stuck && G.lane !== 'twin' && G.lane !== 'pizza')) continue; this.sfx('gift', h);
        if (e.key === 'tongue') { s.on.tongue = this.tongue(h, e.n * T.GRABS); e.n = 0; } else { const a = this[e.key](h); if (e.key !== 'pizza') s.on[G.lane] = a; e.n--; } this.emit('cast', { hole: h, key: e.key }); if (e.n <= 0) s.q.splice(s.q.indexOf(e), 1);
      }
      h.busy = !!(s.ch || s.go || s.on.main || s.on.twin || s.on.tongue || h.armor);
      // 礼物战报：全部演完后汇总这一轮长大多少、吃了多少
      const run = s.go || s.ch?.kind === 'gift' || s.on.main || s.on.twin || s.on.tongue || s.bufs?.some(b => b.key !== 'bite') || this.shows.some(p => p.h === h); if (s.rec && !run && !s.q.length && !s.jobs?.length) { this.emit('report', { hole: h, d: (h.tr - s.rec.tr) * 2, n: h.eaten - s.rec.n }); s.rec = null; }
    }
    for (const h of this.extras()) h.update(dt, this.yaw(), false, this.g.t); for (const a of [...this.shows]) if (a.step(dt)) a.cancel();
    for (const s of this.shows) { s.boss.update(dt, this.yaw(), false, this.g.t); s.minis.forEach(m => m.update(dt, this.yaw(), false, this.g.t)); }
    if (this.pads) this.pads = this.pads.filter(({ p, it }) => { const live = it.state === GONE || it.state === 1; if (!live) this.city.drop(p); return live; });
    stage.update(dt);
  }
  // 当前正在演出的技能（给名牌显示）
  showing(h) { const s = h.sk; if (!s) return null; const r = { q: s.q }; if (s.ch?.kind === 'gift' || s.go) r.key = 'gulp'; else for (const [l, k] of [['main', null], ['twin', 'twin'], ['tongue', 'tongue']]) if (s.on[l]) { r.key = k || (s.on.main.votes ? 'tour' : s.on.main.love ? 'boom' : 'dash'); break; } const bf = (s.bufs || []).filter(b => b.key !== 'bite' && b.key !== 'dash').sort((a, b) => GIFTS[b.key].cost - GIFTS[a.key].cost)[0]; if (bf && (!r.key || r.key === bf.key || GIFTS[bf.key].cost >= GIFTS[r.key].cost)) { r.key = bf.key; r.left = bf.t; r.u = bf.t / bf.T; } if (!r.key && this.shows.some(p => p.h === h)) r.key = 'pizza'; if (!r.key && s.q[0]) r.key = s.q[0].key; r.n = s.q.reduce((n, e) => n + (e.key === r.key ? e.n : 0), 0) + (r.key === 'tongue' && s.on.tongue ? s.on.tongue.n : 0); return r.key ? r : null; }
  // 撤下某个黑洞的全部技能；out：被吞出局，未执行的礼物留到重新加入
  clear(h, out) {
    const s = h.sk; if (!s) return; for (const j of s.jobs || []) if (j.it) this.city.release(j.it); s.jobs = []; if (s.go) this.city.release(s.go.it); s.go = null;
    if (s.ch) { const c = s.ch; if (c.phase !== 'ok' && !c.freed) { c.it.lift = 0; this.city.release(c.it); } this.endCh(c); }
    for (const l in s.on) { s.on[l]?.cancel(); s.on[l] = null; } if (s.q.length && out) this.say(h.user, 'giftJoin', s.q[0].key); for (const e of s.q) this.stash(h.user, e.key, e.n); s.q = []; for (const b of s.bufs || []) this.stage.kill(b.aura); s.bufs = []; s.rec = null; h.boost = h.speed = 1; h.dye = ''; h.armor = false; this.free(h); h.busy = false; h.lock = null;
  }
  // 终场：未落口的全部释放，未执行的礼物留到下一局
  endRound() {
    for (const h of this.g.holes) this.clear(h); for (const a of [...this.shows]) a.cancel();
    this.open = []; this.stage.clear(); for (const { p } of this.pads || []) this.city.drop(p); this.pads = [];
  }
}
