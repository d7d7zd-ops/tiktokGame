// 礼物出场动画：一条倾斜横贯屏幕的小剧场，每个礼物一段（1.3–3 秒）。纯 2D 画布，只做表现，不影响数值。
// 坐标：横向 360 单位铺满屏宽，原点在横带中心，已倾斜；H 为横带半高
import { GIFTS, TUNE } from './gifts.js';
const INK = '#2f2560', PI = Math.PI, TAU = PI * 2, TILT = -0.19, CY = 0.325, SIZE = 0.86, X = 215;
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, u) => a + (b - a) * u;
const seg = (t, a, b) => cl((t - a) / (b - a)), out = u => 1 - (1 - u) ** 3, inn = u => u * u * u, io = u => u * u * (3 - 2 * u);
const back = u => u <= 0 ? 0 : 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2, boing = u => u <= 0 ? 0 : u >= 1 ? 1 : 1 - Math.exp(-5.5 * u) * Math.cos(u * 17);
const rnd = i => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const RAIN = ['#ff4f7b', '#ff9a2b', '#ffd93b', '#35cf7c', '#3d8bff', '#b46bff'];

/* ---------- 画笔 ---------- */
class Pen {
  constructor(c) { this.c = c; this.font = 'KuaiLe,"PingFang SC","Microsoft YaHei",sans-serif'; }
  at(x, y, rot, sx, sy, fn) { const c = this.c; c.save(); c.translate(x, y); if (rot) c.rotate(rot); c.scale(sx, sy); fn(); c.restore(); }
  ink(fill, w = 3, line = INK) { const c = this.c; c.lineJoin = c.lineCap = 'round'; if (w) { c.lineWidth = w; c.strokeStyle = line; c.stroke(); } if (fill) { c.fillStyle = fill; c.fill(); } }
  oval(x, y, rx, ry, fill, w = 3, rot = 0) { this.c.beginPath(); this.c.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, TAU); this.ink(fill, w); }
  box(x, y, w, h, r, fill, lw = 3) { this.c.beginPath(); this.c.roundRect(x, y, w, h, r); this.ink(fill, lw); }
  poly(p, fill, w = 3, open) { const c = this.c; c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); if (!open) c.closePath(); this.ink(fill, w); }
  star(x, y, R, r, n, rot, fill, w = 3) { this.poly(Array.from({ length: n * 2 }, (_, i) => { const a = rot + i * PI / n, q = i % 2 ? r : R; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }), fill, w); }
  heart(x, y, s, fill, w = 3, rot = 0) { this.at(x, y, rot, s, s, () => { const c = this.c; c.beginPath(); c.moveTo(0, 0.9); c.bezierCurveTo(-1.7, -0.2, -0.95, -1.35, 0, -0.55); c.bezierCurveTo(0.95, -1.35, 1.7, -0.2, 0, 0.9); this.ink(fill, w / s); }); }
  text(t, x, y, s, fill = '#fff', rot = 0, sx = 1, sy = 1, line = INK) { if (s * sx < 0.5) return; this.at(x, y, rot, sx, sy, () => { const c = this.c; c.font = `${s}px ${this.font}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = s * 0.26; c.strokeStyle = line; c.strokeText(t, 0, 0); c.fillStyle = fill; c.fillText(t, 0, 0); }); }
  width(t, s) { this.c.font = `${s}px ${this.font}`; return this.c.measureText(t).width; }
  // 逐字排版，fn(i, n) 返回每个字的偏移/缩放/颜色；整行超宽自动缩小
  word(t, x, y, s, max, fn) { const w = this.width(t, s); if (w > max) s *= max / w; const l = [...t], ws = l.map(ch => this.width(ch, s)), W = ws.reduce((a, b) => a + b, 0); let p = x - W / 2; l.forEach((ch, i) => { const o = fn?.(i, l.length) || {}, k = o.k ?? 1; if (k > 0.01) this.text(ch, p + ws[i] / 2 + (o.x || 0), y + (o.y || 0), s, o.c || '#fff', o.r || 0, k * (o.sx || 1), k * (o.sy || 1)); p += ws[i]; }); }
  // 横带：左边 a 到右边 b 之间可见，内容裁切在带内
  band(a, b, H, bg, fn, edge = '#fff') { if (b - a < 1) return; const c = this.c, s = H * 0.35; const path = () => { c.beginPath(); c.moveTo(a + s, -H); c.lineTo(b + s, -H); c.lineTo(b - s, H); c.lineTo(a - s, H); c.closePath(); }; path(); c.lineJoin = 'miter'; c.lineWidth = 13; c.strokeStyle = INK; c.stroke(); c.lineWidth = 6; c.strokeStyle = edge; c.stroke(); c.save(); path(); c.clip(); c.fillStyle = bg; c.fillRect(a - s, -H, b - a + s * 2, H * 2); fn?.(); c.restore(); }
  stripes(H, w, off, color, slant = 0.7) { const c = this.c; c.fillStyle = color; c.beginPath(); for (let x = -X - 80 + ((off % (w * 2)) + w * 2) % (w * 2) - w * 2; x < X + 80; x += w * 2) { c.moveTo(x, H); c.lineTo(x + H * 2 * slant, -H); c.lineTo(x + H * 2 * slant + w, -H); c.lineTo(x + w, H); } c.fill(); }
  speed(H, t, n, color, dir = 1) { const c = this.c; c.strokeStyle = color; c.lineCap = 'round'; for (let i = 0; i < n; i++) { const v = 500 + rnd(i) * 700, L = 30 + rnd(i + 9) * 60, x = ((rnd(i + 3) * 560 + t * v) % 560 - 280) * dir, y = (rnd(i + 5) * 2 - 1) * H * 0.92; c.lineWidth = 1.5 + rnd(i + 7) * 3; c.beginPath(); c.moveTo(x, y); c.lineTo(x + L, y); c.stroke(); } }
  puff(x, y, r, col = '#fff', u = 0) { const c = this.c; c.globalAlpha = cl((1 - u) * 2); for (let i = 0; i < 5; i++) { const a = i * 1.257 + r; this.oval(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.4, r * 0.55, r * 0.5, col, 3); } for (let i = 0; i < 5; i++) { const a = i * 1.257 + r; this.oval(x + Math.cos(a) * r * 0.45, y + Math.sin(a) * r * 0.36, r * 0.52, r * 0.47, col, 0); } c.globalAlpha = 1; }
  // 黑洞主角：与 3D 角色同款（彩色圈、大眼、门牙）
  hole(x, y, r, color, o = {}) {
    if (r < 0.5) return; const c = this.c, look = o.look || [0, 0], lw = 3.2 / r;
    this.at(x, y, o.rot || 0, r * (o.sx || 1), r * (o.sy || 1), () => {
      this.oval(0, 0.1, 1.04, 0.72, INK, 0); this.oval(0, 0, 1, 0.68, color, lw); if (o.red) { c.globalAlpha = o.red; this.oval(0, 0, 1, 0.68, '#ff2a2a', 0); c.globalAlpha = 1; } c.globalAlpha = 0.35; c.beginPath(); c.ellipse(0, -0.02, 0.9, 0.58, 0, PI * 1.1, PI * 1.6); c.lineWidth = 0.07; c.strokeStyle = '#fff'; c.stroke(); c.globalAlpha = 1;
      const m = o.open ?? 1; this.oval(0, 0.03, 0.78 * m, 0.5 * m, '#ffcf96', lw); this.oval(0, 0.09, 0.7 * m, 0.42 * m, '#8b3fd0', 0); this.oval(0, 0.14, 0.58 * m, 0.33 * m, '#35136e', 0); this.oval(0, 0.18, 0.4 * m, 0.21 * m, '#1a0838', 0);
      if (o.puff) for (const s of [-1, 1]) { this.oval(s * 0.86, 0.02, 0.36 * o.puff, 0.34 * o.puff, o.red > 0.4 ? '#ff5a4a' : color, lw); }
      for (const s of [-1, 1]) this.box(s * 0.13 - 0.115, -0.47, 0.23, 0.27, 0.06, '#fff', lw);
      for (const s of [-1, 1]) this.eye(s * 0.4, -0.66, 0.32, color, o.mood, look, o.lid ?? 0.3, lw, s, o.t || 0);
      if (o.mood === 'cool') { this.c.beginPath(); c.moveTo(-0.78, -0.86); c.lineTo(0.78, -0.86); c.lineWidth = 0.1; c.strokeStyle = INK; c.stroke(); for (const s of [-1, 1]) { this.box(s * 0.4 - 0.36, -0.9, 0.72, 0.46, 0.14, '#1b1238', lw); this.poly([[s * 0.4 - 0.2, -0.82], [s * 0.4 - 0.04, -0.82], [s * 0.4 - 0.16, -0.54], [s * 0.4 - 0.3, -0.54]], '#7fe0ff', 0); } }
    });
  }
  eye(x, y, r, color, mood, look, lid, lw, s, t) {
    const c = this.c; if (mood === 'shut') { c.beginPath(); c.moveTo(x + s * r * 0.7, y - r * 0.6); c.lineTo(x - s * r * 0.6, y); c.lineTo(x + s * r * 0.7, y + r * 0.6); c.lineWidth = r * 0.42; c.lineCap = c.lineJoin = 'round'; c.strokeStyle = INK; c.stroke(); return; }
    this.oval(x, y, r, r, '#fff', lw); if (mood === 'cool') return;
    if (mood === 'love') this.heart(x, y, r * 0.75 * (1 + 0.15 * Math.sin(t * 16)), '#ff2f68', 0);
    else if (mood === 'dizzy') { c.beginPath(); for (let i = 0; i < 40; i++) { const a = i * 0.36 + t * 12, q = i / 40 * r * 0.85; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.lineWidth = r * 0.16; c.strokeStyle = INK; c.stroke(); }
    else { const k = mood === 'wide' ? 0.36 : 0.55, px = x + look[0] * r * 0.42, py = y + look[1] * r * 0.42; this.oval(px, py, r * k, r * k, '#170c30', 0); this.oval(px - r * 0.18, py - r * 0.2, r * 0.17, r * 0.17, '#fff', 0); }
    if (mood !== 'wide' && mood !== 'love' && mood !== 'dizzy' && lid > 0) { c.save(); c.beginPath(); c.rect(x - r * 1.3, y - r * 1.3, r * 2.6, r * 2.6 * lid); c.clip(); this.oval(x, y, r * 1.05, r * 1.05, color, lw); c.restore(); }
  }
  confetti(x, y, u, n, cols, R = 170, shape) { if (u <= 0 || u >= 1) return; const c = this.c; c.globalAlpha = cl((1 - u) * 3); for (let i = 0; i < n; i++) { const a = rnd(i) * TAU, v = R * (0.35 + rnd(i + 40) * 0.75), k = out(u), px = x + Math.cos(a) * v * k, py = y + Math.sin(a) * v * k * 0.6 + u * u * 70, q = 4 + rnd(i + 80) * 6; if (shape === 'heart') this.heart(px, py, q, cols[i % cols.length], 2, a); else this.at(px, py, a + u * 12, 1, Math.cos(u * 16 + i), () => this.box(-q, -q * 0.6, q * 2, q * 1.2, 2, cols[i % cols.length], 1.5)); } c.globalAlpha = 1; }
}
const sweep = (t, D, i = 0.22, o = 0.22) => [mix(-X - 30, X + 30, inn(seg(t, D - o, D))), mix(-X - 30, X + 30, out(seg(t, 0, i)))];

/* ---------- 七段小剧场：draw(笔, 时间, 上下文{color,title,D}) ---------- */
export const SCENES = {
  // 舌头横穿屏幕粘住字，再一口拽回去
  tongue: { D: 1.4, H: 25, cues: [[0.12, 'boing'], [0.4, 'pop'], [0.92, 'slurp'], [1.12, 'gulp']], draw(p, t, o) {
    const mx = -138, go = out(seg(t, 0.14, 0.4)), re = inn(seg(t, 0.9, 1.12)), tip = mix(mx, 158, go * (1 - re)), wob = Math.exp(-seg(t, 0.4, 0.95) * 4) * (t > 0.4 ? 1 : 0), pop = back(seg(t, 0, 0.16)) * (1 - inn(seg(t, 1.27, 1.4))), gulp = seg(t, 1.1, 1.24);
    if (tip > mx + 4) p.band(mx, tip + 12, 25, '#ffd93b', () => { p.stripes(25, 17, t * 260, '#ffb52e'); });
    const c = p.c, yy = x => Math.sin((x - mx) * 0.075 - t * 38) * 13 * wob; if (tip > mx + 2) { const line = () => { c.beginPath(); for (let i = 0; i <= 40; i++) { const x = mix(mx, tip, i / 40); c.lineTo(x, 4 + yy(x)); } }; c.lineCap = 'round'; line(); c.lineWidth = 31; c.strokeStyle = INK; c.stroke(); line(); c.lineWidth = 24; c.strokeStyle = '#ff6f9c'; c.stroke(); c.globalAlpha = 0.55; line(); c.lineWidth = 3; c.strokeStyle = '#d63f74'; c.stroke(); c.globalAlpha = 1; p.oval(tip, 4 + yy(tip), 20, 18, '#ff6f9c', 3.5); }
    if (t > 0.38 && t < 0.62) p.star(172, 0, 40 * out(seg(t, 0.38, 0.5)), 20, 9, 0.3, '#fff');
    if (t > 0.3 && re < 0.98) p.word(o.title, mix(18, mx, re), -1, 40, 210, i => ({ k: back(seg(t, 0.28 + i * 0.05, 0.48 + i * 0.05)) * (1 - re * 0.8), y: yy(i * 40) - 3, r: Math.sin(t * 24 + i) * 0.12 * wob, sx: 1 + re * 1.4 }));
    if (t > 0.42 && t < 0.95) p.text('啪！', 160, -30, 24, '#ffe14d', 0.25, back(seg(t, 0.42, 0.55)), back(seg(t, 0.42, 0.55)));
    const q = Math.sin(gulp * PI); p.hole(mx, 4, 44 * pop, o.color, { mood: t < 0.9 ? 'wide' : gulp > 0 ? 'shut' : '', look: [1, 0], sx: 1 + q * 0.3, sy: 1 - q * 0.25 }); if (t > 1.14) p.text('嗝', mx + 52, -42 - seg(t, 1.14, 1.4) * 16, 22, '#fff', 0.2, pop, pop);
  } },
  // 憋到通红，一个巨嗝把自己崩飞
  dash: { D: 1.8, H: 36, cues: [[0.05, 'inhale'], [0.4, 'hop'], [0.72, 'bigburp'], [0.95, 'whoosh']], draw(p, t, o) {
    const [a, b] = sweep(t, 1.8), ch = seg(t, 0.12, 0.72), bang = t > 0.72, u = seg(t, 0.72, 1.8);
    p.band(a, b, 36, bang ? '#ff7a2b' : '#ffb13b', () => { p.stripes(36, 22, bang ? -t * 700 : -t * 60, bang ? '#ff5a2b' : '#ff9d2b'); if (bang) p.speed(36, t, 16, '#fff3b0', -1); });
    if (!bang) { const s = 1 + 0.45 * ch, sh = ch * 5 * Math.sin(t * 90); p.hole(-20 + sh, 6, 44 * back(seg(t, 0.08, 0.24)) * s, o.color, { mood: ch > 0.55 ? 'shut' : 'wide', open: 1 - ch * 0.72, puff: 0.3 + ch * 0.95, red: ch * 0.8, sx: 1 + Math.sin(t * 40) * 0.05 * ch, t }); for (let i = 0; i < 3; i++) { const v = seg(t, 0.18 + i * 0.16, 0.4 + i * 0.16); if (v > 0 && v < 1) p.text('嗝', 62 + i * 34, -8 - v * 22, 16 + i * 8, '#fff', 0.2 * (i - 1), back(v), back(v)); } if (ch > 0.4) for (const s of [-1, 1]) p.puff(-20 + s * (74 + 20 * ch), -40, 8 + 5 * Math.sin(t * 30 + s), '#fff', 0.2); }
    else {
      for (let i = 0; i < 9; i++) { const v = cl(u * 1.7 - i * 0.05); if (v > 0 && v < 1) p.puff(-150 + i * 40, 8 + (rnd(i) - 0.5) * 38, 15 + v * 20, i % 2 ? '#fff1c9' : '#d9ff9a', v); } if (u < 0.2) p.star(-20, 0, 130 * out(u / 0.2), 66 * out(u / 0.2), 13, t * 4, '#fff');
      p.word(o.title, 10, 0, 46, 270, i => { const q = seg(t, 0.8 + i * 0.05, 1.12 + i * 0.05); return { k: back(q) * (1 - inn(seg(t, 1.6, 1.78))), x: (1 - out(q)) * -160, r: (1 - q) * -2 + Math.sin(t * 9 + i) * 0.05, y: Math.sin(t * 20 + i * 2) * 2 }; });
      const f = inn(seg(t, 0.76, 1.12)), x = mix(-20, 290, f), y = -f * 30; if (f < 1) { for (let i = 3; i > 0; i--) p.oval(x - 36 - i * 20, y + 8, 14 + (3 - i) * 5 + Math.sin(t * 70 + i) * 3, 8 + (3 - i) * 5, ['#fff6b0', '#ffc52e', '#ff5a2b'][i - 1], 3); p.hole(x, y, 48, o.color, { mood: 'dizzy', rot: 0.35 + f * 3, sx: 1.25, sy: 0.85, t }); } if (u < 0.55) p.text('嗝～！', -92, -38, 34, '#e6ff7a', -0.12 + Math.sin(t * 60) * 0.04, back(seg(u, 0, 0.12)), back(seg(u, 0, 0.12)));
    }
  } },
  // 照镜子，镜子碎了，蹦出五个分身转成风车
  twin: { D: 2, H: 40, cues: [[0.1, 'hop'], [0.45, 'quack'], [0.68, 'shatter'], [0.75, 'whirl']], draw(p, t, o) {
    const [a, b] = sweep(t, 2), br = t > 0.7, u = seg(t, 0.7, 1.75), c = p.c;
    p.band(a, b, 40, '#4fd3ee', () => { if (!br) p.stripes(40, 26, t * 60, '#7fe4f7'); else for (let i = 0; i < 24; i++) { c.beginPath(); c.moveTo(0, 0); const g = i * TAU / 24 + t * 3.4; c.arc(0, 0, 330, g, g + TAU / 24 + 0.01); c.fillStyle = RAIN[i % 6]; c.fill(); } });
    if (!br) {
      const k = back(seg(t, 0.06, 0.26)), hx = mix(-240, -72, out(seg(t, 0.08, 0.36))), lean = seg(t, 0.42, 0.62), wig = Math.sin(t * 22) * 0.06;
      p.at(70, 0, 0.06 + lean * wig, k, k, () => { p.box(-7, 52, 14, 32, 6, '#ffc52e'); p.oval(0, 0, 50, 60, '#ffd93b', 4); p.oval(0, 0, 40, 50, '#c9f6ff', 3); c.save(); c.beginPath(); c.ellipse(0, 0, 39, 49, 0, 0, TAU); c.clip(); p.hole(0, 14, 31, '#b9a6ff', { look: [-1, 0], mood: lean ? 'wide' : '', rot: -wig * 3 }); c.globalAlpha = 0.6; p.poly([[-30, 20], [10, -50], [22, -50], [-18, 20]], '#fff', 0); c.globalAlpha = 1; c.restore(); if (lean > 0.35) { c.beginPath(); for (let i = 0; i < 7; i++) { const g = i * 0.9; c.moveTo(-6, -4); c.lineTo(Math.cos(g) * 24 * lean, Math.sin(g) * 26 * lean); c.lineTo(Math.cos(g + 0.25) * 42 * lean, Math.sin(g + 0.25) * 50 * lean); } c.lineWidth = 3; c.strokeStyle = INK; c.stroke(); } });
      p.hole(hx + lean * 22, 12, 42, o.color, { look: [1, -0.1], mood: lean ? 'wide' : '', rot: wig * 2, lid: 0.25 }); if (lean > 0.1) p.text('？', hx + 28, -52, 30, '#ffe14d', 0.2, back(lean), back(lean));
    } else {
      const R = mix(20, 118, back(seg(u, 0, 0.3))) * (1 - inn(seg(u, 0.82, 1))), sp = t * 7.5, L = Array.from({ length: 5 }, (_, i) => { const g = sp + i * TAU / 5; return [Math.cos(g) * R * 1.18, Math.sin(g) * R * 0.42, i]; }).sort((q, w) => q[1] - w[1]); const one = ([x, y, i]) => p.hole(x, y, 27 * (1 + y / 190), i ? RAIN[(i * 2 + 1) % 6] : o.color, { mood: 'dizzy', rot: Math.sin(t * 14 + i) * 0.2, t: t + i });
      L.filter(q => q[1] < 0).forEach(one); p.word(o.title, 0, 0, 44, 270, i => { const q = seg(t, 0.78 + i * 0.06, 1.05 + i * 0.06); return { k: back(q) * (1 - inn(seg(t, 1.72, 1.9))), sx: Math.cos((1 - out(q)) * 9) || 0.01 }; }); L.filter(q => q[1] >= 0).forEach(one);
      const s = seg(t, 0.7, 1.35); if (s < 1) for (let i = 0; i < 16; i++) { const g = rnd(i) * TAU, v = 90 + rnd(i + 4) * 190, x = 70 + Math.cos(g) * v * out(s), y = Math.sin(g) * v * 0.7 * out(s) + s * s * 190; p.at(x, y, g + s * 9, 1 - s * 0.4, 1 - s * 0.4, () => p.poly([[-10, 8], [2, -13], [11, 6]], i % 2 ? '#e8fdff' : '#9fe8ff', 2.5)); } if (s < 0.2) p.star(70, 0, 90 * (1 - s * 5), 45 * (1 - s * 5), 11, 0, '#fff', 0);
    }
  } },
  // 横带就是一条蛇，把大象整个吞下，鼓包一路滚过肚子
  gulp: { D: 2.4, H: 44, cues: [[0.05, 'slurp'], [0.35, 'quack'], [0.92, 'gulp'], [1.2, 'hop'], [1.5, 'hop'], [1.98, 'burp'], [2.1, 'whoosh']], draw(p, t, o) {
    const c = p.c, bite = seg(t, 0.62, 0.94), done = t > 0.94, exit = inn(seg(t, 2.05, 2.4)), hx = mix(-300, 6, out(seg(t, 0, 0.45))) + inn(bite) * 112 + exit * 330, tail = mix(-X - 60, X + 70, exit), bx = mix(hx - 30, -260, io(seg(t, 0.98, 1.95))), bulge = done ? 1 : 0, jaw = done ? (t < 1.08 ? 0.12 : t > 1.95 && t < 2.1 ? 0.6 : 0.03) : 0.25 + 0.75 * seg(t, 0.35, 0.6);
    const hw = x => 30 + Math.sin(x * 0.03 + t * 7) * 2.5 + bulge * 31 * Math.exp(-(((x - bx) / 44) ** 2)) + 7 * Math.exp(-(((x - hx + 18) / 34) ** 2)), my = x => Math.sin(x * 0.022 - t * 6) * 5;
    const body = () => { c.beginPath(); for (let i = 0; i <= 60; i++) { const x = mix(tail, hx, i / 60); c.lineTo(x, my(x) - hw(x) * 1.05); } for (let i = 60; i >= 0; i--) { const x = mix(tail, hx, i / 60); c.lineTo(x, my(x) + hw(x) * 0.86); } c.closePath(); };
    if (!done) { const ex = mix(290, 138, out(seg(t, 0.12, 0.45))) + Math.sin(bite * PI) * 14, k = 1 - seg(t, 0.84, 0.94) * 0.5; p.at(ex, 6 + Math.abs(Math.sin(t * 20)) * -5, Math.sin(t * 20) * 0.07, k, k, () => ele(p, t)); if (t > 0.45) p.text('！', ex + 4, -62, 34, '#ffe14d', 0.1, back(seg(t, 0.45, 0.58)), back(seg(t, 0.45, 0.58))); }
    if (hx > tail) { body(); c.lineJoin = 'round'; c.lineWidth = 12; c.strokeStyle = INK; c.stroke(); c.lineWidth = 5; c.strokeStyle = '#fff'; c.stroke(); c.save(); body(); c.clip(); c.fillStyle = '#35cf7c'; c.fillRect(-340, -110, 900, 220); for (let i = -9; i < 14; i++) { const x = i * 46 + exit * 330, y = my(x), w = hw(x); p.poly([[x, y - w * 1.1], [x + 20, y - w * 0.45], [x + 2, y], [x - 18, y - w * 0.45]], '#1fa862', 0); } c.globalAlpha = 0.9; c.beginPath(); for (let i = 0; i <= 60; i++) { const x = mix(tail, hx, i / 60); c.lineTo(x, my(x) + hw(x) * 0.78); } c.lineWidth = 18; c.strokeStyle = '#d8ffb0'; c.stroke(); c.globalAlpha = 1; if (done && bx > -230) { c.globalAlpha = 0.3; p.at(bx, 4, Math.sin(t * 16) * 0.15, 0.95, 0.95, () => ele(p, t, '#0d5b38')); c.globalAlpha = 1; } c.restore(); }
    // 头：上下颌、小眼睛、电池闪电
    p.at(hx, my(hx) - 2, 0, 1, 1, () => { const w = hw(hx), g = jaw * 0.75; if (jaw > 0.2) { p.poly([[-14, -w * 0.7], [52, -w * 0.5 - g * 30], [40, w * 0.4 + g * 26], [-14, w * 0.6]], '#8c1d4a', 3); } p.at(-14, 0, -g * 0.62, 1, 1, () => { c.beginPath(); c.moveTo(-8, 2); c.lineTo(-8, -w * 1.05); c.quadraticCurveTo(52, -w * 1.3, 78, -10); c.quadraticCurveTo(80, 2, 66, 3); c.closePath(); p.ink('#35cf7c', 4); if (jaw > 0.2) for (const x of [44, 60]) p.poly([[x - 6, 2], [x + 6, 2], [x, 18]], '#fff', 2.5); p.eye(24, -w * 0.98, 15, '#1fa862', done && t < 1.2 ? 'shut' : bite > 0 ? 'wide' : '', [1, 0.1], 0.3, 3, 1, t); p.oval(66, -16, 2.6, 2, INK, 0); }); p.at(-14, 4, g * 0.6, 1, 1, () => { c.beginPath(); c.moveTo(-8, -3); c.lineTo(62, -3); c.quadraticCurveTo(74, 4, 58, 14); c.quadraticCurveTo(28, w * 0.9, -8, w * 0.84); c.closePath(); p.ink('#8fe8a0', 4); }); if (!done && t > 0.3) { c.beginPath(); c.moveTo(48, 6); c.quadraticCurveTo(70, 4 + Math.sin(t * 40) * 9, 88, 6); c.lineTo(97, -1); c.moveTo(88, 6); c.lineTo(97, 13); c.lineWidth = 4; c.strokeStyle = '#ff3f6c'; c.stroke(); } });
    if (done) { p.word(o.title, -28 + exit * 330, 0, 48, 230, (i, n) => { const x = -28 + (i - (n - 1) / 2) * 50, lift = Math.exp(-(((x - bx) / 36) ** 2)); return { k: back(seg(t, 1 + i * 0.07, 1.25 + i * 0.07)) * (1 + lift * 0.45), y: -lift * 12, r: Math.sin(t * 30) * 0.08 * lift, c: lift > 0.3 ? '#ffe95a' : '#fff' }; }); for (let i = 0; i < 4; i++) { if (Math.sin(t * 40 + i * 3) > 0) p.poly([[0, -14], [-8, 2], [-1, 2], [-5, 14], [9, -3], [1, -3], [6, -14]].map(([x, y]) => [x * 1.1 - 150 + i * 88 + exit * 330, y * 1.1 + (i % 2 ? 46 : -52)]), '#ffe95a', 2.5); } if (t > 1.96) p.text('嗝！', hx + 62, -50, 28, '#fff', 0.2, back(seg(t, 1.96, 2.08)), back(seg(t, 1.96, 2.08))); }
  } },
  // 全城长腿追着跑，脑壳弹开蹦出爱心脑
  boom: { D: 2.5, H: 46, cues: [[0.1, 'hop'], [0.35, 'hop'], [0.6, 'hop'], [0.85, 'hop'], [1.12, 'boing'], [1.45, 'kiss'], [1.75, 'kiss']], draw(p, t, o) {
    const [a, b] = sweep(t, 2.5), c = p.c, pop = t > 1.12, k = pop ? boing(seg(t, 1.12, 2)) : 0;
    p.band(a, b, 46, '#ff8fb8', () => { p.stripes(46, 24, t * 150, '#ff7aa9'); for (let i = 0; i < 16; i++) p.heart(((rnd(i) * 520 - t * (60 + rnd(i + 2) * 90)) % 520 + 520) % 520 - 260, (rnd(i + 6) * 2 - 1) * 42, 5 + rnd(i + 8) * 7, '#ffd0e2', 0, 0.3); });
    const run = mix(330, -104, io(seg(t, 0.08, 1.05))), bob = pop ? 0 : Math.abs(Math.sin(t * 17)) * 12;
    for (let i = 0; i < 4; i++) { const x = run + 86 + i * 62 + (pop ? seg(t, 1.12, 1.6) * 260 : 0); if (x > -230 && x < 300) p.at(x, 14 - Math.abs(Math.sin(t * 17 + i * 1.1)) * 13, Math.sin(t * 17 + i) * 0.14 - 0.1, 1, 1, () => fan(p, i, t)); }
    if (!pop) for (let i = 0; i < 3; i++) p.puff(run - 0 + 50 + i * 14, 40, 7 + 4 * Math.sin(t * 25 + i * 2), '#fff', 0.35);
    // 弹簧 + 爱心脑
    if (pop) { const top = -34 - k * 34, bx = run + Math.sin(t * 13) * 9 * (1 - seg(t, 1.12, 2)); c.beginPath(); for (let i = 0; i <= 11; i++) c.lineTo(mix(run, bx, i / 11) + (i % 2 ? 13 : -13), mix(-20, top + 16, i / 11)); c.lineJoin = 'round'; c.lineWidth = 7.5; c.strokeStyle = INK; c.stroke(); c.lineWidth = 3.2; c.strokeStyle = '#dfe6ff'; c.stroke(); const s = 27 * (0.4 + 0.6 * k) * (1 + 0.1 * Math.sin(t * 19)); p.heart(bx, top - 4, s, '#ff4f8b', 4); c.lineWidth = 2.6; c.strokeStyle = '#c21f5c'; for (const q of [-1, 1]) { c.beginPath(); c.arc(bx + q * s * 0.42, top - s * 0.35, s * 0.26, 0.3, 4.6); c.stroke(); c.beginPath(); c.arc(bx + q * s * 0.3, top + s * 0.08, s * 0.2, 1, 5.2); c.stroke(); } }
    p.hole(run, 14 - bob, 42, o.color, { mood: pop ? 'love' : 'wide', look: [0.9, 0], rot: pop ? Math.sin(t * 8) * 0.08 : -0.12, sy: 1 + (pop ? 0 : Math.sin(t * 34) * 0.08), t });
    if (pop) { p.confetti(run, -40, seg(t, 1.12, 2.2), 26, ['#ff4f8b', '#fff', '#ffd93b', '#ff9ac0'], 240, 'heart'); const z = 1 - inn(seg(t, 2.28, 2.46)); p.word(o.title, 62, 0, 56, 210, i => ({ k: back(seg(t, 1.2 + i * 0.1, 1.45 + i * 0.1)) * z * (1 + 0.09 * Math.max(0, Math.sin(t * 15 - i * 0.7))), r: Math.sin(t * 7 + i) * 0.07, c: ['#fff', '#ffe14d', '#fff'][i % 3] })); for (const [at, x, y, r] of [[1.45, 150, -40, 0.25], [1.75, -20, 40, -0.2]]) { const q = seg(t, at, at + 0.16); if (q > 0) lips(p, x, y, 1 + (1 - out(q)) * 2.6, r, z * q); } }
  } },
  // 灯球落下，戴墨镜的黑洞打碟，楼房跟着扭
  party: { D: 2.8, H: 50, cues: [[0.02, 'whistle'], [0.4, 'beat', 0], [0.8, 'beat', 3], [1.2, 'beat', 5], [1.6, 'beat', 7], [2, 'beat', 10], [2.05, 'choir']], draw(p, t, o) {
    const [a, b] = sweep(t, 2.8), c = p.c, bt = t / 0.4, ph = bt % 1, hit = (1 - ph) ** 2, z = 1 - inn(seg(t, 2.56, 2.76)), side = Math.floor(bt) % 2 ? 1 : -1;
    p.band(a, b, 50, '#2a1363', () => { for (let i = 0; i < 27; i++) { const h = (0.25 + 0.75 * Math.abs(Math.sin(i * 1.7 + Math.floor(bt) * 2.1))) * (0.35 + 0.65 * hit) * 82; c.fillStyle = RAIN[(i + Math.floor(bt)) % 6]; c.globalAlpha = 0.8; for (let y = 0; y < h; y += 9) c.fillRect(-232 + i * 18, 50 - y - 7, 14, 6.5); } c.globalAlpha = 1; for (let i = 0; i < 5; i++) { const g = PI / 2 + Math.sin(t * 2.4 + i * 1.3) * 0.95; c.globalAlpha = 0.26; c.fillStyle = RAIN[i]; c.beginPath(); c.moveTo(0, -66); c.lineTo(Math.cos(g - 0.13) * 320, -66 + Math.sin(g - 0.13) * 320); c.lineTo(Math.cos(g + 0.13) * 320, -66 + Math.sin(g + 0.13) * 320); c.fill(); } c.globalAlpha = 1; }, '#ff62d0');
    const kk = i => back(seg(t, 0.2 + i * 0.07, 0.45 + i * 0.07)) * z; [[-150, 0], [-98, 3], [104, 2], [154, 0]].forEach(([x, w], i) => p.at(x, 40, side * 0.16 * Math.sin(ph * PI) * (i % 2 ? -1 : 1), kk(i) * (1 + hit * 0.14), kk(i) * (1.06 - hit * 0.2), () => p.at(0, -26, 0, 1, 1, () => fan(p, w, t, 'cool'))));
    p.word(o.title, 0, 26, 46, 230, (i, n) => { const q = seg(t, 0.55 + i * 0.1, 0.8 + i * 0.1), my = (Math.floor(bt) + i) % 2; return { k: back(q) * z, y: -(my ? hit * 13 : 0), r: (my ? 1 : -1) * 0.09 * hit, c: ['#ffe14d', '#7fe0ff', '#ff9ad0', '#a6ff8f', '#fff'][(i * 2 + Math.floor(bt)) % 5] }; });
    // 打碟台与灯球
    const dk = kk(1); p.at(0, -20, side * 0.09 * hit, dk, dk, () => { p.hole(0, -8 + hit * 5, 38, o.color, { mood: 'cool', sx: 1 + hit * 0.08, sy: 1 - hit * 0.08 }); c.beginPath(); c.arc(0, -30, 32, PI * 1.08, PI * 1.92); c.lineWidth = 10; c.strokeStyle = INK; c.stroke(); c.lineWidth = 5; c.strokeStyle = '#ffd93b'; c.stroke(); for (const s of [-1, 1]) p.box(s * 32 - 7, -42, 14, 22, 6, '#ff3f8c', 3); });
    const by = mix(-250, -96, boing(seg(t, 0.1, 0.9))) - inn(seg(t, 2.5, 2.8)) * 200, bx = -92; c.beginPath(); c.moveTo(bx, by - 26); c.lineTo(bx, by - 300); c.lineWidth = 4; c.strokeStyle = INK; c.stroke(); p.oval(bx, by, 27, 27, '#8a7bff', 4); c.save(); c.beginPath(); c.arc(bx, by, 26, 0, TAU); c.clip(); for (let j = -3; j < 4; j++) for (let i = -4; i < 5; i++) { const w = Math.sqrt(Math.max(0, 1 - (j / 3.6) ** 2)); c.fillStyle = [...RAIN, '#fff', '#e4dcff'][Math.abs(i * 3 + j * 5 + Math.floor(t * 8)) % 8]; c.fillRect(bx + (i * 7.4 - (t * 30) % 7.4) * w, by + j * 7.6, 6 * w, 6.4); } c.restore(); for (let i = 0; i < 3; i++) p.star(bx - 16 + i * 17, by - 14 + (i % 2) * 24, 9 * Math.abs(Math.sin(t * 9 + i * 2)), 2.4, 4, 0, '#fff', 0);
    if (t > 2) { p.confetti(0, -20, seg(t, 2, 2.75), 40, RAIN, 260); p.text('嗨！', 84, -84, 44, '#ffe14d', -0.15 + side * 0.06, back(seg(t, 2, 2.14)) * z, back(seg(t, 2, 2.14)) * z); }
  } },
  // 屏幕被撕开一道口子，里面有双巨眼在偷看
  super: { D: 3, H: 56, dim: 0.4, cues: [[0.02, 'charge'], [0.5, 'shatter'], [1.05, 'hop'], [1.35, 'hop'], [1.62, 'boing'], [1.85, 'slam'], [2.0, 'slam'], [2.15, 'slam'], [2.62, 'inhale'], [2.86, 'nova']], draw(p, t, o) {
    const c = p.c, run = out(seg(t, 0.02, 0.42)), open = 56 * (0.05 + 0.95 * back(seg(t, 0.5, 0.78))) * (1 - inn(seg(t, 2.62, 2.88))), len = (X + 25) * run * (1 - inn(seg(t, 2.72, 2.92))), sh = t > 1.85 && t < 2.35 ? (2.35 - t) * 9 : 0; c.translate(Math.sin(t * 95) * sh, Math.cos(t * 83) * sh);
    if (len > 2) {
      const N = 26, jag = (i, s) => (0.78 + rnd(i + s * 50) * 0.42) * (i % 2 ? 1 : 0.86), path = g => { c.beginPath(); for (let i = 0; i <= N; i++) { const x = mix(-len, len, i / N), e = Math.min(1, (1 - Math.abs(x) / (len + 1)) * 6 + 0.35); c.lineTo(x, -(open * jag(i, 1) * e + g)); } for (let i = N; i >= 0; i--) { const x = mix(-len, len, i / N), e = Math.min(1, (1 - Math.abs(x) / (len + 1)) * 6 + 0.35); c.lineTo(x, open * jag(i, 2) * e + g); } c.closePath(); };
      c.globalCompositeOperation = 'lighter'; for (const [g, col] of [[16, 'rgba(150,60,255,.35)'], [9, 'rgba(255,80,210,.5)']]) { path(g); c.fillStyle = col; c.fill(); } c.globalCompositeOperation = 'source-over'; path(4); c.fillStyle = '#fff'; c.fill(); c.save(); path(0); c.clip(); c.fillStyle = '#0d0326'; c.fillRect(-260, -90, 520, 180);
      const g = c.createRadialGradient(0, 0, 4, 0, 0, 230); g.addColorStop(0, '#ff5fd0'); g.addColorStop(0.25, '#7a2bff'); g.addColorStop(0.6, '#2a1080'); g.addColorStop(1, '#0d0326'); c.fillStyle = g; c.fillRect(-260, -90, 520, 180); for (let j = 0; j < 3; j++) { c.beginPath(); for (let i = 0; i < 60; i++) { const q = i / 60, r = q * 250, a = q * 7 - t * 5 + j * TAU / 3; c.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.34); } c.lineWidth = 9; c.globalAlpha = 0.4; c.strokeStyle = ['#ffb03a', '#ff5fd0', '#6fd8ff'][j]; c.stroke(); } c.globalAlpha = 1;
      for (let i = 0; i < 46; i++) { const q = (rnd(i) + t * (0.35 + rnd(i + 3) * 0.5)) % 1, a = rnd(i + 5) * TAU, r = (1 - q) * 260; p.oval(Math.cos(a + q * 2) * r, Math.sin(a + q * 2) * r * 0.4, 1 + rnd(i + 9) * 1.8, 1 + rnd(i + 9) * 1.8, i % 4 ? '#fff' : '#ffe14d', 0); }
      // 巨眼：左看、右看、发现你，然后闪到两边看字
      const ap = back(seg(t, 0.86, 1.04)), lx = t < 1.05 ? -0.2 : t < 1.35 ? mix(-0.2, -1, out(seg(t, 1.05, 1.13))) : t < 1.62 ? mix(-1, 1, out(seg(t, 1.35, 1.45))) : 0, apart = out(seg(t, 1.72, 1.86)), R = 41 * mix(1, 0.72, apart); if (ap > 0) for (const s of [-1, 1]) p.eye(s * mix(52, 158, apart), 0, R * ap, o.color, t > 1.62 && t < 1.8 ? 'wide' : '', [apart > 0.5 ? -s : lx, 0.05], t < 1.05 ? 0.5 : 0.24 + (t % 0.9 < 0.07 && t > 1.9 ? 0.7 : 0), 4, s, t);
      if (t > 1.62 && t < 1.78) p.text('！', 0, 0, 60, '#ffe14d', 0, back(seg(t, 1.62, 1.72)), back(seg(t, 1.62, 1.72))); c.restore();
    }
    const suck = inn(seg(t, 2.58, 2.84)); if (t > 1.8 && suck < 1) p.word(o.title, 0, 0, 54, 238, (i, n) => { const q = seg(t, 1.82 + i * 0.09, 1.95 + i * 0.09); return { k: (q > 0 ? mix(3.4, 1, out(q)) : 0) * (1 - suck), x: -(i - (n - 1) / 2) * 52 * suck, r: suck * 5 + (1 - q) * 0.5, c: i % 2 ? '#ffe14d' : '#fff' }; });
    for (let i = 0; i < 12; i++) { const q = seg(t, 0.5, 1.15); if (q > 0 && q < 1) { const x = (rnd(i) * 2 - 1) * 190, s = i % 2 ? 1 : -1; p.at(x, s * (30 + out(q) * 90) + q * q * 60, q * 9 + i, 1 - q, 1 - q, () => p.poly([[-12, 8], [1, -12], [13, 6]], i % 3 ? '#fff' : '#d9c8ff', 2.5)); } }
    const w = seg(t, 2.84, 3); if (w > 0) { c.globalAlpha = 1 - w; c.beginPath(); c.ellipse(0, 0, 20 + w * 230, 12 + w * 120, 0, 0, TAU); c.lineWidth = 16 * (1 - w) + 2; c.strokeStyle = '#fff'; c.stroke(); p.star(0, 0, 90 * w, 16, 4, w, '#ffe14d', 0); c.globalAlpha = 1; }
  } },
};
// 小象
function ele(p, t, flat) { const g = flat || '#9fb4d8', w = flat ? 0 : 3.5, c = p.c; for (const x of [-20, -6, 12, 25]) p.box(x - 6, 14, 13, 22 + Math.sin(t * 20 + x) * 3, 5, flat || '#8aa0c8', w); p.oval(4, 0, 38, 27, g, w); p.oval(-32, -9, 21, 20, g, w); c.beginPath(); c.moveTo(-46, -8); c.quadraticCurveTo(-68, -4, -64, -26 + Math.sin(t * 18) * 5); c.lineCap = 'round'; if (!flat) { c.lineWidth = 17; c.strokeStyle = INK; c.stroke(); } c.lineWidth = 10; c.strokeStyle = g; c.stroke(); if (flat) return; p.oval(-20, -9, 14 + Math.sin(t * 24) * 3, 18, '#c3d2ee', 3); p.oval(-42, -15, 6, 7, '#fff', 2.5); p.oval(-43, -14, 2.4, 2.8, INK, 0); p.poly([[-50, 0], [-44, 2], [-54, 9]], '#fff', 2.5); }
// 长腿追随者：0 房子 1 路灯 2 小车 3 公寓
function fan(p, k, t, eye = 'love') { const c = p.c, s = Math.sin(t * 17 + k * 1.1) * 9; if (eye === 'love') { c.beginPath(); c.moveTo(-9, 12); c.lineTo(-9 + s, 30); c.moveTo(9, 12); c.lineTo(9 - s, 30); c.lineCap = 'round'; c.lineWidth = 7; c.strokeStyle = INK; c.stroke(); p.oval(-11 + s, 31, 7, 4, '#fff', 2.5); p.oval(7 - s, 31, 7, 4, '#fff', 2.5); }
  let y = -6, r = 8.5; if (k === 0) { p.box(-21, -18, 42, 34, 4, '#fff3df'); p.poly([[-28, -16], [0, -42], [28, -16]], '#ff5a4a'); p.box(-6, 3, 12, 13, 3, '#4a9bff', 2.5); y = -9; } else if (k === 1) { p.box(-5, -36, 10, 50, 4, '#6a6f9e'); p.box(-17, -52, 34, 24, 9, '#ffd93b'); y = -40; r = 7.5; } else if (k === 2) { p.box(-27, -10, 54, 24, 9, '#ffc52e'); p.box(-17, -27, 34, 22, 8, '#fff'); y = -16; for (const x of [-15, 15]) p.oval(x, 14, 7, 7, INK, 0); } else { p.box(-18, -44, 36, 60, 5, '#8d9bff'); for (const q of [-9, 9]) p.box(q - 5, -8, 10, 12, 2, '#ffe9a0', 2.5); p.box(-21, -48, 42, 8, 3, '#fff'); y = -26; }
  if (eye === 'cool') { p.box(-17, y - 7, 15, 12, 4, '#150c2c', 2); p.box(2, y - 7, 15, 12, 4, '#150c2c', 2); p.box(-4, y - 5, 8, 3, 1, '#150c2c', 0); } else for (const q of [-1, 1]) { p.oval(q * 9, y, r, r, '#fff', 2.5); p.heart(q * 9, y + 0.5, r * 0.72, '#ff2f68', 0); } }
function lips(p, x, y, s, r, al) { const c = p.c; c.globalAlpha = cl(al); p.at(x, y, r, s * 24, s * 24, () => { c.beginPath(); c.moveTo(-1, 0); c.bezierCurveTo(-0.6, -0.7, -0.2, -0.7, 0, -0.42); c.bezierCurveTo(0.2, -0.7, 0.6, -0.7, 1, 0); c.bezierCurveTo(0.5, 0.75, -0.5, 0.75, -1, 0); p.ink('#ff2358', 0.13, '#fff'); c.beginPath(); c.moveTo(-0.7, 0); c.quadraticCurveTo(0, 0.16, 0.7, 0); c.lineWidth = 0.09; c.strokeStyle = '#8f0c33'; c.stroke(); }); c.globalAlpha = 1; }

// 小黄鸭（墨镜 + 领结）
function duck2(p, x, y, s, t, o = {}) { p.at(x, y, o.rot || 0, s, s, () => { const c = p.c, w = Math.sin(t * 16) * 5; p.poly([[-9 + w, 24], [-2 + w, 30], [-16 + w, 30]], '#ff8a2b', 2.5); p.poly([[9 - w, 24], [16 - w, 30], [2 - w, 30]], '#ff8a2b', 2.5); c.beginPath(); c.moveTo(-34, -6); c.quadraticCurveTo(-26, 26, 2, 25); c.quadraticCurveTo(28, 24, 24, -2); c.quadraticCurveTo(-8, 8, -34, -6); c.closePath(); p.ink('#ffd42e', 3.5); p.oval(-6, 9, 13, 8, '#ffb52e', 2.5, 0.2); p.oval(14, -17, 19, 18, '#ffd42e', 3.5); p.box(27, -18, 20, 10 + (o.quack ? 5 : 0), 5, '#ff8a2b', 3); p.poly([[8, 2], [18, 6], [8, 11]], '#ff3f6c', 2.5); p.poly([[28, 2], [18, 6], [28, 11]], '#ff3f6c', 2.5); const g = o.shade || 0; if (g > 0.1) { p.oval(20, -20, 6.5, 7.5, '#fff', 2.5); p.oval(22, -19, 3, 4, INK, 0); } p.box(6, -28 + g * 11, 13, 11, 3, '#1b1238', 2); p.box(21, -28 + g * 11, 13, 11, 3, '#1b1238', 2); p.box(-4, -26 + g * 11, 12, 3.500, 1, '#1b1238', 0); }); }
const EXTRA = {
  // 关注：保镖鸭方阵踏步进场，队长压低墨镜看你一眼
  duck: { zh: '保镖鸭报到', en: 'Duck bodyguard', cost: 50, D: 2.1, H: 42, cues: [[0.1, 'hop'], [0.3, 'hop'], [0.5, 'hop'], [0.85, 'quack'], [1.3, 'boing']], draw(p, t, o) {
    const [a, b] = sweep(t, 2.1), z = 1 - inn(seg(t, 1.85, 2.02)), halt = seg(t, 0, 0.8), go = inn(seg(t, 1.8, 2.1)) * 300; p.band(a, b, 42, '#2b2358', () => { p.stripes(42, 24, t * 90, '#3a2f78'); p.c.fillStyle = '#ffd93b'; p.c.fillRect(-300, -42, 600, 7); p.c.fillRect(-300, 35, 600, 7); });
    for (let i = 0; i < 6; i++) { const x = mix(-420, -40, out(halt)) - i * 44 + go; duck2(p, x, 8 - Math.abs(Math.sin(t * 13 + i * 0.4)) * (t < 0.85 ? 9 : 3), 0.72, t * (t < 0.85 ? 1 : 0.2), {}); }
    const q = seg(t, 1.0, 1.25), jump = Math.sin(seg(t, 0.8, 1) * PI) * 26; duck2(p, mix(-380, -98, out(halt)) + go, -2 - jump, 1.35, t < 0.85 ? t : 0, { shade: q, quack: t > 0.85 && t < 1.1 }); if (t > 0.85 && t < 1.5) p.text('嘎！', -32, -56, 34, '#ffe14d', 0.15, back(seg(t, 0.85, 0.98)), back(seg(t, 0.85, 0.98)));
    if (t > 1.02 && t < 1.4) p.star(-68, -26, 22 * Math.sin(seg(t, 1.02, 1.4) * PI), 4, 4, t * 3, '#fff', 0); p.word(o.title, 68, 2, 42, 196, i => ({ k: back(seg(t, 0.95 + i * 0.07, 1.18 + i * 0.07)) * z, y: -Math.abs(Math.sin(t * 9 - i * 0.6)) * 4, c: i < 3 ? '#ffe14d' : '#fff' }));
  } },
  // 全场点赞：母鸡狂奔，每个蛋裂开蹦出一个字
  hen: { zh: '巨型母鸡来啦', en: 'Giant hen', cost: 60, D: 2.1, H: 42, cues: [[0.05, 'cluck'], [0.75, 'pop'], [0.9, 'pop'], [1.05, 'pop'], [1.2, 'cluck']], draw(p, t, o) {
    const [a, b] = sweep(t, 2.1), c = p.c, x = mix(-300, 330, seg(t, 0.05, 1.05)), y = -Math.abs(Math.sin(t * 19)) * 20 + 4, l = [...o.title], n = l.length, z = 1 - inn(seg(t, 1.85, 2.02)); p.band(a, b, 42, '#7fd8f5', () => { p.stripes(42, 26, -t * 200, '#9be4fa'); c.fillStyle = '#ffd98a'; c.fillRect(-300, 26, 600, 20); for (let i = 0; i < 40; i++) p.poly([[-290 + i * 15, 27], [-286 + i * 15, 18 + rnd(i) * 6], [-283 + i * 15, 27]], '#e8b04f', 0); });
    const w = Math.min(44, 280 / n), sz = w * 1.02; l.forEach((ch, i) => { const ex = (i - (n - 1) / 2) * w, t0 = 0.05 + (ex + 300 + 40) / 630, u = seg(t, t0, t0 + 0.2), cr = t0 + 0.3 + 0.12, op = seg(t, cr, cr + 0.18); if (u <= 0) return; if (op <= 0) p.oval(ex, mix(-6, 6, u * u) - Math.sin(seg(t, t0 + 0.2, t0 + 0.42) * PI) * 6, 15, 20, i % 3 ? '#fff6e6' : '#ffd23e', 3.5, Math.sin(t * 40 + i) * 0.12 * u); else { for (const s of [-1, 1]) if (op < 1) p.at(ex + s * op * 26, 6 + op * op * 44, s * op * 2, 1 - op * 0.5, 1 - op * 0.5, () => p.poly([[-14, 0], [-8, -6], [-3, 1], [3, -6], [8, 0], [14, -5], [12, 12], [0, 19], [-12, 12]], '#fff6e6', 3)); p.text(ch, ex, 0 - Math.sin(op * PI) * 20, sz, i % 2 ? '#ffe14d' : '#fff', 0, back(op) * z, back(op) * z); } });
    p.at(x, y - 4, Math.sin(t * 19) * 0.12, 1.25, 1.25, () => { const f = Math.sin(t * 38) * 9; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 8, 22); c.lineTo(s * 8 + f * s, 38); c.lineTo(s * 8 + f * s + 10, 38); c.lineWidth = 5; c.lineCap = 'round'; c.strokeStyle = '#ff9d2b'; c.stroke(); } for (const r of [-0.9, -0.5, -0.1]) p.oval(-34, -10 + r * 8, 17, 7, '#ffe9d2', 3, 0.7 + r); p.oval(-2, 4, 34, 25, '#fff', 3.5); p.oval(26, -24, 16, 18, '#fff', 3.5); for (const [q, r] of [[18, 6], [26, 7], [34, 6]]) p.oval(q, -44, r, r + 2, '#ff3f55', 3); p.oval(40, -10, 5, 8, '#ff3f55', 2.5); p.poly([[40, -28], [58, -21], [40, -15]], '#ff9d2b', 3); p.oval(30, -28, 7, 8, '#fff', 2.5); p.oval(32, -27, 3, 3, INK, 0); p.at(-6, 2, -0.5 + Math.sin(t * 50) * 0.6, 1, 1, () => p.oval(-6, 2, 17, 11, '#ffe9d2', 3)); }); if (t < 1) p.text('咯咯哒！', x - 20, -66, 24, '#fff', -0.08);
  } },
};
Object.assign(SCENES, EXTRA); const info = k => GIFTS[k] || EXTRA[k];

/* ---------- 播放器：同屏只演一段，贵的先演，排队时加速 ---------- */
export class Entry {
  constructor(parent, { lang = 'zh', sent, sfx = () => { }, off = false } = {}) { this.cv = document.createElement('canvas'); this.cv.className = 'entry'; parent.append(this.cv); this.p = new Pen(this.cv.getContext('2d')); this.lang = lang; this.sent = sent; this.sfx = sfx; this.off = off; this.q = []; this.cur = null; this.t = 0; this.seen = new Map(); this.imgs = new Map(); this.cv.hidden = true; }
  add(h, key, n, up) {
    if (this.off) return; const id = key + '|' + h.user.id, same = this.cur?.id === id ? this.cur : this.q.find(e => e.id === id); if (same) { same.n = n; return; }
    const last = this.seen.get(id); if (last != null && this.t - last < TUNE.STREAK.gap + 1 && !up) { this.seen.set(id, this.t); return; } // 连击期间不重复出场，跨档再来一次
    const cost = info(key).cost; if (cost < 10 && this.q.length > 1) return; if (this.seen.size > 500) this.seen.clear(); this.q.push({ id, h, key, n, cost, at: this.t }); this.q.sort((a, b) => b.cost - a.cost || a.at - b.at); if (this.q.length > 6) this.q.pop(); if (!this.cur) this.next();
  }
  // 该礼物的出场动画正在演：让技能稍等，演完正好接上
  holding(h, key) { const c = this.cur; return !!c && c.key === key && c.h === h && c.cost >= 10 && c.t < c.s.D - 0.35; }
  clear() { this.q = []; this.cur = null; this.cv.hidden = true; }
  step(dt) {
    this.t += dt; const c = this.cur; if (c) { c.t += dt * (1 + Math.min(0.8, this.q.length * 0.3)); while (c.i < c.s.cues.length && c.t >= c.s.cues[c.i][0]) { const [, k, a] = c.s.cues[c.i++]; this.sfx(k, null, a || 0); } if (c.t < c.s.D) return; this.seen.set(c.id, this.t); this.cur = null; }
    this.q = this.q.filter(e => this.t - e.at < (e.cost >= 99 ? 12 : 5)); this.next();
  }
  next() { const n = this.q.shift(); if (n) this.cur = Object.assign(n, { t: 0, i: 0, s: SCENES[n.key] }); }
  img(u) { let i = this.imgs.get(u); if (!i) { if (this.imgs.size > 80) this.imgs.clear(); i = new Image(); i.src = u; this.imgs.set(u, i); } return i.complete && i.naturalWidth ? i : null; }
  draw(W, H, dpr) {
    const e = this.cur, cv = this.cv; if (!e) { cv.hidden = true; return; } cv.hidden = false; const k = Math.min(dpr, 1.6), w = Math.round(W * k), h = Math.round(H * k); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const p = this.p, c = p.c, { t, s } = e, u = w / 360; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, w, h); if (s.dim) { c.fillStyle = `rgba(20,8,48,${s.dim * Math.min(seg(t, 0, 0.3), 1 - seg(t, s.D - 0.25, s.D))})`; c.fillRect(0, 0, w, h); }
    c.setTransform(u * SIZE, 0, 0, u * SIZE, w / 2, h * CY); c.rotate(TILT); c.save(); s.draw(p, t, { color: e.h.color, title: info(e.key)[this.lang] || info(e.key).zh, D: s.D }); c.restore(); this.plate(e);
  }
  // 名牌：头像、昵称、送了什么
  plate(e) {
    const p = this.p, c = p.c, { t, s } = e, k = back(seg(t, 0.12, 0.34)) * (1 - inn(seg(t, s.D - 0.3, s.D - 0.08))); if (k < 0.02) return; let name = e.h.user.name; const f = 15, txt = this.sent(e.key, e.n); while (p.width(name, f) > 110 && name.length > 2) name = name.slice(0, -2) + '…'; const a = p.width(name, f), b = p.width(txt, f), w = a + b + 54;
    p.at(0, s.H + 21, 0, k, k, () => { c.beginPath(); c.roundRect(-w / 2, -15, w, 30, 15); p.ink(INK, 4, '#fff'); p.oval(-w / 2 + 16, 0, 15.500, 15.500, e.h.color, 3); const i = this.img(e.h.user.avatar); if (i) { c.save(); c.beginPath(); c.arc(-w / 2 + 16, 0, 13, 0, TAU); c.clip(); try { c.drawImage(i, -w / 2 + 3, -13, 26, 26); } catch { /* 头像加载失败 */ } c.restore(); } c.font = `${f}px ${p.font}`; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = '#ffe14d'; c.fillText(name, -w / 2 + 37, 1); c.fillStyle = '#fff'; c.fillText(txt, -w / 2 + 43 + a, 1); });
  }
}
