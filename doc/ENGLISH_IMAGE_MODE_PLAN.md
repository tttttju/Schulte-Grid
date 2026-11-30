# 英语模式「看图找单词」图像功能实现方案

更新日期：2026-11-30  
关联总进度：[doc/NEXT_STEPS.md](NEXT_STEPS.md)  
关联方案：[doc/ENGLISH_TRANSLATION_MODE_PLAN.md](ENGLISH_TRANSLATION_MODE_PLAN.md)

## 1. 背景与目标

在英语模式中新增 **「看图找单词」（`img2en`）** 玩法：顶部「目标」区域展示直观清晰的物体/场景图像（不显示英文单词），下方舒尔特方格中展示待选择的英文单词，孩子看图联想词汇后点击对应单词格。

设计目标：
1. **100% 纯离线可用**：不依赖任何外部图床或在线 API，断网及 iPad 主屏幕 PWA 模式下瞬时加载、零裂图。
2. **全内置词库无歧义覆盖**：现有 49 个内置英文词多为具象名词与颜色，为每个词配备独一无二、儿童易识别的图像，绝不撞图。
3. **渐进式图像架构**：采用 **本地高清 SVG / 图片优先 + 系统彩色 Emoji 兜底** 的双层渲染机制，既能零体积快速落地，也方便随时替换为定制手绘插画。
4. **复用现有对局架构**：复用 `sequence`（格子内容与判定值）与 `targetLabels`（顶部展示内容）分离机制，保持零第三方依赖与旧数据完全兼容。

---

## 2. 图像资源方案选型（离线优先）

采用 **统一图像渲染层（`image` > 内置 SVG > `icon` Emoji）**：

| 层级 | 载体 | 适用场景 | 优点 |
|---|---|---|---|
| **L1：本地图片** | `assets/words/<word>.svg`（或 `.webp`/`.png`） | 后续替换的高清手绘卡通插画 | 视觉最精美、全平台一致；纳入 `sw.js` 离线缓存 |
| **L2：内联 SVG 图形库** | `word-icons.js`（纯矢量 `<svg>` 字典） | Emoji 表达不准确或容易撞图的词（如 `green` 绿色块、`xylophone` 木琴、`yoyo` 悠悠球、`desk` 书桌、`quilt` 被子、`jelly` 果冻、`river` 河流、`grass` 草地、`nest` 鸟巢） | 单张仅 ~0.5–1.5 KB，矢量无损高清，无平台差异 |
| **L3：彩色 Emoji** | 词条 `icon` 字段（如 `🍎`、`🐱`、`🚂`） | iPad Safari 下 Apple Color Emoji 本身即高分辨率彩色立体插画；也便于家长自定义词直接配图 | 零体积、零维护成本、天然离线 |

**防裂图兜底**：渲染 `<img>` 时监听 `onerror`，一旦图片缺失自动无缝降级到 L2 SVG 或 L3 Emoji，确保对局永不中断。

---

## 3. 词库数据结构与自定义扩展

### 3.1 内置词库（`words.js` + 可选 `word-icons.js`）
与 [英语翻译方案](ENGLISH_TRANSLATION_MODE_PLAN.md) 共享统一的词条对象结构，新增 `icon` 与可选 `image` 字段：

```js
window.SCHULTE_WORDS = {
  english: {
    common: [
      { word: "apple", zh: "苹果", icon: "🍎" },
      { word: "ball", zh: "球", icon: "⚽" },
      { word: "cat", zh: "猫", icon: "🐱" },
      { word: "green", zh: "绿色", svgKey: "green" },
      { word: "car", zh: "汽车", icon: "🚗", image: "assets/words/car.svg" }
      // ... 49 个内置词全部具备唯一视觉标识，确保 5×5 满格无重复、无撞图
    ]
  }
};
```

**图像唯一性约束**：
- 49 个内置词的视觉标识（`image` / `svgKey` / `icon`）两两互不重复（例如 `ocean` 用 `🌊`、`river` 用独立河流 SVG、`rain` 用 `🌧️`、`cloud` 用 `☁️`，绝不共用同一图标）。
- 抽词时按 `word` 和视觉键 `visualKey` 做**双维度去重**，杜绝一局内出现两个不同单词对应同一图像。

### 3.2 家长自定义词库配图（`#customEnglish`）
无需复杂的图片管理界面，家长在设置页「自定义英文单词」中直接用 Emoji 即可为自定义词配图，兼容以下格式：

```text
rocket=火箭|🚀
rocket 🚀
star=星星
```

- 包含 Emoji（或 `|emoji`）的自定义词条自动进入「看图找词」词池；
- 未配图的纯文字自定义词仍用于「找相同词 / 中英翻译」，在「看图找词」中自动跳过，不影响正常开局。

---

## 4. 玩法入口与顶部图像 HUD 设计

### 4.1 首页入口
在首页选中「英文模式」时展开的「英文玩法」分段控件中提供：
- `找相同词`（`match`，默认）
- `看英找中`（`en2zh`）
- `看中找英`（`zh2en`）
- **`看图找词`（`img2en`）**

