import * as THREE from 'three';
import { Entry } from './entry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { City } from './city.js';
import { Game } from './game.js';
import { Director } from './director.js';
import { FX } from './fx.js';
import { Hud } from './hud.js';
import { Bots, connect, makeUser, noAvatar } from './live.js';
import { U } from './toon.js';
import { Stage } from './stage.js';
import { Sfx } from './sfx.js';
import { GIFTS, TUNE } from './gifts.js';
import { icon } from './icons.js';

const Q = new URLSearchParams(location.search), low = Q.get('q') === 'low';
const stage = document.getElementById('stage'), canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance', stencil: true });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.02;
const scene = new THREE.Scene(); scene.background = new THREE.Color('#bfe9f5'); scene.fog = new THREE.Fog('#bfe9f5', 260, 820);
const camera = new THREE.PerspectiveCamera(36, 9 / 16, 4, 1800);

// 暖阳 + 冷紫阴影
scene.add(new THREE.HemisphereLight('#cfe6ff', '#d3aede', 1.95));
const sun = new THREE.DirectionalLight('#ffe2b0', 3.1), SUN = new THREE.Vector3(-0.62, 0.95, 0.42).normalize(); sun.castShadow = true; sun.shadow.mapSize.setScalar(low ? 1536 : 3072); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05; sun.shadow.intensity = 0.86; scene.add(sun, sun.target);

