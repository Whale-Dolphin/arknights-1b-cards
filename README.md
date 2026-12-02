# 泰拉十亿分之一 · PRTS 干员档案寻访 (`arknights-1b-cards`)

明日方舟世界观题材的确定性 10 亿人口抽卡 / 通行认证盲盒网页应用（纯前端原生 ES Modules + HTML5 Canvas + Web Audio API，零外部运行时依赖）。

## 快速启动

```bash
python3 scripts/serve_nocache.py
```

浏览器打开 `http://localhost:8765/` 即可运行（内置 `Cache-Control: no-store` 避免静态资源缓存问题）。

## 核心特性

- **确定性 10 亿泰拉人口模型（[src/js/sim.js](src/js/sim.js)、[src/js/prng.js](src/js/prng.js)）**：
  - 基于 `SplitMix32` / `Mulberry32` 确定性随机与 `PRTS-XXXXXX-AA-CC` 分享码，可 100% 离线复现任意角色立绘与六维属性；
  - 几何平均综合排名 $\bar{r} = \exp(\text{mean}(\ln r_i))$ 与分段 $\log_{10}$ 评分（`R=100 · SR=120 · SSR=140 · UR=160`）；
  - 随博士等级平滑演进的掉率曲线（`Lv 1` → `Lv 100` → 渐近）。
- **完整真实明日方舟人物数据（[src/data/operators.json](src/data/operators.json)、[src/data/npcs.json](src/data/npcs.json)）**：
  - 同步自 `ArknightsGameData` 的 **438** 位实装干员 + 解析自 PRTS Wiki《剧情角色一览》的 **655** 位剧情 NPC（同步脚本见 [scripts/build_dataset.py](scripts/build_dataset.py)）；
  - 取自 PRTS Wiki《敌人一览》的 **1585** 个敌方单位（[src/data/enemies.json](src/data/enemies.json)，只含名称 / 地位 / 种类 / 攻击方式；已剔除无人机、机械与已作为干员 / NPC 收录的同名人物；卡面简介为本项目自写）。
- **26 种明日方舟通行认证盲盒 + 23 种稀有版（[src/js/packCovers.js](src/js/packCovers.js)、[src/js/packStage.js](src/js/packStage.js)）**：
  - 标准通行盒（每 2 分钟自动恢复 1 盒）、资深干员·钴蓝密匣、高级资深·鎏金密匣（仅限单抽，保底 SSR+，不出售）、泰拉星辉传奇盒、8 个地区主题盒、短代号盒、剧情 NPC 盒、敌情档案盒（标准盒也有约 6% 概率掉落敌方单位）、感染者 / 非感染者盒与 9 个族裔盒（筛选规则见 `src/js/sim.js` 的 `matchesPackFilter`）；
  - 除资深 / 高资 / 传奇外，每种盒都有**稀有版**（N 权重归零），可在商店购买或从限时货架领取；
  - Canvas 体积光柱与粒子特效（N 白 / R 蓝 / SR 紫 / SSR 橙金 / UR 七色彩光）。
- **精二立绘像素化干员立绘 + 96×72 像素立绘引擎（[src/js/pixelArt.js](src/js/pixelArt.js)、[scripts/build_operator_pixels.py](scripts/build_operator_pixels.py)）**：
  - 438 位实装干员使用基于 PRTS 精二立绘（1–3★ 为初始立绘）离线像素化生成的 `160×120` 像素画立绘（`src/assets/operators/*.png`），搭配泰拉各地区复古像素背景与 1px 描边；
  - 剧情 NPC、10 亿泰拉住民与密档角色由离线 Canvas 动态生成 Q 版描边像素小人，带 LRU 缓存。
