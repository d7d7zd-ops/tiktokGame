// HUD：榜单、计时、跟拍名牌、战报、结算。用户文本一律 textContent
import * as THREE from 'three';
import { GIFTS } from './gifts.js';
import { icon } from './icons.js';
const T = {
  zh: { title: '黑洞吞城', join: '加入', say: '评论发送', get: '领取你的黑洞', board: '本局吞噬榜', joined: '加入了', ate: '一口吞掉', lead: '登上榜首', leader: '榜首', player: '镜头跟随', fresh: '新加入', wide: '全城俯瞰', wideSub: n => `${n} 个黑洞正在进食`, revive: '再发「加入」复活', end: '本局结束', next: s => `${s} 秒后城市重建`, go: '新的一局，开吃！', full: '这局满员了，稍后再来', wait: '等下一局开始再加入', eat: { towerA: '摩天楼', towerB: '玻璃塔', towerC: '双子楼', ferris: '摩天轮', clock: '大钟楼', aptA: '公寓楼', aptB: '公寓楼' }, atee: '吃掉了', assistKing: (n, k) => `助攻最多：${n}，${k} 次`,
    item: { lamp: '路灯', signal: '红绿灯', sedan: '小车', taxi: '出租车', van: '货车', icevan: '冰淇淋车', bus: '公交车', fountain: '喷泉', houseA: '小屋', houseB: '塔楼小屋', shopBurger: '汉堡店', shopDonut: '甜甜圈店', shopCafe: '咖啡店', clock: '大钟楼', aptA: '公寓楼', aptB: '公寓楼', towerA: '摩天楼', towerB: '玻璃塔', towerC: '双子楼', donut: '巨型甜甜圈' }, cat: { lamp: '路灯', car: '车', fountain: '喷泉', any: '能吃的物件' },
    tell: { needJoin: () => '先评论「加入」领黑洞', cool: s => `${s} 秒后才能再用`, lock: (n, L) => `盯上了${L.item[n]}`, tooBig: (c, L) => `${L.cat[c]}还太大，先记住了`, noTarget: (c, L) => `附近没有${L.cat[c]}`, selfUsed: () => '自己这一口用过了，等朋友帮', noCh: n => `${n} 号挑战不在了`, noSelf: () => '不能帮自己，发「爆吸」', dup: n => `已经帮过 ${n} 号了`, giftNext: (k, L) => `${L.g(k)}留到下一局用`, giftJoin: (k, L) => `评论「加入」就能用${L.g(k)}`, noVote: () => '现在没有投票', noKing: () => '现在没有超级黑洞', selfKing: () => '不能推翻自己', coupDup: () => '你已经出过力了' },
    g: k => GIFTS[k].zh, b: k => GIFTS[k].buff, sec: s => `${s}秒`, report: (d, n) => `长大 ${d} 米 · 吃掉 ${n} 件`, king: '变身超级黑洞', coup: (n, k) => [`评论「推翻」`, `打回原形 ${n}/${k}`], coupWait: s => `，${s} 秒后变回去`, coupMsg: '推翻超级黑洞', down: n => `被 ${n} 人打回原形，出力的有吃的`, gname: k => GIFTS[k].gift, sent: (k, n) => `送出${GIFTS[k].gift}${n > 1 ? ' ×' + n : ''}`, cheer: '谢谢支持', helpMe: (n, k) => [`帮${n}`, `差${k}口`], suckMe: '自己发「爆吸」', win: (no, it, k) => k ? `${no}号吞下${it} · ${k}人帮忙` : `${no}号吞下${it}`, fail: '差一口，下次再来', prop: '表演道具 · 不加分', left: '走左', right: '走右', votes: n => `${n} 票`, twin: '分身', twinBack: n => n ? `分身带回 ${n} 件` : '分身空手回来了', boomEnd: n => n ? `${n} 件东西为爱跳洞` : '附近没有能吃的，表演一下', slam: n => n ? `砸坑吃掉 ${n} 件` : '砸了个寂寞', lasts: s => `礼物需在结束前 ${s} 秒送出`,
    tips: [['评论「吃车」', '去追最近的车'], ['落后别怕', '吃东西得分最多 1.5 倍'], ['评论「爆吸」', '猛吸一口，12 秒一次'], ['评论「找我」', '看看自己在哪'], ['评论「吃灯」', '去吃最近的路灯'], ...Object.values(GIFTS).map(g => [g.gift, g.zh])], tipDur: s => `，约 ${s} 秒`, tipEnd: '本局快结束了，现在送的礼物留到下一局' },
  en: { title: 'HOLE TOWN', join: 'JOIN', say: 'Comment', get: 'to get your hole', board: 'Top eaters', joined: 'joined', ate: 'swallowed', lead: 'takes the lead', leader: 'Leader', player: 'Following', fresh: 'New player', wide: 'City view', wideSub: n => `${n} holes are feeding`, revive: 'comment JOIN to return', end: 'Round over', next: s => `City rebuilds in ${s}s`, go: 'New round. Eat up!', full: 'Round is full, try again soon', wait: 'Join when the next round starts', eat: { towerA: 'a skyscraper', towerB: 'the glass tower', towerC: 'twin towers', ferris: 'the Ferris wheel', clock: 'the clock tower', aptA: 'an apartment', aptB: 'an apartment' }, atee: 'ate', assistKing: (n, k) => `Best helper: ${n}, ${k}`,
    item: { lamp: 'a lamp', signal: 'a traffic light', sedan: 'a car', taxi: 'a taxi', van: 'a van', icevan: 'an ice cream van', bus: 'a bus', fountain: 'a fountain', houseA: 'a house', houseB: 'a house', shopBurger: 'a burger shop', shopDonut: 'a donut shop', shopCafe: 'a cafe', clock: 'the clock tower', aptA: 'an apartment', aptB: 'an apartment', towerA: 'a skyscraper', towerB: 'the glass tower', towerC: 'twin towers', donut: 'a giant donut' }, cat: { lamp: 'lamps', car: 'cars', fountain: 'fountains', any: 'food' },
    tell: { needJoin: () => 'comment JOIN first', cool: s => `ready in ${s}s`, lock: (n, L) => `is after ${L.item[n]}`, tooBig: () => 'too big for now, noted', noTarget: (c, L) => `no ${L.cat[c]} nearby`, selfUsed: () => 'used your own pull, wait for a friend', noCh: n => `challenge ${n} is over`, noSelf: () => 'comment SUCK for yourself', dup: n => `already helped ${n}`, giftNext: (k, L) => `${L.g(k)} saved for next round`, giftJoin: (k, L) => `comment JOIN to use ${L.g(k)}`, noVote: () => 'no vote right now', noKing: () => 'no super hole now', selfKing: () => 'that is you', coupDup: () => 'already pushed' },
    g: k => GIFTS[k].en, b: k => GIFTS[k].buffEn, sec: s => `${s}s`, report: (d, n) => `+${d}m · ate ${n}`, king: 'SUPER HOLE!', coup: (n, k) => ['OVERTHROW', `the super hole ${n}/${k}`], coupWait: s => `, shrinks in ${s}s`, coupMsg: 'fights the super hole', down: n => `Shrunk by ${n}. Snacks for helpers`, gname: k => GIFTS[k].gen, sent: (k, n) => `sent ${GIFTS[k].gen}${n > 1 ? ' ×' + n : ''}`, cheer: 'thank you', helpMe: (n, k) => [`HELP ${n}`, `${k} more`], suckMe: 'or comment SUCK', win: (no, it, k) => k ? `#${no} ate ${it} · ${k} helped` : `#${no} ate ${it}`, fail: 'So close! Next time', prop: 'Show prop · no points', left: 'LEFT', right: 'RIGHT', votes: n => `${n}`, twin: 'twin', twinBack: n => `twin brought ${n}`, boomEnd: n => n ? `${n} fell for you` : 'nothing nearby, just a show', slam: n => n ? `Crash! Ate ${n}` : 'Crash landing', lasts: s => `Send ${s}s before the end`,
    tips: [['EAT CAR', 'chase the nearest car'], ['Behind?', 'you earn up to 1.5x'], ['SUCK', 'one big pull every 12s'], ['FIND ME', 'spot your hole'], ['EAT LAMP', 'go for a lamp'], ...Object.values(GIFTS).map(g => [g.gen, g.en])], tipDur: s => `, about ${s}s`, tipEnd: 'Round ending. Gifts now carry to the next round' },
};
const $ = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const _v = new THREE.Vector3();
const metres = h => (Math.min(h.r, h.tr) * 2).toFixed(1) + 'm';
export class Hud {
  constructor(root, lang) {
    this.L = T[lang] || T.zh; const L = this.L; this.root = root; root.classList.toggle('en', lang === 'en');
    this.tags = $('div', 'tags'); this.pops = $('div', 'tags');
    const top = $('div', 'top'); this.logo = $('div', 'logo', L.title); this.clock = $('div', 'clock', '4:00'); top.append(this.logo, this.clock);
    this.board = $('div', 'board'); this.board.append($('h2', '', L.board)); this.rows = [0, 1, 2, 3, 4].map(i => { const r = $('div', 'row'), n = $('b', '', i + 1), a = $('img'), s = $('span'), m = $('i'); a.alt = ''; r.append(n, a, s, m); this.board.append(r); return { r, a, s, m }; });
    this.feed = $('div', 'feed');
    this.follow = $('div', 'follow'); this.fa = $('img'); this.fa.alt = ''; const ft = $('div'); this.fs = $('small'); this.fn = $('strong'); ft.append(this.fs, this.fn); this.fm = $('em'); this.follow.append(this.fa, ft, this.fm);
    this.cta = $('div', 'cta'); this.cta.append($('span', '', L.say), $('b', '', L.join), $('span', '', L.get)); this.tip = $('div', 'tip'); this.ti = $('img'); this.ti.alt = ''; this.tb = $('b'); this.tx = $('span'); this.tip.append(this.ti, this.tb, this.tx); this.tt = 0; this.tn = 0; this.spots = $('div', 'tags'); this.chs = new Map(); this.finds = [];
    this.end = $('div', 'end'); this.end.hidden = true;
    this.frame = $('div', 'frame'); root.append(this.frame, this.tags, this.spots, this.pops, top, this.board, this.feed, this.follow, this.cta, this.tip, this.end); this.map = new Map(); this.bt = 0; this.pl = [];
  }
  msg(user, color, txt, hot, who2) { const e = $('div', 'msg' + (hot ? ' hot' : '')); e.style.setProperty('--c', color); const a = $('img'); a.alt = ''; a.src = user?.avatar || ''; if (user) { e.append(a, $('b', '', user.name)); } e.append($('span', '', txt)); if (who2) e.append($('b', '', who2)); this.feed.prepend(e); while (this.feed.children.length > 3) this.feed.lastChild.remove(); setTimeout(() => e.classList.add('out'), 4600); setTimeout(() => e.remove(), 5000); }
  on(type, d) {
    const L = this.L;
    if (type === 'join') this.msg(d.hole.user, d.hole.color, L.joined);
    else if (type === 'kill') this.msg(d.hole.user, d.hole.color, L.ate, 1, d.victim.user.name);
    else if (type === 'leader') this.msg(d.hole.user, '#ffb300', L.lead, 1);
    else if (type === 'eat' && L.eat[d.item.type] && !d.hole.giant) this.msg(d.hole.user, d.hole.color, L.atee + ' ' + L.eat[d.item.type]);
    else if (type === 'say') { const f = L.tell[d.key]; this.msg(d.user, '#8b86b5', f(d.args[0], L)); }
    else if (type === 'gift') { this.msg(d.hole.user, d.hole.color, L.sent(d.key, d.n), 1); if (GIFTS[d.key].cost >= 99 && d.key !== 'super') this.splash(d.hole, d.key, L.sent(d.key, d.n), GIFTS[d.key].cost); }
    else if (type === 'coupHit') this.msg(d.user, d.color || '#8b86b5', L.coupMsg, 1);
    else if (type === 'dethrone') { this.toasts?.forEach(o => { if (o.h === d.hole) o.t = 0; }); this.toast(d.hole, L.down(d.n), null, 3.4); }
    else if (type === 'super') this.splash(d.hole, 'super', L.king, 520);
    else if (type === 'report') { if (d.d >= 0.1) this.toast(d.hole, L.report(d.d.toFixed(1), d.n), null, 3.4); }
    else if (type === 'unmapped') this.msg(d.user, '#8b86b5', L.cheer);
    else if (type === 'assist') this.msg(d.user, d.color === '#ffffff' ? '#8b86b5' : d.color, L.helpMe(d.ch.no, 0)[0], 1);
    else if (type === 'chWin') { const c = d.ch; this.toast(c.h, c.it.prop ? `${L.win(c.no, L.item[c.it.type], c.names.length)}\n${L.prop}` : L.win(c.no, L.item[c.it.type] || '', c.names.length), c.names); }
    else if (type === 'chFail') this.toast(d.ch.h, L.fail);
    else if (type === 'twinBack') this.toast(d.hole, L.twinBack(d.n)); else if (type === 'boomEnd') this.toast(d.hole, L.boomEnd(d.n));
    else if (type === 'slam') this.toast(d.hole, L.slam(d.n));
    else if (type === 'tourGo') this.toast(d.hole, (d.side ? L.right : L.left) + ` ${d.c[0]} : ${d.c[1]}`);
    else if (type === 'find') this.finds.push({ h: d.hole, t: 2.6 });
    else if (type === 'full' || type === 'wait') this.msg(d.user, '#8b86b5', L[type]);
    else if (type === 'start') { this.end.hidden = true; this.root.classList.remove('ended'); this.msg(null, '#ff4f7b', L.go, 1); }
    else if (type === 'end') { this.end.replaceChildren($('h1', '', L.end)); const p = $('div', 'podium'); [1, 0, 2].forEach(i => { const h = d.top[i]; if (!h) return; const c = $('div', 'p' + i); c.style.setProperty('--c', h.color); const im = $('img'); im.alt = ''; im.src = h.user.avatar; c.append(im, $('strong', '', h.user.name), $('div', 'step', i + 1), $('i', '', metres(h))); p.append(c); }); this.nx = $('p'); this.end.append(p); if (d.helper) this.end.append($('p', 'king', L.assistKing(d.helper.user.name, d.helper.assists))); this.end.append(this.nx); this.end.hidden = false; this.root.classList.add('ended'); }
  }
  // 高价礼物登场横幅，价格越高越大
  splash(h, key, txt, cost) { this.sp?.remove(); const e = this.sp = $('div', 'splash'), i = $('img'), a = $('div'); i.alt = ''; i.src = icon(key); e.style.setProperty('--c', h.color); e.style.setProperty('--k', cost >= 520 ? 1.3 : cost >= 299 ? 1.15 : 1); a.append($('strong', '', h.user.name), $('span', '', txt)); e.append(i, a); this.root.append(e); setTimeout(() => e.remove(), 2300); }
  toast(h, txt, helpers, life = 2.4) { for (const o of this.toasts || []) if (o.h === h) o.t = 0; const e = $('div', 'toast', txt); e.style.setProperty('--c', h.color); if (helpers?.length) { const w = $('div', 'faces'); helpers.slice(0, 4).forEach(u => { const i = $('img'); i.alt = ''; i.src = u.avatar; w.append(i); }); e.append(w); } this.spots.append(e); (this.toasts ||= []).push({ e, h, t: life }); }
  // 世界坐标 → 屏幕；返回 null 表示不可见
  at(x, y, z) { _v.set(x, y, z).project(this.cam); const px = (_v.x * 0.5 + 0.5) * this.w, py = (-_v.y * 0.5 + 0.5) * this.h; return _v.z < 1 ? [px, py] : null; }
  put(e, p, show = true) { const v = p && show && p[0] > 0 && p[0] < this.w && p[1] > this.h * 0.08 && p[1] < this.h * 0.95; e.style.display = v ? '' : 'none'; if (v) { const hw = e.offsetWidth / 2 + 6; e.style.transform = `translate(${Math.max(hw, Math.min(this.w - hw, p[0])).toFixed(1)}px,${p[1].toFixed(1)}px) translate(-50%,-50%)`; } return v; }
  spot(id, make) { let o = this.chs.get(id); if (!o) { o = make(); this.spots.append(o.e); this.chs.set(id, o); } o.live = true; return o; }
  skills(dt, game, cam, w, hgt, dir) {
    const L = this.L, S = game.skills; this.cam = cam; this.w = w; this.h = hgt; for (const o of this.chs.values()) o.live = false;
    // 挑战：结束最早且可见的给完整提示，其余贴小号标
    let full = false; for (const c of [...S.open].sort((a, b) => a.left - b.left)) {
      if (c.phase !== 'in' && c.phase !== 'wait') continue; const o = this.spot('c' + c.no, () => { const e = $('div', 'ch'), b = $('b'), s = $('span'), i = $('i'), bar = $('u'), m = $('small'); e.append(b, s, i, m, bar); return { e, b, s, i, m, bar }; });
      const p = this.at(c.h.x, 0.5, c.h.z), edge = this.at(c.h.x + Math.cos(dir.pose.yaw) * c.h.r * 1.2, 0.5, c.h.z - Math.sin(dir.pose.yaw) * c.h.r * 1.2), side = p && p[0] > w * 0.55 ? -1 : 1; const on = p && p[0] > 0 && p[0] < w && p[1] > hgt * 0.1 && p[1] < hgt * 0.72, big = on && !full && dir.pose.dist < 295 && !(dir.focus?.giant && c.h !== dir.focus); if (big) full = true; o.e.classList.toggle('small', !big); o.e.style.setProperty('--c', c.h.color);
      const need = Math.max(1, c.need - c.got), [a, k] = L.helpMe(c.no, need); o.b.textContent = big ? a : c.no; o.s.textContent = k; o.i.textContent = Math.max(0, Math.ceil(c.left)) + 's'; o.m.textContent = c.it.prop ? L.prop : c.self ? '' : L.suckMe; o.bar.style.width = Math.max(0, c.left / S.win * 100) + '%';
      const off = edge && p ? Math.abs(edge[0] - p[0]) + o.e.offsetWidth * 0.42 : 0; this.put(o.e, on ? [p[0] + (big ? side * off : 0), p[1] + (big ? -hgt * 0.005 : 0)] : null);
      if (c.helper && S.t < c.helper.until && c.beam) { const q = this.spot('h' + c.no, () => { const e = $('div', 'face'), i = $('img'); i.alt = ''; e.append(i); return { e, i }; }); if (q.i.src !== c.helper.user.avatar) q.i.src = c.helper.user.avatar; const b = this.at(...c.beam); this.put(q.e, b && [Math.max(24, Math.min(w - 24, b[0])), b[1]]); }
    }
    for (const h of game.holes) {
      if (h.dead) continue; const a = h.sk?.on.main; if (a?.votes && a.side == null && dir.pose.dist < 295) { const c = a.count(); a.ends.forEach((e, i) => { const o = this.spot('v' + h.id + i, () => { const e = $('div', 'vote v' + i); const b = $('b', '', i ? L.right : L.left), s = $('span'); e.append(b, s); return { e, s }; }); o.s.textContent = L.votes(c[i]); const p = this.at(a.hub[0] + (e[0] - a.hub[0]) * 0.45, 3, a.hub[1] + (e[1] - a.hub[1]) * 0.45); this.put(o.e, p && [Math.max(w * 0.16, Math.min(w * 0.84, p[0])), Math.max(hgt * 0.44, Math.min(hgt * 0.56, p[1]))]); }); }
      for (const t of game.skills.extras()) if (t.owner === h) { const o = this.spot('t' + t.id, () => { const e = $('div', 'tag twin'), i = $('img'); i.alt = ''; i.src = h.user.avatar; e.style.setProperty('--c', h.color); e.append(i, $('span', '', L.twin)); return { e }; }); this.put(o.e, this.at(t.x - Math.sin(dir.pose.yaw) * t.r * 1.3, t.r + 1.2 + t.y, t.z - Math.cos(dir.pose.yaw) * t.r * 1.3), dir.pose.dist < 295); }
    }
    for (const p of game.city.props || []) if (p.label === 'prop' && dir.pose.dist < 295 && p.type !== 'donut') { p.uid ||= 'p' + Math.random(); const o = this.spot(p.uid, () => ({ e: $('div', 'note', L.prop) })); this.put(o.e, this.at(p.x, p.h + 1.6, p.z)); }
    for (const t of this.toasts || []) { t.t -= dt; const q = dir.pose.yaw, p = this.at(t.h.x + Math.sin(q) * t.h.r, 0.3, t.h.z + Math.cos(q) * t.h.r); this.put(t.e, p && [p[0], Math.min(p[1] + hgt * 0.012, hgt * (this.docked ? 0.535 : 0.575))], t.t > 0 && dir.pose.dist < 295); if (t.t <= 0) t.e.remove(); } this.toasts = (this.toasts || []).filter(t => t.t > 0);
    for (const f of this.finds) { f.t -= dt; const o = this.spot('f' + f.h.id, () => { const e = $('div', 'find'), i = $('img'), a = $('i'); i.alt = ''; i.src = f.h.user.avatar; e.style.setProperty('--c', f.h.color); e.append(a, i); return { e, a }; }); let p = this.at(f.h.x, 1, f.h.z); const cx = w / 2, cy = hgt * 0.45; if (!p) p = [cx, hgt]; const x = p[0] - cx, y = p[1] - cy, k = Math.min(1, w * 0.4 / Math.max(1, Math.abs(x)), hgt * 0.13 / Math.max(1, Math.abs(y))); o.e.classList.toggle('near', k >= 1); o.a.style.transform = `rotate(${Math.atan2(y, x)}rad)`; this.put(o.e, [cx + x * k, cy + y * k], f.t > 0 && !f.h.dead); } this.finds = this.finds.filter(f => f.t > 0);
    for (const [k, o] of this.chs) if (!o.live) { o.e.remove(); this.chs.delete(k); }
    // 规则轮播：参与前就写清时长与局末处理；有挑战提示时让位
    const kh = !full && S.kings().sort((a, b) => (b === dir.focus) - (a === dir.focus))[0]; if (kh) { const b = S.king(kh), [x, y] = L.coup(Math.min(b.foes.size, b.need), b.need), wait = b.foes.size >= b.need ? L.coupWait(Math.max(1, Math.ceil(S.keep() - b.age))) : ''; this.ti.style.display = 'none'; this.tb.textContent = x; this.tx.textContent = y + wait; this.tip.style.setProperty('--u', Math.min(1, b.foes.size / b.need)); this.tt = 0; }
    this.tip.classList.toggle('coup', !!kh); this.tip.style.visibility = full ? 'hidden' : ''; if (kh) return; this.tt -= dt; if (this.tt <= 0) { this.tt = 4; if (game.phase === 'play' && game.time < 12) { this.ti.style.display = 'none'; this.tb.textContent = ''; this.tx.textContent = L.tipEnd; } else { let i = this.tn++ % L.tips.length; const g = Object.keys(GIFTS)[i - 5]; const [a, b] = L.tips[i]; this.ti.style.display = g ? '' : 'none'; if (g) this.ti.src = icon(g); this.tb.textContent = a; this.tx.textContent = b + (g ? L.tipDur(Math.round(S.dur(g) * 10) / 10) : ''); } }
  }
  // 超级黑洞吃得太快，得分合并着飘
  pop(h, n) { if (!h.giant) return this.pl.push({ h, n }); this.gs = (this.gs || 0) + n; this.gh = h; }
  cut(shot) {
    const L = this.L, f = this.follow; f.classList.remove('in'); void f.offsetWidth; f.classList.add('in'); this.cur = shot; const h = shot.hole; f.classList.toggle('wide', !h);
    if (h) { this.fa.src = h.user.avatar; this.fn.textContent = h.user.name; this.fs.textContent = L[shot.tag] || L.player; f.style.setProperty('--c', h.color); } else { this.fn.textContent = L.wide; f.style.setProperty('--c', '#4a5bd0'); this.fm.textContent = ''; }
  }
  update(dt, game, cam, w, hgt, dir) {
    const s = Math.max(0, Math.ceil(game.time)); const play = game.phase === 'play'; const ck = play ? `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}` : '0:00'; if (this.clock.textContent !== ck) { this.clock.textContent = ck; this.clock.classList.toggle('last', play && s <= 15); } if (!play && this.nx) this.nx.textContent = this.L.next(s);
    const seen = new Set(), F = dir.focus;
    for (const h of game.holes) {
      if (h.dead) continue; seen.add(h.id); let t = this.map.get(h.id); if (!t) { const e = $('div', 'tag'), a = $('img'), n = $('span', '', h.user.name), g = $('em'), gi = $('img'), gn = $('span'); a.alt = gi.alt = ''; a.src = h.user.avatar; g.append(gi, gn); e.style.setProperty('--c', h.color); e.append(a, n, g); this.tags.append(e); t = { e, g, gi, gn }; this.map.set(h.id, t); }
      const sk = game.skills.showing(h); t.g.style.display = sk ? '' : 'none'; if (sk) { const left = sk.left ? Math.ceil(sk.left) : 0, k = sk.key + sk.n + '|' + left; if (t.k !== k) { t.k = k; t.gi.src = icon(sk.key); t.gn.textContent = left ? `${this.L.b(sk.key)} ${this.L.sec(left)}` : this.L.g(sk.key) + (sk.n > 1 ? ' ×' + sk.n : ''); } t.g.style.setProperty('--u', left ? sk.u : 0); }
      if (h === F) { const m = sk?.left ? sk.key : ''; if (this.fr !== m) { this.fr = m; this.root.dataset.power = m; } }
      const y = dir.pose.yaw; _v.set(h.x - Math.sin(y) * h.r * 1.2, h.r * (h.hat || h === game.leader ? 1.25 : 0.72 + Math.max(...h.up)) + 0.5 + h.y, h.z - Math.cos(y) * h.r * 1.2).project(cam); let px = (_v.x * 0.5 + 0.5) * w; let py = (-_v.y * 0.5 + 0.5) * hgt, vis = _v.z < 1 && px > -60 && px < w + 60 && py > hgt * 0.05 && py < hgt * 1.05; t.e.style.display = vis ? '' : 'none';
      if (vis && h === F) { const dock = py < hgt * 0.385; t.e.classList.toggle('dock', dock); this.docked = dock && !!sk; if (dock) { py = hgt * 0.598; px = w / 2; } else { const hw = t.e.offsetWidth * 0.54 + 6; px = Math.max(hw, Math.min(w - hw, px)); } } else if (vis) t.e.classList.remove('dock'); // 体型大时只留增益倒计时，停靠在跟拍卡上方
      if (vis) { const far = dir.pose.dist > 300; t.e.classList.toggle('mini', far); t.e.style.zIndex = h === F ? 9 : 1; const k = h === F ? 1.08 : 0.8; t.e.style.transform = `translate(${px.toFixed(1)}px,${py.toFixed(1)}px) translate(-50%,-100%) scale(${k})`; }
    }
    if (!F && this.fr) { this.fr = ''; this.root.dataset.power = ''; }
    for (const [id, t] of this.map) if (!seen.has(id)) { t.e.remove(); this.map.delete(id); }
    if ((this.gw = (this.gw || 0) - dt) < 0 && this.gs) { this.pl.push({ h: this.gh, n: this.gs }); this.gs = 0; this.gw = 0.3; }
    for (const { h, n } of this.pl.splice(0)) if (h === F) { _v.set(h.x + (Math.random() - 0.5) * h.r * 1.6, 1, h.z).project(cam); const e = $('div', 'plus' + (n >= 35 ? ' big' : ''), '+' + n); e.style.left = (_v.x * 0.5 + 0.5) * w + 'px'; e.style.top = (-_v.y * 0.5 + 0.5) * hgt + 'px'; e.style.color = n >= 35 ? '#ffd32e' : '#fff'; this.pops.append(e); setTimeout(() => e.remove(), 900); }
    this.skills(dt, game, cam, w, hgt, dir);
    this.bt -= dt; if (this.bt < 0) { this.bt = 0.3; const l = game.alive().sort((a, b) => b.score - a.score); this.rows.forEach((r, i) => { const h = l[i]; r.r.style.visibility = h ? '' : 'hidden'; if (h) { if (r.id && r.id !== h.id && this.rank?.has(h.id) && this.rank.get(h.id) > i) { r.r.classList.remove('up'); void r.r.offsetWidth; r.r.classList.add('up'); } r.id = h.id; if (r.a.src !== h.user.avatar) r.a.src = h.user.avatar; r.s.textContent = h.user.name; r.m.textContent = metres(h); r.r.style.setProperty('--c', h.color); } }); this.rank = new Map(l.map((h, i) => [h.id, i])); if (this.cur?.hole) this.fm.textContent = this.cur.hole.giant ? (this.cur.hole.r * 2).toFixed(1) + 'm' : metres(this.cur.hole); else this.fs.textContent = this.L.wideSub(l.length); }
  }
}
