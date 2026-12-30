# iOS 26 Liquid Glass（液态玻璃）视觉体系升级方案

更新日期：2026-12-30  
状态：✅ 已实现（2026-12-30，`CACHE` 升级至 `schulte-v24`）  
关联总进度：[doc/NEXT_STEPS.md](NEXT_STEPS.md)  
前置参考：[doc/VISUAL_REFINEMENT_PLAN.md](VISUAL_REFINEMENT_PLAN.md)、[doc/UI_UPGRADE_PLAN.md](UI_UPGRADE_PLAN.md)

---

## 1. 背景与目标

上一轮视觉精修（`VISUAL_REFINEMENT_PLAN.md`）将界面统一为「纸墨活字」哑光风格，解决了早期样式割裂问题，但整体气质偏向静态出版物，在 iPad 大屏上仍缺乏现代苹果生态的通透光感与“一眼惊艳”的交互质感。

本方案将全站视觉语言全面升级为 **iOS 26 Liquid Glass（液态玻璃）体系**，并兼顾舒尔特方格最核心的两个硬约束——**极速扫视清晰度**与 **iPad Safari 60fps 流畅度**：

1. **真实分层光学质感**：彻底告别早期“白底叠灰半透明”的廉价毛玻璃，采用「流动高明度光场底景 + 高饱和背景模糊（`blur(26px) saturate(195%)`）+ 方向性菲涅尔镜面描边（`mask-composite: exclude`）+ 曲面顶光与动态追光」四层结构。
2. **全站统一无断层**：覆盖首页封面与控制台、每日同盘、对局 HUD 与棋盘、结算成绩单与眼动轨迹卡、成长横幅与徽章陈列柜、设置页、暂停弹层、面对面双人 PK、战报海报（`poster.js`）、粒子礼花（`fx.js`）以及 PWA 图标。
3. **护眼与性能零妥协**：
   - 保留三套主题存储键值（`aurora` / `neon` / `eyecare`）及旧版 `eyeCare` 迁移逻辑 100% 兼容；
   - `aurora`（默认）升级为 **「日光琉璃」**，`neon` 升级为 **「极夜琉璃」**，`eyecare` 保持零模糊、零动效、零粒子的 **「宣纸护眼」** 哑光模式；
   - 棋盘仅在托盘层启用 `backdrop-filter`，25 枚方格采用多层镜面渐变与内高光倒角，避免 iPad Safari 嵌套 25 个模糊图层导致掉帧。

---

## 2. WebKit / iPad Safari 技术边界与实现策略

iOS 26 原生 SwiftUI 的实时光线折射（GPU Raytraced Displacement）目前在 Safari WebKit 中无法通过 CSS 原生调用（`backdrop-filter: url(#svgFilter)` 当前仅 Chromium 支持）。针对 iPad Safari，采用以下纯标准 Web 组合还原约 85–90% 的液态玻璃观感：

| 视觉特征 | 实现方式 | iPad Safari / Chromium 表现与降级 |
|---|---|---|
| **多色雕塑级液态光带底景** | `#ambientBg` 内联高对比度矢量 `<svg class="ambient-wallpaper">`（冷暖双色曲面折光丝带 + 高光光脊 + 深景光球），仅做低频 GPU `transform` 漂移；`body` 背景透明确保底景完整透出；对局（`body.is-playing`）自动降噪收敛 | 视网膜屏无限清晰、零 JS 帧循环开销；`eyecare` / `fx-off` / `prefers-reduced-motion` 自动静止或隐藏 |
| **极清低不透明真玻璃 + Snell 边缘透镜折射** | 无偏色 4%–20% 低不透明玻璃体 + `-webkit-backdrop-filter: blur(26px) saturate(195%) brightness(1.05)`；在 Chromium 自动通过 Canvas 生成 Snell 凸透镜边缘法线图并接入 SVG `<feDisplacementMap>`（配合 `edgeMode="duplicate"` 消除暗角） | Chromium 呈现真实曲面玻璃边缘折射弯曲；iPad Safari 无缝回退原生硬件加速高饱和模糊，零降级闪烁 |
| **双色棱镜菲涅尔描边与追光** | `::before` 伪元素配合 `padding: 1.5px` + `-webkit-mask-composite: xor` / `mask-composite: exclude`，呈现左上冷青白/右下暖金白棱镜切边；轻量 `pointermove` 驱动卡片镜面焦散追光 | 完美替代平淡边框，且彻底去除老式半圆糖果反光切线 |
| **透明水滴放大滑块与宝石学科徽标** | `.segmented-pill` 升级为透明高折光水滴胶囊与弹簧缓动；4 大学科图标升级为蓝/橙/绿/玫红 4 色晶透液态宝石徽标 | 覆盖首页与设置页全部分段选择器 |
| **无接缝雕刻水晶方格（防掉帧）** | `.grid` 托盘单层毛玻璃，`.grid button` 采用通体无接缝斜向镜面渐变 + 双层立体阴影 + 锐利纯白高反差字形，点对后化作深凹微雾印记 | 5×5 盘面保持 60fps 且极速扫视清晰度拉满 |

