// 缩圈：按阶段生成安全区，画出光墙、下一圈轮廓，并把圈外染成紫色（染色在 toon.js 的 uRing）
import * as THREE from 'three';
import { U } from './toon.js';
import { TUNE } from './gifts.js';
const ease = u => u * u * (3 - 2 * u);
export class Zone {
  constructor(scene, half) {
    this.half = half; this.x = this.z = 0; this.r = 400; this.phase = 'wait'; this.left = 0; this.i = 0;
    this.wall = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 96, 1, true).translate(0, 0.5, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: U.uTime, r: { value: 1 }, k: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 v; uniform float uTime,r,k; void main(){ float a=v.x*floor(r*.55), h=clamp(v.y,0.,1.); float s=smoothstep(.42,.5,abs(fract(a+h*1.2-uTime*(.3+k))-.5)); float w=(1.-smoothstep(.0,.02,abs(fract(h*3.-uTime*.6)-.5)-.03)); vec3 c=mix(vec3(1.,.25,.75),vec3(.5,.25,1.),h); float al=pow(1.-h,1.6)*(.42+.3*s+.2*w+.2*k); gl_FragColor=vec4(c+s*.35*(1.-h),al); }` }));
    this.wall.frustumCulled = false; this.wall.renderOrder = 4; const g = new THREE.RingGeometry(1, 1.016, 96, 1).rotateX(-Math.PI / 2); this.mark = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthWrite: false })); Object.assign(this.mark.material, { stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc }); this.mark.renderOrder = 2; this.mark.position.y = 0.4; scene.add(this.wall, this.mark); this.reset();
  }
  // 每局重新抽圈心：下一圈总在当前圈里面
  reset() { const Z = TUNE.ZONE; let x = 0, z = 0, r = Z.start, t = 0; this.list = Z.stages.map(([wait, shrink, R], i) => { const m = i ? (r - R) * 0.8 : 20, a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * m, L = Math.max(0, this.half - R * 0.75), c = v => Math.max(-L, Math.min(L, v)), s = { t0: t, t1: t + wait, t2: t + wait + shrink, a: [x, z, r], b: [c(x + Math.cos(a) * d), c(z + Math.sin(a) * d), R] }; [x, z, r] = s.b; t = s.t2; return s; }); this.end = t; this.last = -1; }
  // t：本局已进行秒数；返回刚开始缩圈的阶段号
  update(t, total, on) {
    let ev = null; if (!on) { this.phase = 'rest'; this.r = 400; }
    else {
      const i = this.list.findIndex(s => t < s.t2), s = this.list[i]; this.i = i < 0 ? this.list.length : i;
      if (!s) { [this.x, this.z, this.r] = this.list.at(-1).b; this.phase = 'final'; this.left = total - t; if (this.last !== 99) { this.last = 99; ev = 'final'; } }
      else if (t < s.t1) { [this.x, this.z, this.r] = s.a; this.phase = 'wait'; this.left = s.t1 - t; }
      else { const u = ease((t - s.t1) / (s.t2 - s.t1)); this.x = s.a[0] + (s.b[0] - s.a[0]) * u; this.z = s.a[1] + (s.b[1] - s.a[1]) * u; this.r = s.a[2] + (s.b[2] - s.a[2]) * u; this.phase = 'shrink'; this.left = s.t2 - t; if (this.last !== i) { this.last = i; ev = 'shrink'; } }
      this.next = s?.b;
    }
    this.wall.visible = on && this.r < 238; this.wall.position.set(this.x, 0, this.z); this.wall.scale.set(this.r, 24, this.r); const m = this.wall.material.uniforms; m.r.value = this.r; m.k.value = this.phase === 'shrink' ? 1 : 0;
    this.mark.visible = on && !!this.next && this.phase !== 'final'; if (this.mark.visible) { this.mark.position.x = this.next[0]; this.mark.position.z = this.next[1]; this.mark.scale.setScalar(this.next[2]); this.mark.material.opacity = 0.55 + 0.35 * Math.sin(U.uTime.value * 4); }
    U.uRing.value.set(this.x, this.z, this.r, on ? 1 : 0); return ev;
  }
  // 正数：在圈内，离边界多远
  inside(x, z) { return this.r - Math.hypot(x - this.x, z - this.z); }
}
