// 指令来源。游戏只认两种事件：chat（评论）与 gift（礼物），格式见 README
// 1) 正式直播：?ws=ws://127.0.0.1:8765 ，由开播端的弹幕中转程序推送上述 JSON
// 2) 演示：模拟观众（?bots=0 关闭）
const NAMES = ['Mia_07', '奶茶不加糖', 'jake.w', '小熊软糖', 'Luna🌙', '阿泽今天早睡', 'Sofia', 'tommy_eats', '草莓暴击', 'Kai', '周末不上班', 'nana.xo', 'BigBen', '一颗柠檬', 'Leo_the_2nd', '猫猫头', 'Ruby', '打工人小陈', 'oscar99', '芝士就是力量', 'Hana', '西瓜味的夏天', 'zoe.zip', '迷路的鲸鱼', 'Marco', '不吃香菜', 'ivy_lee', '晚风', 'Theo', '蛋黄酥'];
for (const a of ['快乐', '佛系', '隔壁', '在逃', '熬夜']) for (const b of ['土豆', '小王', '企鹅', '奶糖', '大叔', '柚子', '同学', '饭团', '小羊', '番茄', '可乐', '月亮', '仙人掌', '年糕', '海豹', '小李', '面包', '橘子']) NAMES.push(a + b);
const SKIN = ['#ffd9b3', '#f6c096', '#d99a6c', '#a86b45'], HAIR = ['#4a2f3a', '#8a4b2d', '#f0b03c', '#2b2f55', '#e0607a'], BG = ['#ffb3c8', '#a5dcff', '#c9f0a8', '#ffe08a', '#cdbbff', '#ffc49a'];
// 占位头像；真实观众用平台头像 URL
export function avatar(seed) {
  let h = 0; for (const c of seed) h = h * 31 + c.codePointAt(0) >>> 0; const s = SKIN[h % 4], r = HAIR[(h >>> 3) % 5], b = BG[(h >>> 6) % 6], v = (h >>> 9) % 3;
  const hair = ['<path d="M13 31Q11 11 32 11T51 31Q44 20 32 21T13 31" />', '<path d="M12 44Q8 10 32 10T52 44L47 44Q50 24 32 20 14 24 17 44Z"/>', '<circle cx="19" cy="17" r="8"/><circle cx="45" cy="17" r="8"/><path d="M14 30Q14 12 32 12T50 30Q42 21 32 21T14 30"/>'][v];
  return 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="${b}"/><path d="M12 64Q14 49 32 49T52 64" fill="${HAIR[(h >>> 5) % 5]}"/><circle cx="32" cy="34" r="17" fill="${s}"/><g fill="${r}">${hair}</g><circle cx="26" cy="35" r="2.6" fill="#33244a"/><circle cx="38" cy="35" r="2.6" fill="#33244a"/><path d="M27 42Q32 47 37 42" stroke="#33244a" stroke-width="2.4" fill="none" stroke-linecap="round"/><circle cx="21" cy="40" r="3" fill="#ff8f9e" opacity=".55"/><circle cx="43" cy="40" r="3" fill="#ff8f9e" opacity=".55"/></svg>`);
}
export const makeUser = name => ({ id: name, name, avatar: avatar(name) });

export class Bots {
  constructor(game, size) { this.g = game; this.size = size; this.t = 0; this.on = true; this.helpers = true; this.spend = false; this.gt = 6; this.plan = []; this.names = NAMES.slice().sort(() => Math.random() - 0.5); }
  come() { const u = this.names.find(x => !this.g.holes.some(h => h.user.id === x) && !this.g.crew.of(x)); if (!u) return; this.names.push(this.names.splice(this.names.indexOf(u), 1)[0]); this.g.handle({ type: 'chat', user: makeUser(u), text: '加入' }); }
  // 准备阶段：陆续进场，顺手点赞和冲撞
  warm(dt) { this.plan = []; if ((this.t -= dt) < 0) { this.t = (0.4 + Math.random() * 0.8) * Math.min(1, 14 / this.size); if (this.g.alive().length < this.size) this.come(); } if (this.helpers && (this.lt = (this.lt ?? 2) - dt) < 0) { this.lt = 0.4 + Math.random() * 0.6; const l = this.g.alive(), h = l[Math.random() * l.length | 0]; if (h && h.user.demo !== false) this.g.handle(Math.random() < 0.5 ? { type: 'chat', user: h.user, text: '冲' } : { type: 'like', user: h.user, count: 2 + Math.random() * 9 | 0 }); } }
  // 关闭模拟弹幕：模拟观众全部离场，已安排的评论作废
  set(on) { this.on = on; if (!on) { this.plan = []; this.g.leave(u => u.demo !== false); } }
  update(dt) { // 人少补得快，满员后偶尔来一个
    if (!this.on) return;
    if (this.g.phase === 'rest') { this.plan = []; return; } if (this.g.phase === 'ready') return this.warm(dt); const S = this.g.skills, say = (n, text) => this.g.handle({ type: 'chat', user: makeUser(n), text }), any = () => this.names[Math.random() * this.names.length | 0];
    if (this.helpers) { // 模拟观众帮忙、蹦迪、推翻、点赞、关注
      if ((this.lt = (this.lt ?? 2) - dt) < 0) { this.lt = 0.5 + Math.random(); const l = this.g.alive(), h = l[Math.random() * Math.min(5, l.length) | 0]; if (h) this.g.handle({ type: 'like', user: h.user, count: 1 + Math.random() * 6 | 0 }); }
      if ((this.ft = (this.ft ?? 12) - dt) < 0) { this.ft = 22 + Math.random() * 25; const l = this.g.alive().filter(h => h.user.demo !== false), h = l[Math.random() * l.length | 0]; if (h) this.g.handle({ type: 'follow', user: h.user }); }
      if ((this.rt = (this.rt ?? 5) - dt) < 0) { this.rt = 2 + Math.random() * 4; const l = this.g.alive().filter(h => h.user.demo !== false), h = l[Math.random() * l.length | 0]; if (h) say(h.user.name, '冲'); }
      for (const a of S.parties()) if (!a.bot) { a.bot = true; for (let i = 0; i < 26; i++) this.plan.push({ t: 1.5 + Math.random() * 17, f: () => say(any(), '嗨') }); }
      for (const h of S.kings()) { const b = S.king(h); if (!b.bot) { b.bot = true; const n = Math.floor(Math.random() * (b.need * 1.7)); for (let i = 0; i < n; i++) this.plan.push({ t: 4 + Math.random() * 22, f: () => say(this.names[i], '推翻') }); } }
    }
    for (const p of this.plan) { p.t -= dt; if (p.t <= 0) p.f(); } this.plan = this.plan.filter(p => p.t > 0);
    if (this.spend && (this.gt -= dt) < 0) { this.gt = 5 + Math.random() * 6; const l = this.g.alive().filter(h => h.user.demo !== false), k = ['tongue', 'tongue', 'tongue', 'dash', 'dash', 'twin', 'twin', 'gulp', 'boom', 'party', 'super']; if (l.length) this.g.handle({ type: 'gift', user: l[Math.random() * l.length | 0].user, gift: k[Math.random() * k.length | 0], count: 1 }); }
    this.t -= dt; if (this.t > 0) return; const n = this.g.alive().length; this.t = n < this.size * 0.6 ? Math.min(0.35, 9 / this.size) : 2.5 + Math.random() * 3; if (n >= this.size) return;
    this.come();
  }
}
// 头像地址打不开时改用卡通头像，同一地址不再重复请求
const broken = new Map();
export const noAvatar = url => { if (!broken.has(url)) { if (broken.size > 2000) broken.clear(); broken.set(url, avatar(url)); } return broken.get(url); };
export function connect(url, onEvent) {
  let wait = 1000; const open = () => { let ws; try { ws = new WebSocket(url); } catch (e) { console.error('ws 地址无效', url, e); return; }
    ws.onopen = () => { wait = 1000; }; ws.onmessage = m => { let e; try { e = JSON.parse(m.data); } catch { return; } if (e?.type === 'host') return onEvent({ type: 'host', cmd: e.cmd }); const id = e?.user?.id ?? e?.user?.name; if (!['chat', 'gift', 'like', 'follow'].includes(e?.type) || id == null) return; const name = String(e.user.name || id).trim().slice(0, 24); onEvent({ type: e.type, id: e.id, gift: e.gift, count: e.count, text: String(e.text ?? ''), user: { id: String(id), name, avatar: /^https:/.test(e.user.avatar) ? broken.get(e.user.avatar) || e.user.avatar : avatar(name) } }); };
    ws.onclose = () => { setTimeout(open, wait); wait = Math.min(15000, wait * 2); }; }; open();
}
