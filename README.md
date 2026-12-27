# 黑洞吞城（Hole Town）

TikTok 直播弹幕互动玩法原型，three.js，9:16 竖屏。第一版用于确定美术和玩法基调。

```bash
npm install
npm run dev
```

观众评论「加入」/ `join` / `1` 获得一个黑洞，黑洞自动觅食、变大、大吃小；人物永远不会被吞，黑洞靠近时会撑伞跳开；每局 4 分钟，结算后城市重建。

## URL 参数

| 参数 | 作用 |
| --- | --- |
| `live=1` | 隐藏右侧调试面板，用于推流采集 |
| `lang=en` | 英文界面 |
| `bots=0` | 关闭模拟观众（数字为人数，默认 18） |
| `q=low` | 低画质 |
| `delay=2.5` | 实测直播往返延迟（95 分位，秒），挑战与投票窗口按「延迟 + 3 秒」延长 |
| `mute=1` | 关闭音效 |
| `ws=ws://127.0.0.1:8765` | 接收弹幕中转程序的消息 |

消息格式（中转程序尚未实现）：

```json
{"type":"chat","user":{"id":"123","name":"Mia","avatar":"https://..."},"text":"加入"}
{"type":"gift","id":"事件唯一编号","user":{"id":"123","name":"Mia"},"gift":"仙女棒","count":3}
```

- `gift` 用平台礼物名或技能键（`tongue` 等），对应关系在 `src/gifts.js` 的 `match`，上线前需与直播间实际名称核对。
- `id` 用于断线重连去重；`count` 是**本次新增**数量，不要发连击累计值。

## 指令

加入、找我、吃灯 / 吃车 / 吃泉、爆吸、帮N、走左 / 走右、分一口（英文：join、find me、eat lamp / eat car / eat fountain、suck、help N、left / right、bite）

## 礼物

| 礼物 | 技能 | 键 |
| --- | --- | --- |
| 仙女棒 | 弹簧舌 | `tongue` |
| 能力药丸 | 打嗝推进器 | `dash` |
| 魔法镜 | 双胞胎黑洞 | `twin` |
| 能量电池 | 蛇吞象 | `gulp` |
| 爱的爆炸 | 引力回旋镖 | `boom` |
| 派对话筒 | 移动美食街 | `tour` |
| 神秘空投 | 把城市当披萨（不加榜分） | `pizza` |

礼物不直接给分，物件真正落口才结算，每件一次。同类礼物排队逐个执行，不叠倍率。局末不够演完、送礼者未加入或已出局时，礼物留到下次加入生效（仅存内存，刷新页面会丢失）。数值在 `src/gifts.js` 的 `TUNE`。

## 代码

- `src/models.js` 全部模型（代码生成，无外部素材）及体型、分值表
- `src/toon.js` 玩具质感材质、海面
- `src/city.js` 城市布局、车流行人、坠落与重生
- `src/hole.js` 黑洞角色
- `src/gifts.js` 礼物、指令与数值配置　`src/skills.js` 技能与挑战　`src/stage.js` 演出特效　`src/sfx.js` 合成音效
- `src/game.js` 规则　`src/director.js` 自动导播　`src/hud.js` 界面　`src/live.js` 指令来源

字体：ZCOOL KuaiLe（SIL OFL 1.1），已子集化。
