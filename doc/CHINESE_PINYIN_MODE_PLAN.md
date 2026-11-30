# 汉字模式「看字找拼音」实现方案

更新日期：2026-11-30  
关联总进度：[doc/NEXT_STEPS.md](NEXT_STEPS.md)

## 1. 背景与目标

当前汉字模式仅支持「寻找相同汉字」。新增**拼音配对玩法**后，可将注意力训练与小学语文识字、拼读训练结合起来：

1. **三种汉字玩法自由切换**
   - **找相同字（`match`，默认）**：保留现有行为，顶部与方格均为汉字。
   - **看字找拼音（`hanzi2pinyin`）**：顶部目标显示汉字（如 `猫`），下方方格显示带声调的标准拼音（如 `māo`），认读后点击对应拼音格。
   - **看拼音找字（`pinyin2hanzi`）**：顶部目标显示拼音（如 `māo`），下方方格寻找对应汉字（如 `猫`）。（共用同一套字音数据，零额外词库成本。）
2. **严格规避同音字歧义**：同一局内按「汉字 + 拼音」双维度去重，确保每个格子拼音唯一，不会因同音字（如 `鸡/机 jī`、`鹿/路 lù`、`猪/朱 zhū`）造成误判。
3. **家长自定义支持数字声调自动转换**：支持直接输入 `狮=shī`，也支持更便捷的 `狮=shi1`、`绿=lv4` 自动转换为标准声调符号。
4. **完全向后兼容**：兼容旧版纯字符串汉字词库、旧版自定义汉字与历史成绩记录。

---

## 2. 交互与入口设计

### 2.1 首页快捷切换（随汉字模式条件展开）
与「倒计时秒数」及「英文玩法」保持一致的交互体验：在首页选择「汉字模式」时，模式选择栏下方平滑展开「汉字玩法」分段控件（切换至其他模式时隐藏）：

- `找相同字`（`match`，默认）
- `看字找拼音`（`hanzi2pinyin`）
- `看拼音找字`（`pinyin2hanzi`）

切换后立即持久化至 `schulte_settings.chineseStyle`，并同步刷新首页「最佳成绩」卡片。

---

## 3. 词库数据结构与拼音规范

### 3.1 内置词库（`words.js`）
将 `window.SCHULTE_WORDS.chinese` 中的词条升级为 `{ text, pinyin }` 对象数组（读取函数同时兼容旧版纯字符串数组）：

```js
window.SCHULTE_WORDS = {
  chinese: {
    animals: [
      { text: "猫", pinyin: "māo" },
      { text: "狗", pinyin: "gǒu" },
      { text: "鸟", pinyin: "niǎo" }
      // 现有 98 个不重复内置汉字全部补齐小学标准带调拼音
    ],
    colors: [ /* ... */ ],
    traffic: [ /* ... */ ],
    daily: [ /* ... */ ]
  }
};
```

**内置拼音标注规范**：
- 使用《汉语拼音方案》标准带声调小写拼音（含 `ü` 及声调 `ǖ ǘ ǚ ǜ`，如 `绿 → lǜ`）。
- 多音字按当前分类语境标注小学最常用标准读音（如 `traffic` 中的 `行 → xíng`、`转 → zhuǎn`）。
- 98 个内置字去除同音冲突后，唯一读音仍有 90+ 个，远超 `5×5` 所需的 25 格。

### 3.2 家长自定义汉字与数字声调转换（`#customChinese`）
无需新增输入框，直接增强设置页「自定义汉字」文本框解析能力：

- **兼容旧写法**：`狮`（无拼音时仅参与「找相同字」模式）。
- **新增带拼音写法**（每行一条，支持 `=` / `:` / `：` / 空格 分隔）：
  ```text
  狮=shī
  绿=lv4
  熊:xiong2
  大熊猫 da4 xiong2 mao1
  ```
- **数字声调自动转标准声调（`formatTonePinyin`）**：
  - 将 `v` 转为 `ü`；
  - 对每个带末尾数字 `1–4` 的音节（如 `shi1`、`lv4`、`gui1`、`liu2`），按标准标调口诀标注声调：
    1. 有 `a` 标 `a`，无 `a` 找 `o` / `e`；
    2. `i`、`u` 并列标在后（`iu → iū`、`ui → uī`）；
    3. 单个元音 `i` / `u` / `ü` 直接标在其上；
  - 末尾 `5` 或无数字表示轻声；
  - 已经带声调符号的拼音（如 `shī`）直接保留校验。
- **状态提示**：`#wordBankStatus` 升级显示自定义汉字总数与含拼音条数。
- **持久化**：以 `"汉字=拼音"` 字符串形式保存在 `schulte_settings.customChinese` 中，文本框回显直观、零数据迁移成本。

---

## 4. 核心逻辑设计（`core.js`）

