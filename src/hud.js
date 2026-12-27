// HUD：榜单、计时、跟拍名牌、战报、结算。用户文本一律 textContent
import * as THREE from 'three';
const T = {
  zh: { title: '黑洞吞城', join: '加入', say: '评论发送', get: '领取你的黑洞', board: '本局吞噬榜', joined: '加入了', ate: '一口吞掉', lead: '登上榜首', leader: '榜首', player: '镜头跟随', fresh: '新加入', wide: '全城俯瞰', wideSub: n => `${n} 个黑洞正在进食`, revive: '再发「加入」复活', end: '本局结束', next: s => `${s} 秒后城市重建`, go: '新的一局，开吃！', full: '这局满员了，稍后再来', wait: '等下一局开始再加入', eat: { towerA: '摩天楼', towerB: '玻璃塔', towerC: '双子楼', ferris: '摩天轮', clock: '大钟楼', aptA: '公寓楼', aptB: '公寓楼' }, atee: '吃掉了' },
  en: { title: 'HOLE TOWN', join: 'JOIN', say: 'Comment', get: 'to get your hole', board: 'Top eaters', joined: 'joined', ate: 'swallowed', lead: 'takes the lead', leader: 'Leader', player: 'Following', fresh: 'New player', wide: 'City view', wideSub: n => `${n} holes are feeding`, revive: 'comment JOIN to return', end: 'Round over', next: s => `City rebuilds in ${s}s`, go: 'New round. Eat up!', full: 'Round is full, try again soon', wait: 'Join when the next round starts', eat: { towerA: 'a skyscraper', towerB: 'the glass tower', towerC: 'twin towers', ferris: 'the Ferris wheel', clock: 'the clock tower', aptA: 'an apartment', aptB: 'an apartment' }, atee: 'ate' },
};
const $ = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const _v = new THREE.Vector3();
const metres = h => (h.r * 2).toFixed(1) + 'm';
export class Hud {
  constructor(root, lang) {
    this.L = T[lang] || T.zh; const L = this.L; this.root = root; root.classList.toggle('en', lang === 'en');
    this.tags = $('div', 'tags'); this.pops = $('div', 'tags');
    const top = $('div', 'top'); this.logo = $('div', 'logo', L.title); this.clock = $('div', 'clock', '4:00'); top.append(this.logo, this.clock);
    this.board = $('div', 'board'); this.board.append($('h2', '', L.board)); this.rows = [0, 1, 2, 3, 4].map(i => { const r = $('div', 'row'), n = $('b', '', i + 1), a = $('img'), s = $('span'), m = $('i'); a.alt = ''; r.append(n, a, s, m); this.board.append(r); return { r, a, s, m }; });
    this.feed = $('div', 'feed');
    this.follow = $('div', 'follow'); this.fa = $('img'); this.fa.alt = ''; const ft = $('div'); this.fs = $('small'); this.fn = $('strong'); ft.append(this.fs, this.fn); this.fm = $('em'); this.follow.append(this.fa, ft, this.fm);
    this.cta = $('div', 'cta'); this.cta.append($('span', '', L.say), $('b', '', L.join), $('span', '', L.get));
    this.end = $('div', 'end'); this.end.hidden = true;
    root.append(this.tags, this.pops, top, this.board, this.feed, this.follow, this.cta, this.end); this.map = new Map(); this.bt = 0; this.pl = [];
  }
  msg(user, color, txt, hot, who2) { const e = $('div', 'msg' + (hot ? ' hot' : '')); e.style.setProperty('--c', color); const a = $('img'); a.alt = ''; a.src = user?.avatar || ''; if (user) { e.append(a, $('b', '', user.name)); } e.append($('span', '', txt)); if (who2) e.append($('b', '', who2)); this.feed.prepend(e); while (this.feed.children.length > 3) this.feed.lastChild.remove(); setTimeout(() => e.classList.add('out'), 4600); setTimeout(() => e.remove(), 5000); }
  on(type, d) {
    const L = this.L;
    if (type === 'join') this.msg(d.hole.user, d.hole.color, L.joined);
    else if (type === 'kill') this.msg(d.hole.user, d.hole.color, L.ate, 1, d.victim.user.name);
    else if (type === 'leader') this.msg(d.hole.user, '#ffb300', L.lead, 1);
    else if (type === 'eat' && L.eat[d.item.type]) this.msg(d.hole.user, d.hole.color, L.atee + ' ' + L.eat[d.item.type]);
    else if (type === 'full' || type === 'wait') this.msg(d.user, '#8b86b5', L[type]);
    else if (type === 'start') { this.end.hidden = true; this.root.classList.remove('ended'); this.msg(null, '#ff4f7b', L.go, 1); }
    else if (type === 'end') { this.end.replaceChildren($('h1', '', L.end)); const p = $('div', 'podium'); [1, 0, 2].forEach(i => { const h = d.top[i]; if (!h) return; const c = $('div', 'p' + i); c.style.setProperty('--c', h.color); const im = $('img'); im.alt = ''; im.src = h.user.avatar; c.append(im, $('strong', '', h.user.name), $('div', 'step', i + 1), $('i', '', metres(h))); p.append(c); }); this.nx = $('p'); this.end.append(p, this.nx); this.end.hidden = false; this.root.classList.add('ended'); }
  }
  pop(h, n) { this.pl.push({ h, n }); }
  cut(shot) {
    const L = this.L, f = this.follow; f.classList.remove('in'); void f.offsetWidth; f.classList.add('in'); this.cur = shot; const h = shot.hole; f.classList.toggle('wide', !h);
    if (h) { this.fa.src = h.user.avatar; this.fn.textContent = h.user.name; this.fs.textContent = L[shot.tag] || L.player; f.style.setProperty('--c', h.color); } else { this.fn.textContent = L.wide; f.style.setProperty('--c', '#4a5bd0'); this.fm.textContent = ''; }
  }
  update(dt, game, cam, w, hgt, dir) {
    const s = Math.max(0, Math.ceil(game.time)); const play = game.phase === 'play'; const ck = play ? `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}` : '0:00'; if (this.clock.textContent !== ck) { this.clock.textContent = ck; this.clock.classList.toggle('last', play && s <= 15); } if (!play && this.nx) this.nx.textContent = this.L.next(s);
    const seen = new Set(), F = dir.focus;
    for (const h of game.holes) {
      if (h.dead) continue; seen.add(h.id); let t = this.map.get(h.id); if (!t) { const e = $('div', 'tag'), a = $('img'), n = $('span', '', h.user.name); a.alt = ''; a.src = h.user.avatar; e.style.setProperty('--c', h.color); e.append(a, n); this.tags.append(e); t = { e }; this.map.set(h.id, t); }
      const y = dir.pose.yaw; _v.set(h.x - Math.sin(y) * h.r * 1.2, h.r * (h === game.leader ? 1.25 : 0.72) + 0.5, h.z - Math.cos(y) * h.r * 1.2).project(cam); const px = (_v.x * 0.5 + 0.5) * w, py = (-_v.y * 0.5 + 0.5) * hgt, vis = _v.z < 1 && px > -60 && px < w + 60 && py > hgt * 0.05 && py < hgt * 1.05; t.e.style.display = vis ? '' : 'none';
      if (vis) { const far = dir.pose.dist > 250; t.e.classList.toggle('mini', far); t.e.style.zIndex = h === F ? 9 : 1; const k = h === F ? 1.08 : 0.8; t.e.style.transform = `translate(${px.toFixed(1)}px,${py.toFixed(1)}px) translate(-50%,-100%) scale(${k})`; }
    }
    for (const [id, t] of this.map) if (!seen.has(id)) { t.e.remove(); this.map.delete(id); }
    for (const { h, n } of this.pl.splice(0)) if (h === F) { _v.set(h.x + (Math.random() - 0.5) * h.r * 1.6, 1, h.z).project(cam); const e = $('div', 'plus' + (n >= 35 ? ' big' : ''), '+' + n); e.style.left = (_v.x * 0.5 + 0.5) * w + 'px'; e.style.top = (-_v.y * 0.5 + 0.5) * hgt + 'px'; e.style.color = n >= 35 ? '#ffd32e' : '#fff'; this.pops.append(e); setTimeout(() => e.remove(), 900); }
    this.bt -= dt; if (this.bt < 0) { this.bt = 0.3; const l = game.alive().sort((a, b) => b.score - a.score); this.rows.forEach((r, i) => { const h = l[i]; r.r.style.visibility = h ? '' : 'hidden'; if (h) { if (r.a.src !== h.user.avatar) r.a.src = h.user.avatar; r.s.textContent = h.user.name; r.m.textContent = metres(h); r.r.style.setProperty('--c', h.color); } }); if (this.cur?.hole) this.fm.textContent = metres(this.cur.hole); else this.fs.textContent = this.L.wideSub(l.length); }
  }
}
