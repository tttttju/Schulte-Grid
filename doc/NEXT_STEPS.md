# 项目进度与下一步实现方案

更新日期：2026-12-30

> **文档约定**：本项目除根目录 `README.md` 与 `LICENSE` 外，所有规划、设计与记录文档统一放置在 `doc/` 目录；`doc/README.md` 是文档索引，本文件（`doc/NEXT_STEPS.md`）作为项目进度跟踪的唯一统一文档。

## 0. 进度总览

| 状态 | 事项 | 说明 / 关联提交 |
|---|---|---|
| ✅ 已完成 | 拆分纯逻辑模块 `core.js` 并补充单元测试 | `tests/core.test.js`（`node --test`），提交 `41966f5` |
| ✅ 已完成 | 倒计时秒数持久化与成绩按秒数分桶 | 详见第 4 节，提交 `41966f5` |
| ✅ 已完成 | 设置项即时落盘、家长入口长按进度反馈、统一应用标题 | 提交 `41966f5` |
| ✅ 已完成 | 清理合并 `README.md` 并建立 `doc/` 文档目录 | 提交 `eff4d3f` |
| ✅ 已完成 | UI 与炫酷动效升级（双炫酷主题 + 柔和护眼 + 家长动效开关） | 详见 [doc/UI_UPGRADE_PLAN.md](UI_UPGRADE_PLAN.md)，提交 `2204aae`、`feccc34` |
| ✅ 已完成 | 数学模式自定义难度（小学 1–6 年级计算范围 + 家长配置） | 详见 [doc/MATH_CUSTOM_DIFFICULTY_PLAN.md](MATH_CUSTOM_DIFFICULTY_PLAN.md)，已实现预设、多选运算、数值上限、括号/小数、实时预览与 `custom` 成绩分桶 |
| ✅ 已完成 | 英语模式「中英翻译寻找」（看英找中 / 看中找英 + 词义映射） | 详见 [doc/ENGLISH_TRANSLATION_MODE_PLAN.md](ENGLISH_TRANSLATION_MODE_PLAN.md)，已实现三玩法切换、中英词库、自定义翻译词条、独立成绩桶与 1.3× 星级系数 |
| ✅ 已完成 | 汉字模式「看字找拼音」（看字找拼音 / 看拼音找字 + 同音去重） | 详见 [doc/CHINESE_PINYIN_MODE_PLAN.md](CHINESE_PINYIN_MODE_PLAN.md)，已实现三玩法切换、98 字带调拼音、数字声调转换、独立成绩桶与 1.3× 星级系数 |
| ✅ 已完成 | 英语模式「看图找单词」（离线 SVG/图片/Emoji 图像目标 + 防撞图） | 详见 [doc/ENGLISH_IMAGE_MODE_PLAN.md](ENGLISH_IMAGE_MODE_PLAN.md)，已实现 49 词唯一视觉标识、图像目标 HUD、自定义 Emoji、视觉键去重与独立成绩桶 |
| ✅ 已完成 | 英语考级词汇模式（KET / PET 词表 + 单元区间 + 掌握度与智能复习） | 详见 [doc/ENGLISH_CUSTOM_DIFFICULTY_PLAN.md](ENGLISH_CUSTOM_DIFFICULTY_PLAN.md)，已实现 `english-levels.js`（KET 1,870 词 / PET 新增 1,235 词）、单元选词、`schulte_vocab` 掌握度、三段进度条、独立成绩分桶与词汇徽章；原第 3 节「英文词库按难度分级」方案由该文档替代 |
| ✅ 已完成 | 视觉质感升级与去塑料感（统一纸墨印刷体系、三套主题重塑、结算页与横屏 HUD 重构、离线线性 SVG 图标） | 详见 [doc/VISUAL_REFINEMENT_PLAN.md](VISUAL_REFINEMENT_PLAN.md)，Phase 1–3 已完成，`CACHE` 升级至 `schulte-v16` |
| ✅ 已完成 | PET 词表配图词扩充到 150 个 | 已为 PET 词表补齐 12 个唯一配图词（138 → 150） |
| ✅ 已完成 | 最近成绩记录精确到分钟（`playedAt` + 兼容旧数据） | 详见第 5 节，新增 `formatScoreDate()` 与 `playedAt` |
| ✅ 已完成 | 暂停遮罩支持直接重开（`#overlayRestart`） | 详见第 6 节 |
| ✅ 已完成 | 游戏机制综合优化（P0–P2） | 经典常亮模式、0.1s 计时精度、5×5 星级与挑战/连击 XP 平衡、本局易错复盘卡、跨模式提示、25 字汉字 starter、超时词汇结算、每日 3 局目标、中段与学科/单元徽章（18 枚）、离线 TTS 朗读；`CACHE` 升级至 `schulte-v19` |
| ✅ 已完成 | Playwright E2E 自动化测试与 CI 模板 | 详见第 7 节：`package.json`、`playwright.config.js`、`tests/game.spec.js`（9 项全链路 E2E 用例）与 CI 模板 `doc/ci-test.yml.example` 已落地通过（需 `workflow` 权限时复制到 `.github/workflows/test.yml` 启用） |
| 🚧 进行中 | 离线发音音频（F5-TTS 预生成 + 系统朗读回退） | 详见第 10 节与 [doc/OFFLINE_AUDIO_PLAN.md](OFFLINE_AUDIO_PLAN.md)：播放链路、生成流水线与 Phase 1 音频 210 条（~1.1 MB）已落地，`CACHE` 升级至 `schulte-v20`；待真机验收、字母试听与自录音色统一 |
| ✅ 已完成 | 社交传播与可玩性三阶段升级 | 详见 [doc/VIRAL_PLAYABILITY_PLAN.md](VIRAL_PLAYABILITY_PLAN.md)：每日同盘、URL 挑战与幽灵进度、纸墨轨迹海报与 2× 回放、iPad 双人 PK、无尽街机、黑猩猩记忆、双色红黑、Stroop 色词与挑战词条；`CACHE` 升级至 `schulte-v22` |
| ✅ 已完成 | iOS 26 Liquid Glass（液态玻璃）全站视觉升级 | 详见 [doc/LIQUID_GLASS_UI_PLAN.md](LIQUID_GLASS_UI_PLAN.md)：日光琉璃 / 极夜琉璃 / 宣纸护眼三主题重塑、流动光场与菲涅尔镜面描边、水滴分段器、60fps 水晶棋盘、快捷日夜切换、战报与 PWA 图标同步；`CACHE` 升级至 `schulte-v24` |

