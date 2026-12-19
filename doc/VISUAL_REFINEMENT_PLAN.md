# 视觉质感升级与去塑料感方案

更新日期：2026-12-19  
状态：✅ 已实现（2026-12-19，`CACHE` 升级至 `schulte-v16`）  
关联总进度：[doc/NEXT_STEPS.md](NEXT_STEPS.md)  
前置参考：[doc/UI_UPGRADE_PLAN.md](UI_UPGRADE_PLAN.md)

---

## 1. 背景与现状诊断

在 `UI_UPGRADE_PLAN.md` 实现之后，提交 `c55b552` 在 `style.css` 末尾叠加了一层“纸面印刷益智封面（Printed Puzzle Cover）”改版，使首页和棋盘具备了克制的出版物气质。但两代视觉语言共存导致全局出现明显的**质感断层与局部塑料感**：

1. **两套样式体系打架**：`style.css` 前段仍保留早期“流光玻璃拟态 + 按钮斜向扫光（`btnShine`）+ 强外发光阴影（`var(--fx-glow)`）+ 红粉渐变横幅”样式，而末尾补丁只覆盖了首页主按钮、页头和部分卡片。
2. **次级容器边界丢失**：默认暖纸主题将 `--card-bg` 改为不透明暖白 `#fffefa`，但未同步覆写旧版的 `--segment-bg: rgba(255, 255, 255, 0.45)` 与 `--segment-border: rgba(255, 255, 255, 0.8)`，导致白底叠半透明白——分段器轨道、最佳成绩卡、成长弹窗统计卡与未解锁徽章、棋盘底部幽灵按钮轮廓发虚或隐形。
3. **结算页色彩失控**：同一屏混入深靛紫成绩卡、橙红荧光脉冲「新纪录」、紫色发光扫光主按钮、橙粉渐变「🎉 升级啦！」横幅、发光星星与旧色板五彩礼花，割裂感最强。
4. **格子冷暖冲突与字体断层**：暖纸托盘上 `.grid button` 仍沿用冷蓝白渐变 `#ffffff → #f7f8ff`，呈现冷塑料质感；封面九宫格使用的 `Georgia, serif` 出版物数字气质未延续到实战棋盘与结算大数字。
5. **拟物系统 Emoji 混排**：等级、徽章、主题图标和状态胶囊大量依赖系统原生 Emoji，强高光 3D 拟物风与扁平印刷界面不协调。
6. **暗色主题模板味过重**：`neon`（星际霓虹）采用 `#0b1020 + #06b6d4 → #6366f1` 青紫发光配色，偏常见科技模板；棋盘格子对比度偏低，观感发闷。
7. **品牌识别未闭环**：默认主题在设置里仍叫「🌈 流光极光」；`icon.svg`、`manifest.json` 和 `index.html` 的 `theme-color` 仍停留在旧的电光蓝 `#4f6ef7`，未与页头新版 2×2 倾斜 `.brand-mark` 统一。

---

## 2. 设计目标与统一原则

以**「纸墨印刷益智卡片（Editorial Tactile）」**作为全站唯一母题，用高性价比的减法与统一改造拉升整体高级感：

1. **色彩纪律**：每套主题严格收敛为「底纸 + 卡片 + 实体次级面 + 深色墨面 + 1 个主交互色 + 1 个印刷点缀色」，全面移除红粉渐变、荧光脉冲与高饱和彩虹混排。
2. **材质纪律**：移除玻璃模糊（`backdrop-filter`）、按钮扫光（`btnShine`）、进度条跑马光（`progressShine`）与大面积扩散彩色阴影；统一用 **1px 实体细线 + 极轻物理压边（`0 2px 0`）** 表现纸面与棋子触感。
3. **图标与排版统一**：关键界面图标替换为统一 `1.75px–1.8px` 线宽、`stroke="currentColor"` 的离线内联 SVG；数字/数学模式延续封面 `Georgia` 衬线数字记忆点。
4. **完全向后兼容**：
   - 保留 `localStorage` 主题存储键值 `aurora` / `neon` / `eyecare` 不变，仅更新显示名称与视觉 Token；
   - 保留 `core.js` 数据结构与 `GROWTH_LEVELS` / `GROWTH_BADGES` 字段及全部单元测试；
   - 零第三方依赖、离线 PWA 可用。

