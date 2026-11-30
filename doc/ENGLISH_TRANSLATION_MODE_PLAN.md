# 英语模式「中英翻译寻找」实现方案

更新日期：2026-11-30  
关联总进度：[doc/NEXT_STEPS.md](NEXT_STEPS.md)

## 1. 背景与目标

当前英语模式仅支持「寻找相同字母/单词」，偏向视觉字符匹配。新增**翻译寻找玩法**后，可将注意力训练与英语词汇记忆结合起来：

1. **三种英语玩法自由切换**
   - **找相同词（`match`，默认）**：保留现有行为（简单为 A–Z 字母，标准/挑战为单词同词匹配）。
   - **看英找中（`en2zh`）**：顶部目标显示英文单词（如 `APPLE`），在方格中寻找对应的汉语翻译（如 `苹果`）。
   - **看中找英（`zh2en`）**：顶部目标显示汉语词义（如 `苹果`），在方格中寻找对应的英文单词（如 `APPLE`）。（与 `en2zh` 共用同一套词义映射数据，零额外词库成本。）
2. **无缝兼容现有词库与架构**：完全兼容原有字符串数组格式的内置词库与家长自定义词库，复用现有 `sequence` + `targetLabels` 分离机制，不破坏旧成绩与旧设置。
3. **严格防歧义**：同一局内保证英文词与中文释义严格一对一唯一，避免不同英文词映射到相同中文造成误判。

---

## 2. 交互与入口设计

### 2.1 首页快捷切换（随英文模式条件展开）
参照「倒计时模式展开秒数输入框」的交互习惯，在首页选择「英文模式」时，模式选择栏下方平滑显示「英文玩法」分段控件（切换至其他模式时隐藏）：

- `找相同词`（`match`，默认）
- `看英找中`（`en2zh`）
- `看中找英`（`zh2en`）

选择后立即持久化至 `schulte_settings.englishStyle`，并同步刷新首页「最佳成绩」卡片。

### 2.2 简单难度的规则
- `match`（找相同词）：维持原规则，简单难度出 A–Z 字母，标准/挑战出单词。
- `en2zh` / `zh2en`（翻译模式）：字母没有汉语词义，因此**所有难度（含简单）**均从带中文释义的英文单词池抽取；若后续合入「英文词库按难度分级」，简单/标准优先用基础高频词，挑战用进阶词。

---

## 3. 词库数据结构与兼容策略

### 3.1 内置词库（`words.js`）
将 `window.SCHULTE_WORDS.english` 中的词条升级为 `{ word, zh }` 对象数组，同时读取函数兼容旧版纯字符串数组：

```js
window.SCHULTE_WORDS = {
  english: {
    common: [
      { word: "apple", zh: "苹果" },
      { word: "ball", zh: "球" },
      { word: "cat", zh: "猫" },
      { word: "dog", zh: "狗" }
      // 现有 49 个内置单词全部补齐 1–3 字简短、互不重复的儿童友好中文释义
    ]
  },
  chinese: {
    // 保持不变
  }
};
```

**内置释义编写规范**：
- 每个词条的 `zh` 控制在 **1–3 个汉字**（如 `umbrella → 雨伞`、`xylophone → 木琴`），保证 `5×5` 网格大字清晰不换行。
- 内置词库中确保每个 `word` 和每个 `zh` 均互不重复，且至少 25 条以上，保证 `5×5` 满格无重复。

### 3.2 家长自定义词库（`#customEnglish`）
无需新增输入框，直接增强现有「自定义英文单词」文本框的解析能力：

- **兼容旧写法**：`rocket`（无翻译，仅进入 `match` 同词模式）。
- **新增带翻译写法**（每行一条，支持 `=` / `:` / `：` / 空格 分隔）：
  ```text
  rocket=火箭
  planet:行星
  dolphin 海豚
  ```
- **校验规则**：
  - 英文部分：`^[a-z]{1,20}$`（不区分大小写，内部统一转小写）；
  - 中文部分（可选）：`^[㐀-鿿]{1,6}$`；
  - 状态提示 `#wordBankStatus` 升级为：`当前自定义：英文 X 个（含中文翻译 Y 个）、汉字 Z 个；格式不符或重复的条目会被忽略。`
- **存储兼容**：
  - `schulte_settings.customEnglish` 仍可存字符串数组（如 `["rocket=火箭", "star"]`），或直接存规范化后的条目数组；用 `"word=zh"` 字符串格式持久化最轻量，且文本框回显（`.join("\n")`）天然直观、零迁移成本！

---

## 4. 核心逻辑设计（`core.js`）