const city = new City(scene, 11), fx = new FX(scene), dir = new Director(camera), hud = new Hud(document.getElementById('hud'), Q.get('lang') || 'zh');
const near = h => { const p = dir.pose; return Math.hypot(h.x - p.x, h.z - p.z) < p.dist * 0.5 && p.dist < 295; };
const sfx = new Sfx(near); if (Q.get('mute') === '1') sfx.on = false;
const entry = new Entry(document.getElementById('hud'), { lang: Q.get('lang') || 'zh', sent: (k, n) => hud.L.sent(k, n), sfx: sfx.play, off: Q.get('intro') === '0' }); // 礼物出场动画，?intro=0 关闭
const game = new Game(scene, city, fx, (type, d) => {
  if (type === 'gift') entry.add(d.hole, d.key, d.total, d.up);
  if (type === 'end') entry.clear();
  if (type === 'gift') dir.want({ type: 'follow', hole: d.hole, tag: 'player' }, GIFTS[d.key].hold + (d.key === 'tongue' ? Math.min(12, d.n * 0.75) : 0), (GIFTS[d.key].cost >= 99 ? 5 : 4) + GIFTS[d.key].cost / 1000);
  if (type === 'slam' && d.hole === dir.focus) dir.shake = 1;
  if (type === 'dethrone' && d.hole === dir.focus) dir.shake = 1;
  if (type === 'partyBoom' && d.hole === dir.focus) dir.shake = 1;
  if (type === 'super' && d.hole === dir.focus) dir.shake = 1.4;
  if (type === 'challenge') dir.want({ type: 'follow', hole: d.ch.h, tag: 'player' }, 4.5, d.ch.kind === 'gift' ? 4 : d.ch.h.user.demo === false ? 2.5 : 1);
  if (type === 'chWin' && d.ch.h === dir.focus) dir.shake = 0.7;
  if (type !== 'eat' || d.hole === dir.focus) hud.on(type, d);
  if (type === 'zone') { sfx.play('alarm'); if (d.type === 'shrink') dir.want({ type: 'spot', ...game.loot.scene(d.i) }, 4.2, 3.6); }
  if (type === 'supply') { sfx.play('gift'); dir.want({ type: 'spot', ...game.loot.scene(d.i) }, 3.2, 2.4); }
  if (type === 'hen') { dir.want({ type: 'track', obj: d.obj }, 6.5, 3.8); entry.add({ user: d.user || { id: 'hen', name: hud.L.all, avatar: '' }, color: '#ffc52e' }, 'hen', 1, true); }
  if (type === 'follow') entry.add(d.hole || { user: d.user, color: '#ffc52e' }, 'duck', 1, true);
  if (type === 'find' && !d.here) dir.want({ type: 'follow', hole: d.hole, tag: 'found', close: true }, TUNE.FIND.hold, 3.4);
  if (type === 'rush') { sfx.play('whoosh', d.hole); if (d.hole === dir.focus) dir.punch = 0.7; else if (d.hole.user.demo === false && game.phase === 'play') dir.want({ type: 'follow', hole: d.hole, tag: 'player' }, 4, 2.2); }
  if (type === 'plug') { if (d.hole === dir.focus || d.foe === dir.focus) dir.punch = 1; if (d.hole.user.demo === false) dir.want({ type: 'follow', hole: d.hole, tag: 'duel' }, 5, 3.2); }
  if (type === 'breakaway') { sfx.play('whoosh', d.hole); if (d.hole === dir.focus || d.from === dir.focus) dir.punch = 0.8; }
  if (type === 'drain') { sfx.play('slurp', d.victim); if (d.victim.user.demo === false || d.hole === game.leader) dir.want({ type: 'follow', hole: d.victim, tag: 'duel' }, 5, 3); }
  if (type === 'revive' && d.hole.user.demo === false) dir.want({ type: 'follow', hole: d.hole, tag: 'player', close: true }, 7, 3);
  if (type === 'join' || type === 'again') { const demo = d.hole.user.demo !== false; dir.want({ type: 'follow', hole: d.hole, tag: 'fresh', close: true }, 7, demo ? 1 : 3); }
  if (type === 'eat') { hud.pop(d.hole, Math.round(d.pts)); if (d.hole === dir.focus && d.item.pts >= 90) dir.shake = d.hole.giant ? Math.max(dir.shake, 0.42) : Math.min(1, 0.4 + d.item.pts / 320); }
  if (type === 'kill') { if (d.hole === dir.focus || d.victim === dir.focus) { dir.shake = 0.8; dir.punch = 1; } if (d.victim.score > 60) dir.want({ type: 'follow', hole: d.hole, tag: 'player' }, 7, 2); }
}, { stage: new Stage(scene), sfx: sfx.play, hold: (h, key) => entry.holding(h, key), onAir: h => dir.focus === h && dir.k > 0.75, yaw: () => dir.pose.yaw, ready: Q.get('ready') !== '0', watch: h => dir.focus === h && dir.k >= 1 && dir.shot.until - dir.t > 1.5, busyCam: () => (dir.shot.pr || 0) >= 4 && dir.t < dir.shot.until });
hud.onGulp = (h, key) => { if (key === 'thumb') { h.sq.x = 1.12; h.sq.z = 0.9; fx.burst(h.x, 1, h.z, '#ff7ab0', 3, 0.8 + h.r * 0.1); sfx.play('pop', h, 5); return; } h.chomp = 1; h.sq.x = h.sq.z = 1.1 + Math.min(0.14, GIFTS[key].cost / 2500); fx.burst(h.x, 1, h.z, '#ffe27a', GIFTS[key].cost >= 99 ? 26 : 9, 1 + h.r * 0.13); sfx.play('take', h); };
hud.onTick = () => sfx.play('tick'); dir.onCut = s => hud.cut(s); hud.cut(dir.shot);
const host = c => c === 'start' ? game.lobby.start() : c === 'more' ? game.lobby.wait() : false; // 主播控制：开始 / 再等 15 秒
addEventListener('keydown', e => { if (e.repeat || /INPUT|SELECT|BUTTON|TEXTAREA/.test(e.target.tagName) || game.phase !== 'ready') return; if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); host('start'); } else if (e.key === '+' || e.key === '=') host('more'); });
const bots = Q.get('bots') === '0' ? null : new Bots(game, +(Q.get('bots') || 50));
document.addEventListener('error', e => { const i = e.target, u = i.tagName === 'IMG' && i.getAttribute('src'); if (!u || !/^https:/.test(u)) return; const a = noAvatar(u); for (const h of game.holes) if (h.user.avatar === u) h.user.avatar = a; i.src = a; }, true);
if (Q.get('ws')) connect(Q.get('ws'), e => { if (e.type === 'host') return host(e.cmd); e.user.demo = false; game.handle(e); });

