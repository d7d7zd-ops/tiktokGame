// 技能演出层：舌头、吸力线、路线、气圈、帽子等一次性网格
import * as THREE from 'three';
const basic = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
const toy = (color, glow = 0.2) => new THREE.MeshStandardMaterial({ color, roughness: 0.35, emissive: color, emissiveIntensity: glow });
class Helix extends THREE.Curve { getPoint(t, o = new THREE.Vector3()) { const a = t * Math.PI * 14; return o.set(Math.cos(a) * 0.5, Math.sin(a) * 0.5, t); } }
const G = { helix: new THREE.TubeGeometry(new Helix(), 160, 0.17, 7), rod: new THREE.CylinderGeometry(1, 1, 1, 12, 1).translate(0, 0.5, 0).rotateX(Math.PI / 2), ring: new THREE.TorusGeometry(1, 0.17, 10, 28), ball: new THREE.SphereGeometry(1, 16, 12), dash: new THREE.PlaneGeometry(0.55, 1.5).rotateX(-Math.PI / 2), wave: new THREE.RingGeometry(0.93, 1, 56).rotateX(-Math.PI / 2) };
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
  // 戴在头上的道具
  wear(city, h, type, life, fn, s = 1) { const p = city.prop(type, 0, 0); city.props.splice(city.props.indexOf(p), 1); const m = p.mesh; m.matrixAutoUpdate = true; m.castShadow = true; h.hat++; const e = this.anim(m, life, (u, dt, o) => { m.position.set(0, 0.42, -1.05); m.scale.setScalar(s); fn?.(u, dt, o); }, h.face);  e.off = () => { if (!e.gone) { e.gone = true; h.hat--; } }; return e; }
  clear() { for (const e of this.list) this.kill(e); this.list = []; }
}
export { basic, toy, G as STAGE_GEO };
