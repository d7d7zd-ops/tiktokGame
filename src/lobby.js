// 准备阶段：公园清场变成擂台，黑洞互相顶撞热身；点赞攒开局加速；主播开始或倒计时结束后全员弹射出场
import * as THREE from 'three';
import { TUNE } from './gifts.js';
import { ARENA, GONE, HALF } from './city.js';
const T = TUNE.READY, hyp = Math.hypot;
export class Lobby {
  constructor(game, scene, sfx) {
    this.g = game; this.sfx = sfx; this.on = false; this.likes = 0; this.more = 1; this.hid = []; const g = this.mesh = new THREE.Group(); g.position.set(ARENA.x, 0, ARENA.z); g.visible = false; scene.add(g);
    // 洞口处用模板挖空，地毯不会盖住黑洞
    const mat = c => Object.assign(new THREE.MeshLambertMaterial({ color: c, transparent: true, depthWrite: false }), { stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc }), C = ['#ff7fa6', '#fff3df', '#ffcf4d', '#fff3df', '#7fd4f5'];
    C.forEach((c, i) => { const r = ARENA.R + 1 - i * 3, m = new THREE.Mesh(new THREE.CircleGeometry(r, 64).rotateX(-Math.PI / 2), mat(c)); m.position.y = 0.24 + i * 0.012; m.renderOrder = 1 + i * 0.01; m.receiveShadow = true; g.add(m); });
    const pad = new THREE.TorusGeometry(ARENA.R + 1, 0.55, 10, 10, Math.PI / 12).rotateX(Math.PI / 2), A = new THREE.MeshStandardMaterial({ color: '#ff4f7b', roughness: 0.4 }), B = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4 }); for (let i = 0; i < 24; i++) { const m = new THREE.Mesh(pad, i % 2 ? A : B); m.rotation.y = i * Math.PI / 12; m.position.y = 0.55; m.castShadow = m.receiveShadow = true; g.add(m); }
  }
  // 人多时等比缩小，擂台上最多站得下一百个
  get fit() { return Math.min(1, Math.sqrt(24 / Math.max(1, this.g.alive().length))); }
  get charge() { return Math.min(1, this.likes / T.likes); }
  open() {
    const c = this.g.city; this.on = true; this.likes = 0; this.more = 1; this.mesh.visible = true; this.hid = c.items.filter(i => !i.loot && i.v === undefined && Math.abs(i.x - ARENA.x) < 17.4 && Math.abs(i.z - ARENA.z) < 17.4); for (const i of this.hid) { i.state = GONE; i.t = 1e9; i.dirty = true; }
  }
  place(h) { const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * (ARENA.R - 2.5); h.x = ARENA.x + Math.cos(a) * d; h.z = ARENA.z + Math.sin(a) * d; }
  // 主播：开始 / 再等一会（每局一次）
  start() { if (this.g.phase !== 'ready' || !this.g.alive().length) return false; this.g.time = Math.min(this.g.time, 3); return true; }
  wait() { if (this.g.phase !== 'ready' || !this.more) return false; this.more--; this.g.time += T.more; return true; }
  // 每个人弹射到各自的出生点，边上配几件搞笑物件
  launch() {
    const g = this.g, zip = T.zip[0] + (T.zip[1] - T.zip[0]) * this.charge, spots = []; this.on = false; this.grow = 0.9;
    for (const h of g.alive()) { const [x, z] = g.spot(spots); spots.push({ x, z, r: 1.5 }); h.vx = h.vz = 0; h.guard = g.skills.t + 5; h.fit = 1; h.zipAt = zip; h.toss = { x0: h.x, z0: h.z, x, z, t: -Math.random() * 0.3, T: 1.25 + Math.random() * 0.3 }; g.skills.takeoff(h); g.loot.welcome({ x, z, tr: 1.5 }, T.gags, 0.7); }
    this.sfx('launch');
  }
  fly(h, dt) {
    const o = h.toss; o.t += dt; if (o.t < 0) return; const u = Math.min(1, o.t / o.T); h.x = o.x0 + (o.x - o.x0) * u; h.z = o.z0 + (o.z - o.z0) * u; h.y = Math.sin(u * Math.PI) * 26; if (Math.random() < dt * 30) this.g.fx.burst(h.x, h.y + 0.5, h.z, h.color, 1, 0.5);
    if (u >= 1) { h.toss = null; this.g.skills.land(h); h.sq.x = h.sq.z = 1.4; h.zip = h.zipAt; h.think = 0; this.g.fx.burst(h.x, 0.6, h.z, h.color, 18, 1.4); this.sfx('thud', h); this.g.skills.joined(h); }
  }
  step(dt) {
    if (this.grow > 0 && (this.grow -= dt) <= 0) { this.mesh.visible = false; for (const i of this.hid) this.g.city.regrow(i); this.hid = []; }
    if (!this.on) return; const l = this.g.alive(), R = ARENA.R, fit = this.fit;
    for (const h of l) { h.fit = fit;
      h.bz = (h.bz ?? 0) - dt; if (h.bz <= 0) { h.bz = 0.5 + Math.random() * 1.2; const o = l[Math.random() * l.length | 0]; h.to = o !== h && Math.random() < 0.65 ? o : { x: ARENA.x + (Math.random() - 0.5) * R * 1.5, z: ARENA.z + (Math.random() - 0.5) * R * 1.5 }; }
      const dx = h.to.x - h.x, dz = h.to.z - h.z, d = hyp(dx, dz) || 1, a = 1 - Math.exp(-dt * (h.rush > 0 ? 0.4 : 2)), v = 7; h.vx += (dx / d * v - h.vx) * a; h.vz += (dz / d * v - h.vz) * a;
      const ex = h.x - ARENA.x, ez = h.z - ARENA.z, e = hyp(ex, ez), m = R - h.r; if (e > m) { const nx = ex / e, nz = ez / e, vn = h.vx * nx + h.vz * nz; h.x = ARENA.x + nx * m; h.z = ARENA.z + nz * m; if (vn > 0) { h.vx -= nx * vn * 1.8; h.vz -= nz * vn * 1.8; if (vn > 9) this.hit(h); } }
    }
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const a = l[i], b = l[j], dx = b.x - a.x, dz = b.z - a.z, d = hyp(dx, dz) || 0.01, o = (a.r + b.r) * 1.08 - d; if (o <= 0) continue; const nx = dx / d, nz = dz / d, v = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz; a.x -= nx * o / 2; a.z -= nz * o / 2; b.x += nx * o / 2; b.z += nz * o / 2; if (v <= 0) continue; const s = Math.max(v, 5) * (a.rush > 0 || b.rush > 0 ? 1.25 : 0.95), ka = a.rush > 0 ? 0.4 : 1, kb = b.rush > 0 ? 0.4 : 1; a.vx -= nx * s * ka; a.vz -= nz * s * ka; b.vx += nx * s * kb; b.vz += nz * s * kb; if (v > 6) { this.hit(a); this.hit(b); if (v > 14) this.g.fx.burst((a.x + b.x) / 2, 1.2, (a.z + b.z) / 2, '#ffe14d', 10, 1.2); } }
  }
  hit(h) { h.sq.x = 1.28; h.sq.z = 0.8; h.chomp = Math.max(h.chomp, 0.7); if ((this.snd || 0) < this.g.t) { this.snd = this.g.t + 0.16; this.sfx('boing', null, Math.random() * 6 | 0); } }
}