所有难度（含简单难度）在 `img2en` 模式下均使用带图像的单词池；**简单难度**可选择在图像旁以小号副标题附带中文提示（如 `🍎 苹果`）降低低龄儿童认知门槛，**标准 / 挑战难度**纯看图不提示文字。

### 4.2 顶部目标区域 UI（`index.html` / `style.css`）
- 将 `.game-target` 内的 `#targetValue` 升级为可承载纯文本或图像徽章的容器：
  - **文字模式**：保持现有单行文本显示。
  - **看图模式（`.game-target.is-image-target`）**：
    - 渲染一个 `56×56px`（iPad 大屏可至 `64×64px`）圆角图像卡片 `.target-visual`（适配 `aurora` / `neon` / `eyecare` 三套主题背景与边框）。
    - 内部按优先级安全渲染 `<img>`（带 `alt=""` 避免辅助文本泄题或截断） / 内联 `<svg>` / 大号 Emoji（`font-size: 40px; line-height: 1`）。
    - 每次切换目标时保持 `.is-popping` 弹跳入场动效。
- **iPad 横屏高度预算**：
  - 图像目标框使 `game-header` 高度增加约 `24px`，在 `body.is-image-target` 下将横屏网格最大尺寸微调为 `calc(100vh - 296px)`，确保 `1024×768` 横屏下 `5×5` 网格依然一屏完整无滚动。

---

## 5. 核心逻辑与计分规则（`core.js` / `script.js`）

### 5.1 复用 `sequence` + `targetLabels`（扩展为结构化目标项）
- `state.sequence`：仍存放棋盘上显示的英文单词（遵守大小写设置，如 `APPLE`），`createGrid()` 与 `handleCellClick()` 的点击判定逻辑**零改动**！
- `state.targetItems`（或兼容原 `targetLabels`）：
  - 普通文字模式：`{ type: "text", text: "APPLE" }`
  - 看图找词模式：`{ type: "image", image, svgKey, icon, hint: difficulty === "easy" ? zh : "" }`
- `updateTarget()` 根据 `targetItem.type` 决定用纯文本渲染还是图像徽章渲染（严格使用 DOM API 创建节点，禁止未转义拼接 `innerHTML`）。

### 5.2 成绩分桶与星级时间系数
- **成绩键（`scoreKeyFor`）**：`img2en` 使用独立键名（如 `english_img2en_4_countup_normal`、`english_img2en_4_countdown_60_normal`），首页最佳成绩卡片标题显示 `英文(看图找词)`，不污染其他玩法榜单。
- **星级时间系数（`calculateStars`）**：看图辨物再找单词多一步视觉-词汇联想，时间系数放宽为 **`1.3×`**（与翻译/拼音模式保持一致）。

---

## 6. 改动文件清单与验收标准

| 文件 | 改动内容 |
|---|---|
| `words.js` | 为 49 个内置英文词补齐唯一 `icon` / `svgKey`（及可选 `image` 路径） |
| `word-icons.js`（新增） | 轻量离线矢量 SVG 图标字典（覆盖 Emoji 易混淆或表现不佳的词条） |
| `core.js` | `normalizeEnglishStyle` 增加 `"img2en"`；新增 `mergeEnglishEntries(..., { requireVisual: true })`（按 `word` 与视觉键双去重）；扩展 `generateEnglishRound`、`scoreKeyFor`、`calculateStars`（`1.3×`） |
| `index.html` | 英文玩法分段控件增加「看图找词」选项；引入 `<script src="word-icons.js"></script>` |
| `style.css` | 新增 `.target-visual` 图像目标徽章样式、三套主题适配、横屏 `body.is-image-target` 高度微调 |
| `script.js` | 升级 `updateTarget()` 支持渲染图像目标（含 `onerror` 降级与简单难度可选中文小字提示），接入 `img2en` 成绩卡片展示 |
| `sw.js` | `ASSETS` 加入 `./word-icons.js`（及后续新增的 `assets/words/*` 图片），提升 `CACHE` 版本号 |
| `tests/core.test.js` | 补充 `img2en` 双维度去重（防撞图）、自定义 Emoji 解析、对局生成（`sequence` 为英文单词、`targetItems` 为图像）、成绩键与 `1.3×` 星级系数单元测试 |

### 验收标准
1. 选择「英文模式 → 看图找词」开局：顶部清晰显示图像（不暴露英文单词），下方方格为英文单词（遵循大小写设置），点击对应单词判对、点错判错。
2. 连续生成 20 局 `5×5` 看图对局，每局 25 格的英文词与图像标识均严格唯一、无撞图、无空白。
3. 断网状态下（PWA 离线模式）所有内置图像（SVG + Emoji）正常显示，无网络报错或裂图。
4. iPad 横屏（`1024×768`）与竖屏（`768×1024`）下，带图像目标框的 `5×5` 网格一屏完整呈现，无需滚动。
5. 旧版词库与历史成绩 100% 兼容，`node --test tests/core.test.js` 全部通过。