### 4.1 词条归一化与双维度去重
新增纯函数：
- `normalizeEnglishStyle(value)`：校验 `"match" | "en2zh" | "zh2en"`，非法值回退 `"match"`。
- `parseCustomEnglishEntries(text)`：解析每行（兼容旧的逗号/分号分隔纯单词，以及带 `=`/`:`/`：`/空格 的翻译对），返回 `{ word, zh }[]`。
- `mergeEnglishEntries(builtinEntry, customEntries, { requireTranslation = false })`：
  - 合并内置（兼容纯字符串与 `{ word, zh }` 对象）及自定义词条；
  - 按 `word` 去重（若自定义词为同一单词提供了新翻译，优先使用自定义翻译）；
  - 当 `requireTranslation === true`（`en2zh` / `zh2en` 模式）时：过滤掉无 `zh` 的条目，并按 `zh` 再做一次去重，**确保同一局内绝不出现不同英文对应相同中文的歧义**。

### 4.2 复用 `sequence` + `targetLabels` 生成对局
新增 `generateEnglishRound({ size, difficulty, letterCase, englishStyle, entries, rng })`（或扩展 `generateSequence` + `buildTargetLabels`）：

| 玩法 (`englishStyle`) | `sequence`（格子内容 & 点击判定值） | `targetLabels`（顶部「目标」提示） |
|---|---|---|
| `match` | 英文单词/字母（按大小写） | 与 `sequence` 相同 |
| `en2zh`（看英找中） | 中文释义 `zh`（如 `苹果`） | 英文单词（按大小写，如 `APPLE`） |
| `zh2en`（看中找英） | 英文单词（按大小写，如 `APPLE`） | 中文释义 `zh`（如 `苹果`） |

优势：`createGrid()`、`handleCellClick()`、`updateTarget()` 几乎无需改动即可直接运行！

### 4.3 成绩分桶与星级时间系数
- **成绩键（`scoreKeyFor`）**：
  - `englishStyle === "match"` 时保持原键名（如 `english_4_countup_normal`），**100% 兼容历史成绩**；
  - `en2zh` / `zh2en` 使用独立键名（如 `english_en2zh_4_countup_normal`、`english_zh2en_4_countdown_60_normal`），首页最佳成绩卡片标题同步显示 `英文(英→中)` / `英文(中→英)`。
- **星级时间系数（`calculateStars`）**：
  - 翻译模式多一步词义联想，时间系数放宽为 **`1.3×`**（参考数学模式的 `1.5×`）；`match` 保持 `1.0×`。

---

## 5. 改动文件清单与验收标准

| 文件 | 改动内容 |
|---|---|
| `words.js` | 为现有 49 个内置英文词补齐 1–3 字唯一中文释义（`{ word, zh }` 格式） |
| `core.js` | 新增 `normalizeEnglishStyle`、`parseCustomEnglishEntries`、`mergeEnglishEntries`、`generateEnglishRound`；更新 `scoreKeyFor` 与 `calculateStars`（翻译模式 `1.3×` 系数） |
| `index.html` | 首页模式栏下方新增条件显示的 `#englishStyleConfig` 分段控件（`找相同词` / `看英找中` / `看中找英`）；更新 `#customEnglish` 占位提示文案 |
| `style.css` | 复用 `.segmented` 与 `.is-hidden` 样式，确保 `en2zh` 格内 2–3 字中文与 `zh2en` 英文单词字号协调不溢出 |
| `script.js` | 持久化 `state.englishStyle`，绑定首页英文玩法切换与条件显隐，接入翻译对局生成与对应成绩卡片标题 |
| `sw.js` | 更新 `CACHE` 版本号 |
| `tests/core.test.js` | 补充词库新旧格式兼容、自定义翻译解析、双维度去重、`en2zh`/`zh2en` 对局对齐、成绩键兼容与 `1.3×` 星级系数单元测试 |
| `README.md` / `doc/NEXT_STEPS.md` | 同步文档与进度状态 |

### 验收标准
1. 选「看英找中」开局：顶部目标显示英文（遵守大写/小写设置），棋盘格子全部为中文，点击对应中文判对、点其他中文判错。
2. 选「看中找英」开局：顶部目标显示中文，棋盘格子全部为英文（遵守大小写设置），点击对应英文判对。
3. 连续生成 20 局 `5×5` 翻译对局，每局 25 格的英文与中文均严格唯一无重复、无空值。
4. 家长在设置页输入 `rocket=火箭`、`star`（混合有无翻译），保存刷新后均正常回显；`rocket` 可进入翻译与同词两种模式，`star` 仅进入同词模式且不会导致翻译模式报错。
5. 旧版纯字符串词库与历史 `localStorage` 成绩无损兼容；`node --test tests/core.test.js` 全部通过。
