// 技能演出层：舌头、吸力线、路线、气圈、帽子等一次性网格
import * as THREE from 'three';
const basic = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
const toy = (color, glow = 0.2) => new THREE.MeshStandardMaterial({ color, roughness: 0.35, emissive: color, emissiveIntensity: glow });
class Helix extends THREE.Curve { getPoint(t, o = new THREE.Vector3()) { const a = t * Math.PI * 14; return o.set(Math.cos(a) * 0.5, Math.sin(a) * 0.5, t); } }
const G = { helix: new THREE.TubeGeometry(new Helix(), 160, 0.17, 7), rod: new THREE.CylinderGeometry(1, 1, 1, 12, 1).translate(0, 0.5, 0).rotateX(Math.PI / 2), ring: new THREE.TorusGeometry(1, 0.17, 10, 28), ball: new THREE.SphereGeometry(1, 16, 12), dash: new THREE.PlaneGeometry(0.55, 1.5).rotateX(-Math.PI / 2), wave: new THREE.RingGeometry(0.93, 1, 56).rotateX(-Math.PI / 2) };
{
  G.spot = new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2); G.halo = new THREE.RingGeometry(0.9, 1, 56).rotateX(-Math.PI / 2).translate(0, 0.14, 0);
  G.bolt = [0, 1, 2, 3].map(k => { const p = []; for (let i = 0; i <= 9; i++) { const a = i * 0.13, r = 1.13 + ((i * 7 + k * 3) % 5 - 2) * 0.05; p.push(new THREE.Vector3(Math.cos(a) * r, 0.16 + ((i * 5 + k * 11) % 7 - 3) * 0.05, Math.sin(a) * r)); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p, false, 'catmullrom', 0), 18, 0.022, 5); });
  const hs = new THREE.Shape(); hs.moveTo(0, -0.95); hs.bezierCurveTo(-1.7, 0.1, -0.95, 1.15, 0, 0.45); hs.bezierCurveTo(0.95, 1.15, 1.7, 0.1, 0, -0.95); G.heart = new THREE.ExtrudeGeometry(hs, { depth: 0.35, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 2, curveSegments: 10 });
  const st = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, q = i % 2 ? 0.45 : 1; st[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } G.star = new THREE.ExtrudeGeometry(st, { depth: 0.3, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.1, bevelSegments: 2 });
  const ck = new THREE.Shape(); for (let i = 0; i < 28; i++) { const a = i / 28 * 6.283, q = i % 2 ? 0.55 : 0.8 + (i * 7 % 5) * 0.07; ck[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } G.crack = new THREE.ShapeGeometry(ck).rotateX(-Math.PI / 2);
  G.thin = new THREE.TorusGeometry(1, 0.022, 8, 64); G.beam = new THREE.CylinderGeometry(0.34, 0.04, 3.4, 16, 1, true).translate(0, 1.7, 0); G.pillar = new THREE.CylinderGeometry(1.15, 1, 3.6, 40, 1, true).translate(0, 1.8, 0);
}
const _a = new THREE.Vector3(), _b = new THREE.Vector3();
export class Stage {
  constructor(scene) { this.scene = scene; this.list = []; }
  // fn(u, dt, obj)：u 为 0→1 的进度；返回 true 提前结束
  anim(obj, life, fn, parent = this.scene) { parent.add(obj); const e = { obj, life, t: 0, fn, parent }; this.list.push(e); fn?.(0, 0, obj); return e; }
  kill(e) { if (!e || e.dead) return; e.dead = true; e.off?.(); e.parent.remove(e.obj); e.obj.traverse(o => { if (o.userData.own) o.material.dispose(); }); }
  update(dt) { for (const e of this.list) { if (e.dead) continue; e.t += dt; if (e.t >= e.life || e.fn?.(Math.min(1, e.t / e.life), dt, e.obj)) this.kill(e); } this.list = this.list.filter(e => !e.dead); }
  mesh(g, m) { const o = new THREE.Mesh(g, m); o.userData.own = true; return o; }
  // 从 a 指向 b 的拉伸体
  span(o, a, b, r) { _a.set(...a); _b.set(...b); o.position.copy(_a); o.lookAt(_b); o.scale.set(r, r, Math.max(0.01, _a.distanceTo(_b))); }
  tongue(color) { const g = new THREE.Group(), s = this.mesh(G.helix, toy(color)), tip = this.mesh(G.ball, toy(color, 0.35)); s.castShadow = true; g.add(s, tip); g.userData.set = (a, b, r) => { this.span(s, a, b, r); tip.position.set(...b); tip.scale.setScalar(r * 1.05); }; return this.anim(g, 99); }
  beam(color) { const g = new THREE.Group(), s = this.mesh(G.rod, basic(color)), c = this.mesh(G.rod, basic('#ffffff')); g.add(s, c); g.userData.set = (a, b, r) => { this.span(s, a, b, r); this.span(c, a, b, r * 0.4); c.position.y += r * 0.75; }; return this.anim(g, 99); }
  puff(x, y, z, dx, dz, size, color = '#ffffff') { const o = this.mesh(G.ring, basic(color, 0.9)); o.position.set(x, y, z); o.lookAt(x + dx, y, z + dz); this.anim(o, 0.75, (u, dt) => { o.position.x += dx * dt * 5; o.position.z += dz * dt * 5; o.scale.setScalar(size * (0.35 + u * 0.75)); o.material.opacity = 0.9 * (1 - u); }); }
  wave(h, r0, r1, life, color) { const o = this.mesh(G.wave, basic(color, 0.8)); o.renderOrder = 3; o.material.depthTest = false; this.anim(o, life, u => { o.position.set(h.x, 0.4, h.z); o.scale.setScalar(r0 + (r1 - r0) * u); o.material.opacity = 0.8 * (1 - u * u); }); }
  route(pts, color, life = 99) { // 地面虚线
    const g = new THREE.Group(), m = basic(color, 0.95), w = basic('#ffffff', 0.95); for (const q of [m, w]) { q.depthWrite = false; q.stencilWrite = true; q.stencilRef = 1; q.stencilFunc = THREE.NotEqualStencilFunc; } const all = [];
    for (let i = 1; i < pts.length; i++) { const [x0, z0] = pts[i - 1], [x1, z1] = pts[i], l = Math.hypot(x1 - x0, z1 - z0), n = Math.floor(l / 2.4); for (let k = 1; k <= n; k++) { const o = this.mesh(G.dash, k % 2 ? m : w); o.position.set(x0 + (x1 - x0) * k / (n + 1), 0.34, z0 + (z1 - z0) * k / (n + 1)); o.rotation.y = Math.atan2(x1 - x0, z1 - z0); all.push(o); g.add(o); } }
    return this.anim(g, life, u => { const t = u * life * 7.7; all.forEach((o, i) => { o.scale.setScalar(1 + 0.28 * Math.max(0, Math.sin(i * 0.7 - t))); }); });
  }
  trail(h, color) { const o = this.mesh(G.spot, basic(color, 0.6)); const m = o.material; m.depthWrite = false; m.stencilWrite = true; m.stencilRef = 1; m.stencilFunc = THREE.NotEqualStencilFunc; o.position.set(h.x, 0.3, h.z); o.renderOrder = 2; const r = h.r * 0.95; this.anim(o, 1.1, u => { o.scale.setScalar(r * (1 - u * 0.75)); m.opacity = 0.6 * (1 - u); }); }
  // 落地大坑：放射裂纹，数秒后淡出
  crater(x, z, r) { const g = new THREE.Group(), all = []; for (const [geo, c, k, y] of [[G.crack, '#4a3f70', 1.5, 0.28], [G.spot, '#8d6f86', 1.02, 0.3], [G.spot, '#5b4a72', 0.84, 0.32]]) { const m = basic(c, 0.95); m.depthWrite = false; m.stencilWrite = true; m.stencilRef = 1; m.stencilFunc = THREE.NotEqualStencilFunc; const o = this.mesh(geo, m); o.scale.setScalar(r * k); o.position.y = y; o.renderOrder = 2; g.add(o); all.push(m); } g.position.set(x, 0, z); this.anim(g, 8, u => { for (const m of all) m.opacity = 0.95 * Math.min(1, (1 - u) * 3); }); }
  // 落点阴影
  target(x, z, r, life) { const o = this.mesh(G.spot, basic('#2f2560', 0.5)); o.material.depthWrite = false; o.position.set(x, 0.33, z); o.renderOrder = 2; return this.anim(o, life, u => { o.scale.setScalar(r * (0.3 + 0.8 * u)); o.material.opacity = 0.2 + 0.4 * u; }); }
  // 物件的爱心眼：贴在朝镜头的一面
  loveEyes(it, yaw) { const g = new THREE.Group(), w = toy('#ffffff', 0.25), p = toy('#ff2f74', 0.5); const hs = []; for (const s of [-1, 1]) { const b = this.mesh(G.ball, w); b.scale.set(0.5, 0.56, 0.4); b.position.x = s * 0.52; const q = this.mesh(G.heart, p); q.scale.setScalar(0.27); q.position.set(s * 0.52, 0, 0.36); hs.push(q); g.add(b, q); }
    const k = Math.min(3, 0.35 + it.r * 0.42), y0 = Math.max(0.5, Math.min(it.h * 0.62, it.h - k * 0.3)); let t = Math.random() * 9; return this.anim(g, 99, (u, dt) => { t += dt; const a = yaw(); const off = it.r * 0.95 * it.sx; g.position.set(it.x + Math.sin(a) * off, it.y + (it.lift || 0) - (it.drop || 0) + y0 * it.sy, it.z + Math.cos(a) * off); g.rotation.set(-0.35, a, 0, 'YXZ'); g.scale.setScalar(k * (it.sx || 1)); for (const q of hs) q.scale.setScalar(0.27 * (1 + 0.18 * Math.sin(t * 9))); }); }
  // 增益光环：挂在洞上，随体型缩放
  aura(h, key) {
    const g = new THREE.Group(), hot = (c, k = 1.5, op = 1) => { const m = basic(c, op); m.color.multiplyScalar(k); if (op < 1) m.blending = THREE.AdditiveBlending; return m; }, parts = []; let clock = 0;
    const add = (geo, mat, f) => { const o = this.mesh(geo, mat); g.add(o); parts.push([o, f]); return o; };
    const orbit = (geo, mats, n, R, s, sp, wave = 0.2, inward = false) => { for (let i = 0; i < n; i++) add(geo, mats[i % mats.length](), (o, t) => { const q = inward ? 1 - (t * 0.35 + i / n) % 1 : 1, a = i / n * 6.283 * (inward ? 3 : 1) + t * sp, r = inward ? 0.9 + q * R : R; o.position.set(Math.cos(a) * r, 0.3 + Math.sin(t * 3 + i * 1.7) * wave + (inward ? q * 0.9 : 0), Math.sin(a) * r); o.rotation.set(0, h.face.rotation.y, Math.sin(t * 4 + i) * 0.4); o.scale.setScalar(s * (inward ? Math.min(1, (1 - q) * 6) : 1)); }); };
    if (key === 'gulp') { for (let i = 0; i < 7; i++) add(G.bolt[i % 4], hot(i % 2 ? '#8ff3ff' : '#fff07a', 1.7), o => { if (Math.random() < 0.22) { o.visible = Math.random() < 0.75; o.rotation.y = Math.random() * 6.283; const s = 0.95 + Math.random() * 0.3; o.scale.set(s, 0.6 + Math.random() * 1.4, s); } }); add(G.halo, hot('#ffe14d', 1.4, 0.5), (o, t) => { const u = t * 1.4 % 1; o.scale.setScalar(1.1 + u * 0.7); o.material.opacity = 0.6 * (1 - u); }); }
    else if (key === 'boom') { orbit(G.heart, [() => hot('#ff4f8b', 1.2), () => hot('#ff9cc4', 1.1), () => hot('#ff2d62', 1.2)], 16, 1.5, 0.17, 1.8, 0.1, true); for (let k = 0; k < 2; k++) add(G.halo, hot('#ff7db0', 1.3, 0.5), (o, t) => { const u = 1 - (t * 0.8 + k * 0.5) % 1; o.scale.setScalar(1 + u * 1.5); o.material.opacity = 0.55 * (1 - u); }); }
    else if (key === 'tour') { ['#ff4f7b', '#ffd93b', '#35e08c', '#3fb8ff', '#b57bff', '#ff9a3c'].forEach((c, i) => add(G.beam, hot(c, 1, 0.26), (o, t) => { const a = i * 1.047 + t * 0.9; o.position.set(Math.cos(a) * 1.05, 0.1, Math.sin(a) * 1.05); o.rotation.set(Math.sin(a + t * 1.3) * 0.55, 0, -Math.cos(a + t) * 0.55); o.scale.setScalar(1); })); orbit(G.ball, ['#ff4f7b', '#ffd93b', '#35e08c', '#3fb8ff'].map(c => () => hot(c, 1.3)), 12, 1.28, 0.055, -1.6, 0.12); }
    else if (key === 'pizza') { add(G.pillar, Object.assign(hot('#ffd35a', 1, 0.2), { side: THREE.BackSide }), (o, t) => { o.scale.set(1.12, 1 + Math.sin(t * 5) * 0.05, 1.12); }); for (let k = 0; k < 3; k++) add(G.thin, hot('#ffffff', 1), (o, t) => { o.material.color.setHSL((t * 0.4 + k / 3) % 1, 1, 0.6).multiplyScalar(1.3); o.rotation.set(Math.PI / 2 + Math.sin(t * 1.6 + k * 2) * 0.16, Math.cos(t * 1.6 + k * 2) * 0.16, 0); o.scale.setScalar(1.22 + k * 0.1); o.position.y = 0.1 + k * 0.05; }); orbit(G.star, [() => hot('#ffd93b', 1.35), () => hot('#fff3b0', 1.2)], 10, 1.62, 0.13, 1.3, 0.2); }
    else if (key === 'bite') orbit(G.star, [() => hot('#ffd93b', 1.2)], 4, 1.3, 0.1, 1.6);
    return this.anim(g, 999, (u, dt) => { clock += dt; for (const [o, f] of parts) f(o, clock); }, h.group);
  }
  // 戴在头上的道具
  wear(city, h, type, life, fn, s = 1) { const p = city.prop(type, 0, 0); city.props.splice(city.props.indexOf(p), 1); const m = p.mesh; m.matrixAutoUpdate = true; m.castShadow = true; h.hat++; const e = this.anim(m, life, (u, dt, o) => { m.position.set(0, 0.42, -1.05); m.scale.setScalar(s); fn?.(u, dt, o); }, h.face);  e.off = () => { if (!e.gone) { e.gone = true; h.hat--; } }; return e; }
  clear() { for (const e of this.list) this.kill(e); this.list = []; }
}
export { basic, toy, G as STAGE_GEO };