## 1. 目标与基线

本阶段优先完成高实用性的体验改进，并把临时自测转化为可持续运行的自动化测试：

1. [ ] 英文词库按难度分级（第 3 节）。
2. [x] 倒计时秒数持久化（第 4 节，已在 `41966f5` 完成）。
3. [x] 最近成绩记录精确到分钟（第 5 节）。
4. [x] 暂停遮罩支持直接重开（第 6 节）。
5. [x] 自动化测试（Playwright E2E）正式纳入仓库并接入 CI（第 7 节；核心纯逻辑单元测试 `tests/core.test.js` 与端到端测试 `tests/game.spec.js` 均已完成）。

实施基线为当前 `feature/extensible-word-bank`（含可扩展词库与 `core.js` 拆分）。

本阶段不引入新的运行时依赖，不改变现有四种模式的核心玩法，也不破坏已有成绩与设置数据。

## 2. 交付拆分

### PR 1：英文分级与使用体验改进

包含第 3、5、6 节剩余功能。修改缓存中的运行时资源时，按 [回归与发布检查](#8-回归与发布检查) 从当前版本递增 `sw.js` 的 `CACHE`。

### PR 2：UI 与炫酷动效升级（✅ 已完成）

按 [doc/UI_UPGRADE_PLAN.md](UI_UPGRADE_PLAN.md) 实现三套主题（流光极光 / 星际霓虹 / 柔和护眼）、家长动效开关、3D 键帽与粒子/礼花/连击/动态音阶特效，并同步升级 `sw.js` 缓存版本。新增 `fx.js`，`core.js` 增加主题迁移与音阶纯函数及单元测试。

### PR 3：自动化测试与 CI

在现有 `tests/core.test.js` 基础上增加 Playwright E2E 开发依赖、端到端测试和 CI 配置，不修改游戏行为，无需提升 Service Worker 缓存版本。

### PR 4：数学自定义出题（✅ 已完成）

按 [doc/MATH_CUSTOM_DIFFICULTY_PLAN.md](MATH_CUSTOM_DIFFICULTY_PLAN.md) 实现数学模式自定义难度：年级预设、多选运算、数值上限、括号/一位小数、实时例题预览、`custom` 成绩分桶；`core.js` 增加归一化与自定义出题算法及单元测试，`CACHE` 升级至 `schulte-v6`。

### PR 5：英语翻译寻找（✅ 已完成）

按 [doc/ENGLISH_TRANSLATION_MODE_PLAN.md](ENGLISH_TRANSLATION_MODE_PLAN.md) 实现三种英语玩法、内置/自定义中英词条、严格一对一释义、独立成绩桶与 `1.3×` 星级时间系数；`CACHE` 升级至 `schulte-v7`。

### PR 6：汉字拼音配对（✅ 已完成）

按 [doc/CHINESE_PINYIN_MODE_PLAN.md](CHINESE_PINYIN_MODE_PLAN.md) 实现三种汉字玩法、98 字标准带调拼音、数字声调自动转换、同音字双维度去重、独立成绩桶与 `1.3×` 星级时间系数；`CACHE` 升级至 `schulte-v8`。

### PR 7：英语看图找词（✅ 已完成）

按 [doc/ENGLISH_IMAGE_MODE_PLAN.md](ENGLISH_IMAGE_MODE_PLAN.md) 实现图像目标 HUD、49 词唯一视觉标识（Emoji + 7 个内联 SVG）、自定义 Emoji、视觉键去重、独立成绩桶与 `1.3×` 星级时间系数；`CACHE` 升级至 `schulte-v9`。

### PR 8：英语考级词汇（✅ 已完成）

按 [doc/ENGLISH_CUSTOM_DIFFICULTY_PLAN.md](ENGLISH_CUSTOM_DIFFICULTY_PLAN.md) 一次性完成原 PR 1–5 的功能：`english-levels.js` 词表（KET 1,870 词 / PET 新增 1,235 词，合并后词与释义均唯一）、`englishConfig` 与单元切分选词、`schulte_vocab` 掌握度与智能复习、三段式进度条与首页摘要、结果页词汇统计、新掌握积分与 3 枚词汇徽章、看图找词配图补齐（两表合计 422 个配图词）；词条校验放宽为支持连字符与撇号；`CACHE` 升级至 `schulte-v13`。已知偏差：PET 表配图词 138 个（目标 150），见第 0 节待办。

### PR 9：视觉质感升级与去塑料感（✅ 已完成）

按 [doc/VISUAL_REFINEMENT_PLAN.md](VISUAL_REFINEMENT_PLAN.md) 分三阶段完成：`style.css` 全量重写为统一纸墨印刷体系（三套主题 Token、移除扫光/发光/玻璃模糊、实色主按钮与压边格子、结算海报与成长面板、横屏等高侧栏 HUD、设置页四分组与自绘下拉箭头）；新增离线线性 SVG 图标库 `ui-icons.js`（9 个等级图标 + 11 个徽章图标 + 通用 UI 图标）并接入成长横幅、结算页、成长弹窗与徽章列表；`fx.js` 同步印刷色板、去除 `shadowBlur`、纸片翻面礼花与 `triangle` 错误音；同步 `icon.svg` / `icon-*.png` / `apple-touch-icon.png` / `manifest.json` 品牌色与 PWA 主题色；`sw.js` 的 `ASSETS` 加入 `./ui-icons.js`、`CACHE` 升级至 `schulte-v16`。保留 `aurora` / `neon` / `eyecare` 与旧版 `eyeCare` 存储兼容。

各 PR 分开交付，便于功能回归、视觉走查和测试配置独立审查。

## 3. 英文词库按难度分级（已被替代）

> **本节方案已由 [doc/ENGLISH_CUSTOM_DIFFICULTY_PLAN.md](ENGLISH_CUSTOM_DIFFICULTY_PLAN.md) 的考级词汇模式替代并实现**：家长可直接选择 KET / PET 词表与单元区间，掌握度按单词记录，不再维护 `normal` / `hard` 难度词库。以下原文仅供追溯。

### 3.1 目标行为

| 难度 | 选词规则 |
|---|---|
| 简单 | 保持现有行为，固定使用 A–Z 字母，不使用单词 |
| 标准 | 从标准词库随机抽取，优先选择常见、较短单词 |
| 挑战 | 从挑战词库随机抽取，使用更长或更容易混淆的单词 |

自定义英文单词继续追加到当前难度词池，规则与现在一致；不额外增加按难度填写自定义词的界面。

### 3.2 数据结构

扩展 `words.js`，同时兼容当前按主题分类的旧结构：

```js
window.SCHULTE_WORDS = {
  english: {
    normal: [
      "apple", "ball", "cat", "dog"
      // 其余常用词，至少 25 个不重复单词
    ],
    hard: [
      "umbrella", "xylophone", "adventure", "butterfly"
      // 其余挑战词，至少 25 个不重复单词
    ]
  },
  chinese: {
    // 保持现有结构
  }
};
```

兼容策略：

- 存在 `normal` / `hard` 分类时，按当前难度读取对应分类。
- 旧数据只有 `common` 或其他主题分类时，回退为合并所有英文分类，保证升级前创建的词库仍可使用。
- 某难度有效词不足 25 个时，先用其他英文分类补齐，再随机抽取；不能生成少于 `size × size` 的格子。
- 所有候选词统一 trim、英文转小写、去重；最终显示仍遵循“大写/小写”设置。
- 自定义英文词在内置词合并后追加并再次去重。

实现上将 `getEnglishPool()` 改为接收难度参数，集中处理难度选择、旧结构回退、数量补齐和自定义词合并，避免把规则散落在 `generateSequence()` 中。

### 3.3 内容与边界

- `normal`、`hard` 各准备至少 25 个不重复单词，保证 5×5 盘面无重复。
- 不为追求难度加入生僻或不适合儿童的词。
- 英文简单难度仍不受自定义词库影响。
- 汉字词库行为不变。

### 3.4 验收标准

- 新标准结构下，普通与挑战难度分别只从目标词池及其补齐词池抽词。
- 旧 `common` 结构无需修改即可正常游戏。
- 两种难度各连续生成 20 局 5×5，每局均为 25 格、25 个唯一值。
- 自定义词仍可进入标准/挑战词池；非法与重复条目仍被过滤。

## 4. 倒计时秒数持久化（✅ 已完成）

### 4.1 实现方案

- 在 `schulte_settings` 中增加 `countdownSeconds` 字段。
- `loadSettings()` 读取并校验该字段，`applySettingsToUI()` 同步到首页输入框。
- 抽出统一的 `normalizeCountdownSeconds(value)`：转换为数字，非有限值回退为 60，取整后限制在 10～300。
- 首页倒计时输入框 `change` 时更新 `state.countdownSeconds`，并立即调用 `saveSettings()`。
- `startTimer()` 开始前再读取已规范化的值，避免异常状态进入计时逻辑。

保存示例：

```json
{
  "soundOn": true,
  "difficulty": "normal",
  "case": "upper",
  "eyeCare": false,
  "countdownSeconds": 90,
  "customEnglish": [],
  "customChinese": []
}
```

旧设置没有该字段时使用默认值 60，不做额外数据迁移。

### 4.2 验收标准

- 设置为 90 秒并刷新页面，首页仍显示 90，倒计时从 01:30 开始。
- 输入小于 10、大于 300、空值、非数字时分别被限制或回退。
- 旧版本设置可正常加载，其他设置和自定义词库不丢失。
- `localStorage` 不可用时仍可正常开始游戏。

## 5. 最近成绩精确到分钟

### 5.1 数据兼容方案

新成绩在 `saveScore()` 中增加时间戳：

```js
{
  time,
  errors,
  timeout,
  difficulty,
  playedAt: Date.now(),
  date: new Date().toLocaleDateString()
}
```

保留原 `date` 字段以兼容旧记录。新增 `formatScoreDate(entry)`：

- 有有效 `playedAt` 时，按本地时区显示“年/月/日 时:分”，使用 24 小时制。
- 只有旧 `date` 字段时，继续显示旧日期。
- 两个字段都无效时显示“时间未知”，不抛出异常。

只修改“最近 10 次”的展示，最佳成绩比较逻辑不变；时间先后仍由数组顺序决定，不靠格式化字符串排序。

### 5.2 验收标准

- 同一天连续完成两局，最近记录可凭时分区分。
- 升级前保存的旧记录仍正常显示，不出现 `Invalid Date`。
- 最佳成绩、超时标记、错误次数和难度分组保持不变。
- 不同时区下时间戳按设备本地时间显示。

## 6. 暂停遮罩支持直接重开

### 6.1 实现方案

在暂停遮罩中、位于“继续”和“返回首页”之间增加：

```html
<button id="overlayRestart" class="ghost-btn full-width">重新开始</button>
```

按钮绑定现有 `restartGame()`，复用 `startGame()` 的状态重置能力，不复制一套重开逻辑。重开后应：

- 隐藏暂停遮罩并清除暂停时间。
- 停止旧计时器，创建新序列与新目标。
- 当前进度、错误数、罚时和用时全部归零。
- 保留当前模式、网格、计时方式和难度。
- 不保存被放弃的对局成绩。

### 6.2 验收标准

- 正计时和倒计时中均可暂停后直接重开。
- 重开后遮罩消失、错误为 0、计时重新从初始值开始。
- 连续多次“暂停 → 重开”不会出现多个计时器或计时加速。
- “继续”和“返回首页”原行为不变。

## 7. 自动化测试与 CI

本节为待实施方案。当前可执行的测试见 [回归与发布检查](#8-回归与发布检查)。

### 7.1 测试技术选型

采用 Playwright Test + Chromium：

- 游戏仍保持零运行时依赖，Playwright 只作为开发依赖。
- 测试通过 HTTP 访问页面，覆盖 `words.js` 加载和 Service Worker 场景，避免 `file://` 与线上行为差异。
- 每个测试使用独立浏览器上下文，避免 `localStorage` 和 Service Worker 缓存互相污染。

新增文件：

```text
package.json
package-lock.json
playwright.config.js
tests/game.spec.js
.github/workflows/test.yml
.gitignore
```

`package.json` 提供：

```json
{
  "scripts": {
    "test": "playwright test",
    "test:headed": "playwright test --headed",
    "test:report": "playwright show-report"
  }
}
```

Playwright 配置使用单一 worker，在 CI 失败时保留 trace 和截图。测试服务器可使用 `python3 -m http.server`，由 Playwright 的 `webServer` 自动启动和关闭。

### 7.2 必测用例

1. 首页四种模式与网格选择正常显示。
2. 数字 4×4 完整对局可结算，错误数、最近记录和最佳成绩正确。
3. 正计时暂停期间显示不增长，恢复后不会把暂停时长计入成绩。
4. 标准难度点错增加 2 秒，错误计数同步增加。
5. 倒计时超时显示“时间到！”、无星星，最近记录带超时标记。
6. 数学模式按目标算式结果点击可完成；三种难度批量生成的算式结果均正确。
7. 英文两种难度按新词池抽词，旧词库结构回退正常。
8. 汉字 5×5 每局 25 个唯一值。
9. 自定义英文/汉字词通过校验、合并、去重、刷新持久化及清空流程。
10. 倒计时秒数刷新后保留，边界输入被规范化。
11. 新旧成绩记录均能正确显示时间。
12. 暂停遮罩重开后所有对局状态归零。
13. 页面脚本无未捕获异常，所有引用的 DOM id 均存在。

暂停和倒计时测试优先使用 Playwright Clock 控制 `Date.now()` 与定时器，减少真实等待和 CI 抖动；无法虚拟化的场景再使用短时间真实等待。

### 7.3 GitHub Actions

`.github/workflows/test.yml` 在 `push` 和针对 `main` 的 `pull_request` 时运行：

1. 检出代码。
2. 使用 Node.js 22。
3. 执行 `npm ci`。
4. 执行 `npx playwright install --with-deps chromium`。
5. 执行 `npm test`。
6. 失败时上传 Playwright 报告、trace 和截图。

`.gitignore` 至少忽略：

```text
node_modules/
test-results/
playwright-report/
.DS_Store
```

Playwright 合入后，在 README 补充端到端测试命令和 Chromium 安装步骤。

## 8. 回归与发布检查

每个 PR 合并前完成：

- `node --check core.js`、`node --check script.js`、`node --check words.js`、`node --check sw.js`。
- 运行 `node --test tests/core.test.js`，确认核心逻辑单测通过。
- iPad 横屏 1024×768 和竖屏 768×1024 各完成一次人工冒烟。
- 数字、数学、英文、汉字各完成一局；检查暂停、重开、超时和返回首页。
- 使用旧版 `localStorage` 数据启动，确认设置与成绩兼容。
- 修改缓存中的运行时资源时，从当前版本递增 `sw.js` 的 `CACHE`，将新增离线资源加入 `ASSETS`。按 [iPad 真机与离线验证](../README.md#ipad-真机与离线验证) 检查更新和断网重开。
- 不提交临时截图、浏览器配置、测试报告或自测临时页面。

## 9. 本阶段暂不实现

以下内容保留到后续迭代，避免本阶段范围膨胀：

- 数学“格内算式”和“算式—答案配对”模式。
- 按词库分类或年级练习、中文释义、发音与 TTS。
- 成绩趋势图、账号、云同步与多设备数据共享。
- 完整键盘导航、焦点管理和系统性无障碍审计。
- 按数学题型分别标定更精细的星级时间阈值。

## 10. 离线发音音频（🚧 Phase 1 已生成，待真机验收）

按 [doc/OFFLINE_AUDIO_PLAN.md](OFFLINE_AUDIO_PLAN.md) 实施，当前进度：

**已完成（2026-12-21）：**

- 播放链路：`core.js` 新增 `speechAudioUrl(kind, key)`（路径编码与文件名同规则，非法 key 返回 `null`）；`fx.js` 新增 `playClip` / `preloadClip`，`stopSpeech()` 同时停音频与 `speechSynthesis`；`script.js` 朗读优先播放预生成音频、缺失或失败回退系统 TTS，开局对本局目标键预载；设置页文案更新；`sw.js` `CACHE` → `schulte-v20`（音频按需入缓存，不进 `ASSETS`）。全部纳入单元测试（61 例全绿）。
- 生成流水线入库：`scripts/gen-audio/` 下 `extract_corpus.js`（语料提取 + `--batch` 组装）、`run_batch.sh`（seed 42 基线生成、增量跳过、ffmpeg 统一转 mp3 单声道 32 kbps；`find` 管道内 ffmpeg 必须 `-nostdin`，否则会吞掉管道字节流截断文件名）、`trim_letters.py`（字母引导句裁尾词）、`regen_by_asr.py`（QC 驱动多种子重生成）、`qc_check.py`（ffprobe 全量体检 + 可选 `--asr-cmd` ASR 回环）。
- 参考音色：维护者自录前暂以公有领域录音代替（`refs/README.md` 有来源与许可记录）——英文为 LibriVox《Peter Rabbit》朗读片段、中文为 LibriVox 鲁迅《朝花夕拾》朗读片段；后续自录后覆盖同名文件全量重生成即可。
- **Phase 1 音频已生成并提交**：`audio/` 共 210 条（en 49 / zh 135 / letter 26），约 1.1 MB；`scripts/gen-audio/seed_map.json` 记录每条实际采用的 seed（多数为 42，QC 换种子重生成条目单独记录）保证可复现。

**质检结论（ffprobe 全量通过；ASR 回环使用 whisper，见下）:**

- ffprobe 体检 210/210 通过（时长 0.3–3.0 s、体积、单声道 mp3）。
- Whisper（small/medium）对孤立 <1.5 s 单词/单字听写幻觉率高，逐条回环仅作「高精度接受」判据：不匹配 → 换 seed（1–11）重生成再验，多 seed 仍失败的英文词改用「`The word is X.` 引导句合成 + 按 Whisper 词级时间戳裁尾词」（box 曾因固定 +0.10 s 容差裁掉尾音 /s/，已改为裁到音频结尾）。
- 中文单字以**整序列拼接听写**复核：135 字序列识别与词库逐字基本一致，差异几乎全部为同音字（虹→红、城→橙、脆→翠、素→速等，读音实际正确）；whisper 无提示时对孤立声调字倾向别字（用 `initial_prompt` 可纠正识别），声调精度需人耳复核。
- 字母 26 条经引导句裁剪后时长 0.36–0.5 s，ASR 对孤立字母不可靠，**全部待人工试听**（方案 PR 3）。

**待完成：**

1. 维护者试听抽查（重点：字母 26 条、英文 `ball/box/cloud/car/kite` 等 QC 重生成条目、汉字声调），不达标条目按 `build/manual_review.json` 流程重生成。
2. 维护者自录参考音色（`refs/README.md`），替换后全量重生成以统一音色。
3. iPad 真机验收方案第 11 节（断网重开、开关静音、回退朗读、点对节奏）。
4. Phase 2（KET/PET 增量 3,062 条）在 Phase 1 真机验收后进行。