---

## 3. 三套主题完整 Token 规范

通过 `:root[data-theme="..."]` 驱动三套风格统一、明暗互补的印刷主题：

| CSS 变量 | 纸墨靛蓝（`aurora`，默认） | 午夜墨砚（`neon`，暗色） | 林间纸页（`eyecare`，护眼） |
|---|---|---|---|
| **原主题名** | 🌈 流光极光 | 🚀 星际霓虹 | 🌿 柔和护眼 |
| **设计气质** | 暖纸白底 + 深靛紫墨面 + 酸柠檬黄点缀 | 深炭墨夜读底 + 暖粉笔白 + 克制黄铜金 | 浅苔暖纸 + 松绿墨面 + 麦穗淡黄（零强闪光） |
| `--bg` | `#f4f1ea` | `#11151d` | `#eef2e7` |
| `--card-bg` | `#fffdf8` | `#191f2b` | `#faf9f2` |
| `--segment-bg`（次级实体面） | `#efece3` | `#212938` | `#e8ede0` |
| `--card-border` / `--segment-border` | `#ddd8cc` | `#2e384b` | `#d5decb` |
| `--border-strong`（按钮/焦点描边） | `#c8c1b2` | `#414f68` | `#bcc8b0` |
| `--text` / `--muted` | `#242138` / `#676378` | `#ecebe4` / `#939cad` | `#273329` / `#606d61` |
| `--primary` / `--primary-ink` | `#4c3d99` / `#fffdf8` | `#d8b56c` / `#141820` | `#3f6d4f` / `#faf9f2` |
| `--cover-ink` / `--cover-paper` | `#25224b` / `#efeaff` | `#151c29` / `#e8e6de` | `#2c473b` / `#eef0df` |
| `--cover-accent` / `--accent-ink` | `#e5f572` / `#25224b` | `#e4c77b` / `#141820` | `#dedb92` / `#263d33` |
| `--cell-bg`（纯平无冷渐变） | `#fffdf8` | `#1f2736` | `#fdfcf7` |
| `--cell-edge` | `#d8d2c5` | `#323d52` | `#cfd8c4` |
| `--cell-completed` / `--cell-completed-text` | `#e9e5da` / `#948f84` | `#151b26` / `#566074` | `#e4eadc` / `#889483` |
| `--star-fill` | `#d99b1e` | `#e4c77b` | `#c99a32` |
| `--error` / `--danger-bg` | `#b84237` / `#f8e5e2` | `#e07a72` / `rgba(224,122,114,0.14)` | `#a94c3a` / `#f4e2de` |
| `meta[name="theme-color"]` | `#f4f1ea` | `#11151d` | `#eef2e7` |

---

## 4. 分阶段实施明细

### Phase 1：去塑料底噪与 Token 统一（最高性价比，优先完成）

1. **清理合并 `style.css` 双轨样式**
   - 将末尾补丁（当前 L1918–L2142）的主题变量与规则整合回对应区块，消除重复覆写。
   - 按第 3 节落齐三套主题的实体 `--segment-bg`、`--segment-border`、`--border-strong` 与纯平 `--cell-bg`，修复浅色模式下分段器、开关关闭态、成长弹窗统计项、最佳成绩卡片和幽灵按钮边界隐形的问题。
   - 移除 `.primary-btn::after`（`btnShine` 扫光）、`.game-progress-fill::after`（`progressShine` 跑马光）、`.new-record` 荧光脉冲（`recordGlow`）、`.combo-badge.is-hot` 霓虹脉冲及全站 `box-shadow: 0 12px 26px var(--fx-glow)` 扩散彩影。
   - 移除卡片与遮罩中造成发灰的 `backdrop-filter`（仅保留全屏 `.overlay` 背景轻微模糊），关闭默认主题的 `#ambientBg` 模糊光球，暗色主题仅保留低透明度印刷微网格底纹。
   - 全站 `.primary-btn` 统一为无荧光阴影的实色印刷按钮（保留干脆的按压位移反馈）。