- **PRTS 移动端单屏界面与系统（[src/js/app.js](src/js/app.js)、[src/js/storage.js](src/js/storage.js)、[src/js/icons.js](src/js/icons.js)）**：
  - 居中手机竖屏比例（`max-width: 480px`），全站统一自定义 PRTS 战术 SVG 图标（零原生 emoji）；
  - 36 枚六边形蚀刻章、商店循环免费补给（5 / 10 / 15 分钟）、每 15 分钟刷新的 6 格免费限时货架（[src/js/shelf.js](src/js/shelf.js)）、10 档等级里程碑、悬浮/长按六维数学详情浮窗。

## 目录结构

```text
.
├── index.html                  # 主入口与 PRTS 单屏壳层
├── scripts/
│   ├── serve_nocache.py        # 本地无缓存静态服务器 (port 8765)
│   ├── build_dataset.py        # ArknightsGameData + PRTS NPC 数据同步脚本
│   ├── build_operator_pixels.py # 438 位干员精二立绘离线像素化生成脚本
│   └── probe_prts.py           # PRTS Wiki 页面结构探测脚本
└── src/
    ├── assets/operators/       # 438 张 160x120 精二像素画干员立绘 PNG
    ├── css/styles.css          # PRTS 暗色工业风样式、3D 盒体与动效
    ├── data/
    │   ├── operators.json      # 438 位实装干员数据
    │   ├── npcs.json           # 655 位剧情 NPC 数据
    │   └── enemies.json        # 1585 个敌方单位（名称 / 地位 / 种类）
    └── js/
        ├── app.js              # 主界面控制器（寻访/商店/图鉴/蚀刻章/弹窗）
        ├── audio.js            # Web Audio API 程序化音效与抽卡配乐
        ├── icons.js            # 全站 PRTS 战术 SVG 图标 + 36 枚蚀刻章矢量徽章
        ├── packCovers.js       # 通行认证盲盒封面（含稀有版样式）与 3D 盒体结构
        ├── packStage.js        # 开盒撕条交互舞台、Canvas 体积光引擎与 3D 翻卡
        ├── pixelArt.js         # 96x72 像素立绘与地区背景生成器
        ├── prng.js             # 确定性伪随机与分享码编解码
        ├── radar.js            # 六维雷达图 SVG
        ├── shelf.js            # 15 分钟轮换的免费限时货架
        ├── sim.js              # 10 亿人口模拟、评分公式与卡盒定义
        └── storage.js          # localStorage 存档、体力恢复、里程碑与 36 枚蚀刻章
```

## 开盒结构说明

- **3D 认证盒**（[src/js/packCovers.js](src/js/packCovers.js) `renderBox3DHtml`）：盒体（正/背/左/右/底 + 顶部内腔光井）和盒盖（前/背/左/右/顶）是两个独立的 3D 组，共用一条接缝。
- **撕带**贴在这条接缝上（盒体正面顶带 + 右侧面），往右撕时盒盖以右前角为轴、左端逐渐抬起，缝隙里的光楔（`.bx-wedge`）和 Canvas 光柱都从已撕开的那一段接缝出来；撕到头后盒盖整块飞走。
- 光柱发射位置取自接缝两端的零尺寸标记点（`[data-seam]`）在屏幕上的投影坐标，所以无论盒子怎么倾斜，光都和撕口对齐。

## 待打磨项

- 像素小人立绘仍偏粗糙（[src/js/pixelArt.js](src/js/pixelArt.js)）。
- 首页元素偏多（等级条、宝箱、左右箭头、两个按钮、14 盒货架、底栏同屏）。

- **既有设计约束**：
  - 开盒/撕条阶段不要放文字横幅剧透稀有度（靠光色本身判断）；
  - 非 UR 卡盒撕口严禁出现误导性的彩虹色条，仅 UR 使用七色彩光；
  - `高级资深·鎏金密匣`（`id: 'gold'`）保持 `singleOnly: true`、`notForSale: true`：不提供十连，也不能用合成玉购买，只从等级奖励、蚀刻章、黄票兑换和限时货架获得。
