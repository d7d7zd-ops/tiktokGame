// 黑洞角色：充气嘴唇 + 眼睛 + 有纵深的星旋喉咙
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { HOLE_STENCIL, U } from './toon.js';
import { BIG, MAX } from './gifts.js';
import { STAGE_GEO } from './stage.js';

export const COLORS = ['#ff4f7b', '#ff8a2b', '#ffc91f', '#35cf7c', '#1fc4d6', '#3d8bff', '#8d5bff', '#ff62d0', '#ff5b45', '#a6dc2e'];
const G = {
  disc: new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2),
  wall: new THREE.CylinderGeometry(1.03, 0.8, 1, 48, 1, true).translate(0, -0.5, 0),
  lip: new THREE.TorusGeometry(1.045, 0.105, 14, 56).rotateX(Math.PI / 2),
  ball: new THREE.SphereGeometry(1, 24, 18),
  lid: new THREE.SphereGeometry(1.07, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
  tooth: new RoundedBoxGeometry(1, 1, 0.5, 3, 0.24),
};
const maskMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false });
Object.assign(maskMat, { stencilWrite: true, stencilRef: HOLE_STENCIL, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
const white = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.25, emissive: '#8a90b8', emissiveIntensity: 0.35 });
const black = new THREE.MeshStandardMaterial({ color: '#1b1238', roughness: 0.2 });
const shine = new THREE.MeshBasicMaterial({ color: '#ffffff' });
const pink = new THREE.MeshStandardMaterial({ color: '#ff3f7f', roughness: 0.25, emissive: '#ff3f7f', emissiveIntensity: 0.45 });
const gold = new THREE.MeshStandardMaterial({ color: '#ffc21a', roughness: 0.28, metalness: 0.35, emissive: '#c96a00', emissiveIntensity: 0.35 });
const ruby = new THREE.MeshStandardMaterial({ color: '#ff3d6e', roughness: 0.2, emissive: '#ff3d6e', emissiveIntensity: 0.4 });

const throatVS = 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
const wallFS = /* glsl */`varying vec3 vP; uniform vec3 uC; uniform float uTime,uS;
  void main(){ float d=-vP.y, a=atan(vP.z,vP.x);
    float w=sin(a*7.)*.012+sin(a*13.+1.)*.007;
    vec3 c=vec3(.40,.25,.42);                       // 路基
    c=mix(c,vec3(.93,.60,.36),step(.075,d+w));       // 土层
    c=mix(c,vec3(.72,.38,.33),step(.17,d+w*1.6));
    c=mix(c,vec3(.36,.17,.42),step(.28,d+w*2.));
    float s=sin(a*4.+d*9.-uTime*2.4)*.5+.5;
    vec3 deep=mix(vec3(.10,.03,.24),uC*.5+vec3(.05,0.,.16),smoothstep(.62,.68,s)*.55);
    c=mix(c,deep,smoothstep(.36,.44,d+w));
    c=mix(c,vec3(.03,.008,.09),smoothstep(.45,1.,d));
    c*=.62+.38*smoothstep(-1.1,.8,-vP.z);
    gl_FragColor=vec4(c,1.); }`;
const floorFS = /* glsl */`varying vec3 vP; uniform vec3 uC; uniform float uTime;
  float h(vec2 p){ return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5); }
  void main(){ float r=length(vP.xz), a=atan(vP.z,vP.x);
    float s=sin(a*3.+log(r+.06)*5.5+uTime*2.6);
    vec3 c=mix(vec3(.035,.01,.10),uC*.62+vec3(.05,0.,.2),smoothstep(.25,.32,s)*smoothstep(1.,.25,r));
    c=mix(c,uC*1.25+.25,smoothstep(.72,.78,s)*smoothstep(.85,.1,r)*.8);
    c=mix(c,vec3(1.3,1.2,1.35),smoothstep(.17,.13,r+s*.02));
    float q=a+uTime*.5+r*2.; vec2 g=vec2(q*5.,r*9.); vec2 f=fract(g)-.5; float k=h(floor(vec2(mod(g.x,31.4),g.y)));
    c+=step(.86,k)*smoothstep(.16,.05,length(f))*(.5+.5*sin(uTime*4.+k*50.));
    gl_FragColor=vec4(c,1.); }`;