2. **主题重塑与文案同步**
   - `index.html` 设置页三套主题文案更新为：**「纸墨靛蓝」「午夜墨砚」「林间纸页」**（去掉主题按钮前的原生 Emoji，或改用 Phase 2 的双色小色点/线性 SVG）。
   - 同步更新 `script.js` 中 `THEME_META_COLORS`（`aurora: "#f4f1ea"`、`neon: "#11151d"`、`eyecare: "#eef2e7"`）。

3. **品牌图标闭环**
   - 重绘 `icon.svg` 为深靛紫底 `#25224b` + 倾斜 `-7deg` 的 2×2 品牌方块（3 格 `#efeaff` + 右下角 `#e5f572`），与页头 `.brand-mark` 严格一致；同步重新导出 `icon-192.png`、`icon-512.png`、`apple-touch-icon.png`。
   - 更新 `manifest.json`（`background_color: "#f4f1ea"`、`theme_color: "#25224b"`）和 `index.html` 默认 `<meta name="theme-color">`。

---

### Phase 2：重构结算页、成长图标与粒子音效

1. **结算页海报化重构（`index.html` + `style.css` + `script.js`）**
   - **主成绩卡（`.result-summary`）**：沿用首页封面的深色微网格背景；顶部左置 `模式 · 网格 · 难度` 副标题，右置印刷印章样式 `NEW BEST · 新纪录`（实色 `--cover-accent` 底 + 深墨字，无发光）；中部左侧超大 `Georgia, serif` 用时数字，右侧同色精致星章（移除 `drop-shadow` 发光）；底部以半透明细线分隔「错误次数 / 最高连击 / 本局 XP」。
   - **主次操作并排**：「再来一局（主按钮）」与「返回首页（次按钮）」并排置放于主成绩卡正下方，缩短动线。
   - **成长卡片（`.result-growth`）**：使用清晰的 `--segment-bg` + `1px solid var(--segment-border)` 容器；**删除橙粉渐变 `.level-up-banner`**，改为卡片内部白底细框提示条（线性星标 + `晋升 Lv.X 称号` + 经验进度）。

2. **去 Emoji 化：离线线性 SVG 图标库（新增 `ui-icons.js`）**
   - 新建轻量模块 `ui-icons.js`（挂载 `window.SCHULTE_UI_ICONS`），采用统一 `viewBox="0 0 24 24"`、`stroke-width="1.8"`、`stroke="currentColor"` 几何线性风格，覆盖：
     - 9 个成长等级图标（`level_1`–`level_9`）；
     - 11 个成就徽章图标（映射 `GROWTH_BADGES` 的 `id`）；
     - 通用界面图标（火焰 `streak`、勋章 `badge`、星星 `star`、主题图标等）。
   - `core.js` 保持原有字段不变（确保纯逻辑与单元测试 100% 兼容）；`script.js` 渲染成长横幅、结算卡片与成长弹窗时优先通过 `SCHULTE_UI_ICONS` 渲染 SVG，缺失时优雅回退到原 `icon`。
   - 将 `./ui-icons.js` 按顺序引入 `index.html`（位于 `script.js` 之前）并加入 `sw.js` 的 `ASSETS` 列表。

3. **粒子与音效质感调优（`fx.js`）**
   - 更新 `THEME_COLORS` 与三套印刷色板对齐：
     - `aurora`: `["#4c3d99", "#25224b", "#e5f572", "#c8c1b2", "#8a7ec8"]`
     - `neon`: `["#e4c77b", "#ecebe4", "#5c6d8c", "#a88f54", "#323d52"]`
     - `eyecare`: `["#3f6d4f", "#2c473b", "#dedb92", "#9fb3a0"]`
   - 移除 `drawSpark` 与 `drawRing` 的 `ctx.shadowBlur` 霓虹发光滤镜，收窄波纹线宽并改为柔和衰减；`drawConfetti` 改用细长纸条并加入水平翻面缩放（`Math.cos(piece.flip)`）增强纸片真实感。
   - `playError` 将刺耳的 `sawtooth`（锯齿波）改为低频短促的 `triangle` 双音阻尼提示（例如 `196Hz → 156Hz`，音量温和收敛）。

---

### Phase 3：横屏构图、排版连贯性与设置页精修