// 后期：MSAA → 辉光 → 色调 → 移轴虚化与暗角
const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: low ? 2 : 4, stencilBuffer: true });
const composer = new EffectComposer(renderer, rt); composer.addPass(new RenderPass(scene, camera));
// 个别显卡会算出 NaN 像素，经泛光模糊会扩散成整屏黑：进模糊前先滤掉
const CLEAN = 'vec3 clean(vec3 c){ return vec3(c.r>=0.&&c.r<64.?c.r:0.,c.g>=0.&&c.g<64.?c.g:0.,c.b>=0.&&c.b<64.?c.b:0.); }\n';
if (!low) { const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.22, 0.5, 1.0), m = bloom.materialHighPassFilter; m.fragmentShader = CLEAN + m.fragmentShader.replace('vec4 texel = texture2D( tDiffuse, vUv );', 'vec4 texel = texture2D( tDiffuse, vUv ); texel = vec4( clean( texel.rgb ), 1.0 );'); composer.addPass(bloom); }
composer.addPass(new OutputPass());
const lens = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uPx: { value: new THREE.Vector2() }, uTilt: { value: 1 }, uHole: { value: new THREE.Vector4() }, uNight: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }',
  fragmentShader: `${CLEAN}varying vec2 v; uniform sampler2D tDiffuse; uniform vec2 uPx; uniform float uTilt; uniform vec4 uHole; uniform float uNight;
  void main(){ vec2 s=v; float dim=0.;
    if(uHole.w+uNight>0.){ vec2 asp=vec2(uPx.x/uPx.y,1.36), d=(v-uHole.xy)*asp; vec2 q=d/max(uHole.z,1e-3); float r=length(q), face=smoothstep(.1,.5,q.y)*(1.-smoothstep(.85,1.25,abs(q.x))), k=(1.-face)*uHole.w*smoothstep(1.02,1.35,r)*exp(-(r-1.)*1.5), a=k*.62; d=mat2(cos(a),-sin(a),sin(a),cos(a))*d*(1.-k*.16); s=uHole.xy+d/asp; dim=max(uHole.w,uNight*.9)*smoothstep(1.2,3.2,r); } // 引力透镜：洞边画面被拧弯，避开脸
    float y=v.y-.52, k=smoothstep(.20,.55,abs(y))*uTilt; vec3 c=vec3(0.); float n=0.;
    if(k>.01){ for(int i=0;i<20;i++){ float a=float(i)*2.39996, r=sqrt((float(i)+.5)/20.)*k*uPx.y*.0062; c+=clean(texture2D(tDiffuse,s+vec2(cos(a),sin(a))*r/uPx).rgb); n+=1.; } c/=n; } else c=clean(texture2D(tDiffuse,s).rgb);
    float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.1); c=mix(c,c*c*(3.-2.*c),.22);
    vec2 q=v-.5; c*=mix(vec3(1.),vec3(.86,.82,.95),smoothstep(.4,1.1,dot(q,q)*2.2)); c*=mix(vec3(1.),vec3(.56,.46,.88),dim*.6); gl_FragColor=vec4(c,1.); }` }); composer.addPass(lens);

let W = 0, H = 0, dpr = 1;
function resize() { W = stage.clientWidth; H = stage.clientHeight; dpr = Math.min(window.devicePixelRatio || 1, low ? 1 : 2, 1920 / Math.max(H, 1)); renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); composer.setPixelRatio(dpr); composer.setSize(W, H); lens.uniforms.uPx.value.set(W * dpr, H * dpr); camera.aspect = W / H; camera.updateProjectionMatrix(); }
new ResizeObserver(resize).observe(stage); resize();

