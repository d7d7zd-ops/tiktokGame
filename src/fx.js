// 粒子：烟尘团、彩色弹珠（实例化小球）
import * as THREE from 'three';
const MAX = 420, _c = new THREE.Color();
export class FX {
  constructor(scene) { this.p = []; this.m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshStandardMaterial({ roughness: 0.7, emissive: '#ffffff', emissiveIntensity: 0.06 }), MAX); this.m.frustumCulled = false; this.m.count = 0; this.m.setColorAt(0, _c); scene.add(this.m); }
  add(o) { if (this.p.length >= MAX) this.p.shift(); o.life0 = o.life; this.p.push(o); }
  burst(x, y, z, color, n, s) { _c.set(color); const c = [_c.r, _c.g, _c.b]; for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = (2 + Math.random() * 4) * s; this.add({ x, y, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: (4 + Math.random() * 6) * Math.sqrt(s), g: 16, size: (0.1 + Math.random() * 0.16) * s, life: 0.7 + Math.random() * 0.4, c: i % 3 ? c : [1, 1, 1] }); } }
  dust(x, z, r, tint) { for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283 + Math.random() * 0.2, v = r * (1 + Math.random() * 0.6); this.add({ x: x + Math.cos(a) * r, y: 0.5, z: z + Math.sin(a) * r, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 1 + Math.random() * r * 0.5, g: 0.5, size: r * (0.13 + Math.random() * 0.13), life: 0.8 + Math.random() * 0.5, c: [1, 0.93, 0.86], drag: 2.4 }); } for (let i = 0; i < 12; i++) { const a = Math.random() * 6.283, v = r * (0.6 + Math.random()); this.add({ x, y: 2, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 8 + Math.random() * r, g: 20, size: r * (0.03 + Math.random() * 0.04), life: 1.2, c: tint }); } }
  update(dt) {
    this.p = this.p.filter(p => (p.life -= dt) > 0); const M = this.m.instanceMatrix.array, C = this.m.instanceColor.array;
    this.p.forEach((p, i) => { p.vy -= p.g * dt; const d = p.drag ? Math.exp(-dt * p.drag) : 1; p.vx *= d; p.vz *= d; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < p.size && p.vy < 0) { p.y = p.size; p.vy *= -0.45; } const u = p.life / p.life0, s = p.size * Math.min(1, (1 - u) * 9) * Math.pow(u, 0.6), o = i * 16; M.fill(0, o, o + 16); M[o] = M[o + 5] = M[o + 10] = s; M[o + 12] = p.x; M[o + 13] = p.y; M[o + 14] = p.z; M[o + 15] = 1; C.set(p.c, i * 3); });
    this.m.count = this.p.length; this.m.instanceMatrix.needsUpdate = true; this.m.instanceColor.needsUpdate = true;
  }
}