let uid = 0;
export class Hole {
  constructor(scene, user, color) {
    this.id = ++uid; this.user = user; this.color = color; this.scene = scene;
    this.x = this.z = 0; this.vx = this.vz = 0; this.score = 0; this.r = 0.01; this.tr = 1.5; this.dead = false; this.think = 0; this.chomp = 0; this.blink = 2 + Math.random() * 3; this.born = 0; this.goal = null; this.sink = 0; this.lx = 0; this.lz = 1; this.kills = 0; this.y = 0; this.flash = 0; this.mood = ''; this.look = null; this.up = [0, 0]; this.sq = { x: 1, z: 1 }; this.sqT = { x: 1, z: 1 }; this.fat = 0; this.ring = 0; this.hat = 0; this.air = false; this.giant = this.lens = 0; this.hp = 1; this.sucked = this.esc = 0; this.by = null; this.boost = 1; this.speed = 1; this.eaten = 0; this.dye = '';
    const g = this.group = new THREE.Group(), c = new THREE.Color(color), uni = { uC: { value: c }, uTime: U.uTime };
    const M = (geo, mat, p = g) => { const m = new THREE.Mesh(geo, mat); p.add(m); return m; };
    this.mask = M(G.disc, maskMat); this.mask.renderOrder = -10; this.mask.position.y = 0.12;
    this.wall = M(G.wall, new THREE.ShaderMaterial({ uniforms: uni, vertexShader: throatVS, fragmentShader: wallFS, side: THREE.BackSide }));
    this.floor = M(G.disc, new THREE.ShaderMaterial({ uniforms: uni, vertexShader: throatVS, fragmentShader: floorFS }));
    this.lipMat = new THREE.MeshStandardMaterial({ color, roughness: 0.28, emissive: color, emissiveIntensity: 0.16 });
    this.lip = M(G.lip, this.lipMat); this.lip.castShadow = this.lip.receiveShadow = true;
    this.face = new THREE.Group(); g.add(this.face); this.eyes = []; this.fine = [];
    for (const s of [-1, 1]) {
      const e = new THREE.Group(); e.position.set(s * 0.36, 0.25, -1.02); this.face.add(e); const b = M(G.ball, white, e); b.scale.setScalar(0.27); b.castShadow = true;
      const pu = new THREE.Group(); e.add(pu); const pp = M(G.ball, black, pu); pp.scale.set(0.155, 0.155, 0.08); pp.position.z = 0.215; const sh = M(G.ball, shine, pu); sh.scale.setScalar(0.048); sh.position.set(-0.05, 0.06, 0.285); const s2 = M(G.ball, shine, pu); s2.scale.setScalar(0.024); s2.position.set(0.055, -0.05, 0.285);
      const lid = M(G.lid, this.lipMat, e); lid.scale.setScalar(0.27); lid.castShadow = true; this.eyes.push({ e, pu, lid, b }); this.fine.push(sh, s2);
      const t = M(G.tooth, white, this.face); t.scale.set(0.21, 0.24, 0.16); t.position.set(s * 0.115, -0.13, -0.92); t.rotation.x = 0.12; this.fine.push(t);
    }
    const st = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, q = i % 2 ? 0.45 : 1; st[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } G.star ||= new THREE.ExtrudeGeometry(st, { depth: 0.3, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.1, bevelSegments: 2 });
    for (const o of this.eyes) { o.star = M(G.star, gold, o.e); o.star.scale.setScalar(0.17); o.star.position.z = 0.22; o.star.visible = false; o.heart = M(STAGE_GEO.heart, pink, o.e); o.heart.scale.setScalar(0.17); o.heart.position.z = 0.2; o.heart.visible = false; }
    // 失败时的游泳圈条纹
    this.stripes = new THREE.Group(); g.add(this.stripes); this.stripes.visible = false; G.arc ||= new THREE.TorusGeometry(1.045, 0.125, 12, 12, Math.PI / 6).rotateX(Math.PI / 2); for (let i = 0; i < 6; i++) M(G.arc, white, this.stripes).rotation.y = i * Math.PI / 3;
    this.crown = new THREE.Group(); this.face.add(this.crown); this.crown.position.set(0, 0.62, -1.1); this.crown.rotation.x = 0.12;
    const cr = M(G.band ||= new THREE.CylinderGeometry(0.29, 0.24, 0.16, 24, 1), gold, this.crown); cr.castShadow = true;
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + 0.52, s = M(G.spike ||= new THREE.ConeGeometry(0.095, 0.24, 8), gold, this.crown); s.position.set(Math.cos(a) * 0.24, 0.17, Math.sin(a) * 0.24); s.castShadow = true; const b = M(G.ball, i % 2 ? ruby : gold, this.crown); b.scale.setScalar(0.05); b.position.set(Math.cos(a) * 0.25, 0.3, Math.sin(a) * 0.25); }
    const jb = M(G.ball, ruby, this.crown); jb.scale.set(0.07, 0.07, 0.04); jb.position.set(0, 0, 0.27); this.crown.visible = false; this.crownS = 0;
    scene.add(g);
  }
  // 增益期间的嘴唇染色：volt 电光、love 粉、rainbow 彩虹、cosmic 星云
  dyeLip(t) {
    const m = this.lipMat, d = this.dye; if (!d) { if (this.dyed) { m.color.set(this.color); m.emissive.set(this.color); this.dyed = false; } return; } this.dyed = true;
    if (d === 'rainbow') m.color.setHSL(t * 0.45 % 1, 0.95, 0.58); else if (d === 'volt') m.color.set(Math.sin(t * 23) > 0.2 ? '#fff27a' : '#ffc400'); else if (d === 'cosmic') m.color.set('#7a2cff').lerp(new THREE.Color('#ff3fb4'), 0.5 + 0.5 * Math.sin(t * 5)); else if (d === 'hot') m.color.set('#ff2a1f').lerp(new THREE.Color('#ff9a3c'), 0.5 + 0.5 * Math.sin(t * 28)); else m.color.set('#ff5c9e').lerp(new THREE.Color('#ffb3d4'), 0.5 + 0.5 * Math.sin(t * 6)); m.emissive.copy(m.color); m.emissiveIntensity = Math.max(m.emissiveIntensity, 0.45);
  }
  static radius(score) { return 1.5 * Math.pow(1 + score / 14, 0.37); }
  gain(p) { this.score += p; this.tr = Math.min(MAX, Hole.radius(this.score)); this.chomp = Math.min(1, this.chomp + 0.25 + p / 120); }
  // yaw：镜头方位角，脸始终朝向观众
  // lite：镜头里很小时省掉高光、牙齿和眼睛的投影
  update(dt, yaw, leader, t, lite = false) {
    if (lite !== this.lite) { this.lite = lite; for (const m of this.fine) m.visible = !lite; for (const o of this.eyes) o.b.castShadow = o.lid.castShadow = !lite; }
    this.born += dt; const pop = this.dead ? 0 : (0.45 + 0.55 * this.hp) * (this.fit || 1) * (this.giant || Math.min(Math.max(BIG, this.tr), this.tr * this.boost)); this.r += (pop - this.r) * (1 - Math.exp(-dt * (this.dead ? 5 : 4))); this.chomp = Math.max(0, this.chomp - dt * 2.6);
    const g = this.group, q = Math.sin(this.chomp * 9) * this.chomp * 0.09; for (const a of ['x', 'z']) this.sq[a] += (this.sqT[a] - this.sq[a]) * (1 - Math.exp(-dt * 11)); g.position.set(this.x, this.y + 0.02 - this.sink, this.z); g.scale.set(this.r * this.sq.x, this.r, this.r * this.sq.z); this.flash = Math.max(0, this.flash - dt); this.lipMat.emissiveIntensity = 0.16 + (this.flash > 0 ? 0.55 + 0.35 * Math.sin(t * 16) : 0); this.dyeLip(t); this.ring = Math.max(0, this.ring - dt); this.stripes.visible = this.ring > 0;
    this.mask.position.y = 0.12 / Math.max(this.r, 0.1); const D = 1.75; this.wall.scale.y = D; this.floor.position.y = -D; this.floor.scale.setScalar(0.81);
    this.lip.scale.set(1 + q * 0.5, 1 + q * 4 + Math.sin(t * 3 + this.id) * 0.06 + this.fat + (this.ring > 0 ? 0.7 : 0), 1 + q * 0.5);
    if (this.by) { this.lip.scale.y += 0.5; this.group.scale.x *= 1 + Math.sin(t * 34) * 0.13; this.group.scale.z *= 1 - Math.sin(t * 34) * 0.13; } this.face.rotation.y = yaw; this.face.position.y = q * 0.8 + Math.sin(t * 3 + this.id) * 0.012;
    // 视线：往目标方向看（转到脸的局部空间）
    if (this.look) { const x = this.look.x - this.x, z = this.look.z - this.z, l = Math.hypot(x, z) || 1, k = Math.min(1, dt * 14); this.lx += (x / l - this.lx) * k; this.lz += (z / l - this.lz) * k; }
    const sp = Math.hypot(this.vx, this.vz); if (sp > 0.3 && !this.look) { this.lx += (this.vx / sp - this.lx) * Math.min(1, dt * 5); this.lz += (this.vz / sp - this.lz) * Math.min(1, dt * 5); }
    const c = Math.cos(yaw), s = Math.sin(yaw), fx = this.lx * c - this.lz * s, fz = this.lx * s + this.lz * c;
    this.blink -= dt; if (this.blink < -0.14) this.blink = 1.5 + Math.random() * 4; const bl = this.blink < 0 ? 1 : 0;
    this.glee = Math.max(0, (this.glee || 0) - dt); const md = this.mood || (this.by ? 'dizzy' : this.choke > 0 ? 'cross' : this.laugh > 0 ? 'shut' : this.glee > 0 ? 'star' : '');
    this.eyes.forEach(({ pu, lid, e, star, heart }, i) => { pu.rotation.set(-0.55 + fz * 0.42, fx * 0.62, 0, 'YXZ'); lid.rotation.x = bl ? 0.75 : -0.62 + this.chomp * 0.35 + (this.hunting ? 0.2 : 0); lid.rotation.z = (i ? 1 : -1) * (this.hunting ? 0.3 : -0.06); const k = (1 + this.chomp * 0.12) * (md === 'wide' ? 1.22 : md === 'in' ? 0.72 : 1) * (this.odd ? (i ? 1.25 : 0.8) : 1); e.scale.set(k, k * (1 - bl * 0.1), k);
      e.position.y += (0.25 + this.up[i] - e.position.y) * Math.min(1, dt * 16); star.visible = md === 'star'; heart.visible = md === 'love'; if (md === 'love') heart.scale.setScalar(0.17 * (1 + 0.16 * Math.sin(t * 9))); pu.visible = md !== 'star' && md !== 'love'; if (md === 'star') star.rotation.z = t * 2;
      if (md === 'cross') pu.rotation.set(-0.15, i ? -0.62 : 0.62, 0, 'YXZ'); else if (md === 'uneven') pu.rotation.set(-0.2, Math.sin(t * 5 + i * 2.4) * 0.7, 0, 'YXZ'); else if (md === 'dizzy') pu.rotation.set(Math.sin(t * 13 + i * 3) * 0.6, Math.cos(t * 13 + i * 3) * 0.6, 0, 'YXZ'); else if (md === 'back') pu.rotation.set(-0.95, 0, 0, 'YXZ');
      if (md === 'shut') lid.rotation.x = 0.8; else if (['wide', 'cross', 'uneven', 'star', 'love', 'dizzy'].includes(md)) lid.rotation.x = -0.95; });
    this.crownS += ((leader && !this.hat ? 1 : 0) - this.crownS) * Math.min(1, dt * 5); this.crown.visible = this.crownS > 0.02; this.crown.scale.setScalar(Math.max(0.01, this.crownS)); this.crown.rotation.y = Math.sin(t * 1.3) * 0.25; this.crown.position.y = 0.62 + Math.abs(Math.sin(t * 2.2)) * 0.05;
  }
  dispose() { this.scene.remove(this.group); this.wall.material.dispose(); this.floor.material.dispose(); this.lipMat.dispose(); }
}
