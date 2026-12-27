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
| `ws=ws://127.0.0.1:8765` | 接收弹幕中转程序的消息 |

弹幕消息格式（中转程序尚未实现）：

```json
{"type":"chat","user":{"id":"123","name":"Mia","avatar":"https://..."},"text":"加入"}
```

## 代码

- `src/models.js` 全部模型（代码生成，无外部素材）及体型、分值表
- `src/toon.js` 玩具质感材质、海面
- `src/city.js` 城市布局、车流行人、坠落与重生
- `src/hole.js` 黑洞角色
- `src/game.js` 规则　`src/director.js` 自动导播　`src/hud.js` 界面　`src/live.js` 指令来源

字体：ZCOOL KuaiLe（SIL OFL 1.1），已子集化。