### 4.1 纯函数清单
- `normalizeChineseStyle(value)`：校验 `"match" | "hanzi2pinyin" | "pinyin2hanzi"`，非法值回退 `"match"`。
- `formatTonePinyin(raw)`：将数字声调（含 `v -> ü`）规范化为标准带调拼音，并校验仅包含合法拼音字母、声调元音与空格。
- `parseCustomChineseEntries(text)`：解析每条自定义汉字及可选拼音，返回 `{ text, pinyin }[]`。
- `mergeChineseEntries(builtinEntry, customEntries, { requirePinyin = false })`：
  - 兼容旧版纯字符串数组与新版 `{ text, pinyin }` 对象数组；
  - 按 `text` 去重（若自定义项为同字提供了新拼音，优先采用自定义拼音）；
  - 当 `requirePinyin === true`（拼音配对模式）时：过滤无 `pinyin` 条目，并**按 `pinyin` 再做去重**，保证同一局内绝无同音字冲突（如 `鸡/机` 不会同局出现）。
- `generateChineseRound({ size, chineseStyle, entries, rng })`：直接产出 `{ sequence, targetLabels }`：

| 玩法 (`chineseStyle`) | `sequence`（格子内容 & 点击判定值） | `targetLabels`（顶部「目标」提示） |
|---|---|---|
| `match` | 汉字 `text` | 与 `sequence` 相同 |
| `hanzi2pinyin`（看字找拼音） | 带调拼音 `pinyin`（如 `māo`） | 汉字 `text`（如 `猫`） |
| `pinyin2hanzi`（看拼音找字） | 汉字 `text`（如 `猫`） | 带调拼音 `pinyin`（如 `māo`） |

直接复用现有 `createGrid()` / `handleCellClick()` / `updateTarget()` 流程，无需改动点击判定机制。

### 4.2 成绩分桶、字号适配与星级系数
- **成绩键（`scoreKeyFor`）**：
  - `match` 保持原键名（`chinese_4_countup_normal`），完全兼容旧成绩；
  - `hanzi2pinyin` / `pinyin2hanzi` 独立分桶（如 `chinese_hanzi2pinyin_4_countup_normal`），首页卡片标题显示 `汉字(字→拼)` / `汉字(拼→字)`。
- **星级时间系数（`calculateStars`）**：拼音配对模式放宽为 **`1.3×`**，`match` 保持 `1.0×`。
- **拼音字号与字体适配（`style.css`）**：
  - `hanzi2pinyin` 模式下，4–6 字母拼音（如 `zhuāng`、`xióng`）在 `5×5` 格子内通过 `.grid button.pinyin-cell` 微调 `font-size: clamp(14px, 2.2vw, 24px)` 与清晰字体栈，确保声调符号不截断、不换行错位。

---

## 5. 改动文件清单与验收标准

| 文件 | 改动内容 |
|---|---|
| `words.js` | 为现有 98 个内置汉字补齐标准带调拼音（`{ text, pinyin }` 格式） |
| `core.js` | 新增 `normalizeChineseStyle`、`formatTonePinyin`、`parseCustomChineseEntries`、`mergeChineseEntries`、`generateChineseRound`；更新 `scoreKeyFor` 与 `calculateStars`（`1.3×` 系数） |
| `index.html` | 首页模式栏下方新增条件显示的 `#chineseStyleConfig` 分段控件；更新 `#customChinese` 占位提示文案 |
| `style.css` | 新增 `.grid button.pinyin-cell` 拼音字号与行高优化（适配三套主题与 iPad 横竖屏 `5×5`） |
| `script.js` | 持久化 `state.chineseStyle`，绑定首页汉字玩法显隐与切换，接入拼音对局生成与成绩卡片标题 |
| `sw.js` | 更新 `CACHE` 版本号 |
| `tests/core.test.js` | 补充 `formatTonePinyin`（含 `iu`/`ui`/`lv` 标调规则）、旧格式兼容、同音字双维度去重、`hanzi2pinyin`/`pinyin2hanzi` 对局对齐、成绩键与 `1.3×` 星级系数单元测试 |
| `README.md` / `doc/NEXT_STEPS.md` | 同步文档与进度状态 |

### 验收标准
1. 选「看字找拼音」开局：顶部显示汉字，棋盘格子全部为带声调标准拼音，点对对应拼音判对、点错判错。
2. 选「看拼音找字」开局：顶部显示带声调拼音，棋盘格子为汉字，判定准确。
3. 连续生成 20 局 `5×5` 拼音对局，每局 25 格的汉字与拼音均严格唯一（绝不出现 `鸡`/`机` 或 `鹿`/`路` 同局冲突）。
4. 家长在设置页输入 `狮=shi1`、`绿=lv4`、`猫=māo`、`鸟`（无拼音），保存刷新后正常回显；前三条自动规范为标准带调拼音并进入拼音池，无拼音条目仅进入「找相同字」模式。
5. `5×5` 模式下长拼音（如 `zhuǎn`、`xiāng`）在 iPad 横竖屏下居中清晰、无溢出截断；旧版词库与历史成绩无损兼容；`node --test tests/core.test.js` 全部通过。