const frustum = new THREE.Frustum(), pm = new THREE.Matrix4(), foc = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), lt = new THREE.Vector3();
function placeSun() {
  const p = dir.pose, s = Math.min(270, p.dist * 0.62), c = sun.shadow.camera, d = 220; // 阴影范围随镜头缩放，并对齐纹素防抖
  if (Math.abs(c.right - s) > s * 0.04) { c.left = c.bottom = -s; c.right = c.top = s; c.near = 1; c.far = 620; c.updateProjectionMatrix(); }
  const tx = 2 * c.right / sun.shadow.mapSize.x; right.crossVectors(up, SUN).normalize(); lt.crossVectors(SUN, right); foc.set(p.x, 0, p.z); const a = foc.dot(right), b = foc.dot(lt); foc.addScaledVector(right, Math.round(a / tx) * tx - a).addScaledVector(lt, Math.round(b / tx) * tx - b);
  sun.target.position.copy(foc); sun.position.copy(foc).addScaledVector(SUN, d + s * 0.4); sun.target.updateMatrixWorld();
}
function step(dt) { bots?.update(dt); game.view = dir.pose.dist; game.step(dt, dir.pose.yaw); city.update(dt, game.holes.concat(game.skills.extras())); fx.update(dt); dir.update(dt, game); entry.step(dt); }
function draw(dt) {
  placeSun(); pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(pm); city.sync(frustum);
  const h = dir.focus, hl = lens.uniforms.uHole.value; hl.w = lens.uniforms.uNight.value = 0; if (h && !h.dead) { foc.set(h.x, 0.5, h.z); const z = -lt.copy(foc).applyMatrix4(camera.matrixWorldInverse).z; foc.project(camera); U.uFocus.value.set((foc.x * 0.5 + 0.5) * W * dpr, (foc.y * 0.5 + 0.5) * H * dpr, (h.twins?.length ? h.r * 2.9 + 4 : h.r * 1.5 + 2.2) / (z * Math.tan(camera.fov * Math.PI / 360)) * H * dpr * 0.5, z - h.r * 0.6); lens.uniforms.uNight.value = h.party ? (h.party.night || 0) * Math.min(1, dir.k) : 0; if (h.lens || h.party) hl.set(foc.x * 0.5 + 0.5, foc.y * 0.5 + 0.5, Math.max(h.r, 3) * 1.08 / (z * Math.tan(camera.fov * Math.PI / 360)) * 0.5, h.lens * (dir.k < 1 ? dir.k : 1)); } else if (dir.shot.obj || dir.shot.type === 'spot') { const o = dir.shot.obj || dir.shot; foc.set(o.x, 4, o.z); const z = -lt.copy(foc).applyMatrix4(camera.matrixWorldInverse).z; foc.project(camera); U.uFocus.value.set((foc.x * 0.5 + 0.5) * W * dpr, (foc.y * 0.5 + 0.5) * H * dpr, (dir.shot.obj ? 11 : 19) / (z * Math.tan(camera.fov * Math.PI / 360)) * H * dpr * 0.5, z - 5); } else U.uFocus.value.z = 0;
  lens.uniforms.uTilt.value = dir.pose.dist > 300 ? 0.55 : 1; hud.update(dt, game, camera, W, H, dir); composer.render(dt); entry.draw(W, H, dpr);
}
{ // 预热礼物道具的模型与着色器，避免首次送礼卡顿
  const w = ['duck', 'tyre', 'pot', 'donut', 'mic', 'lid', 'lamp', 'cone', 'base', 'houseA', 'houseB', 'shopDonut', 'shopBurger', 'shopCafe', 'aptB', 'tree', 'pine', 'blossom', 'clock', 'burger', 'icecone', 'hen'].map(t => city.prop(t, 0, 0, { y: -400 })); draw(0); w.forEach(p => city.drop(p)); city.props = [];
}
const clock = new THREE.Clock(); let auto = Q.get('manual') !== '1';
// 显卡重置（画面丢失）：three 会自动恢复；4 秒还没恢复就重载页面，避免直播一直黑屏
let lost = 0; canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); clearTimeout(lost); lost = setTimeout(() => location.reload(), 4000); }); canvas.addEventListener('webglcontextrestored', () => clearTimeout(lost));
renderer.setAnimationLoop(() => { const dt = Math.min(0.05, clock.getDelta()); if (auto) { step(dt); draw(dt); } });
document.getElementById('load')?.remove();