1. **横屏游戏页对齐重构（`style.css` + `index.html`）**
   - 在 `@media (orientation: landscape) and (min-width: 900px) and (min-height: 600px)` 下，将左侧 `.game-header` 与 `.game-actions` 整合为与右侧棋盘**等高对齐的左侧信息栏**：
     - 上区：当前模式/网格标识 + `COMBO ×N` 印刷印章；
     - 中区：大号目标值（数字/数学模式使用 `Georgia, serif`）；
     - 下区：细进度条 + 双列「用时 / 错误」数据；
     - 栏底：并排的「暂停 / 重开 / 返回」（含汉字提示按钮时自动换行），右侧空间完整留给饱满的棋盘。
   - 竖屏模式维持“顶部 HUD → 中部棋盘 → 底部操作栏”的单列流式布局。

2. **字体层级与材质统一**
   - 数字模式与数学模式的 `.grid button` 及结算 `#resultTime` 统一采用 `Georgia, "Times New Roman", serif` + `font-variant-numeric: tabular-nums`，延续首页封面九宫格的出版物气质。
   - 英文、汉字、拼音格子继续使用清晰无衬线字体，确保识别效率优先。
   - `.grid` 棋盘托盘统一用 `--grid-tray` 柔和浅底 + `1px solid var(--card-border)`，格子使用实体 `0 2px 0 var(--cell-edge)` 压边与按压下沉 `translateY(2px)`；已完成态平稳收暗缩入（`scale(0.96)`）。

3. **设置页视觉精修（`style.css` + `index.html`）**
   - 原生 `<select>` 设置 `appearance: none` + 内联 data-URI 细线向下箭头，统一控件材质。
   - 使用轻量小节标题与细分割线将长表单划分为 4 组：**「感官与主题」「训练与学科规则」「自定义词库」「数据管理」**，降低家长查找负担。

---

## 5. 涉及文件与兼容清单

| 文件 | 变更摘要 | 阶段 |
|---|---|---|
| `style.css` | 合并双轨样式、落地三套印刷 Token、去除扫光/发光、重构结算页与横屏 HUD、精修 `<select>` 与表单分组 | Phase 1 / 2 / 3 |
| `index.html` | 更新主题文案与 `theme-color`、调整结算页与设置页分组结构、引入 `ui-icons.js` | Phase 1 / 2 / 3 |
| `script.js` | 更新 `THEME_META_COLORS`、结算海报副标题/连击展示、成长与徽章渲染接入 SVG 图标 | Phase 1 / 2 |
| `ui-icons.js`（新增） | 9 等级 + 11 徽章 + 通用 UI 线性 SVG 图标映射表 | Phase 2 |
| `fx.js` | 印刷色板同步、去掉 `shadowBlur` 霓虹光球、纸片翻面礼花、柔和错误音效 | Phase 2 |
| `icon.svg` / `icon-*.png` / `apple-touch-icon.png` / `manifest.json` | 品牌 2×2 倾斜方块图标与 PWA 主题色统一 | Phase 1 |
| `sw.js` | `ASSETS` 加入 `./ui-icons.js`，`CACHE` 从 `schulte-v15` 递增至新版本 | Phase 1 / 2 |

---

## 6. 验收与回归检查标准

1. **逻辑与语法检查**：
   - `node --test tests/core.test.js` 全部通过；
   - `node --check script.js && node --check fx.js && node --check ui-icons.js` 无语法错误。
2. **视觉与多端走查（iPad 横屏 1024×768、竖屏 768×1024、窄屏 390×844）**：
   - 三套主题（纸墨靛蓝 / 午夜墨砚 / 林间纸页）下，首页、对局页（3×3 / 5×5 + 英文长词 + 看图找词）、结算页（含新纪录 + 升级 + 新徽章）、成长弹窗、设置页均无边界融底、文字截断或对比度不足；
   - 确认全站无残留扫光动画、红粉渐变条与强荧光扩散阴影；
   - 确认 `eyecare` 主题与 `fx-off` 模式下无任何粒子/抖动/闪烁。
3. **存储兼容与离线验证**：
   - 已有 `localStorage` 中 `theme: "aurora" | "neon" | "eyecare"` 和旧版 `eyeCare: true` 均可无损迁移；
   - 本地服务在线加载一次后断网刷新，确认新图标与 `ui-icons.js` 均可离线正常显示。
