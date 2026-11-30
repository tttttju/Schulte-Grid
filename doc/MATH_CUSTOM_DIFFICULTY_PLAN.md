# 数学模式自定义难度实现方案（小学数学范围）

更新日期：2026-11-30  
关联总进度：[doc/NEXT_STEPS.md](NEXT_STEPS.md)

## 1. 背景与目标

当前数学模式的出题规则与全局难度（`简单` / `标准` / `挑战`）强绑定。为了更好适配不同年级小学生的口算训练需求，本方案保留现有规则作为**默认模式**，同时在家长设置页新增**数学自定义出题配置**，覆盖小学 1–6 年级核心四则运算范围：

1. **零破坏默认行为**：默认选中「跟随全局难度」，原有 `简单 / 标准 / 挑战` 题型与旧版设置数据完全兼容。
2. **覆盖小学全阶段口算**：支持自由组合运算类型（加、减、乘、除、两步混合）、数值上限（10 / 20 / 50 / 100 / 200 以内）、是否含括号，以及面向高年级的「一位小数凑整」可选开关。
3. **降低家长配置成本**：内置 4 档小学年级一键预设 + **实时例题预览**，所见即所得。
4. **成绩榜单隔离**：自定义数学难度不污染默认难度的最佳成绩记录。

---

## 2. 小学数学范围与预设设计

棋盘格子保持 `1 ~ N`（3×3 为 `1~9`、4×4 为 `1~16`、5×5 为 `1~25`）正整数不变，保证方格清晰易读；所有生成算式的计算结果精确等于目标格子数字 `value`。

### 2.1 可配置维度

| 配置项 | 字段名 | 可选值 / 范围 | 说明 |
|---|---|---|---|
| 出题模式 | `mode` | `"default"` \| `"custom"` | 默认 `"default"`（跟随全局难度） |
| 运算类型 | `ops` | `["add", "sub", "mul", "div", "mixed"]`（多选，至少 1 项） | 控制允许出现的算式种类 |
| 数值上限 | `maxNumber` | `10` \| `20` \| `50` \| `100` \| `200` | 限制算式中最大操作数（加数、被减数、被除数、中间积等） |
| 混合含括号 | `allowParentheses` | `boolean` | 仅在勾选 `mixed` 时生效，控制是否生成 `a × （b + c）`、`（a + b）÷ c` |
| 一位小数凑整 | `allowDecimal` | `boolean` | 面向 4–6 年级，生成如 `3.5 + 4.5`、`12.4 - 0.4` 等结果为整数的一位小数加减题 |

### 2.2 小学年级一键预设（点击填充，可继续微调）

| 预设标签 | 运算类型 (`ops`) | 数值上限 (`maxNumber`) | 含括号 | 一位小数凑整 | 典型算式示例（结果 12） |
|---|---|---|---|---|---|
| **1–2 年级** | `add`, `sub` | `20` | 否 | 否 | `7 + 5`、`18 - 6` |
| **2–3 年级** | `add`, `sub`, `mul` | `100` | 否 | 否 | `3 × 4`、`45 - 33` |
| **3–4 年级** | `add`, `sub`, `mul`, `div`, `mixed` | `100` | 否 | 否 | `48 ÷ 4`、`2 × 5 + 2` |
| **4–6 年级** | `add`, `sub`, `mul`, `div`, `mixed` | `200` | 是 | 是 | `3 × （1 + 3）`、`（14 + 22）÷ 3`、`7.5 + 4.5` |

---

## 3. 出题算法与边界兜底（`core.js`）

### 3.1 各运算类型在自定义上限下的生成规则

设 `effectiveMax = Math.max(config.maxNumber, value + 5)`（防止 `5×5` 网格中 `value = 25` 而家长选了 `10 以内` 时无解）：

- **加法（`add`）**：`value >= 2` 时，随机取 `a ∈ [1, value - 1]`，输出 `${a} + ${value - a}`。
- **减法（`sub`）**：`maxB = Math.max(1, effectiveMax - value)`，随机取 `b ∈ [1, Math.min(maxB, Math.max(5, Math.floor(effectiveMax / 2)))]`，输出 `${value + b} - ${b}`（保证被减数 `≤ effectiveMax` 且不为负）。
- **乘法（`mul`）**：寻找 `a × b = value`（`a, b ∈ [2, 9]`；若 `maxNumber >= 100`，可扩展至 `a ∈ [2, 12]`），无因式分解（如质数或 `1`）时返回 `null`。
- **除法（`div`）**：选择除数 `b ∈ [2, maxDivisor]`（`maxDivisor` 随 `effectiveMax` 动态限定，满足 `value * b <= effectiveMax` 且 `b <= 9`），输出 `${value * b} ÷ ${b}`，确保 100% 整除且被除数不超上限。
- **混合运算（`mixed`）**：
  - 无括号：优先生成 `a × b + c`、`a × b - c`（所有中间积与操作数 `≤ effectiveMax`），或连加/连减 `a + b - c`（适合低数值上限时的混合练习）。
  - 含括号（`allowParentheses: true`）：追加 `a × （b + c）`、`（a + b）÷ c`（保证括号内之和与最终被除数 `≤ effectiveMax`）。
- **一位小数凑整（`allowDecimal: true`）**：
  - 仅在同时勾选 `add` 或 `sub` 时按一定概率进入候选池。
  - 加法（`value >= 2`）：随机取小数位 `d ∈ [1, 9]`，整数部分 `aInt ∈ [0, value - 2]`，生成 `(aInt + d/10) + ((value - 1 - aInt) + (10 - d)/10)`，如 `4.6 + 7.4`（用整数十分位计算后格式化 `.toFixed(1)`，避免浮点精度误差）。
  - 减法：随机取 `bInt ∈ [0, Math.min(9, effectiveMax - value - 1)]`、`d ∈ [1, 9]`，生成 `${value + bInt}.${d} - ${bInt}.${d}`，如 `15.3 - 3.3`。