// 舞台外的调试面板（不会进入 9:16 画面）
const $ = id => document.getElementById(id), form = $('sim'), me = () => { const u = makeUser(form.elements.who.value.trim() || '小测试'); u.demo = false; return u; };
const chat = (text, u = me()) => game.handle({ type: 'chat', user: u, text }); let guest = 1;
form.addEventListener('submit', e => { e.preventDefault(); chat(form.elements.say.value); });
for (const c of ['加入', '冲', '找我', '吃灯', '吃车', '吃泉', '嗨', '推翻']) { const b = document.createElement('button'); b.type = 'button'; b.textContent = c; b.onclick = () => chat(c); $('cmds').append(b); }
for (const k in GIFTS) { const b = document.createElement('button'), i = document.createElement('img'), s = document.createElement('span'); i.src = icon(k); i.alt = ''; s.textContent = GIFTS[k].zh; b.title = `${GIFTS[k].gift} · ${GIFTS[k].cost} 钻`; b.append(i, s); b.onclick = () => { const u = me(); if (!game.find(u.id)) chat('加入', u); game.handle({ type: 'gift', user: u, gift: k, count: +$('combo').value }); }; $('gifts').append(b); }
// 开关：关掉后模拟观众离场、停止自动送礼，对应的测试按钮收起；下次打开记得选择
const keep = (id, def) => { try { return (localStorage.getItem('ht.' + id) ?? (def ? '1' : '0')) === '1'; } catch { return def; } }, save = (id, v) => { try { localStorage.setItem('ht.' + id, v ? '1' : '0'); } catch { /* 无存储权限 */ } };
const flip = (id, box, fn) => { const el = $(id), go = () => { $(box).classList.toggle('off', !el.checked); fn(el.checked); }; el.checked = Q.get('manual') === '1' || keep(id, true); el.onchange = () => { save(id, el.checked); go(); }; go(); };
flip('chaton', 's-chat', on => { if (bots && bots.on !== on) bots.set(on); });
flip('gifton', 's-gift', on => { if (bots) bots.spend = on && $('spend').checked; });
$('spend').onchange = e => { if (bots) bots.spend = e.target.checked; };
if (bots) { $('crowd').value = String(bots.size); $('crowd').onchange = e => { bots.size = +e.target.value; }; }
// 主播控制只在准备阶段出现；延长用过一次就收起
const board = () => { const on = game.phase === 'ready', n = game.alive().length, more = game.lobby.more > 0; $('host').hidden = !on; if (!on) return; const s = Math.max(0, Math.ceil(game.time)); $('stat').textContent = n ? `${n} 人已就位，${s} 秒后开始` : '等人加入，加入后开始倒计时'; $('hgo').disabled = !n || s <= 3; $('hmore').hidden = !more; $('hmore').disabled = !n; $('host').classList.toggle('solo', !more); };
setInterval(board, 200); board(); $('fold').onclick = () => { const o = $('panel').classList.toggle('open'); $('fold').setAttribute('aria-expanded', o); $('fold').textContent = o ? '收起' : '测试面板'; };
$('hgo').onclick = () => { host('start'); board(); }; $('hmore').onclick = () => { host('more'); board(); };
$('snd').checked = sfx.on; $('snd').onchange = e => { sfx.on = e.target.checked; };
$('like').onclick = () => game.handle({ type: 'like', user: me(), count: 15 }); $('allike').onclick = () => { for (let i = 0; i < 4; i++) game.handle({ type: 'like', user: makeUser('热心路人' + i), count: 50 }); }; $('fol').onclick = () => { const u = me(); game.fans.followers.delete(u.id); game.handle({ type: 'follow', user: u }); };
document.getElementById('next').onclick = () => { dir.shot.until = 0; };
document.getElementById('wide').onclick = () => dir.cut({ type: 'wide' }, 9);
document.getElementById('safe').onchange = e => stage.classList.toggle('safe', e.target.checked);
if (Q.get('live') === '1') document.body.classList.add('live');
if (Q.get('manual') === '1') window.__g = { entry, composer, camera, game, city, dir, bots, makeUser, step, draw, renderer, scene };
