// 自动导播：按优先级挑选跟拍目标，镜头平滑飞行切换
import * as THREE from 'three';
const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
export class Director {
  constructor(camera) { this.cam = camera; this.shot = { type: 'wide', until: 5 }; this.t = 0; this.pose = { x: 0, z: 0, y: 0, dist: 330, pitch: 0.62, yaw: 0.6 }; this.from = null; this.k = 1; this.queue = []; this.shake = 0; this.n = 0; this.live = { ...this.pose }; this.onCut = () => { }; }
  get focus() { return this.shot.hole; }
  cut(shot, hold) {
    this.from = { ...this.pose }; this.k = 0; this.shot = { ...shot, until: this.t + hold, start: this.t, hold };
    if (shot.hole) { const h = shot.hole; this.live = { ...this.live, x: h.x, z: h.z, dist: this.distFor(h) }; }
    const d = this.goalPose(0, true); this.far = Math.hypot(d.x - this.from.x, d.z - this.from.z); this.dur = Math.min(3, 1.3 + this.far * 0.008); this.onCut(this.shot);
  }
  distFor(h) { return h.giant > 15 ? 70 + h.r * 6.4 : 41 + h.r * 9.6; }
  // 观众刚加入 → 给一个专属特写（排队，避免刷屏时乱跳）
  want(shot, hold, pr) { this.queue = this.queue.filter(q => q.shot.hole !== shot.hole); if (this.shot.hole && this.shot.hole === shot.hole) { this.shot.until = Math.max(this.shot.until, this.t + hold); this.shot.pr = Math.max(this.shot.pr || 0, pr); return; } this.queue.push({ shot: { ...shot, pr }, hold, pr, at: this.t }); this.queue.sort((a, b) => b.pr - a.pr); this.queue.length = Math.min(this.queue.length, 4); }
  goalPose(dt, snap) {
    const s = this.shot, l = this.live; if (s.type === 'wide') return { x: 0, z: 6, y: 0, dist: 330, pitch: 0.6, yaw: 0.6 + this.t * 0.035 };
    const h = s.hole, a = snap ? 1 : 1 - Math.exp(-dt * 3); l.x += (h.x + h.vx * 0.45 - l.x) * a; l.z += (h.z + h.vz * 0.45 - l.z) * a; l.dist += (Math.min(h.party ? 285 : 999, (s.close ? 0.84 : h.party ? 1.3 : h.twins ? 1.2 : h.mood === 'love' ? 1.22 : 1) * this.distFor(h)) - l.dist) * (snap ? 1 : 1 - Math.exp(-dt * 1.4));
    return { x: l.x, z: l.z, y: 1 + h.y * 0.5, dist: l.dist, pitch: 0.84, yaw: 0.6 + Math.sin(this.t * 0.07) * 0.22 };
  }
  update(dt, game) {
    this.t += dt; const live = game.alive(), age = this.t - (this.shot.start || 0), lost = this.shot.hole && (this.shot.hole.dead || this.shot.hole.gone);
    this.queue = this.queue.filter(q => !q.shot.hole?.dead && this.t - q.at < 14);
    const q0 = this.queue[0], calm = game.phase === 'play' && game.time < 3 && !lost; // 终场最后 3 秒不抢镜
    if (calm) this.shot.until = Math.max(this.shot.until, this.t + 0.2);
    if (game.phase === 'rest') { if (this.shot.type !== 'wide') this.cut({ type: 'wide' }, 60); }
    else if ((lost && age > 1.5) || this.t > this.shot.until || (!calm && q0?.pr >= 4 && age > 1 && ((this.shot.pr || 0) < 4 || (q0.pr >= 5 && this.shot.pr < q0.pr) || age > this.shot.hold * 0.75)) || (!calm && q0?.pr >= 2 && age > 4.5 && (this.shot.pr || 0) < 4)) {
      const q = this.queue.shift(), o = this.shot, left = this.t < o.until ? o.until - this.t : 0; if (q && o.hole && !lost && (o.pr || 0) >= 4 && left > 5) this.queue.push({ shot: o, hold: left, pr: o.pr, at: this.t }); // 被更贵的礼物抢镜，演完再切回来
      if (q) this.cut(q.shot, q.hold);
      else if (live.length) { // 轮播：榜一 → 随机选手 → … → 全景
        const i = this.n++ % 6; const L = game.leader && !game.leader.dead ? game.leader : live[0]; const rest = live.filter(h => h !== this.shot.hole && h !== L).sort((a, b) => b.score - a.score);
        if (i === 5) this.cut({ type: 'wide' }, 6); else if (i % 2 === 0 || !rest.length) { if (this.shot.hole === L) this.shot.until = this.t + 8; else this.cut({ type: 'follow', hole: L, tag: 'leader' }, 12); } else this.cut({ type: 'follow', hole: rest[Math.random() * Math.min(8, rest.length) | 0], tag: 'player' }, 9);
      } else if (this.shot.type !== 'wide') this.cut({ type: 'wide' }, 4);
    }
    const g = this.goalPose(dt), p = this.pose;
    if (this.k < 1) { this.k = Math.min(1, this.k + dt / this.dur); const e = ease(this.k), f = this.from; for (const a of ['x', 'z', 'y', 'pitch', 'yaw']) p[a] = f[a] + (g[a] - f[a]) * e; p.dist = Math.exp(Math.log(f.dist) + (Math.log(g.dist) - Math.log(f.dist)) * e) + Math.sin(Math.PI * e) * Math.min(70, this.far * 0.42); }
    else Object.assign(p, g);
    this.shake = Math.max(0, this.shake - dt * 2.2); const s = this.shake * this.shake * p.dist * 0.012, c = Math.cos(p.pitch);
    this.cam.position.set(p.x + Math.sin(p.yaw) * c * p.dist + Math.sin(this.t * 57) * s, p.y + Math.sin(p.pitch) * p.dist + Math.sin(this.t * 71) * s, p.z + Math.cos(p.yaw) * c * p.dist);
    this.cam.lookAt(p.x, p.y, p.z); this.cam.updateMatrixWorld();
  }
}
