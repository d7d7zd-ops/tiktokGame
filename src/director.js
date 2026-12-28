// 自动导播：按优先级与戏剧性挑选镜头，优先就近。平时平移，偶尔的超远切换用缩圆转场，追逐时两个黑洞同框，镜头缓慢推近
import * as THREE from 'three';
import { ARENA } from './city.js';
import { TUNE } from './gifts.js';
const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const WIPE = 0.7;
export class Director {
  constructor(camera) { this.cam = camera; this.shot = { type: 'wide', until: 5 }; this.t = 0; this.pose = { x: 0, z: 0, y: 0, dist: 330, pitch: 0.62, yaw: 0.6 }; this.from = null; this.k = 1; this.queue = []; this.shake = 0; this.punch = 0; this.n = 0; this.live = { ...this.pose }; this.onCut = () => { }; this.wipe = null; this.seen = new Map(); this.ring = { x: 0, z: 0, r: 400 }; }
  get focus() { return this.shot.hole; }
  cut(shot, hold) {
    this.from = { ...this.pose }; this.k = 0; this.wipe = null; this.duo = null; this.shot = { ...shot, until: this.t + hold, start: this.t, hold }; const o = shot.hole || shot.obj;
    if (o) this.live = { ...this.live, x: o.x, z: o.z, dist: shot.hole ? this.distFor(shot.hole) : 78 };
    if (shot.hole) { this.seen.set(shot.hole.user.id, this.t); if (this.seen.size > 400) this.seen.delete(this.seen.keys().next().value); }
    const d = this.goalPose(0, true); this.far = Math.hypot(d.x - this.from.x, d.z - this.from.z); this.dur = Math.min(2.7, 1.1 + this.far * 0.011); if (this.far > TUNE.CUT.far && this.t - (this.wiped ?? -99) > TUNE.CUT.gap && this.from.dist < 200 && d.dist < 200) { this.wipe = 0; this.wiped = this.t; } this.onCut(this.shot);
  }
  distFor(h) { return h.giant > 15 ? 70 + h.r * 6.4 : 41 + h.r * 9.6; }
  // 观众刚加入 → 给一个专属特写（排队，避免刷屏时乱跳）
  want(shot, hold, pr) { this.queue = this.queue.filter(q => q.shot.hole !== shot.hole); if (this.shot.hole && this.shot.hole === shot.hole) { this.shot.until = Math.max(this.shot.until, this.t + hold); this.shot.pr = Math.max(this.shot.pr || 0, pr); return; } this.queue.push({ shot: { ...shot, pr }, hold, pr, at: this.t }); this.queue.sort((a, b) => b.pr - a.pr); this.queue.length = Math.min(this.queue.length, 4); }
  // 正在吸我或正被我吸的对手；分开后再同框 1.6 秒，拍完整个逃脱
  rival(h) { const o = h.by || this.game?.holes.find(q => q.by === h && !q.dead); if (o) this.duo = { h, o, t: this.t }; const d = this.duo; return d && d.h === h && !d.o.dead && !d.o.gone && this.t - d.t < 1.6 && Math.hypot(d.o.x - h.x, d.o.z - h.z) < 60 ? d.o : null; }
  goalPose(dt, snap) {
    const s = this.shot, l = this.live, Z = this.ring, age = this.t - (s.start || 0); if (s.type === 'wide') { const f = Math.min(1, Z.r / 200), c = 1 - f; return { x: Z.x * c, z: 6 + (Z.z - 6) * c, y: 0, dist: Math.min(330, 95 + Z.r * 1.5), pitch: 0.6 + c * 0.12, yaw: 0.6 + Math.sin(this.t * 0.06) * 0.12 }; }
    if (s.type === 'lobby') return { x: ARENA.x, z: ARENA.z + 1, y: 0, dist: 101, pitch: 0.95, yaw: 0.6 + Math.sin(this.t * 0.1) * 0.06 };
    if (s.type === 'spot') return { x: s.x, z: s.z, y: 0, dist: 112 - 16 * Math.min(1, age / 4), pitch: 0.8, yaw: 0.6 + Math.sin(this.t * 0.06) * 0.12 }; // 空投现场
    if (s.type === 'track') { const a = snap ? 1 : 1 - Math.exp(-dt * 7); l.x += (s.obj.x - l.x) * a; l.z += (s.obj.z - l.z) * a; return { x: l.x, z: l.z, y: 3, dist: 84, pitch: 0.68, yaw: 0.6 + Math.sin(this.t * 0.3) * 0.08 }; }
    const h = s.hole, a = snap ? 1 : 1 - Math.exp(-dt * 3), o = this.rival(h), w = o ? 0.55 : 0, sep = o ? Math.hypot(o.x - h.x, o.z - h.z) : 0; l.x += (h.x + h.vx * 0.45 + (o ? (o.x - h.x) * w : 0) - l.x) * a; l.z += (h.z + h.vz * 0.45 + (o ? (o.z - h.z) * w : 0) - l.z) * a;
    const push = h.party || h.giant ? 1 : 1.05 - 0.12 * Math.min(1, age / Math.max(6, s.hold || 9)), base = (s.close ? 0.84 : h.party ? 1.3 : h.twins ? 1.2 : h.mood === 'love' ? 1.22 : 1) * this.distFor(h) * push, dist = Math.min(h.party ? 285 : 999, o ? Math.max(base, 38 + sep * 1.7 + o.r * 6.5) : base); l.dist += (dist - l.dist) * (snap ? 1 : 1 - Math.exp(-dt * (o ? 2.2 : 1.4)));
    return { x: l.x, z: l.z, y: 1 + h.y * 0.5, dist: l.dist, pitch: 0.84, yaw: 0.6 + Math.sin(this.t * 0.07) * 0.12 };
  }
  // 好看程度：追逐 > 礼物演出 > 真人 > 榜首；刚拍过的靠后，久没露脸的靠前
  drama(h, game) { const last = this.seen.get(h.user.id) ?? -60; return (h.by ? 7 : 0) + (game.holes.some(o => o.by === h) ? 6 : 0) + (h.armor || h.sk?.on?.main || h.sk?.on?.twin ? 5 : 0) + (h.sk?.ch ? 3 : 0) + (h === game.leader ? 3 : 0) + (h.user.demo === false ? 2.5 : 0) + (h.hunting ? 1.5 : 0) + (h.out ? 1.5 : 0) + (h.laugh > 0 ? 1.5 : 0) + Math.min(4, (this.t - last) / 12) + Math.random() * 1.5 + 3 * Math.max(0, 1 - Math.hypot(h.x - this.pose.x, h.z - this.pose.z) / 130) - (h === this.shot.hole ? 4 : 0); }
  update(dt, game) {
    this.t += dt; this.game = game; this.ring = game.zone; const live = game.alive(), age = this.t - (this.shot.start || 0), S = this.shot, lost = (S.hole && (S.hole.dead || S.hole.gone)) || (S.obj && S.obj.state === 2);
    this.queue = this.queue.filter(q => !q.shot.hole?.dead && !(q.shot.obj?.state === 2) && this.t - q.at < (q.shot.type === 'spot' ? 3 : 14));
    const q0 = this.queue[0], play = game.phase === 'play', calm = play && game.time < 3 && !lost, big = (S.pr || 0) >= 4 && !lost && this.t < S.until; // 终场最后 3 秒不抢镜
    if (calm) S.until = Math.max(S.until, this.t + 0.2); if (play && game.time > 20) this.fin = this.champ = false;
    if (game.phase === 'ready') { this.queue = []; this.fin = this.champ = false; if (S.type !== 'lobby') this.cut({ type: 'lobby' }, 1e9); }
    else if (S.type === 'lobby' && S.until > this.t + 9) { S.until = this.t + 1.1; const l = live.filter(h => h.user.demo === false), h = l[Math.random() * l.length | 0]; if (h) this.want({ type: 'follow', hole: h, tag: 'player', close: true }, 7, 3); } // 看着大家弹射出去再切走
    else if (S.type === 'lobby' && this.t < S.until) { /* 等 */ }
    else if (!play) { const w = live.slice().sort((a, b) => b.score - a.score)[0]; if (!this.champ) { this.champ = true; if (w) { if (S.hole !== w) this.cut({ type: 'follow', hole: w, tag: 'leader', close: true }, 4.5); else S.until = this.t + 4.5; } else this.cut({ type: 'wide' }, 60); } else if (S.type !== 'wide' && (this.t > S.until || lost)) this.cut({ type: 'wide' }, 60); }
    else if (game.time < 8 && !this.fin && game.leader && !game.leader.dead && !big) { this.fin = true; if (S.hole !== game.leader) this.cut({ type: 'follow', hole: game.leader, tag: 'leader', pr: 3.9 }, 9); else S.until = this.t + 9; } // 收官给榜首
    else if ((lost && age > 1.5) || this.t > S.until || (!calm && q0?.pr >= 4 && age > 1 && ((S.pr || 0) < 4 || (q0.pr >= 5 && S.pr < q0.pr) || age > S.hold * 0.75)) || (!calm && q0?.pr >= 3.5 && age > 1.5 && (S.pr || 0) < 3.5) || (!calm && q0?.pr >= 2 && age > 4.5 && (S.pr || 0) < 4)) {
      const q = this.queue.shift(), left = this.t < S.until ? S.until - this.t : 0; if (q && S.hole && !lost && (S.pr || 0) >= 4 && left > 5) this.queue.push({ shot: S, hold: left, pr: S.pr, at: this.t }); // 被更贵的礼物抢镜，演完再切回来
      if (q) this.cut(q.shot, q.hold);
      else if (live.length) {
        if (++this.n % 7 === 0 && S.type !== 'wide') this.cut({ type: 'wide' }, 5); else { let b = null, bs = -99; for (const h of live) { const s = this.drama(h, game); if (s > bs) { bs = s; b = h; } } const duel = b.by || game.holes.some(o => o.by === b); if (b === S.hole) S.until = this.t + 4; else this.cut({ type: 'follow', hole: b, tag: duel ? 'duel' : b === game.leader ? 'leader' : 'player' }, duel ? 7 : 9); }
      } else if (S.type !== 'wide') this.cut({ type: 'wide' }, 4);
    }
    if (this.wipe != null) { const w = this.wipe; this.wipe += dt / WIPE; if (w < 0.5 && (this.wipe >= 0.5 || this.k >= 1)) { this.k = 1; Object.assign(this.pose, this.goalPose(0, true)); } if (this.wipe >= 1) this.wipe = null; }
    const g = this.goalPose(dt), p = this.pose;
    if (this.k < 1) { if (this.wipe == null) { this.k = Math.min(1, this.k + dt / this.dur); const e = ease(this.k), f = this.from; for (const a of ['x', 'z', 'y', 'pitch', 'yaw']) p[a] = f[a] + (g[a] - f[a]) * e; p.dist = Math.exp(Math.log(f.dist) + (Math.log(g.dist) - Math.log(f.dist)) * e) + Math.sin(Math.PI * e) * Math.min(50, this.far * 0.35); } }
    else Object.assign(p, g);
    this.shake = Math.max(0, this.shake - dt * 2.2); this.punch = Math.max(0, this.punch - dt * 2.6); const D = p.dist * (1 - 0.13 * ease(Math.min(1, this.punch))), s = this.shake * this.shake * D * 0.012, c = Math.cos(p.pitch);
    this.cam.position.set(p.x + Math.sin(p.yaw) * c * D + Math.sin(this.t * 57) * s, p.y + Math.sin(p.pitch) * D + Math.sin(this.t * 71) * s, p.z + Math.cos(p.yaw) * c * D);
    this.cam.lookAt(p.x, p.y, p.z); this.cam.updateMatrixWorld();
  }
}
