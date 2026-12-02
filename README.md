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
  - 同步自 `ArknightsGameData` 的 **438** 位实装干员 + 解析自 PRTS Wiki《剧情角色一览》的 **655** 位剧情 NPC（同步脚本见 [scripts/build_dataset.py](scripts/build_dataset.py)）。
- **14 种明日方舟通行认证盲盒（[src/js/packCovers.js](src/js/packCovers.js)、[src/js/packStage.js](src/js/packStage.js)）**：
  - 标准通行盒（体力自动恢复）、资深干员·钴蓝密匣、高级资深·鎏金密匣（仅限单抽，保底 SSR+）、泰拉星辉传奇盒、8 个地区主题盒、短代号盒与剧情 NPC 盒；
  - Canvas 体积光柱与粒子特效（N 白 / R 蓝 / SR 紫 / SSR 橙金 / UR 七色彩光）。
- **96×72 像素立绘与 16 种泰拉地区场景（[src/js/pixelArt.js](src/js/pixelArt.js)）**：
  - 离线 Canvas 生成的 Q 版描边像素干员/住民立绘，带 LRU 缓存。
- **PRTS 移动端单屏界面与系统（[src/js/app.js](src/js/app.js)、[src/js/storage.js](src/js/storage.js)、[src/js/icons.js](src/js/icons.js)）**：
  - 居中手机竖屏比例（`max-width: 480px`），全站统一自定义 PRTS 战术 SVG 图标（零原生 emoji）；
  - 36 枚六边形蚀刻章、商店循环免费补给、10 档等级里程碑、悬浮/长按六维数学详情浮窗。

## 目录结构

```text
.
├── index.html                  # 主入口与 PRTS 单屏壳层
├── scripts/
│   ├── serve_nocache.py        # 本地无缓存静态服务器 (port 8765)
│   ├── build_dataset.py        # ArknightsGameData + PRTS NPC 数据同步脚本
│   └── probe_prts.py           # PRTS Wiki 页面结构探测脚本
└── src/
    ├── css/styles.css          # PRTS 暗色工业风样式、3D 盒体与动效
    ├── data/
    │   ├── operators.json      # 438 位实装干员数据
    │   └── npcs.json           # 655 位剧情 NPC 数据
    └── js/
        ├── app.js              # 主界面控制器（寻访/商店/图鉴/蚀刻章/弹窗）
        ├── audio.js            # Web Audio API 程序化音效与抽卡配乐
        ├── icons.js            # 全站 PRTS 战术 SVG 图标 + 36 枚蚀刻章矢量徽章
        ├── packCovers.js       # 14 种通行认证盲盒封面与 3D 盒体结构
        ├── packStage.js        # 开盒撕条交互舞台、Canvas 体积光引擎与 3D 翻卡
        ├── pixelArt.js         # 96x72 像素立绘与地区背景生成器
        ├── prng.js             # 确定性伪随机与分享码编解码
        ├── sim.js              # 10 亿人口模拟、评分公式与卡盒定义
        └── storage.js          # localStorage 存档、体力恢复、里程碑与 36 枚蚀刻章
```

## 待打磨项（交接说明）

- **3D 盲盒与撕条视觉/对齐**：
  - 首页 `.home-seal-zone` 的滑动光点/光条与 3D 倾斜盒体顶部边缘存在透视偏移（见 [src/css/styles.css](src/css/styles.css) 与 [src/js/app.js](src/js/app.js)）；
  - 开盒舞台 [src/js/packStage.js](src/js/packStage.js) 中的易撕纸条（`.paper-tear-onbox`）与 3D 盒体的几何贴合度、纸条撕裂手感与美术质感需要重新打磨，建议把撕条直接整合进 3D 正面几何或采用更精致的实体纸盒撕裂动画。
- **既有设计约束**：
  - 开盒/撕条阶段不要放文字横幅剧透稀有度（靠光色本身判断）；
  - 非 UR 卡盒撕口严禁出现误导性的彩虹色条，仅 UR 使用七色彩光；
  - `高级资深·鎏金密匣`（`id: 'gold'`）保持 `singleOnly: true`，不提供十连与 5 连购。
