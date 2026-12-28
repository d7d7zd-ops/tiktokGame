// 规则：入场、自动觅食、大吃小、回合。所有外部指令都走 handle()
import { Crew } from './crew.js';
import { Gags } from './gags.js';
import { Lobby } from './lobby.js';
import { Hole, COLORS } from './hole.js';
import { EDGE, IDLE, ARENA } from './city.js';
import { Skills } from './skills.js';
import { parse, TUNE } from './gifts.js';
import { Zone } from './zone.js';
import { Loot } from './loot.js';
import { Fans } from './fans.js';

export const ROUND = 240, REST = 7;

export class Game {
  constructor(scene, city, fx, emit, opt = {}) { Object.assign(this, { scene, city, fx, emit }); this.holes = []; this.time = ROUND; this.phase = 'play'; this.t = 0; this.leader = null; this.round = 1; this.nc = 0; this.recent = new Map(); this.revs = []; this.zone = new Zone(scene, EDGE); this.skills = new Skills(this, opt); this.loot = new Loot(this); this.fans = new Fans(this, opt.sfx || (() => { })); const s = opt.sfx || (() => { }); this.max = TUNE.ROOM; this.prev = new Set(); this.crew = new Crew(this, s); this.gags = new Gags(this, s); this.lobby = new Lobby(this, scene, s); this.useReady = opt.ready !== false; if (this.useReady) this.ready(); }
  solid(o) { return o instanceof Hole ? o : null; } // join 可能返回小弟
  // 准备阶段 → 开局
  ready() { this.phase = 'ready'; this.time = TUNE.READY.time; this.lobby.open(); this.emit('ready', {}); }
  start() { const fly = this.phase === 'ready'; this.phase = 'play'; this.time = ROUND; this.zone.reset(); this.zone.update(0, ROUND, true); if (fly) this.lobby.launch(); this.emit('start', { fly }); }
  // 冲刺：方向见 skills.rushCmd 的说明
  rush(h) {
    const R = TUNE.RUSH_CMD, Z = this.zone, now = this.skills.t, V = (5.4 + h.tr * h.boost * 0.75) * h.speed * R.speed, reach = V * R.T, on = this.phase === 'play'; let to = null, T = R.T;
    if (!on) { let bd = 1e9; for (const o of this.alive()) if (o !== h) { const d = Math.hypot(o.x - h.x, o.z - h.z); if (d < bd) { bd = d; to = o; } } to ||= { x: ARENA.x, z: ARENA.z }; }
    else if (h.by) { const o = h.by; let x = 2 * h.x - o.x, z = 2 * h.z - o.z; if (Z.inside(x, z) < 4) { x = (x + Z.x) / 2; z = (z + Z.z) / 2; } to = { x, z }; }
    else if (Z.inside(h.x, h.z) < h.r) to = Z;
    else {
      let bs = 0; for (const o of this.holes) { if (o === h || o.dead || o.busy || h.tr < o.tr * 1.15 || o.guard > now) continue; const d = Math.hypot(o.x - h.x, o.z - h.z); if (d < reach + h.r + 6 && Z.inside(o.x, o.z) > 0 && 60 / (d + 5) > bs) { bs = 60 / (d + 5); to = o; } }
      if (!to) for (let i = 0; i < 20; i++) { const a = i * Math.PI / 10, c = Math.cos(a), s = Math.sin(a); if (Z.inside(h.x + c * reach, h.z + s * reach) < 3) continue; let v = 0.01 + Math.random() * 0.01; for (const it of this.city.items) { if (!it.solid || it.state !== IDLE || it.r * 1.06 > h.r) continue; const dx = it.x - h.x, dz = it.z - h.z, f = dx * c + dz * s; if (f > 0 && f < reach + h.r && Math.abs(dx * s - dz * c) < h.r * 1.6) v += it.pts; } if (v > bs) { bs = v; to = { x: h.x + c * reach, z: h.z + s * reach }; } } // 二十个方向里挑路上最值钱的
      to ||= Z;
    }
    const dx = to.x - h.x, dz = to.z - h.z, l = Math.hypot(dx, dz) || 1, v = on ? V : 26; h.rush = T; h.rushN = h.eaten; h.sq.x = h.sq.z = 1.3; h.chomp = 1; if (on) { h.bt = T; h.bv = [dx / l * v, dz / l * v]; } else { h.vx = dx / l * v; h.vz = dz / l * v; }
    this.fx.burst(h.x, 0.8, h.z, h.color, 16, 1 + h.r * 0.15); this.skills.stage?.wave(h, h.r, h.r * 2.6, 0.35, '#ffffff'); this.emit('rush', { hole: h, saved: !!h.by });
  }
  // 平台事件统一入口（格式见 README）。chat：评论指令；gift：礼物，id 用于断线重连后的去重
  handle(ev) {
    this.recent.set(ev.user.id, { user: ev.user, t: this.t }); if (this.recent.size > 3000) this.recent.delete(this.recent.keys().next().value);
    if (ev.type === 'like' || ev.type === 'follow') { if (ev.id != null) { const s = this.skills.seen; if (s.has(ev.id)) return; s.add(ev.id); if (s.size > 5000) s.delete(s.values().next().value); } return this.fans[ev.type](ev); }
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
  gain(h, p, gift = h.armor) { p *= this.catchUp(h) * (gift ? 1 : TUNE.PACE * this.late(h)); h.gain(p); return p; }
  // 唯一的加分出口：物件真正落口才调用，道具不计分
  // mul：小礼物连送递减系数，给出即视为礼物所得
  swallow(h, it, mul = h.combo) { this.city.eat(it, h); if (it.prop && !it.pts) return; h.eaten++; const pts = this.gain(h, this.loot.worth(h, it) * (mul ?? 1) * (h.giant ? TUNE.SUPER.pts : 1), h.armor || it.prop || (it.loot && it.theme !== 8) || mul != null); this.gags.eaten(h, it); this.emit('eat', { hole: h, item: it, pts }); if (it.pts >= 39) this.fx.dust(it.x, it.z, it.r, it.tint); else if (it.pts >= 5) this.fx.burst(it.x, 0.8, it.z, h.color, 5, 0.8); }
  alive() { return this.holes.filter(h => !h.dead); }
  // 镜头方向（东南）上有没有高楼挡着
  hidden(x, z) { const c = Math.cos(0.6), s = Math.sin(0.6); return (this.tall ||= this.city.items.filter(i => i.h > 7 && i.solid && !i.loot)).some(i => { if (i.state !== IDLE) return false; const dx = i.x - x, dz = i.z - z, f = dx * s + dz * c; return f > -2 && f < i.h * 0.9 + i.r && Math.abs(dx * c - dz * s) < i.r + 2; }); }
  // 直接离场（关闭模拟观众时用），不算被吞
  leave(ok) {
    for (const h of this.holes) if (!h.dead && ok(h.user)) { this.skills.clear(h); this.fx.burst(h.x, 0.6, h.z, h.color, 10, 1); h.dispose(); h.dead = h.gone = true; }
    this.holes = this.holes.filter(h => !h.gone); if (this.leader?.gone) this.leader = null; for (const h of this.holes) if (h.by?.gone) h.by = null;
    this.revs = this.revs.filter(r => !ok(r.user)); for (const m of [...this.crew.list]) if (ok(m.user)) this.crew.drop(m); for (const [id, r] of this.recent) if (ok(r.user)) { this.recent.delete(id); this.prev?.delete(id); }
  }
  // 圈内找一处离大洞最远的落脚点
  spot(live) { const Z = this.zone, R = Math.min(Z.r * 0.8, EDGE * 1.2), L = EDGE - 24; let best = -1e9, p = [Z.x, Z.z]; for (let i = 0; i < 28; i++) { const a = Math.random() * 6.283, q = Math.sqrt(Math.random()) * R, x = Z.x + Math.cos(a) * q, z = Z.z + Math.sin(a) * q; if (Math.abs(x) > L || Math.abs(z) > L) continue; let d = 90; for (const o of live) d = Math.min(d, Math.hypot(o.x - x, o.z - z) - o.r * 3); if (d > best && !this.loot.free(x, z, 3)) d -= 60; /* 别落在房子底下 */ if (d > best && this.hidden(x, z)) d -= 40; if (d > best) { best = d; p = [x, z]; } } return p; }
  // quiet：开新局批量进场，不逐个播报；back：被吞后保留的体型
  // vip：送礼进场，可略超人数上限
  join(user, quiet, vip) {
    const old = this.holes.find(h => h.user.id === user.id && !h.dead); if (old) { this.emit('again', { hole: old }); return old; }
    if (this.phase === 'rest') { this.prev.add(user.id); this.emit('wait', { user }); return null; }
    const live = this.alive(), mate = this.crew.of(user.id); if (live.length >= this.max + (vip ? TUNE.CREW.vip : 0)) return this.crew.join(user); if (mate) this.crew.drop(mate); const lob = this.phase === 'ready'; quiet ||= lob && user.demo !== false;
    const back = this.revs.find(r => r.user.id === user.id); if (back && back.t > 0 && !vip) { this.skills.say(user, 'reviveIn', Math.ceil(back.t)); return null; } this.revs = this.revs.filter(r => r !== back); const h = new Hole(this.scene, user, back?.color || COLORS[this.nc++ % COLORS.length]);
    if (lob) this.lobby.place(h); else [h.x, h.z] = this.spot(live);
    this.holes.push(h); this.fx.burst(h.x, 0.6, h.z, h.color, 26, 1.6); if (back) { h.score = Math.max(back.score, this.leader && !this.leader.dead ? this.leader.score * TUNE.REVIVE.floor : 0); h.tr = Hole.radius(h.score); h.glee = 1.5; this.fx.burst(h.x, 2, h.z, '#ffd93b', 30, 1.4 + h.tr * 0.15); } h.guard = this.skills.t + (back ? TUNE.REVIVE.guard : 3); this.emit(back ? 'revive' : quiet ? 'enter' : 'join', { hole: h }); if (!lob) { this.skills.joined(h); if (!back && !quiet) this.loot.welcome(h, 2, 0.2); } this.fans.joined(h); return h;
  }
  target(h) {
    let best = null, bs = 0; h.hunting = false; const Z = this.zone, safe = (x, z, m) => Z.inside(x, z) > m;
    const run = (o, len, jit = 0) => { const l = Math.hypot(h.x - o.x, h.z - o.z) || 1, [x, z] = this.away(h, (h.x - o.x) / l, (h.z - o.z) / l, len); return h.goal = { x: h.x + x * len + (Math.random() - 0.5) * jit, z: h.z + z * len + (Math.random() - 0.5) * jit, flee: 1 }; };
    if (h.by) return run(h.by, 24); // 正在被吸：拼命跑
    if (!safe(h.x, h.z, h.r * 0.4 + 2)) return h.goal = { x: h.x + (Z.x - h.x) * 0.5, z: h.z + (Z.z - h.z) * 0.5, flee: 1 }; /* 往圈里跑 */
    const lk = this.skills.lockOf(h);
    for (const o of this.holes) { if (o === h || o.dead) continue; const d = Math.hypot(o.x - h.x, o.z - h.z) - o.r - h.r; if ((o.giant || o.tr > h.tr * 1.15) && !h.busy && d < 9 + o.r) return run(o, 20, 8); }
    if (lk) return h.goal = lk;
    for (const o of this.holes) { if (o === h || o.dead || o.busy || h.tr < o.tr * 1.15 || o.guard > this.skills.t || !safe(o.x, o.z, 0)) continue; const d = Math.hypot(o.x - h.x, o.z - h.z); if (d > 26 + h.r * 3) continue; const s = (o.score * 0.6 + 25) / Math.pow(d + 5, 1.5); if (s > bs) { bs = s; best = o; h.hunting = true; } }
    const taken = new Set(); for (const o of this.holes) if (o !== h && !o.dead && o.goal?.state === IDLE && Math.hypot(o.goal.x - o.x, o.goal.z - o.z) - o.r < Math.hypot(o.goal.x - h.x, o.goal.z - h.z) - h.r) taken.add(o.goal); // 别人更近的就不抢，免得挤成一团
    for (const l of [this.city.around(h.x, h.z, 34 + h.r * 4), this.city.items]) { /* 先看附近，附近没有再看全城 */ for (const it of l) { if (!it.solid || it.state !== IDLE || it.r * 1.06 > h.r || it.safe > this.skills.t || !safe(it.x, it.z, 3)) continue; const d = Math.hypot(it.x - h.x, it.z - h.z); const s = (it.loot ? Math.min(90, this.loot.worth(h, it)) : it.pts) / Math.pow(d + 3 + h.r * 0.3, 1.5) * (it === h.goal ? 1.6 : 1) * (taken.size && taken.has(it) ? 0.25 : 1); if (s > bs) { bs = s; best = it; h.hunting = false; } } if (best) break; }
    h.goal = best;
  }
  // 上一局玩过、最近还在说话的观众直接进场，真人优先
  comeback() { const l = [...(this.prev || [])].map(id => this.recent.get(id)).filter(r => r && this.t - r.t < TUNE.REVIVE.stay).sort((a, b) => (a.user.demo !== false) - (b.user.demo !== false) || b.t - a.t).slice(0, this.max - 4); this.prev = new Set(); this.revs = []; for (const r of l) this.join(r.user, true); }
  revive(dt) { for (const h of this.holes) (this.prev ||= new Set()).add(h.user.id); for (const r of [...this.revs]) if ((r.t -= dt) <= 0 && this.zone.phase !== 'final') { if (this.alive().length >= this.max) r.t = 2; else this.join(r.user); } }
  // 圈外掉体型；送礼增益期间免疫
  storm(h, dt) { const out = this.zone.inside(h.x, h.z) < 0; if (out && !h.busy) { const H = TUNE.ZONE.hurt; h.score *= Math.exp(-dt * H[Math.min(H.length - 1, this.zone.i)]); h.tr = Math.min(20, Hole.radius(h.score)); if (Math.random() < dt * 9) this.fx.add({ x: h.x + (Math.random() - 0.5) * h.r * 2, y: 0.5, z: h.z + (Math.random() - 0.5) * h.r * 2, vx: 0, vz: 0, vy: 6, g: 0, size: 0.12 + h.r * 0.05, life: 0.8, c: [0.85, 0.3, 1] }); } if (out && !h.out) this.emit('out', { hole: h }); h.out = out; }
  // 互相推挤，不叠在一起走。能吞的允许贴到边上吸，吸干了才放进洞里
  shove(dt) {
    const S = TUNE.SHOVE, now = this.skills.t, k = 1 - Math.exp(-dt * S.push), l = this.holes.filter(h => !h.dead && !h.air && !h.toss && !h.giant), D = EDGE - 3, prey = (a, b) => a.tr > b.tr * 1.12 && !b.busy && !(b.guard > now) && !(b.rush > 0) && !a.stuck && !(a.choke > 0);
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
      const p = l[i], q = l[j], a = p.r >= q.r ? p : q, b = a === p ? q : p; let dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); if (d > a.r + b.r + 0.3) continue; if (b.by === a && b.hp < 0.06) continue;
      const m = b.by === a || prey(a, b) ? a.r + b.r * S.edge : (a.r + b.r) * 1.12, o = m - d; if (o <= 0) continue; if (d < 0.05) { const w = b.id * 2.4; dx = Math.cos(w); dz = Math.sin(w); d = 1; }
      const nx = dx / d, nz = dz / d, fa = !a.ctl && !a.stuck, fb = !b.ctl && !b.stuck; if (!fa && !fb) continue; const wa = !fa ? 0 : !fb ? 1 : b.r / (a.r + b.r), s = o * k; a.x -= nx * s * wa; a.z -= nz * s * wa; b.x += nx * s * (1 - wa); b.z += nz * s * (1 - wa);
      for (const h of [a, b]) { h.x = Math.max(-D + h.r, Math.min(D - h.r, h.x)); h.z = Math.max(-D + h.r, Math.min(D - h.r, h.z)); }
      if (b.by !== a) { const v = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz; if (v > 0) { if (fa) { a.vx -= nx * v * wa; a.vz -= nz * v * wa; } if (fb) { b.vx += nx * v * (1 - wa); b.vz += nz * v * (1 - wa); } if (v > 7 && !((a.bumpT || 0) > now)) { a.bumpT = b.bumpT = now + 1; a.sq.x = b.sq.x = 1.16; a.sq.z = b.sq.z = 0.9; this.skills.sfx('boing', b, 1); } } }
    }
  }
  // 大洞碰到小洞：先把对方越吸越小，吸干才吞掉；被吸的人越跑越快
  drain(dt) {
    const D = TUNE.DRAIN, now = this.skills.t;
    for (const b of this.holes) {
      if (b.dead) continue; let a = null, bd = 1e9; if (!b.busy && !b.air && !(b.rush > 0) && !(b.guard > now) && b.born > 2) for (const o of this.holes) { if (o === b || o.dead || o.stuck || o.air || o.giant || o.by || o.choke > 0 || o.tr <= b.tr * 1.12) continue; const d = Math.hypot(o.x - b.x, o.z - b.z); if (d < o.r + b.r * (o === b.by ? D.grip : 0.35) && d - o.r < bd) { bd = d - o.r; a = o; } }
      if (a) {
        if (!b.by) { b.by = a; b.think = 0; this.skills.stage?.funnel(b); a.chomp = 1; this.emit('drain', { hole: a, victim: b }); } if (b.hp >= 0.999 || b.score > (b.peak || 0)) b.peak = b.score; b.by = a; b.sucked += dt; b.hp -= dt / D.time * Math.min(1.5, 0.7 + a.tr / b.tr * 0.2); const loss = b.score * (1 - Math.exp(-dt * D.loss)); b.score -= loss; b.tr = Math.min(20, Hole.radius(b.score)); this.gain(a, loss * D.share);
        if (Math.random() < dt * 26) { const q = Math.random() * 6.283, x = b.x + Math.cos(q) * b.r, z = b.z + Math.sin(q) * b.r, c = this.rgb(b); this.fx.add({ x, y: 1 + Math.random() * b.r, z, vx: (a.x - x) * 2.1, vz: (a.z - z) * 2.1, vy: 5, g: 14, size: 0.14 + b.r * 0.08, life: 0.5, c }); }
        if (b.hp <= 0 && Math.hypot(a.x - b.x, a.z - b.z) < a.r * 1.15) { b.dead = true; b.eater = a; a.kills++; this.gain(a, b.score * 0.5 + 15); this.fx.burst(b.x, 1, b.z, b.color, 34, 1 + a.r * 0.2); const auto = this.zone.phase !== 'final'; this.revs = this.revs.filter(r => r.user.id !== b.user.id); this.revs.push({ user: b.user, color: b.color, score: (b.peak || b.score) * TUNE.REVIVE.keep, t: TUNE.REVIVE.wait }); this.emit('kill', { hole: a, victim: b, auto }); }
      } else { b.by = null; b.sucked = Math.max(0, b.sucked - dt); b.hp = Math.min(1, b.hp + dt * D.heal); }
      if (b.by && b.hp < 0.3 && !b.ctl) { const f = b.by; if (this.fans.plug(b, f)) { this.breakaway(b, f); continue; } }
      if (b.by && b.hp > 0 && b.hp <= D.burst.at && !b.ctl && !(b.burstCd > now)) this.breakaway(b, b.by);
      b.hp = Math.max(0, b.hp); const e = b.sucked > 0 ? Math.min(D.speed[2], D.speed[0] + D.speed[1] * b.sucked) : 0; b.esc += (e - b.esc) * Math.min(1, dt * 8);
      if ((b.esc > 0.3 || b.bt > 0 || b.rush > 0) && (b.et = (b.et || 0) - dt) <= 0) { b.et = b.bt > 0 ? 0.04 : 0.1; this.skills.stage?.trail(b, b.color); }
    }
  }
  // 逃跑方向：尽量朝 (dx, dz)，但不撞地图边、不出圈
  away(b, dx, dz, len) {
    const Z = this.zone, L = EDGE - 6, bad = (x, z) => Math.abs(b.x + x * len) > L || Math.abs(b.z + z * len) > L || Z.inside(b.x + x * len, b.z + z * len) < 2; if (!bad(dx, dz)) return [dx, dz];
    let best = -1e9, p = [dx, dz]; for (let i = 0; i < 16; i++) { const g = i * Math.PI / 8, x = Math.cos(g), z = Math.sin(g), s = x * dx + z * dz - (bad(x, z) ? 3 : 0); if (s > best) { best = s; p = [x, z]; } } return p;
  }
  // 挣脱冲刺：背向大洞猛冲一小段，快撞到地图边或圈外时往圈心偏
  breakaway(b, a) {
    const B = TUNE.DRAIN.burst, Z = this.zone, L = EDGE - 6, l = Math.hypot(b.x - a.x, b.z - a.z); let dx = l > 0.1 ? (b.x - a.x) / l : 1, dz = l > 0.1 ? (b.z - a.z) / l : 0;
    [dx, dz] = this.away(b, dx, dz, 22);
    const sp = Math.max((5.4 + b.tr * 0.75) * b.speed * B.own, (5.4 + a.tr * a.boost * 0.75) * a.speed * B.foe); b.bt = B.T; b.burstCd = this.skills.t + B.cd; b.bv = [dx * sp, dz * sp]; b.sq.x = b.sq.z = 1.35;
    this.fx.burst(b.x, 0.8, b.z, b.color, 22, 1 + b.r * 0.2); this.skills.stage?.wave(b, b.r, b.r * 3.4, 0.4, '#ffffff'); this.emit('breakaway', { hole: b, from: a });
  }
  rgb(h) { return h.rgb ||= [1, 3, 5].map(i => (parseInt(h.color.slice(i, i + 2), 16) / 255) ** 2.2); }
  step(dt, yaw) {
    this.t += dt;
    if (this.phase === 'play') { this.time -= dt; if (this.time <= 0) { this.skills.endRound(); this.fans.end(); this.loot.clear(); this.crew.end(); this.gags.clear(); this.phase = 'rest'; this.time = REST; this.emit('end', { top: this.alive().sort((a, b) => b.score - a.score).slice(0, 3) }); } }
    else if (this.phase === 'ready') { this.time -= dt; if (this.time <= 0) { this.start(); } if (!this.alive().length) this.time = TUNE.READY.time; } // 没人就停在原处等
    else { this.time -= dt; if (this.time <= 0) { for (const h of this.holes) h.dispose(); this.holes = []; this.leader = null; this.city.reset(); this.supply = null; this.round++; if (this.useReady) this.ready(); else this.start(); this.comeback(); } }
    const zv = this.zone.update(ROUND - this.time, ROUND, this.phase === 'play'); if (zv) { if (zv === 'shrink') { const l = this.zone.list, i = this.zone.i, s = l[i], n = l[i + 1]; this.loot.drop(i); this.supply = { i, at: s.t2 + (n ? n.t1 - n.t0 : ROUND - s.t2) * TUNE.LOOT.late }; } this.emit('zone', { type: zv, i: this.zone.i, next: this.zone.next }); } if (this.phase === 'play') { this.revive(dt); if (this.supply && ROUND - this.time >= this.supply.at) { const { i } = this.supply; this.supply = null; this.loot.drop(i, 2); this.emit('supply', { i }); } }
    if (this.phase === 'play') this.city.index();
    this.skills.step(dt); this.loot.step(dt); this.fans.step(dt); this.crew.step(dt); this.gags.step(dt); this.lobby.step(dt);
    const L = EDGE - 3;
    for (const h of this.holes) {
      if (h.dead) { if (h.r < 0.05) { h.dispose(); h.gone = true; } else { const k = h.eater; h.x += (k.x - h.x) * dt * 7; h.z += (k.z - h.z) * dt * 7; h.sink += dt * h.r * 2; } continue; }
      if (h.bt > 0) h.bt -= dt;
      if (h.toss) { this.lobby.fly(h, dt); continue; }
      if (h.rush > -0.3) { h.rush -= dt; if (h.rush <= -0.3 && this.phase === 'play') this.emit('rushed', { hole: h, n: h.eaten - h.rushN }); }
      if (h.ctl) { const a = 1 - Math.exp(-dt * 14); h.vx += (h.ctl.x - h.vx) * a; h.vz += (h.ctl.z - h.vz) * a; }
      else if (h.bt > 0 && this.phase === 'play') { const a = 1 - Math.exp(-dt * 16), k = 0.55 + 0.45 * Math.min(1, h.bt / 0.35); h.vx += (h.bv[0] * k - h.vx) * a; h.vz += (h.bv[1] * k - h.vz) * a; if (h.bt <= dt) h.think = 0; }
      else if (this.phase === 'play') {
        h.think -= dt; if (h.think <= 0 || (h.goal && h.goal.state && h.goal.state !== IDLE)) { h.think = 0.3 + Math.random() * 0.25; this.target(h); }
        const g = h.goal, sp = (5.4 + h.tr * h.boost * 0.75) * h.speed * (1 + h.esc) * (h.out ? 1.3 : 1) * (h.zip > 0 ? 1.3 : 1) * (h.choke > 0 ? 0.45 : 1); let dx = 0, dz = 0; if (g) { dx = g.x - h.x; dz = g.z - h.z; const d = Math.hypot(dx, dz) || 1, k = Math.min(1, d / (h.r * 0.5 + 0.4)); dx = dx / d * k; dz = dz / d * k; }
        const a = 1 - Math.exp(-dt * 3.2), f = g?.flee ? 1.12 : 1; h.vx += (dx * sp * f - h.vx) * a; h.vz += (dz * sp * f - h.vz) * a;
      } else if (this.phase !== 'ready') { h.vx *= 0.92; h.vz *= 0.92; }
      h.x = Math.max(-L + h.r, Math.min(L - h.r, h.x + h.vx * dt)); h.z = Math.max(-L + h.r, Math.min(L - h.r, h.z + h.vz * dt));
      if (this.phase === 'play') this.storm(h, dt); if (this.phase !== 'play' || h.noEat || h.stuck || h.choke > 0) continue; const MR = (h.r * 1.4 + 1.6) * (h.rush > 0 ? TUNE.RUSH_CMD.mag : 1) * (1 + (h.crew || 0) * TUNE.CREW.mag); // 磁吸范围：小东西自己滑进来
      for (const it of this.city.around(h.x, h.z, Math.max(MR, h.r) + 11, this.nearby ||= [])) {
        if (!it.solid || it.state !== IDLE || it.safe > this.skills.t) continue; const dx = it.x - h.x, dz = it.z - h.z, small = it.r < h.r * 0.5 && it.v === undefined && !it.linked, m = small ? MR + it.r : h.r + it.r; if (dx > m || dx < -m || dz > m || dz < -m) continue; const d = Math.hypot(dx, dz);
        if (h.r >= it.r * 1.06) { if (d < h.r - it.r * 0.35) this.swallow(h, it); else if (small && d < m) { const v = Math.min(d, (7 + h.r * 1.3) * dt); it.x -= dx / d * v; it.z -= dz / d * v; it.dirty = true; } }
        else if (d < h.r + it.r * 0.5) { if (it.h > 3) it.wob = 1; if (this.skills.contact(h, it)) break; }
      }
    }
    if (this.phase === 'play') { this.shove(dt); this.drain(dt); }
    if (this.holes.some(h => h.gone)) this.holes = this.holes.filter(h => !h.gone);
    let top = null; for (const h of this.holes) if (!h.dead && (!top || h.score > top.score)) top = h; if (top && top.score > 10 && top !== this.leader && (!this.leader || this.leader.dead || top.score > this.leader.score * 1.04)) { this.leader = top; this.emit('leader', { hole: top }); }
    for (const h of this.holes) h.update(dt, yaw, h === this.leader, this.t, this.view > 55 * h.r);
  }
}