### 3.2 兜底保证
- 每次从已勾选的候选生成器中随机打乱依次尝试。
- 若某数字对已勾选的单一运算无解（例如只勾选了「乘法」但目标值是质数 `13` 或 `1`）：
  1. 优先尝试安全回退到基础加减法（保证界面能显示一道合法算式而不是直接暴露答案）；
  2. 极端情况回退为 `String(value)`。

---

## 4. 数据持久化与成绩分桶

### 4.1 `schulte_settings` 扩展

```json
{
  "soundOn": true,
  "difficulty": "normal",
  "case": "upper",
  "theme": "aurora",
  "eyeCare": false,
  "fxOn": true,
  "countdownSeconds": 60,
  "mathConfig": {
    "mode": "default",
    "ops": ["add", "sub", "mul"],
    "maxNumber": 100,
    "allowParentheses": false,
    "allowDecimal": false
  },
  "customEnglish": [],
  "customChinese": []
}
```

- 新增 `normalizeMathConfig(raw)`：
  - 缺省或非法 `mode` 回退为 `"default"`；
  - 过滤非法 `ops`，若为空则回退 `["add", "sub"]`；
  - `maxNumber` 不在允许档位时回退 `100`；
  - `allowParentheses` / `allowDecimal` 规范为布尔值。
- 旧版本无 `mathConfig` 字段时自动视为 `mode: "default"`，行为 100% 不变。

### 4.2 成绩记录分桶（`scoreKeyFor`）
- 当 `mode === "math"` 且 `mathConfig.mode === "custom"` 时，成绩键使用 `custom` 替代难度段（如 `math_4_countup_custom`、`math_4_countdown_60_custom`），避免用简单自定义题刷爆「挑战」难度的默认最佳成绩榜。
- 首页「最佳成绩」卡片在数学自定义生效时，数学卡片标题同步显示 `数学 · 自定义`。

---

## 5. 家长设置页 UI 设计（`index.html` / `style.css` / `script.js`）

在 `#settingsView` 的「难度」配置项下方新增「数学出题规则」区域：

1. **模式切换（分段滑块）**：`默认（跟随难度）` / `自定义（小学范围）`
2. **自定义配置面板（`#mathCustomPanel`，默认折叠，选自定义时展开）**：
   - **快捷预设行**：`1–2 年级` / `2–3 年级` / `3–4 年级` / `4–6 年级` 四个胶囊按钮，点击后一键填充下方选项并立即保存。
   - **运算类型（多选胶囊）**：`加法` `减法` `乘法` `除法` `混合运算`（尝试取消最后一项时保持选中并轻提示「至少保留一种运算」）。
   - **数值上限（下拉或分段）**：`10 以内` / `20 以内` / `50 以内` / `100 以内` / `200 以内`。
   - **进阶选项开关**：
     - `混合运算含括号`（未勾选「混合运算」时置灰禁用）
     - `含一位小数凑整`（未勾选「加法/减法」时置灰禁用）
   - **实时例题预览框（`#mathPreview`）**：展示 3 道按当前规则即时生成的示例题（如 `3 × （1 + 3） = ?`），旁附「换一批」按钮，方便家长直接确认难度是否合适。
3. 所有变更实时触发 `saveSettings()` 与 `renderBestStats()`，并遵守现有三套主题（含护眼模式）样式变量。

---

## 6. 改动文件清单与验证标准

| 文件 | 改动内容 |
|---|---|
| `core.js` | 新增 `MATH_PRESETS`、`MATH_MAX_NUMBERS`、`normalizeMathConfig`；扩展 `mathExpressionFor`、`buildTargetLabels`、`scoreKeyFor` 支持 `mathConfig` |
| `index.html` | 在 `#settingsView` 新增数学自定义配置区块与实时预览容器 |
| `style.css` | 补充多选运算胶囊、预设快捷按钮、例题预览框样式（适配 `aurora` / `neon` / `eyecare` 三套主题） |
| `script.js` | 加载/保存 `state.mathConfig`，绑定自定义控件、预设填充、实时例题预览，传参至 `buildTargetLabels` 与 `scoreKeyFor` |
| `sw.js` | 提升 `CACHE` 版本号（如 `schulte-v6`） |
| `tests/core.test.js` | 新增 `normalizeMathConfig`、4 档小学预设、单选运算、含括号、一位小数凑整的批量求值准确性测试，以及 `scoreKeyFor` 自定义分桶测试 |
| `README.md` / `doc/NEXT_STEPS.md` | 同步更新说明与进度状态 |

### 验收标准
1. 默认模式下数学题型、成绩键与原行为完全一致，旧版 `localStorage` 无损加载。
2. 4 档年级预设与任意合法运算组合下，对 `1 ~ 25` 连续生成多轮算式，100% 精确求值等于目标值，且不出现负数、非整除或浮点精度尾巴（如 `3.0000000000000004`）。
3. 只勾选「乘法」等对质数无解的单一运算时，不会报错或返回空串，能平滑兜底。
4. 切换自定义规则并刷新页面后配置保留；自定义模式下成绩独立记录，不覆盖默认难度最佳成绩。
5. `node --test tests/core.test.js` 与全部 JS 语法检查通过。