---

## 3. 三套主题 Token 规划

通过 `:root[data-theme="..."]` 驱动三套主题，保持 `localStorage` 键值不变：

| 维度 | 日光琉璃（`aurora`，默认） | 极夜琉璃（`neon`，暗色） | 宣纸护眼（`eyecare`，护眼） |
|---|---|---|---|
| **核心气质** | 明亮通透日光液态玻璃，晴空蓝/鸢尾紫/暖阳橙流动光场 | 深空午夜烟熏玻璃，深蓝/冰青/星紫极光光场 | 零模糊、零动效哑光淡青宣纸，低蓝光久看不累 |
| **底色基底** | `#dce9ff`（天蓝—淡紫渐变） | `#070b18`（午夜蓝黑渐变） | `#ecefe4`（静态暖青宣纸） |
| **文字主色 / 辅色** | `#0f172a` / `rgba(15,23,42,0.62)` | `#f8fafc` / `rgba(226,232,240,0.68)` | `#243026` / `#5d6b5e` |
| **主交互色（CTA）** | `#007aff → #5856d6` 液态蓝紫 | `#38bdf8 → #818cf8` 冰青星蓝 | `#376146` 沉稳松绿 |
| **玻璃表面** | 48–64% 高明度半透明白 + `blur(26px) saturate(195%)` | 8–18% 烟熏深透玻璃 + `blur(28px) saturate(185%)` | 不透明 `#f8f7ef`（关闭 `backdrop-filter`） |
| **方格材质** | 72–88% 透亮白水晶键帽 + 弯月顶光 | 12–22% 深空水晶键帽 + 冰青边光 | 哑光暖白实体键帽 |
| **快速日夜切换** | 页头提供一键日/夜琉璃切换胶囊（`#themeQuickToggle`） | 同左，一键回切日光琉璃 | 家长开启护眼后自动隐藏快捷切换，防止儿童误切 |
| `meta[name="theme-color"]` | `#dce9ff` | `#070b18` | `#ecefe4` |

---

## 4. 模块改动与交付清单

| 文件 | 变更内容 |
|---|---|
| `index.html` | 在 `#ambientBg` 中放置 4 个轻量光场节点；页头新增快捷日/夜琉璃切换胶囊 `#themeQuickToggle`；更新设置页三套主题文案与说明；同步 `theme-color` 与封面默认副标题 |
| `style.css` | 全量重构为 iOS 26 Liquid Glass 设计体系：三套主题 Token、流动光场与对局降噪、通用菲涅尔玻璃材质与追光高光、悬浮药丸页头与底部工具坞、水滴滑动分段器、四版画琉璃封面、雕刻水晶方格（含双色/Stroop/记忆翻面/微光手电/双人 PK 适配）、琉璃成绩单与徽章陈列柜、横竖屏响应式精修 |
| `script.js` | 更新 `THEME_META_COLORS` 与 `LESSON_PREVIEWS` 文案；接入 `#themeQuickToggle` 快捷日夜切换（护眼模式自动隐藏以尊重家长锁定）；为玻璃容器添加轻量指针追光更新（受 `fxOn` 与非 `eyecare` 控制） |
| `fx.js` | 同步「日光琉璃」「极夜琉璃」粒子与礼花色板，保持护眼模式零粒子与 `prefers-reduced-motion` 兼容 |
| `poster.js` | 同步三套主题的 900×1260 战报海报与眼动轨迹预览配色（日光琉璃清爽天蓝光感、极夜琉璃深空冰青、宣纸护眼暖纸） |
| `icon.svg` / `icon-192.png` / `icon-512.png` / `apple-touch-icon.png` / `manifest.json` | 升级为 iOS 26 液态玻璃质感 2×2 晶格品牌图标并重新导出各尺寸 PNG，同步 PWA 主题色 |
| `sw.js` | 递增 `CACHE` 版本至 `schulte-v24` |

---

## 5. 验收标准

1. **核心单测与语法**：`node --test tests/core.test.js` 全绿；`node --check script.js fx.js poster.js sw.js` 无报错。
2. **全链路 E2E 测试**：`npm test`（Playwright 全部用例）通过，并补充快捷主题切换与护眼锁定行为回归验证。
3. **多端多主题视觉走查**：在 iPad 竖屏（768×1024）与横屏（1024×768）下，覆盖「日光琉璃」「极夜琉璃」「宣纸护眼」三套主题，核查首页、对局（含 5×5 / 汉字 / 英文 / Stroop / 记忆翻面）、结算页、成长弹窗、设置页与双人 PK，确认无边界融底、文字对比度达标、无布局截断或重叠。
4. **兼容性与离线**：旧版 `localStorage`（`theme` / `eyeCare` / 历史成绩）无损加载；`sw.js` 新缓存版本可离线正常运行。
