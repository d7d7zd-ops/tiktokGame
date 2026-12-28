// 礼物技能与免费挑战。原则：
//  · 物件先预留（HELD）再结算，每件最多结算一次；真正落口才加分，礼物从不直接给分
//  · 局末按完整时长提前停推，执行不完的礼物留到下一局
import { IDLE, HELD, GONE, N, PITCH, HALF, ROAD, BLOCK, EDGE } from './city.js';
import { Hole } from './hole.js';
import { basic, STAGE_GEO } from './stage.js';
import * as THREE from 'three';
import { GIFTS, TUNE as T, NEED, CATS, BUFFS, giftKey } from './gifts.js';

const hyp = Math.hypot, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = u => u < 0.5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2, out = u => 1 - (1 - u) ** 3;
const BUILD = 35, node = k => -HALF + ROAD / 2 + k * PITCH;
const VEH = new Set(CATS.car);

export class Skills {
  constructor(game, opt) {
    this.g = game; this.city = game.city; this.fx = game.fx; this.stage = opt.stage; this.sfx = opt.sfx || (() => { }); this.onAir = opt.onAir || (() => true); this.hold = opt.hold || (() => false); this.yaw = opt.yaw || (() => 0.6);
    this.win = Math.max(T.WINDOW, (opt.delay || 0) + 3);
    this.pend = new Map(); this.streaks = new Map(); this.seen = new Set(); this.users = new Map(); this.cd = new Map(); this.open = []; this.no = 0; this.t = 0; this.finds = []; this.findAt = 0; this.watch = opt.watch || (() => false); this.busyCam = opt.busyCam || (() => false);
  }
  emit(k, d) { this.g.emit(k, d); }
  dur(k) { return k === 'gulp' ? this.win + 3 + BUFFS.gulp.T : GIFTS[k].dur; }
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
    const h = this.g.find(ev.user.id) || (this.g.phase !== 'rest' ? this.g.solid(this.g.join(ev.user, false, true)) : null); // 没有黑洞：送礼直接进场或复活
    if (!h || this.g.phase !== 'play') { this.stash(ev.user, key, n); this.say(ev.user, this.g.phase === 'ready' ? 'giftGo' : h || this.g.phase !== 'play' ? 'giftNext' : 'giftJoin', key); return; }
    if (this.g.time < this.dur(key) + 0.5) { this.stash(ev.user, key, n); this.say(ev.user, 'giftNext', key); return; }
    this.queue(h, key, n); this.got(h, key, n);
  }
  // 收礼反馈：累计连击数，跨过档位时来一次爆点。只有表现，不影响数值
  got(h, key, n) {
    const id = key + '|' + h.user.id, o = this.streaks.get(id), S = T.STREAK, a = o && this.t < o.until ? o.n : 0, total = a + n; if (this.streaks.size > 500) for (const [k, v] of this.streaks) if (v.until < this.t) this.streaks.delete(k); this.streaks.set(id, { n: total, until: this.t + S.gap });
    const tier = S.tiers.filter(x => total >= x).length, up = tier > S.tiers.filter(x => a >= x).length; this.emit('gift', { hole: h, key, n, total, tier, up }); this.sfx('combo', h, Math.min(24, total));
    if (up) { const C = ['#ffd93b', '#ff4f8b', '#3fe0ff', '#7dff8a', '#b57bff']; h.glee = 1.2 + tier * 0.3; h.chomp = 1; h.sq.x = h.sq.z = 1.12 + tier * 0.04; this.sfx('tier', h, tier); for (let i = 0; i <= tier; i++) { this.fx.burst(h.x, 2, h.z, C[i], 16 + tier * 8, 1.3 + h.r * 0.16 + tier * 0.4); this.stage.wave(h, h.r, h.r * (2 + i * 0.7) + 2, 0.45 + i * 0.12, C[i]); } }
  }
  combo(h, key) { const l = this.S(h).combo ||= {}, C = T.COMBO, o = l[key]; const n = o && this.t - o.t < C.reset ? o.n + 1 : 0; l[key] = { n, t: this.t }; return Math.max(C.floor, C[key] ** n); }
  stash(user, key, n) { const m = this.pend.get(user.id) || {}; m[key] = (m[key] || 0) + n; this.pend.set(user.id, m); }
  joined(h) { const m = this.pend.get(h.user.id); if (!m) return; this.pend.delete(h.user.id); for (const k in m) { this.queue(h, k, m[k], 1.2); this.got(h, k, m[k]); } }
  S(h) { return h.sk ||= { q: [], on: {}, ch: null }; }
  queue(h, key, n, wait = 0) {
    const s = this.S(h); h.flash = Math.max(h.flash, 0.9); this.sfx('confirm');
    if (key === 'tongue' && s.on.tongue && !s.on.tongue.done) { s.on.tongue.n += n * T.GRABS; return; } // 连送并入同一次拉回
    const e = s.q.find(e => e.key === key); if (e) e.n += n; else s.q.push({ key, n, at: this.t + wait });
  }
  command(user, c) {
    if (c.cmd === 'help') return this.help(user, c.n); if (c.cmd === 'hype') return this.hype(user); if (c.cmd === 'coup') return this.coup(user);
    const mate = this.g.crew.of(user.id), h = this.g.find(user.id) || mate?.h; if (!h) return this.say(user, 'needJoin'); if (c.cmd === 'rush') return this.rushCmd(user, h, mate); if (this.g.phase !== 'play') return;
    if (c.cmd === 'find') return this.findMe(user, h); if (mate) return this.say(user, 'crewed', h.user.name);
    if (c.cmd === 'eat') return this.lock(h, c.cat);
    if (c.cmd === 'burst') return this.burst(h);
  }

  // 冲：被吸就逃，在圈外就回圈，有小黑洞就追，否则冲向最值的一堆；小弟发「冲」替主人拽一件东西过来
  rushCmd(user, h, mate) {
    const R = T.RUSH_CMD, play = this.g.phase === 'play'; if (this.g.phase === 'rest') return; if (play && (h.ctl || h.air || h.stuck || h.toss || h.giant)) return this.say(user, 'rushBusy');
    const w = this.cool(user.id, 'rush', play ? R.cd : 3); if (w) return play && this.say(user, 'rushCool', w); this.cd.set('rushAt|' + user.id, this.t);
    if (mate) { let b = null, bs = 0; if (play) for (const [it, d] of this.near(h, h.r * 2 + 8)) if (this.edible(h, it)) { const s = it.pts / (d + 4); if (s > bs) { bs = s; b = it; } } if (b) this.pull(h, b, 0.5); this.sfx('hop', h, 3); return this.emit('mateRush', { user, hole: h, ok: !!b }); }
    this.g.rush(h);
  }
  hasten(id, n) { const k = 'rush|' + id, v = this.cd.get(k), a = this.cd.get('rushAt|' + id); if (v > this.t && a != null) this.cd.set(k, Math.min(v, Math.max(a + T.RUSH_CMD.min, v - n * T.RUSH_CMD.like))); }
  // 找我：排队请镜头过来；正在播大礼物时先等着，镜头已经在拍就只闪一下
  findMe(user, h) {
    const F = T.FIND, q = this.finds; if (this.watch(h)) { h.flash = 2.4; return this.emit('find', { hole: h, here: true }); } if (q.some(o => o.user.id === user.id)) return; const left = Math.ceil((this.cd.get('find|' + user.id) ?? 0) - this.t); if (left > 0) return this.say(user, 'cool', left);
    if (q.length >= F.queue) return this.say(user, 'findFull'); this.cd.set('find|' + user.id, this.t + F.cd); q.push({ user }); if (q.length > 1 || this.t < this.findAt || this.busyCam()) this.say(user, 'findWait', q.length);
  }
  stepFind() { if (!this.finds.length || this.t < this.findAt || this.busyCam()) return; const { user } = this.finds[0], h = this.g.find(user.id) || this.g.crew.of(user.id)?.h; if (!h) { this.finds.push(this.finds.shift()); if (!this.g.revs.some(r => r.user.id === user.id)) { this.finds.pop(); this.cd.delete('find|' + user.id); } return; } this.finds.shift(); /* 正在复活的先等着，已出局的退还冷却 */ this.findAt = this.t + T.FIND.gap; h.flash = 2.4; this.emit('find', { hole: h }); }

  /* ---------- 持续增益 ---------- */
  buff(h, key, T0 = BUFFS[key].T) {
    const s = this.S(h), l = s.bufs ||= [], o = l.find(b => b.key === key); if (o) { o.t += T0; o.T = Math.max(o.T, o.t); return; } // 同类延长时间，不叠倍率
    const b = { key, ...BUFFS[key], t: T0, T: T0, m: 0.3, r: 0.4, aura: key === 'dash' ? null : this.stage.aura(h, key) }; l.push(b); if (key === 'super') { let n = 0; for (const [id, t] of this.users) if (id !== h.user.id && this.t - t <= T.SOLO) n++; b.foes = new Map(); b.age = 0; b.need = clamp(Math.ceil(n * T.COUP.share), T.COUP.min, T.COUP.max); this.fireworks(h); } { this.stage.wave(h, h.r, h.r * 3.2, 0.55, '#ffffff'); this.fx.burst(h.x, 1, h.z, h.color, 26, 1 + h.r * 0.25); this.sfx('power', h); h.chomp = 1; }
  }
  stepBuffs(h, s, dt, rush = 1) {
    if (!s.bufs) return; let boost = 1, speed = 1, dye = ''; const free = !s.ch && !s.go;
    for (const b of s.bufs) {
      b.t -= b.key === 'super' ? dt * rush : dt; if (b.foes && (b.age += dt) >= T.COUP.keep && b.foes.size >= b.need) this.dethrone(h, b); if (b.t <= 0) { this.stage.kill(b.aura); continue; } boost = Math.max(boost, b.boost); speed = Math.max(speed, b.speed || 1); dye = { gulp: 'volt', boom: 'love', super: 'cosmic', twin: 'rainbow' }[b.key] || dye;
      if (b.mag && free && (b.m -= dt) <= 0) { b.m = b.mag[0]; const R = T.suck(h.r) * b.mag[1]; let best = null, bs = -1e9; for (const [it, d] of this.near(h, R)) if (this.edible(h, it) && !it.linked && d > h.r * 0.7) { const q = it.pts * 1.5 - d; if (q > bs) { bs = q; best = it; } } if (best) this.pull(h, best, 0.6, 3 + h.r * 0.3); }
      if (b.rain && (b.r -= dt) <= 0 && b.t > 1.2) { b.r = b.rain[0]; this.food(h, ['burger', 'donut', 'icecone'], Math.round(b.rain[1] + h.score * b.rain[2])); }
      if (b.key === 'dash' && (b.tr = (b.tr || 0) - dt) <= 0 && hyp(h.vx, h.vz) > 2) { b.tr = 0.09; b.hue = ((b.hue || 0) + 0.07) % 1; this.stage.trail(h, `hsl(${b.hue * 360 | 0},95%,62%)`); }
    }
    s.bufs = s.bufs.filter(b => b.t > 0); h.boost = boost; h.speed = speed; h.dye = h.hot ? 'hot' : dye; h.armor = s.bufs.some(b => b.armor);
  }
  // 天降美食：真正落口才计分
  food(h, types, pts) {
    const a = Math.random() * 6.283, d = h.r + 1.5 + Math.random() * 3, dx = Math.cos(a) * d, dz = Math.sin(a) * d, it = this.city.prop(types[Math.random() * types.length | 0], h.x + dx, h.z + dz, { s: 0.7 + h.r * 0.2, rot: Math.random() * 6 }); it.pts = pts; let t = 0, hit = false;
    (this.S(h).jobs ||= []).push({ it, step: dt => { t += dt; it.dirty = true; if (t < 0.55) { const u = t / 0.55; it.x = h.x + dx; it.z = h.z + dz; it.lift = 26 * (1 - u * u); it.rot += dt * 5; it.tiltX = (1 - u) * 1.2; return; } if (!hit) { hit = true; it.sy = 0.7; for (let i = 0; i < 6; i++) this.fx.add({ x: it.x, y: 0.4, z: it.z, vx: (Math.random() - 0.5) * 9, vz: (Math.random() - 0.5) * 9, vy: 4, g: 14, size: 0.12 + h.r * 0.03, life: 0.6, c: [1, 0.85, 0.3] }); this.sfx('pop', h, 2); } const u = clamp((t - 0.7) / 0.35, 0, 1), e = u * u; it.sy = 1; it.x = h.x + dx * (1 - e * 0.95); it.z = h.z + dz * (1 - e * 0.95); it.lift = Math.sin(u * 3.14) * 2; if (u >= 1) { it.lift = 0; this.g.swallow(h, it); return true; } } });
  }

  /* ---------- 推翻超级黑洞 ---------- */
  keep() { return T.COUP.keep; }
  king(h) { return h.sk?.bufs?.find(b => b.key === 'super'); }
  kings() { return this.g.holes.filter(h => !h.dead && this.king(h)); }
  coup(user) {
    const l = this.kings(); if (!l.length) return this.say(user, 'noKing'); const o = l.filter(h => h.user.id !== user.id); if (!o.length) return this.say(user, 'selfKing');
    const h = o.find(h => !this.king(h).foes.has(user.id)); if (!h) return this.say(user, 'coupDup'); const b = this.king(h); b.foes.set(user.id, user); const a = this.g.find(user.id); this.sfx('click'); h.flash = 0.3; h.chomp = Math.max(h.chomp, 0.5); this.emit('coupHit', { hole: h, user, color: a?.color, n: b.foes.size, need: b.need });
    if (a) { const m = this.stage.beam(a.color); m.life = 0.7; const an = Math.atan2(a.z - h.z, a.x - h.x); m.fn = (u, dt, q) => q.userData.set([h.x + Math.cos(an) * (h.r * 1.2 + 9), 1 + h.r * 0.4, h.z + Math.sin(an) * (h.r * 1.2 + 9)], [h.x + Math.cos(an) * h.r, 1, h.z + Math.sin(an) * h.r], (h.r * 0.05 + 0.1) * (1 - u)); m.fn(0, 0, m.obj); }
  }
  // 人数够且过了保底时间：超级黑洞提前打回原形，分数不扣，参与者各分到美食
  dethrone(h, b) {
    b.t = 0; h.mood = 'wide'; h.sqT = { x: 1.25, z: 0.8 }; h.ring = 1.2; this.sfx('splash', h); this.sfx('box', h); this.stage.wave(h, h.r, h.r * 3, 0.7, '#ffd93b'); this.fx.burst(h.x, 2, h.z, '#ffd93b', 50, 2.4); let t = 0; (this.S(h).jobs ||= []).push({ it: null, step: dt => { t += dt; if (t > 0.5) { h.sqT = { x: 1, z: 1 }; h.mood = ''; return true; } } });
    const win = []; for (const id of b.foes.keys()) { const o = this.g.find(id); if (o) { win.push(o); o.guard = this.t + 4; for (let i = 0; i < 3; i++) this.food(o, ['donut', 'burger'], Math.round(12 + o.score * 0.03)); } } this.emit('dethrone', { hole: h, n: b.foes.size, win: win.length });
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
  pull(h, it, T0, lift = 1.2) { this.city.hold(it); const x = it.x, z = it.z, y0 = it.lift || 0, s = this.S(h); let t = 0; const job = { it, step: dt => { t += dt; const u = Math.min(1, t / T0), e = u * u; it.x = x + (h.x - x) * e * 0.9; it.z = z + (h.z - z) * e * 0.9; it.lift = y0 * (1 - e) + Math.sin(u * 3.14) * lift; const a = Math.atan2(z - h.z, x - h.x); it.tiltX = -Math.sin(a) * u * 0.8; it.tiltZ = Math.cos(a) * u * 0.8; it.dirty = true; if (u >= 1) { it.lift = 0; this.g.swallow(h, it, h.combo ?? 1); return true; } } }; (s.jobs ||= []).push(job); return job; }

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
      if (c.won && c.t > 1.1) { c.phase = 'ok'; c.e = 0; it.lift = 0; h.mood = 'wide'; this.sfx('swallow', h); this.stage.kill(c.jets); this.g.swallow(h, it, h.combo ?? 1); it.spin = 5.2; this.emit('chWin', { ch: c }); }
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
  endCh(c) { const h = c.h; h.stuck = false; h.ctl = null; h.mood = ''; h.up = [0, 0]; h.sqT = { x: 1, z: 1 }; h.fat = 0; this.stage.kill(c.jets); this.S(h).ch = null; if (c.kind === 'gift' && (c.phase === 'ok' || c.phase === 'fail')) { this.buff(h, 'gulp', BUFFS.gulp.T); } this.open = this.open.filter(o => o !== c); h.think = 0; }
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
    const a = { n, t: 0, i: 0, first: true }; const next = () => { if (a.i % T.GRABS === 0) a.mul = this.combo(h, 'tongue'); const R = T.suck(h.r) * (2 + Math.min(1.5, a.i * 0.05)), l = this.lockOf(h); let b = null, bs = -1e9; for (const [it, d] of this.near(h, R)) { if (!this.edible(h, it) || (it !== l && it.r > Math.max(0.95, h.r * 0.85))) continue; const s = (it === l ? 1e4 : 0) + it.pts * 3 - d; if (s > bs) { bs = s; b = it; } } if (b) this.city.hold(b); else { const an = Math.random() * 6.28; b = this.city.prop(['donut', 'burger', 'icecone'][a.i % 3], h.x + Math.cos(an) * (h.r + 3), h.z + Math.sin(an) * (h.r + 3), { s: 0.8 + h.r * 0.12 }); b.pts = Math.round(4 + h.r); } /* 附近舔光了：凭空变出加分零食 */ a.it = b; a.x = b.x; a.z = b.z; a.t = 0; a.hit = false; a.y = Math.min(b.h * 0.55, 3); h.look = b; this.sfx('boing', h, a.i++); };
    a.obj = this.stage.tongue(h.color); next();
    a.step = dt => {
      a.t += dt; const quick = a.i > 1, t0 = quick ? 0 : 0.1, t1 = quick ? 0.1 : 0.35, t2 = quick ? 0.25 : 0.6, it = a.it, from = [h.x, 0.1, h.z], tw = [a.x, a.y, a.z]; let p;
      if (a.t < t1) { const u = out(clamp((a.t - t0) / (t1 - t0), 0, 1)); p = [h.x + (tw[0] - h.x) * u, 0.1 + tw[1] * u, h.z + (tw[2] - h.z) * u]; }
      else { const u = clamp((a.t - t1) / (t2 - t1), 0, 1), e = u * u; it.x = a.x + (h.x - a.x) * e; it.z = a.z + (h.z - a.z) * e; it.lift = Math.sin(u * 3.14) * 1.2; const an = Math.atan2(a.z - h.z, a.x - h.x); it.tiltX = Math.sin(an) * u * 1.1; it.tiltZ = -Math.cos(an) * u * 1.1; it.dirty = true; p = [it.x, a.y * (1 - e * 0.8) + it.lift, it.z]; }
      a.obj.obj.visible = a.t > t0 && !a.hit; a.obj.obj.userData.set(from, p, 0.16 + h.r * 0.075);
      if (a.t >= t2 && !a.hit) { a.hit = true; this.g.swallow(h, it, a.mul); h.chomp = 1; if (it.type === 'lamp') { h.flash = 0.25; this.sfx('switch', h); } if (it.type === 'bin') this.stage.wear(this.city, h, 'lid', 1, (u, dt, m) => { m.scale.setScalar(0.7); m.rotation.y = u * 6; }); if (a.i === 3) this.stage.wave(h, h.r, h.r * 1.8, 0.3, '#ffffff'); if (--a.n % T.GRABS === 0) this.food(h, ['icecone'], Math.max(1, Math.round((T.CANDY[0] + h.score * T.CANDY[1]) * a.mul))); if (a.n > 0) { next(); return; } }
      if (a.t >= 0.8 || (a.hit && quick)) { a.done = true; return true; }
    };
    a.cancel = () => { this.stage.kill(a.obj); h.look = null; if (!a.hit) this.city.release(a.it); }; return a;
  }
  blocked(h, x, z, skip) { const dx = x - h.x, dz = z - h.z, L = dx * dx + dz * dz || 1; for (const o of this.city.items) { if (o === skip || !o.solid || o.state !== IDLE || o.pts < BUILD || o.r * NEED <= h.r) continue; const u = clamp(((o.x - h.x) * dx + (o.z - h.z) * dz) / L, 0, 1); if (hyp(h.x + dx * u - o.x, h.z + dz * u - o.z) < o.r * 0.85 + h.r * 0.35) return true; } return this.g.holes.some(o => o !== h && !o.dead && o.r > h.r * 1.15 && hyp(o.x - x, o.z - z) < o.r + h.r); }
  // 打嗝火箭：四个越来越大的嗝 → 憋红脸 → 崩上天 → 砸坑
  dash(h) {
    const BURPS = 4, HOLD = 0.45 + 0.85 * BURPS, UP = HOLD + 0.95, DOWN = UP + 1.15, END = DOWN + 0.8, a = { t: 0, leg: -1, it: null, end: END }; this.buff(h, 'dash'); h.combo = this.combo(h, 'dash'); h.ctl = { x: 0, z: 0 }; h.mood = 'shut'; let dir = [h.lx, h.lz];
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
        const u = (t - UP) / (DOWN - UP); if (!a.fly) { a.fly = true; [a.tx, a.tz] = spot(); a.x0 = h.x; a.z0 = h.z; h.hot = false; h.mood = 'wide'; h.up = [0, 0]; h.fat = 0; this.sfx('bigburp', h); this.fx.dust(h.x, h.z, h.r * 1.4, [0.8, 0.95, 0.5]); for (let k = 0; k < 4; k++) this.stage.wave(h, h.r * (0.6 + k * 0.3), h.r * (2.4 + k * 0.7), 0.6 + k * 0.12, k % 2 ? '#fff3a8' : '#c9f28a'); this.stage.target(a.tx, a.tz, h.r * T.SLAM.range * 0.6, DOWN - UP); this.takeoff(h); }
        const e = ease(u), H = 14 + h.r * 2.6; h.ctl = { x: 0, z: 0 }; h.vx = h.vz = 0; h.x = a.x0 + (a.tx - a.x0) * e; h.z = a.z0 + (a.tz - a.z0) * e; h.y = u < 0.72 ? H * out(u / 0.72) : H * (1 - ((u - 0.72) / 0.28) ** 2); h.sqT.x = h.sqT.z = u < 0.3 ? 0.78 : u > 0.72 ? 0.85 : 1.05; if (u > 0.6 && !a.wh) { a.wh = true; h.mood = 'back'; this.sfx('whistle', h); }
        if (u < 0.65 && (a.pf = (a.pf || 0) - dt) <= 0) { a.pf = 0.07; for (let k = 0; k < 2; k++) this.fx.add({ x: h.x + (Math.random() - 0.5) * h.r, y: Math.max(0.5, h.y - h.r), z: h.z + (Math.random() - 0.5) * h.r, vx: (Math.random() - 0.5) * 4, vz: (Math.random() - 0.5) * 4, vy: -4, g: 0, size: h.r * 0.24, life: 0.8, c: k ? [0.86, 0.97, 0.6] : [1, 0.98, 0.8], drag: 1.5 }); }
      } else { // 砸坑
        if (!a.hit) { a.hit = true; this.land(h); h.mood = 'dizzy'; const R = h.r * T.SLAM.range, c = []; for (const [it, d] of this.near(h, R)) { if (this.edible(h, it, 1.1) && !it.linked) c.push([it, d]); else if (it.h > 3) it.wob = 1; } c.sort((p, q) => q[0].pts - p[0].pts); c.slice(0, T.SLAM.max).forEach(([it], i) => this.pull(h, it, 0.35 + i * 0.035, 3 + h.r * 0.5)); a.n = Math.min(c.length, T.SLAM.max); this.stage.crater(h.x, h.z, h.r * 1.5); this.fx.dust(h.x, h.z, h.r * 1.8, [1, 0.9, 0.75]); this.stage.wave(h, h.r, R * 1.7, 0.55, '#ffffff'); this.sfx('slam', h); h.chomp = 1; this.emit('slam', { hole: h, n: a.n }); }
        const u = (t - DOWN) / (END - DOWN); h.ctl = { x: 0, z: 0 }; h.sqT.x = h.sqT.z = 1 + 0.4 * (1 - u) * Math.cos(u * 14); h.fat = -0.3 * (1 - u);
      }
      return t >= END;
    };
    a.cancel = () => { this.land(h); h.combo = undefined; this.free(h); }; return a;
  }
  takeoff(h) { h.air = true; h.wall.material.side = THREE.DoubleSide; h.wall.material.needsUpdate = true; }
  land(h) { h.y = 0; h.air = false; h.hot = false; h.noEat = false; h.up = [0, 0]; if (h.wall.material.side !== THREE.BackSide) { h.wall.material.side = THREE.BackSide; h.wall.material.needsUpdate = true; } }
  free(h) { h.noEat = false; h.look = null; h.mood = ''; h.sqT = { x: 1, z: 1 }; h.fat = 0; if (!h.stuck) h.ctl = null; }
  // 分身大风车：魔镜照出黑洞 → 碎裂炸出一圈彩色分身 → 绕着本体高速转、边转边吃 → 逐个跳回嘴里合体
  twin(h) {
    const Q = T.TWIN; h.mirror = true; const IN = 1.5, OUT = IN + 0.7, END = OUT + Q.spin, a = { t: 0, ws: [], n: 0, v: 0, an: Math.random() * 6.283, k: 0 }, mul = this.combo(h, 'twin'), C = ['#ff4f7b', '#ffc91f', '#35cf7c', '#1fc4d6', '#a06bff'], M = ['star', 'love', 'cross', 'wide', 'dizzy']; h.twins = []; this.sfx('box', h); a.mirror = this.stage.mirror(h, a, IN); a.mirror.rate = () => a.rate || 1;
    a.step = dt => {
      a.t += dt; const t = a.t;
      if (t < IN) { if (t > 0.35) h.look = { x: h.x - Math.sin(this.yaw()) * 9, z: h.z - Math.cos(this.yaw()) * 9 }; return; }
      if (!a.ws.length) { // 镜子炸开，分身蹦出来
        h.look = null; h.mirror = false; h.mood = h.mood || 'wide'; h.chomp = 1; const [mx, my, mz] = a.at; this.sfx('split', h); this.sfx('shatter', h); this.stage.wave(h, h.r, h.r * 4, 0.6, '#9fe8ff'); C.forEach(c => this.fx.burst(mx, my, mz, c, 12, 1.4 + h.r * 0.15));
        for (let i = 0; i < Q.n; i++) { const w = new Hole(this.g.scene, { ...h.user, twin: true }, C[i % C.length]); w.x = mx; w.z = mz; w.y = my; w.r = w.tr = h.r * 0.12; w.born = 9; w.owner = h; w.md = M[i % M.length]; w.i = i; this.takeoff(w); h.twins.push(w); a.ws.push(w); }
      }
      if (t > IN + 1 && h.mood === 'wide' && !h.sk.on.main) h.mood = '';
      const spin = clamp((t - OUT) / Q.spin, 0, 1), om = 3 + 3.2 * spin; if (t < END) a.an += om * dt; const R0 = h.r * 1.62 + 1.2, wide = (0.5 - 0.5 * Math.cos((t - OUT) * 2.1)) * clamp((t - OUT) * 2, 0, 1), R = R0 + (h.r * 0.7 + 2.8) * wide; a.R = R; a.wr = Math.max(1, h.r * 0.52); a.show = clamp((t - OUT) * 2.5, 0, 1) * clamp(1 - (t - END) / 1.1, 0, 1);
      if (t >= OUT && !a.ring) a.ring = this.stage.pinwheel(h, a, C); if (t > OUT && t < END && (a.wv = (a.wv ?? 0.4) - dt) <= 0) { a.wv = 1; a.c = (a.c || 0) + 1; this.stage.wave(h, h.r * 1.1, R + a.wr * 1.6, 0.45, C[a.c % 5]); this.sfx('whirl', h, a.c); }
      for (const w of a.ws) {
        if (w.gone) continue; const an = a.an + w.i / Q.n * 6.283, tx = h.x + Math.cos(an) * R, tz = h.z + Math.sin(an) * R, x0 = w.x, z0 = w.z; w.tr = a.wr;
        if (t < OUT) { const u = (t - IN) / 0.7, e = out(u); w.x = a.at[0] + (tx - a.at[0]) * e; w.z = a.at[2] + (tz - a.at[2]) * e; w.y = a.at[1] * (1 - u) + Math.sin(u * 3.14) * (3 + h.r); w.mood = 'wide'; continue; }
        const back = t - END - w.i * 0.24;
        if (back < 0) {
          if (!w.dn) { w.dn = true; this.land(w); this.fx.dust(w.x, w.z, w.r, [1, 0.95, 0.85]); } w.x = tx; w.z = tz; w.vx = (w.x - x0) / dt; w.vz = (w.z - z0) / dt; w.y = 0; w.mood = w.chomp > 0.5 ? 'wide' : w.md; const lean = 0.13 * om / 6, sx = Math.abs(Math.sin(an)); w.sqT.x = 1 + lean * (2 * sx - 1) * 1.5; w.sqT.z = 1 - lean * (2 * sx - 1) * 1.5;
          // 分身吃到的立刻算给本体；比分身大的先缩小再掉进去
          for (const it of this.city.items) { if (a.v >= Q.max) break; if (it.linked || !it.pts || !this.edible(h, it)) continue; const d = hyp(it.x - w.x, it.z - w.z); if (d > w.r * 1.35 + Math.min(it.r, h.r) * 0.6) continue; it.big = Math.min(1, w.r * 0.95 / it.r); this.city.eat(it, w); a.n++; if (it.pts > 5) a.v++; h.eaten++; w.chomp = 1; this.sfx('pop', h, a.n % 8); const pts = this.g.gain(h, this.g.loot.worth(h, it) * mul, true); this.emit('eat', { hole: h, item: it, pts }); this.fx.burst(w.x, 0.8, w.z, w.color, 6, 0.8); }
          continue;
        }
        // 合体：排着队翻跟头跳进本体嘴里
        if (!w.up0) { w.up0 = [w.x - h.x, w.z - h.z]; this.takeoff(w); w.mood = 'love'; this.sfx('hop', h, w.i); } const u = Math.min(1, back / 0.5); w.x = h.x + w.up0[0] * (1 - u); w.z = h.z + w.up0[1] * (1 - u); w.y = Math.sin(u * 3.14) * (4 + h.r * 1.5); w.tr = a.wr * (1 - u * 0.45);
        if (u >= 1) { w.gone = true; w.dispose(); h.twins = h.twins.filter(o => o !== w); a.k++; h.chomp = 1; h.sq.x = 1.16; h.sq.z = 1.16; h.flash = 0.35; this.stage.wave(h, h.r, h.r * 2, 0.35, w.color); this.fx.burst(h.x, 1.5, h.z, w.color, 18, 1.2 + h.r * 0.12); this.sfx('boing', h, a.k); }
      }
      if (a.k >= Q.n) { this.buff(h, 'twin'); this.emit('twinBack', { hole: h, n: a.n }); return true; }
    };
    a.cancel = () => { this.stage.kill(a.mirror); this.stage.kill(a.ring); for (const w of a.ws) if (!w.gone) w.dispose(); h.twins = null; h.look = null; h.mirror = false; }; return a;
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
  // 全城蹦迪：黑洞原地开唱，四周跟着节拍扭；重拍把一圈东西弹上天，再落进洞里
  party(h) {
    const Q = T.PARTY, IN = 1.7, a = { t: 0, party: true, by: new Map(), crowd: 0, heat: 0.15, ph: 0, beat: -1, fly: [], late: [], n: 0 }; h.ctl = { x: 0, z: 0 }; h.party = a;
    // 舞台选在附近食物最密的地方
    const c = []; for (const [it, d] of this.near(h, 46)) if (d < 30 && it.pts && it.r * NEED <= h.r * 1.65) c.push(it); let bs = -1; a.x = h.x; a.z = h.z; for (const p of c) { let q = 0; for (const o of c) if (hyp(o.x - p.x, o.z - p.z) < 22) q += o.pts; q *= 1 - hyp(p.x - h.x, p.z - h.z) / 90; if (q > bs && !this.blocked(h, p.x, p.z, p)) { bs = q; a.x = p.x; a.z = p.z; } }
    a.x0 = h.x; a.z0 = h.z; const e0 = h.eaten; this.sfx('box', h);
    a.mic = this.stage.wear(this.city, h, 'mic', 99, (u, dt, m) => { const r = out(Math.min(1, a.t / 0.9)), w = Math.sin(a.ph * Math.PI); m.position.set(0.5, 0.05 + (1 - r) * 3, -0.62); m.rotation.set(-0.35, h.face.rotation.y * 0, 0.42 + w * 0.16); m.scale.setScalar(a.boomed ? Math.max(0.01, 1 - (a.t - a.boomed) * 4) : 0.95 * r); });
    a.lights = this.stage.disco(a, h);
    a.hype = user => { const t = a.by.get(user.id); if (t && this.t - t < Q.hypeCd) return false; a.by.set(user.id, this.t); let n = 0; for (const x of this.users.values()) if (this.t - x <= T.SOLO) n++; a.crowd = Math.min(0.85, a.crowd + 1 / clamp(n * 0.9, 7, 40)); const o = this.g.find(user.id); if (o) { o.flash = 0.6; o.chomp = 1; } this.sfx('hop', null, a.by.size % 6); return true; };
    const jump = (n, R, big) => { const l = []; for (const [it, d] of this.near(h, R)) if (!it.linked && d > h.r * 0.6 && it.pts && this.edible(h, it)) l.push([it, big ? it.pts : it.pts * (0.4 + Math.random()) - d * 0.3]); l.sort((p, q) => q[1] - p[1]); l.slice(0, n).forEach(([it], i) => { this.city.hold(it); const an = Math.random() * 6.283, r = h.r * 0.4 * Math.random(); a.fly.push({ it, t: -i * (big ? 0.05 : 0.03), T: 1.15 + Math.random() * 0.35, x: it.x, z: it.z, dx: Math.cos(an) * r, dz: Math.sin(an) * r, H: 11 + h.r * 0.9 + a.heat * 6 + Math.random() * 5, sp: (Math.random() - 0.5) * 9, k: Math.random() * 6 }); }); return Math.min(n, l.length); };
    a.step = dt => {
      a.t += dt; const t = a.t, dance = t > IN && !a.end; h.ctl = { x: 0, z: 0 }; h.look = null;
      if (t < IN) { const u = ease(clamp((t - 0.2) / 1.1, 0, 1)); h.x = a.x0 + (a.x - a.x0) * u; h.z = a.z0 + (a.z - a.z0) * u; h.mood = 'wide'; h.sqT.x = 1 + Math.sin(t * 13) * 0.1; h.sqT.z = 1 - Math.sin(t * 13) * 0.1; a.night = t / IN; }
      else if (!a.on) { a.on = true; this.buff(h, 'party'); }
      a.crowd = Math.max(0, a.crowd - dt * 0.045); a.heat = Math.min(1, 0.15 + clamp((t - IN) / 14, 0, 1) * 0.3 + a.crowd); a.range = Math.min(80, Q.range[0] + h.r + Math.max(0, t - IN) * Q.range[1]);
      if (dance) {
        a.ph += dt / (Q.beat[0] + (Q.beat[1] - Q.beat[0]) * a.heat); const b = Math.floor(a.ph), f = a.ph - b, w = Math.sin(a.ph * Math.PI), hit = Math.exp(-f * 5);
        h.sqT.x = 1 + w * 0.09 + hit * 0.08; h.sqT.z = 1 - w * 0.09 + hit * 0.08; h.fat = hit * 0.35; h.up = [Math.max(0, w) * 0.14, Math.max(0, -w) * 0.14]; h.mood = b % 8 > 5 ? 'shut' : 'star';
        if (b !== a.beat) { a.beat = b; this.sfx('beat', h, b % 16); if (b % 2 === 0) { a.n += jump(Math.round(Q.hop[0] + (Q.hop[1] - Q.hop[0]) * a.heat), a.range); this.stage.wave(h, h.r, a.range, 0.5, ['#ff4fb8', '#ffd93b', '#3fe0ff', '#7dff8a'][b / 2 % 4]); h.chomp = 0.7; } }
        if (t > IN + Q.time) { a.end = t; a.night = 1; h.mood = 'shut'; this.sfx('note', h); }
      } else if (a.end) { // 长音：越唱越胀，话筒唱爆，一圈楼一起起飞
        const u = (t - a.end) / 0.9; if (u < 1) { h.sqT.x = h.sqT.z = 1 + 0.2 * u + Math.sin(t * 60) * 0.03; h.fat = u * 0.8; } else if (!a.boomed) { a.boomed = t; h.fat = 0; h.sqT = { x: 1, z: 1 }; h.mood = 'wide'; h.up = [0.1, 0.1]; a.n += jump(Q.finale, a.range + 12, true); this.sfx('nova', h); for (let k = 0; k < 4; k++) this.stage.wave(h, h.r, a.range * (0.7 + k * 0.25), 0.6 + k * 0.15, ['#ffffff', '#ff4fb8', '#ffd93b', '#3fe0ff'][k]); ['#ff4fb8', '#ffd93b', '#3fe0ff'].forEach(c => this.fx.burst(h.x, 3, h.z, c, 34, 2.4 + h.r * 0.15)); this.emit('partyBoom', { hole: h }); }
        a.night = a.boomed ? clamp(1 - (t - a.boomed - 0.8) / 1, 0, 1) : 1;
      }
      a.fly = a.fly.filter(o => { o.t += dt; if (o.t < 0) return true; const { it } = o, u = Math.min(1, o.t / o.T), e = ease(clamp((u - 0.12) / 0.88, 0, 1)); it.x = o.x + (h.x + o.dx - o.x) * e; it.z = o.z + (h.z + o.dz - o.z) * e; it.lift = 4 * o.H * u * (1 - u); it.sy = 1 + Math.sin(u * 6.283) * 0.12; it.rot += o.sp * dt; it.tiltX = Math.sin(o.k + u * 5) * 0.55 * u; it.tiltZ = Math.cos(o.k + u * 5) * 0.55 * u; it.dirty = true; if (u < 1) return true; it.sy = 1; this.g.swallow(h, it); return false; });
      if (a.boomed && !a.fly.length && t > a.boomed + 1.6) { for (const id of a.by.keys()) { const o = this.g.find(id); if (o && o !== h) for (let i = 0; i < Q.snack; i++) this.food(o, ['donut', 'burger', 'icecone'], Math.round(12 + o.score * 0.03)); } this.emit('partyEnd', { hole: h, n: a.n, by: a.by.size }); return true; }
    };
    a.cancel = () => { for (const o of a.fly) this.city.release(o.it); a.fly = []; this.stage.kill(a.mic); this.stage.kill(a.lights); h.up = [0, 0]; if (h.party === a) h.party = null; this.free(h); }; return a;
  }
  parties() { return this.g.holes.filter(h => !h.dead && h.party).map(h => h.party); }
  // 「嗨」也是日常招呼：没有派对时不打扰
  hype(user) { for (const a of this.parties()) if (!a.boomed && a.hype(user)) this.emit('hyped', { user }); }
  super(h) {
    const Q = T.SUPER, C = 1.8, a = { t: 0, sup: true, fly: [], plan: 0, r0: h.r, wv: 0, k: 0 }; this.sfx('charge', h); h.dye = 'cosmic';
    const L = EDGE - 3, cell = k => -HALF + ROAD + BLOCK / 2 + k * PITCH;
    // 去剩余食物最多、又不用急转弯的街区
    const plan = () => { const sum = new Float32Array(N * N), id = v => clamp(Math.round((v - cell(0)) / PITCH), 0, N - 1); for (const it of this.city.items) if (it.pts && this.edible(h, it) && this.g.zone.inside(it.x, it.z) > 0) sum[id(it.x) * N + id(it.z)] += it.pts; let bs = -1; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const x = cell(i), z = cell(j), dx = x - h.x, dz = z - h.z, d = hyp(dx, dz) || 1; if (d < 16) continue; const s = (sum[i * N + j] + 5) / (d + 40) * (1.4 + (dx * Math.cos(a.dir) + dz * Math.sin(a.dir)) / d); if (s > bs) { bs = s; a.goal = [x, z]; } } a.plan = 1.4; };
    a.dir = Math.atan2(h.lz, h.lx);
    const vortex = dt => {
      if (this.king(h)) { const R = h.r * Q.pull; let k = 3; for (const [it, d] of this.near(h, R)) { if (a.fly.length >= Q.flying || !k) break; if (it.linked || d < h.r * 0.8 || !this.edible(h, it)) continue; k--; this.city.hold(it); a.fly.push({ it, t: 0, T: 0.65 + Math.random() * 0.35, x: it.x, z: it.z, d, an: Math.atan2(it.z - h.z, it.x - h.x), sp: (Math.random() - 0.5) * 9 }); } }
      a.fly = a.fly.filter(o => { o.t += dt; const { it } = o, u = Math.min(1, o.t / o.T), e = u * u, w = ease(Math.min(1, u * 1.7)), an = o.an + e * 2.6, d = o.d + (h.r * 0.25 - o.d) * e; it.x = o.x + (h.x + Math.cos(an) * d - o.x) * w; it.z = o.z + (h.z + Math.sin(an) * d - o.z) * w; it.lift = Math.sin(u * 3.14) * (7 + it.r * 1.6); it.rot += o.sp * dt; it.tiltX = -Math.sin(an) * u * 0.9; it.tiltZ = Math.cos(an) * u * 0.9; it.dirty = true; if (u < 1) return true; this.g.swallow(h, it); return false; });
    };
    a.step = dt => {
      a.t += dt; const t = a.t; h.dye = 'cosmic';
      if (t < C) { // 坍缩：越缩越小、越抖越快，四周的光被吸进来
        const u = t / C; h.ctl = { x: Math.sin(t * 60) * 5 * u, z: Math.cos(t * 53) * 5 * u }; h.noEat = true; h.giant = a.r0 * (1 - 0.55 * ease(u)); h.mood = u < 0.6 ? 'shut' : 'cross'; h.lens = u * 0.7;
        if ((a.wv -= dt) <= 0) { a.wv = 0.26 - u * 0.15; this.stage.wave(h, a.r0 * (5 - u), a.r0 * 0.5, 0.4, ['#b46bff', '#ff5fd0', '#ffb03a'][a.k++ % 3]); for (const [it] of this.near(h, a.r0 * 5)) if (it.h > 3) it.wob = 1; }
        for (let i = 0; i < 2; i++) { const q = Math.random() * 6.283, d = a.r0 * (2.5 + Math.random() * 2); this.fx.add({ x: h.x + Math.cos(q) * d, y: 1 + Math.random() * 6, z: h.z + Math.sin(q) * d, vx: -Math.cos(q) * d * 2.2, vz: -Math.sin(q) * d * 2.2, vy: 0, g: 0, size: 0.2 + a.r0 * 0.05, life: 0.42, c: i ? [0.8, 0.45, 1] : [1, 0.75, 0.35] }); }
        return;
      }
      if (!a.go) { a.go = true; h.noEat = false; h.mood = 'wide'; h.up = [0.1, 0.1]; this.buff(h, 'super'); this.sfx('nova', h); const R = Q.size(h.tr); a.R = R; for (let k = 0; k < 5; k++) this.stage.wave(h, R * (0.3 + k * 0.15), R * (2 + k * 0.5), 0.7 + k * 0.14, ['#ffffff', '#ffb03a', '#ff5fd0', '#b46bff', '#6fd8ff'][k]); this.fx.burst(h.x, 3, h.z, '#ffb03a', 60, 5); this.fx.dust(h.x, h.z, R, [1, 0.85, 1]); this.emit('super', { hole: h }); plan(); }
      if (this.king(h)) {
        const u = t - C; h.giant = a.R; h.lens = 1; h.hunting = true; if (u > 0.7) { h.mood = ''; h.up = [0, 0]; }
        if ((a.plan -= dt) <= 0 || hyp(a.goal[0] - h.x, a.goal[1] - h.z) < 15) plan();
        let da = Math.atan2(a.goal[1] - h.z, a.goal[0] - h.x) - a.dir; da = Math.atan2(Math.sin(da), Math.cos(da)); a.dir += clamp(da, -2.9 * dt, 2.9 * dt); const v = Q.speed * Math.min(1, Math.max(0, u - 0.45) * 1.6) * (1 - Math.min(0.45, Math.abs(da) * 0.22)), c = Math.cos(a.dir), s = Math.sin(a.dir); h.ctl = { x: c * v, z: s * v };
        const k = 0.09 * v / Q.speed; h.sqT.x = 1 + k * (Math.abs(c) - Math.abs(s)); h.sqT.z = 1 + k * (Math.abs(s) - Math.abs(c)); h.fat = 0.15 + Math.sin(t * 9) * 0.08;
        if ((a.tr = (a.tr || 0) - dt) <= 0) { a.tr = 0.12; this.stage.trail(h, ['#7a3cff', '#c43cff', '#ff4fb8', '#ff9a3c'][a.n = ((a.n || 0) + 1) % 4]); }
        if ((a.wv -= dt) <= 0) { a.wv = 0.7; this.sfx('whoosh', h); }
        for (const o of this.g.holes) if (o !== h && !o.dead && !o.busy && !o.air && !o.giant && !(o.guard > this.t) && hyp(o.x - h.x, o.z - h.z) < h.r * 1.08 + o.r) this.fling(h, o, L);
        vortex(dt); return;
      }
      if (!a.out) { a.out = t; h.giant = 0; h.mood = 'dizzy'; this.sfx('bigburp', h); this.stage.wave(h, h.r * 1.4, h.r * 0.4, 0.6, '#b46bff'); this.fx.burst(h.x, 2, h.z, '#ff5fd0', 50, 3); }
      const u = Math.min(1, (t - a.out) / 1.1); h.ctl = { x: 0, z: 0 }; h.hunting = false; h.lens = 1 - u; h.fat = 0; h.sqT.x = h.sqT.z = 1 + 0.25 * (1 - u) * Math.cos(u * 16); vortex(dt); return u >= 1 && !a.fly.length;
    };
    a.cancel = () => { for (const o of a.fly) this.city.release(o.it); a.fly = []; h.giant = h.lens = 0; h.hunting = false; this.free(h); }; return a;
  }
  // 小黑洞碰到超级黑洞：不会被吃，翻着跟头被吹飞
  fling(h, o, L) {
    const an = Math.atan2(o.z - h.z, o.x - h.x), D = 16 + h.r * 0.9, x0 = o.x, z0 = o.z, cl = v => clamp(v, -L + o.r, L - o.r), x1 = cl(x0 + Math.cos(an) * D), z1 = cl(z0 + Math.sin(an) * D), T0 = 1.1; let t = 0; const off = () => { this.land(o); o.ctl = null; o.mood = ''; o.sqT = { x: 1, z: 1 }; };
    this.takeoff(o); o.mood = 'dizzy'; o.guard = this.t + T0 + 1.2; this.sfx('boing', o, 3); this.fx.dust(x0, z0, o.r, [0.9, 0.8, 1]);
    (this.S(o).jobs ||= []).push({ it: null, off, step: dt => { t += dt; const u = Math.min(1, t / T0), e = out(u); o.ctl = { x: 0, z: 0 }; o.vx = o.vz = 0; o.noEat = true; o.x = x0 + (x1 - x0) * e; o.z = z0 + (z1 - z0) * e; o.y = Math.sin(u * 3.14) * (9 + o.r); o.sqT.x = 1 + Math.sin(t * 17) * 0.2; o.sqT.z = 1 - Math.sin(t * 17) * 0.2; if (u >= 1) { off(); this.fx.dust(o.x, o.z, o.r, [1, 0.9, 0.8]); return true; } } });
  }

  /* ---------- 调度 ---------- */
  // 需要被行人避让、参与绘制更新的额外黑洞
  extras() { const l = []; for (const h of this.g.holes) if (h.twins) for (const w of h.twins) if (w.group.parent) l.push(w); return l; }
  step(dt) {
    this.t += dt; const play = this.g.phase === 'play', { stage } = this; if (play) this.stepFind();
    for (const h of this.g.holes) {
      const s = h.sk; if (!s) continue; if (h.dead) { this.clear(h, true); continue; } if (!play) continue;
      this.stepBuffs(h, s, dt, s.on.main?.sup ? s.on.main.rate || 1 : 1); if (s.jobs) for (const j of [...s.jobs]) if (j.step(dt)) s.jobs.splice(s.jobs.indexOf(j), 1);
      if (s.go) { const g = s.go; g.t += dt; const u = Math.min(1, g.t / 0.9), d = hyp(g.it.x - h.x, g.it.z - h.z), stop = h.r * 0.55 + g.it.r * 0.6; h.look = g.it; const v = d > stop ? Math.min(60, (d - stop) / Math.max(0.05, 0.9 - g.t) + 3) : 0; h.ctl = { x: (g.it.x - h.x) / (d || 1) * v, z: (g.it.z - h.z) / (d || 1) * v }; if (d <= stop + 0.3 || g.t > 1.6) { s.go = null; h.noEat = !!s.on.main; h.look = null; this.city.release(g.it); this.start(h, g.it, 'gift'); } }
      if (s.ch) this.stepCh(s.ch, s.ch.kind === 'free' && s.ch.phase !== 'ok' && this.waiting(s, 'main').top >= 99 ? dt * 3 : dt); // 贵的礼物在等：自然挑战尽快收尾
      const stuck = !!(s.ch || s.go);
      for (const lane in s.on) { const a = s.on[lane]; if (!a || (stuck && lane !== 'twin')) continue; this.rush(s, lane, a, dt); if (a.step(dt * a.rate)) { a.cancel(); s.on[lane] = null; } else if (a.rate > 1 && h.ctl && lane === 'main') { h.ctl = { x: h.ctl.x * a.rate, z: h.ctl.z * a.rate }; } }
      // 贵的先演；贵的还在等镜头时，便宜的不抢同一条演出通道
      let held = false; for (const e of s.q.length > 1 ? [...s.q].sort((p, q) => GIFTS[q.key].cost - GIFTS[p.key].cost) : [...s.q]) {
        const G = GIFTS[e.key]; if (this.t < e.at) continue; if (this.g.time < this.dur(e.key) + 0.4) { s.q.splice(s.q.indexOf(e), 1); this.stash(h.user, e.key, e.n); this.say(h.user, 'giftNext', e.key); continue; }
        if (!e.go && !(e.key === 'gulp' && s.ch) && !this.onAir(h) && this.t - e.at < 2.4) { if (G.lane === 'main') held = true; continue; } if (held && (G.lane === 'main' || G.lane === 'gulp')) continue; if (!e.go && !(e.key === 'gulp' && s.ch) && this.hold(h, e.key) && this.t - e.at < 3.4) { if (G.lane === 'main') held = true; continue; } e.go = true; s.rec ||= { tr: h.tr, n: h.eaten };
        if (e.key === 'gulp') { if (s.go || h.air || s.on.main?.sup || s.on.main?.party || s.on.main?.t < 0.1 || !this.gulp(h)) continue; this.sfx('gift', h); if (--e.n <= 0) s.q.splice(s.q.indexOf(e), 1); continue; }
        if (s.on[G.lane] || h.air || (stuck && G.lane !== 'twin')) { if (G.lane === 'main') held = true; continue; } this.sfx('gift', h);
        if (e.key === 'tongue') { s.on.tongue = this.tongue(h, e.n * T.GRABS); e.n = 0; } else { s.on[G.lane] = this[e.key](h); s.on[G.lane].key = e.key; e.n--; } this.emit('cast', { hole: h, key: e.key }); if (e.n <= 0) s.q.splice(s.q.indexOf(e), 1);
      }
      h.busy = !!(s.ch || s.go || s.on.main || s.on.twin || s.on.tongue || h.armor);
      // 礼物战报：全部演完后汇总这一轮长大多少、吃了多少
      const run = s.go || s.ch?.kind === 'gift' || s.on.main || s.on.twin || s.on.tongue || s.bufs?.length; if (s.rec && !run && !s.q.length && !s.jobs?.length) { this.emit('report', { hole: h, d: (h.tr - s.rec.tr) * 2, n: h.eaten - s.rec.n }); s.rec = null; }
    }
    for (const h of this.extras()) h.update(dt, this.yaw(), false, this.g.t);
    if (this.pads) this.pads = this.pads.filter(({ p, it }) => { const live = it.state === GONE || it.state === 1; if (!live) this.city.drop(p); return live; });
    stage.update(dt);
  }
  // 同一条通道上还在等的礼物：个数与最高价
  waiting(s, lane) { let n = 0, top = 0; for (const e of s.q) { const l = GIFTS[e.key].lane; if (l === lane || (lane === 'main' && l === 'gulp')) { n += e.n; top = Math.max(top, GIFTS[e.key].cost); } } return { n, top }; }
  rush(s, lane, a, dt) {
    const key = a.key || lane, w = this.waiting(s, lane); if (lane === 'tongue') w.n = Math.max(0, Math.ceil(a.n / T.GRABS) - 2) / 4;
    const max = T.RUSH[key], k = !w.n ? 1 : w.top > GIFTS[key].cost ? max * T.RUSH.vip : 1 + (max - 1) * Math.min(1, 0.4 + 0.2 * w.n); a.rate = (a.rate || 1) + (k - (a.rate || 1)) * Math.min(1, dt * 5); if (Math.abs(a.rate - 1) < 0.01) a.rate = 1;
  }
  // 当前正在演出的技能（给名牌显示）
  showing(h) { const s = h.sk; if (!s) return null; const r = { q: s.q }; if (s.ch?.kind === 'gift' || s.go) r.key = 'gulp'; else for (const [l, k] of [['main', null], ['twin', 'twin'], ['tongue', 'tongue']]) if (s.on[l]) { r.key = k || (s.on.main.party ? 'party' : s.on.main.sup ? 'super' : s.on.main.love ? 'boom' : 'dash'); break; } const bf = (s.bufs || []).filter(b => b.key !== 'dash').sort((a, b) => GIFTS[b.key].cost - GIFTS[a.key].cost)[0]; if (bf && (!r.key || r.key === bf.key || GIFTS[bf.key].cost >= GIFTS[r.key].cost)) { r.key = bf.key; r.left = bf.t; r.u = bf.t / bf.T; } if (!r.key && s.q[0]) r.key = s.q[0].key; r.n = s.q.reduce((n, e) => n + (e.key === r.key ? e.n : 0), 0) + (r.key === 'tongue' && s.on.tongue ? Math.ceil(s.on.tongue.n / T.GRABS) : 0); r.fast = Object.values(s.on).some(a => a?.rate > 1.15); return r.key ? r : null; }
  // 撤下某个黑洞的全部技能；out：被吞出局，未执行的礼物留到重新加入
  clear(h, out) {
    const s = h.sk; if (!s) return; for (const j of s.jobs || []) { if (j.it) this.city.release(j.it); j.off?.(); } s.jobs = []; if (s.go) this.city.release(s.go.it); s.go = null;
    if (s.ch) { const c = s.ch; if (c.phase !== 'ok' && !c.freed) { c.it.lift = 0; this.city.release(c.it); } this.endCh(c); }
    for (const l in s.on) { s.on[l]?.cancel(); s.on[l] = null; } for (const e of s.q) this.stash(h.user, e.key, e.n); s.q = []; for (const b of s.bufs || []) this.stage.kill(b.aura); s.bufs = []; s.rec = null; h.boost = h.speed = 1; h.dye = ''; h.armor = false; this.free(h); h.busy = false; h.lock = null;
  }
  // 终场：未落口的全部释放，未执行的礼物留到下一局
  endRound() {
    for (const h of this.g.holes) this.clear(h);
    this.open = []; this.finds = []; this.stage.clear(); for (const { p } of this.pads || []) this.city.drop(p); this.pads = [];
  }
}
