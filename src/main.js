import * as THREE from 'three';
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
import { Bots, connect, makeUser } from './live.js';
import { U } from './toon.js';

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
const game = new Game(scene, city, fx, (type, d) => {
  if (type !== 'eat' || d.hole === dir.focus) hud.on(type, d);
  if (type === 'join' || type === 'again') { const demo = d.hole.user.demo !== false; dir.want({ type: 'follow', hole: d.hole, tag: 'fresh', close: true }, 7, demo ? 1 : 3); }
  if (type === 'eat') { hud.pop(d.hole, d.item.pts); if (d.hole === dir.focus && d.item.pts >= 90) dir.shake = Math.min(1, 0.4 + d.item.pts / 320); }
  if (type === 'kill') { if (d.hole === dir.focus || d.victim === dir.focus) dir.shake = 0.8; if (d.victim.score > 60) dir.want({ type: 'follow', hole: d.hole, tag: 'player' }, 7, 2); }
});
dir.onCut = s => hud.cut(s); hud.cut(dir.shot);
const bots = Q.get('bots') === '0' ? null : new Bots(game, +(Q.get('bots') || 18));
if (Q.get('ws')) connect(Q.get('ws'), e => { e.user.demo = false; game.handle(e); });

// 后期：MSAA → 辉光 → 色调 → 移轴虚化与暗角
const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: low ? 2 : 4, stencilBuffer: true });
const composer = new EffectComposer(renderer, rt); composer.addPass(new RenderPass(scene, camera));
if (!low) composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.22, 0.5, 1.0)); composer.addPass(new OutputPass());
const lens = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uPx: { value: new THREE.Vector2() }, uTilt: { value: 1 } }, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }',
  fragmentShader: `varying vec2 v; uniform sampler2D tDiffuse; uniform vec2 uPx; uniform float uTilt;
  void main(){ float y=v.y-.52, k=smoothstep(.20,.55,abs(y))*uTilt; vec3 c=vec3(0.); float n=0.;
    if(k>.01){ for(int i=0;i<20;i++){ float a=float(i)*2.39996, r=sqrt((float(i)+.5)/20.)*k*uPx.y*.0062; c+=texture2D(tDiffuse,v+vec2(cos(a),sin(a))*r/uPx).rgb; n+=1.; } c/=n; } else c=texture2D(tDiffuse,v).rgb;
    float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.1); c=mix(c,c*c*(3.-2.*c),.22);
    vec2 q=v-.5; c*=mix(vec3(1.),vec3(.86,.82,.95),smoothstep(.4,1.1,dot(q,q)*2.2)); gl_FragColor=vec4(c,1.); }` }); composer.addPass(lens);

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
function step(dt) { bots?.update(dt); game.step(dt, dir.pose.yaw); city.update(dt, game.holes); fx.update(dt); dir.update(dt, game); }
function draw(dt) {
  placeSun(); pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(pm); city.sync(frustum);
  const h = dir.focus; if (h && !h.dead) { foc.set(h.x, 0.5, h.z); const z = -lt.copy(foc).applyMatrix4(camera.matrixWorldInverse).z; foc.project(camera); U.uFocus.value.set((foc.x * 0.5 + 0.5) * W * dpr, (foc.y * 0.5 + 0.5) * H * dpr, (h.r * 1.5 + 2.2) / (z * Math.tan(camera.fov * Math.PI / 360)) * H * dpr * 0.5, z - h.r * 0.6); } else U.uFocus.value.z = 0;
  lens.uniforms.uTilt.value = dir.pose.dist > 250 ? 0.55 : 1; hud.update(dt, game, camera, W, H, dir); composer.render(dt);
}
const clock = new THREE.Clock(); let auto = Q.get('manual') !== '1';
renderer.setAnimationLoop(() => { const dt = Math.min(0.05, clock.getDelta()); if (auto) { step(dt); draw(dt); } });
document.getElementById('load')?.remove();

// 舞台外的调试面板（不会进入 9:16 画面）
const form = document.getElementById('sim'); let k = 1;
form.addEventListener('submit', e => { e.preventDefault(); const n = form.elements.who.value.trim() || '观众' + k++, u = makeUser(n); u.demo = false; game.handle({ type: 'chat', user: u, text: form.elements.say.value }); });
document.getElementById('next').onclick = () => { dir.shot.until = 0; };
document.getElementById('wide').onclick = () => dir.cut({ type: 'wide' }, 9);
document.getElementById('safe').onchange = e => stage.classList.toggle('safe', e.target.checked);
if (Q.get('live') === '1') document.body.classList.add('live');
if (Q.get('manual') === '1') window.__g = { game, city, dir, step, draw, renderer, scene };
