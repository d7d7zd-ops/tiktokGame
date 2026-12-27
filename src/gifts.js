// 礼物与指令配置。策划主要改这个文件。
// match：平台礼物名（不分大小写，需与直播间实际名称核对后上线）；dur：完整演出所需秒数，局末不足则留到下一局
export const GIFTS = {
  tongue:  { zh: '弹簧舌', en: 'Spring tongue', gift: '仙女棒', gen: 'Fairy wand', cost: 1, dur: 0.8, lane: 'tongue', hold: 5, match: ['仙女棒', 'fairy wand'] },
  dash:    { zh: '打嗝推进器', en: 'Burp booster', gift: '能力药丸', gen: 'Power pill', cost: 10, dur: 3, lane: 'main', hold: 5, match: ['能力药丸', 'power pill'] },
  twin:    { zh: '双胞胎黑洞', en: 'Twin hole', gift: '魔法镜', gen: 'Magic mirror', cost: 19, dur: 6, lane: 'twin', hold: 8, match: ['魔法镜', 'magic mirror'] },
  gulp:    { zh: '蛇吞象', en: 'Big gulp', gift: '能量电池', gen: 'Energy cell', cost: 99, dur: 11, lane: 'gulp', hold: 12, match: ['能量电池', 'energy cell'] },
  boom:    { zh: '引力回旋镖', en: 'Gravity boomerang', gift: '爱的爆炸', gen: 'Love blast', cost: 199, dur: 1.8, lane: 'main', hold: 5, match: ['爱的爆炸', 'love blast'] },
  tour:    { zh: '移动美食街', en: 'Food street', gift: '派对话筒', gen: 'Party mic', cost: 299, dur: 10, lane: 'main', hold: 12, match: ['派对话筒', 'party mic'] },
  pizza:   { zh: '把城市当披萨', en: 'City pizza', gift: '神秘空投', gen: 'Mystery drop', cost: 520, dur: 12, lane: 'pizza', hold: 12.5, match: ['神秘空投', 'mystery drop'] },
};
export const TUNE = {
  WINDOW: 8,          // 挑战窗口（秒）
  FREE: 1.10,         // 免费挑战：物件所需口径 / 当前口径 上限
  GIFT: 1.25,         // 蛇吞象上限
  OPEN_CD: 20,        // 每人开启免费挑战的间隔
  BURST_CD: 12, FIND_CD: 10, LOCK: 8,
  FREE_MIN_PTS: 12,   // 小于此分值的物件不值得“卡住”
  FREE_MAX: 3,        // 同时进行的自然触发挑战上限
  SOLO: 30,           // 近多少秒只有一人活跃时，免费挑战只需一次助力
  suck: r => r + 2.5, // 吸取半径：弹簧舌 1.5 倍、回旋镖 2.5 倍
};
export const NEED = 1.06; // 现有规则：r ≥ 物件半径 × 1.06 可吞
export const CATS = { lamp: ['lamp', 'signal'], car: ['sedan', 'taxi', 'van', 'icevan', 'bus'], fountain: ['fountain'] };

const RULES = [
  [/^(加入|join|1)$/, () => ({ cmd: 'join' })], [/^(找我|find me|find)$/, () => ({ cmd: 'find' })],
  [/^(吃灯|eat lamp)$/, () => ({ cmd: 'eat', cat: 'lamp' })], [/^(吃车|eat car)$/, () => ({ cmd: 'eat', cat: 'car' })], [/^(吃泉|吃喷泉|eat fountain)$/, () => ({ cmd: 'eat', cat: 'fountain' })],
  [/^(爆吸|suck)$/, () => ({ cmd: 'burst' })], [/^(?:帮|help)\s*(\d{1,2})(?:号)?$/, m => ({ cmd: 'help', n: +m[1] })],
  [/^(走左|左|left)$/, () => ({ cmd: 'vote', side: 0 })], [/^(走右|右|right)$/, () => ({ cmd: 'vote', side: 1 })], [/^(分一口|bite)$/, () => ({ cmd: 'bite' })],
];
export function parse(text) {
  const s = String(text || '').normalize('NFKC').trim().toLowerCase().replace(/[!！.。~～]+$/, '').trim();
  for (const [re, f] of RULES) { const m = s.match(re); if (m) return f(m); }
  return null;
}
export function giftKey(g) {
  const n = String(g ?? '').trim().toLowerCase(); if (Object.hasOwn(GIFTS, n)) return n;
  for (const k in GIFTS) if (GIFTS[k].match.includes(n)) return k; return null;
}
