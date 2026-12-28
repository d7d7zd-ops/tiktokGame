// 礼物与指令配置。策划主要改这个文件。
// match：平台礼物名（不分大小写，需与直播间实际名称核对后上线）；dur：完整演出所需秒数，局末不足则留到下一局
export const GIFTS = {
  tongue:  { zh: '弹簧舌', en: 'Spring tongue', gift: '仙女棒', gen: 'Fairy wand', cost: 1, dur: 1.4, lane: 'tongue', hold: 5, match: ['仙女棒', 'fairy wand'] },
  dash:    { zh: '打嗝火箭', en: 'Burp rocket', gift: '能力药丸', gen: 'Power pill', cost: 10, dur: 7.4, lane: 'main', hold: 9, buff: '火箭', buffEn: 'Rocket', match: ['能力药丸', 'power pill'] },
  twin:    { zh: '分身大风车', en: 'Mirror squad', gift: '魔法镜', gen: 'Magic mirror', cost: 19, dur: 15, lane: 'twin', hold: 16, buff: '合体', buffEn: 'Merged', match: ['魔法镜', 'magic mirror'] },
  gulp:    { zh: '蛇吞象', en: 'Big gulp', gift: '能量电池', gen: 'Energy cell', cost: 99, dur: 31, lane: 'gulp', hold: 16, buff: '过载', buffEn: 'Overload', match: ['能量电池', 'energy cell'] },
  boom:    { zh: '恋爱脑', en: 'Love struck', gift: '爱的爆炸', gen: 'Love blast', cost: 199, dur: 22, lane: 'main', hold: 16, buff: '万物追我', buffEn: 'Everyone loves me', match: ['爱的爆炸', 'love blast'] },
  party:   { zh: '全城蹦迪', en: 'City disco', gift: '派对话筒', gen: 'Party mic', cost: 299, dur: 23, lane: 'main', hold: 23, buff: '全城蹦迪', buffEn: 'City disco', match: ['派对话筒', 'party mic'] },
  super:   { zh: '超级黑洞', en: 'Super hole', gift: '神秘空投', gen: 'Mystery drop', cost: 520, dur: 30, lane: 'main', hold: 31, buff: '超级黑洞', buffEn: 'Super hole', match: ['神秘空投', 'mystery drop'] },
};
export const TUNE = {
  GIFT: 1.6,          // 蛇吞象上限
  GRABS: 3,           // 一根仙女棒甩几次舌头
  TWIN: { n: 5, spin: 9.5, max: 40 }, // 分身大风车：分身数、转圈秒数、最多吃几件（路锥、长椅等小件不占名额）
  // 硬吞大件：碰到比自己略大的东西会自动硬塞，嚼 time 秒后按概率成功或吐出来。max 为物件所需口径 / 当前口径上限；
  // odds 为成功率 [刚好差一点, 差到上限]，连续失败每次加 pity；cd 为每人两次之间的秒数，open 为全场同时上限。礼物「蛇吞象」必定成功
  CHEW: { max: 1.22, time: [1.7, 2.6], odds: [0.75, 0.4], pity: 0.25, cd: 9, open: 5 },
  // 黑洞互相推挤：push 为每秒推开的快慢，贴边吸的时候只允许重叠到 edge
  SHOVE: { push: 9, edge: 0.27 },
  // 镜头：近处切换用平移；目标超过 far 米且距上次缩圆超过 gap 秒，才用缩圆转场
  CUT: { far: 150, gap: 25 },
  LOCK: 8,
  ROOM: 100,          // 同场人数上限，再来的观众当小弟
  CREW: { per: 4, mag: 0.08, vip: 8 }, // 小弟：每个黑洞最多带几个、每个让磁吸范围扩大几成；vip 为送礼者可超出上限的名额
  // 准备阶段：倒计时秒数、主播延长秒数、攒满开局加速所需点赞、开局加速秒数 [没人点赞, 攒满]、每人出生点旁的搞笑物件数
  READY: { time: 20, more: 15, likes: 200, zip: [2, 10], gags: 2 },
  // 评论「冲」：冷却 cd 秒，每个赞减 like 秒，但离上次至少 min 秒；冲 T 秒，速度为平时的 speed 倍，磁吸范围 × mag
  RUSH_CMD: { cd: 15, like: 0.3, min: 5, T: 0.8, speed: 3.2, mag: 1.7 },
  // 评论「找我」：镜头停留 hold 秒，个人冷却 cd 秒，两次之间全场至少隔 gap 秒，最多排 queue 人
  FIND: { hold: 4, cd: 60, gap: 8, queue: 5 },
  GAG: { max: 6 },    // 同时从洞里弹出来的动物上限
  FREE_MIN_PTS: 12,   // 小于此分值的物件不值得硬吞
  SOLO: 30,           // 近多少秒内说过话算活跃观众
  LOVE: { line: 14, recruit: 0.29, jump: 0.35, range: 3, time: 19 }, // 恋爱脑：队伍上限、招募间隔、跳洞间隔、魅惑半径倍数、持续秒数
  SLAM: { range: 2.1, max: 12 },  // 打嗝火箭落地：波及半径倍数、最多吃几件
  CANDY: [7, 0.006],  // 每根仙女棒最后附赠的甜筒：[基础分, 当前分数百分比]
  PACE: 0.45, // 平时进食的得分系数：场上可吃的多了，靠它稳住成长速度；礼物所得不受影响
  // 缩圈：每阶段 [等待秒, 缩圈秒, 缩到的半径]，合计加上决战时间等于一局 240 秒；hurt 为圈外每秒掉分比例（随阶段递增）
  ZONE: { start: 240, stages: [[40, 14, 140], [34, 14, 108], [30, 12, 80], [26, 12, 58], [22, 12, 42]], hurt: [0.04, 0.06, 0.08, 0.1, 0.13, 0.16] },
  // 吞玩家：先吸小再吞。time 约几秒吸干；loss 每秒吸走的分数比例，share 吸的人拿到几成；speed 被吸时加速 [起始, 每秒增加, 上限]
  // grip：已经吸住时，拉开到对方半径 + 自己半径 × grip 才断开
  DRAIN: { time: 2.3, grip: 0.75, loss: 0.55, share: 0.5, speed: [0.15, 0.5, 1], heal: 0.2,
    // 挣脱冲刺：被吸到剩几成时触发 at；持续 T 秒，速度取自己的 own 倍与对方的 foe 倍中较大者；冷却 cd 秒
    burst: { at: 0.5, T: 0.7, own: 3.2, foe: 2.4, cd: 7 } },
  // 自动复活：等待秒数、保留被吸之前几成分数、保底为榜首分数的几成、无敌秒数；等待期间发「加入」不会提前，送礼或关注主播立刻回场。决战阶段不再自动复活（等够时间后发「加入」仍可回场）
  REVIVE: { wait: 10, keep: 0.5, floor: 0.04, guard: 5, stay: 300 },
  // 缩圈空投：n 为每个主题的库存；实际件数 = base + per × 在场人数。first 那部分在缩圈时落下，其余在下一段等待进行到 late 时作为「补给」
  // 全部落到后一半玩家身边。lead 为榜首吃到打几折；close 为落后者每吃一件（小、中、大）补上与榜首差距的几成
  LOOT: { n: [190, 190, 180, 170, 160], base: 95, per: 0.95, first: 0.6, late: 0.45, lead: 0.2, close: [0.02, 0.042, 0.075] },
  // 点赞：每 tickle 个赞挠一次痒（间隔 gap 秒），喷 candy 份零食（分值 [基础, 当前分数比例]）并加速 zip 秒；
  // hen：全场攒到 [首次, 每次递增, 上限] 个赞召唤母鸡，下 eggs 个蛋。duck：保镖鸭堵嘴秒数、冷却、叼东西间隔
  FANS: { tickle: 15, gap: 4, candy: 5, pts: [2, 0.0015], zip: 3, hen: [200, 100, 800], eggs: 36, duck: { plug: 2.4, cd: 45, every: 2.6 } },
  // 有礼物排队时，当前演出最快加速到几倍；后面等着更贵的礼物时再乘 vip。只加快演出，吃到的件数基本不变
  RUSH: { tongue: 3, dash: 2, twin: 2, boom: 2, party: 1.5, super: 1.3, vip: 1.5 },
  // 连击：gap 秒内续上算同一轮，到达 tiers 各来一次爆点
  STREAK: { gap: 6, tiers: [10, 30, 66, 99] },
  // 小礼物连送递减：第 n 个的得分 × 系数^n，不低于 floor；隔 reset 秒没再送则恢复。99 钻及以上不递减
  COMBO: { tongue: 0.98, dash: 0.75, twin: 0.65, floor: 0.4, reset: 40 },
  // 大体型放缓：半径超过 from 后，普通进食得分 × (from / 半径)^pow；礼物吃到的不打折
  LATE: { from: 10, pow: 2.5 },
  CATCH: 0.5,         // 追赶加成上限：分数越落后于榜首，得分越高，最多 +50%
  // 全城蹦迪：演出秒数、节拍间隔 [最慢, 最快]、起跳范围 [起始, 每秒扩大]、每次重拍弹起件数 [热度 0, 热度满]、终场起飞件数
  // 热度 = 自然升温（最高 0.45）+ 观众发「嗨」；同一人每 hypeCd 秒计一次；snack 为参与者终场分到的美食份数
  PARTY: { time: 18, beat: [0.5, 0.36], range: [26, 2.2], hop: [3, 8], finale: 22, hypeCd: 1, snack: 3 },
  // 超级黑洞：体型半径（随原体型略增）、移速（米/秒）、引力范围倍数、同时卷在空中的物件上限、分值倍率、吃掉的东西几秒后重建
  SUPER: { size: tr => Math.min(29, 22 + tr * 0.35), speed: 46, pull: 1.75, flying: 26, pts: 1, regrow: 11 },
  // 推翻超级黑洞：所需人数 = 近 30 秒活跃人数 × share，限制在 min～max；至少保住 keep 秒
  COUP: { share: 0.35, min: 3, max: 12, keep: 14 },
  suck: r => r + 2.5, // 吸取半径：弹簧舌 1.5 倍、回旋镖 2.5 倍
};
// 持续增益。T 秒数；boost 体型倍率（影响可吞大小，不改榜上口径）；mag 自动吸物 [间隔秒, 吸取半径倍数]
// rain 天降美食 [间隔秒, 基础分, 当前分数百分比]；armor 期间不会被吞；speed 移速倍率
export const BUFFS = {
  dash:  { T: 7.2, boost: 1.12 },
  twin:  { T: 4, boost: 1.2 }, // 合体后的余韵
  gulp:  { T: 20, boost: 1.3, mag: [0.5, 1.8], armor: true, speed: 1.25 },
  boom:  { T: 21, boost: 1.4, armor: true, speed: 1.2 },
  party: { T: 20.5, boost: 1.65, rain: [0.9, 30, 0.02], armor: true },
  super: { T: 26, boost: 1, armor: true },
};
export const MAX = 20, BIG = 25; // 半径上限：平时 / 增益期间
export const NEED = 1.06; // 现有规则：r ≥ 物件半径 × 1.06 可吞
export const CATS = { lamp: ['lamp', 'signal'], car: ['sedan', 'taxi', 'van', 'icevan', 'bus'], fountain: ['fountain'] };

const RULES = [
  [/^(冲+|冲刺|爆吸|rush|dash|suck)$/, () => ({ cmd: 'rush' })],
  [/^(加入|join|1)$/, () => ({ cmd: 'join' })], [/^(找我|我在哪里?|find me|find|where am i)[?？]?$/, () => ({ cmd: 'find' })],
  [/^(吃灯|eat lamp)$/, () => ({ cmd: 'eat', cat: 'lamp' })], [/^(吃车|eat car)$/, () => ({ cmd: 'eat', cat: 'car' })], [/^(吃泉|吃喷泉|eat fountain)$/, () => ({ cmd: 'eat', cat: 'fountain' })],
  [/^(嗨+|hype|party)$/, () => ({ cmd: 'hype' })], [/^(推翻|推翻国王|overthrow)$/, () => ({ cmd: 'coup' })],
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
