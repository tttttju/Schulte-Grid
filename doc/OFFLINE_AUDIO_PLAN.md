# 离线发音音频方案（F5-TTS 预生成）

更新日期：2026-12-21

> 实施状态：播放链路、生成流水线与 Phase 1 音频（210 条，~1.1 MB）已落地（`CACHE` → `schulte-v20`），详见 [NEXT_STEPS.md](NEXT_STEPS.md) 第 10 节；字母 26 条与声调精度待人工试听，Phase 2 待真机验收后进行。
关联总进度：[doc/NEXT_STEPS.md](NEXT_STEPS.md)（本方案评审通过后登记为待实现事项）

## 1. 背景与目标

当前「语音朗读」完全依赖浏览器 `speechSynthesis`（`fx.js:296-327`），存在以下缺口：

| 现状 | 影响 |
|---|---|
| 零预置音频，全部交给系统 TTS | 音色、清晰度、离线可用性完全取决于设备 |
| 设置项标称「离线 TTS」但无兜底 | 设备无语音包或断网时静默失效 |
| 无发音人选择、无音量/语速控制 | iPad 与其他设备体验不一致 |
| 拼音玩法只读汉字，不读拼音 | 拼音学习缺少听觉输入 |

**目标**：为内置题库（英文单词、汉字字词、A–Z 字母）逐条预生成离线音频文件，运行时**优先播放预生成音频，缺失或加载失败时回退系统 TTS**。整条链路保持零运行时依赖、零构建步骤，PWA 离线体验不回退。

**非目标**（本方案不做）：

- 家长自定义词条的预生成（运行时才知道内容，继续回退系统 TTS）；
- 拼音音节（`māo`）的独立朗读（拼音玩法点对后仍读汉字，与现状一致）；
- 数字 / 数学模式的朗读（现状即不朗读，保持不变）。

## 2. 工具链现状（本机已实测）

| 资源 | 用途 | 说明 |
|---|---|---|
| F5-TTS（`SWivid/F5-TTS`，约 1.3 GB）+ Vocos 声码器（52 MB） | 中英文语音合成，零样本音色克隆 | 已在本机 HuggingFace 缓存 |
| `game-tts` CLI（`~/.local/bin/game-tts`，脚本位于 `/home/moos/tools/game-audio-gen/`） | 单条 / `--batch` 批量生成，支持 `.wav/.ogg/.mp3`、参考音频克隆、语速、NFE 步数、`--seed`、`--remove-silence` | 本方案的主要工具 |
| TangoFlux（`game_sfx.py`） | 游戏音效/环境音生成 | 与发音无关，不纳入本方案 |
| SenseVoice Small（`~/.config/orca/speech-models/`） | 语音识别（ASR） | 用于生成结果的自动质检 |

**2026-12-21 实测数据**（RTX 4070 Laptop，8 GB 显存）：

| 样例 | 时长 | 文件体积 | 单条推理耗时（含模型加载共约 8 秒，批量时仅加载一次） |
|---|---|---|---|
| `apple`（en，ogg） | 1.58 s | 13 KB | ~1.4 s |
| `山`（zh，wav） | 1.19 s | 57 KB | ~1.5 s |

> 维护者本机运行 `game-tts` 时注意：直接调用 venv 的 Python 会因系统 `LD_LIBRARY_PATH`（CUDA 12.3 与 torch cu124 冲突）报 `libnvJitLink` 符号错误；必须经由 `game-tts` 包装脚本（内部已 `unset LD_LIBRARY_PATH`）。

## 3. 语料范围与命名规范

### 3.1 范围与规模

| 阶段 | 语料 | 条数 | 估算体积（mp3 单声道 32 kbps，平均 ~1 s/条） | GPU 生成时间 |
|---|---|---:|---|---|
| Phase 1 | 内置英文 49 词 + 汉字 135 个唯一字词 + A–Z 26 字母 | 210 | ~1.5 MB | ~5 分钟 |
| Phase 2 | KET 1,870 + PET 新增 1,235（与 Phase 1 按词去重） | 3,062 | ~15–20 MB | ~80 分钟 |

> 2026-12-21 实施核对：词库扩充后汉字词库为 137 条词条、去重 137-2=135 个唯一字词（`灯`、`门` 在 traffic 与 daily 分类中重复），Phase 1 合计 210 条；考级词表 3,105 条与 Phase 1 内置英文重合 43 词后增量 3,062 条。`extract_corpus.js` 输出即权威语料清单。

汉字词库中有 2 条完全重复（`灯`、`门`，拼音也相同），按 `text` 去重后 135 条；英文内置 49 词与考级词表可能重叠，按 `word` 全局去重，两阶段共用同一目录。

### 3.2 目录与命名

```
audio/
  en/       <word>.mp3     # 英文单词，key = word 全小写（合法字符 [a-z'-]，如 don%27t、t-shirt）
  zh/       <text>.mp3     # 汉字字词，key = 词条 text（如 %E9%93%B6%E8%A1%8C）
  letter/   <a|b|…|z>.mp3  # A–Z 字母，key = 单个小写字母
```

- 文件名 = `encodeURIComponent(key)`，英文词不含 `/` 与空格（校验规则已保证），汉字编码后安全；**运行时与生成脚本使用同一条编码规则，无需维护 manifest**。
- 生成文本以**词条完整文本**为单位：汉字按整词合成（「银行」生成整词音频，`行` 的读音由上下文自动正确）；英文按单词原形小写合成。
- 音频统一 mp3 单声道 32 kbps（经 ffmpeg 转码，`game-tts` 已支持）；**不得使用 ogg**（iPad Safari 不支持 OGG Vorbis）。

## 4. 生成流水线（维护者本机执行，非构建步骤）

生成脚本入库供复现，但**不构成运行时依赖**，也不加入 `index.html` 加载顺序：

```
scripts/gen-audio/
  extract_corpus.js    # Node 零依赖：读取 words.js / english-levels.js，输出 corpus.json
  run_batch.sh         # 按语言切分 corpus.json，调用 game-tts --batch，增量跳过已存在文件
  trim_letters.py      # A–Z 引导句（`It is the letter X.`）合成后按词级时间戳裁出字母名
  regen_by_asr.py      # QC 驱动多种子重生成：回环失败条目换 seed 重试，兜底引导句裁尾词
  qc_check.py          # ffprobe 时长/体积体检 + 可选 ASR 回环抽检，输出 qc_report.json
  seed_map.json        # 每条音频实际采用的 seed（QC 重生成后与生成参数一并保证可复现）
  refs/                # 参考音频（见第 6 节）
```

流程：

1. `node scripts/gen-audio/extract_corpus.js` → `corpus.json`（`{ kind, key, text, lang, phase, output }` 列表，按 key 全局去重；`output` 为最终 mp3 文件名）。同一脚本 `--batch` 模式可直接组装 game-tts 批量 JSON。
2. `bash scripts/gen-audio/run_batch.sh [1|2|all]` → 对每个语言调用一次
   `game-tts --batch batch_<lang>.json --out-dir audio/<lang> --seed 42 --remove-silence`，
   固定 `--seed` 保证可复现；已存在的目标文件跳过，词表更新后只增量生成新词条；
   生成后统一经 ffmpeg 转码为 mp3 单声道 32 kbps。
3. `python3 scripts/gen-audio/qc_check.py` → 全量 ffprobe 体检（时长 0.3–3.0 s、体积 2–60 KB），
   并用 SenseVoice 对音频做「听写回环」抽检（合成 → 识别 → 与原文比对），
   输出 `qc_report.json`；未通过条目逐条人工复核后重生成。

约束：

- 参考音频与生成参数（语速 1.0、NFE 32、seed 42、参考音色文件名）写入脚本头部注释，保证换机可复现。
- 生成产物直接提交入仓库（见第 8 节体积决策），模型本体不入库。
- `words.js` / `english-levels.js` 变更后重跑流水线即可增量补齐，CI 不校验音频（避免依赖 GPU 环境）。

## 5. 运行时播放链路（core.js / fx.js / script.js）

### 5.1 core.js（纯逻辑，纳入单元测试）

新增 DOM-free 函数 `speechAudioUrl(kind, key)`：

- `("en", "apple")` → `"audio/en/apple.mp3"`；`("en", "don't")` → `"audio/en/don%27t.mp3"`；
- `("zh", "银行")` → `"audio/zh/%E9%93%B6%E8%A1%8C.mp3"`；
- `("letter", "a")` → `"audio/letter/a.mp3"`；
- 非法输入（空串、多字符字母 key、含 `/` 的词）返回 `null`。

测试覆盖连字符、撇号、CJK 编码、大小写归一与非法输入。

### 5.2 fx.js（播放器）

新增 `playClip(url, enabled)`：使用 `HTMLAudioElement` 池播放预生成音频，加载失败（404 / 解码失败）时通过回调交由调用方回退；`stopSpeech()` 扩展为同时停止音频与 `speechSynthesis`。现有 `speak()` 原样保留作为回退实现。

### 5.3 script.js（调度与回退）

改造 `getPromptSpeech` / `getConfirmSpeech` 的调用点（`script.js:1224-1230`、`1087-1089`）：

1. 先经 `speechAudioUrl` 解析当前目标的音频路径（英文单词按小写 key；简单难度找相同词解析为 `letter/`；汉字玩法点对后的确认朗读解析为 `zh/`）。
2. 路径存在 → `fx().playClip()`；加载失败或无路径 → 维持现状 `fx().speak()`（系统 TTS）。
3. 「语音朗读」开关同时控制两条链路；自定义词条天然走回退路径，行为不变。
4. **开局预热**：每局生成后对本局全部目标键做后台预载（考级一局 25 词 ≈ 200 KB），在线时顺手完成 Service Worker 的按需缓存；`exampleActive` 示范题阶段不朗读，维持现状。

设置页 hint 更新为「优先播放内置离线音频，无音频时使用系统朗读」。

## 6. 参考音色与版权

- **不得使用 F5-TTS 内置参考音频**：内置中文参考是电影《哪吒》太乙真人台词，克隆影视角色声音发布到儿童教育应用有版权与声音权益风险。
- 维护者自录 3–10 秒儿童友好参考音频（英文、中文各一条，内容为普通陈述句），存入 `scripts/gen-audio/refs/` 并在脚本注释中注明录音人与授权（自录自有内容即可）。
- 全库固定一套英文音色 + 一套中文音色，保证听觉体验一致。

## 7. Service Worker 与缓存策略

- **不把任何音频加入 `ASSETS` 一次性 `cache.addAll()`**：数千文件的安装会拖慢 SW 安装且单文件失败导致整体回滚，还可能触发 iOS 配额限制。
- 依赖现有 `sw.js` fetch 处理器「同源成功 GET 自动入缓存」的行为：开局预热即完成当前单元的缓存，之后离线重开同一单元可直接播放。
- 首次全新离线安装且从未在线预热过时，回退系统 TTS（与现状一致），不视为回退故障。
- Phase 1 合入时 `CACHE` 升级至 `schulte-v20`；之后音频文件按需缓存，词表更新重生成不改 `CACHE`（除非 `ASSETS` 内容变化）。

## 8. 体积与仓库决策

| 方案 | 优点 | 缺点 |
|---|---|---|
| **音频直接提交入 Git（推荐）** | 保持零依赖单目录部署，与项目现状一致 | 仓库增加约 17–21 MB（Phase 1 + Phase 2），克隆变慢 |
| Git LFS / Release 附件 | 主仓库保持轻量 | 引入额外工具链，部署步骤复杂化，与「零构建」理念冲突 |

推荐直接提交；若维护者后续在意体积，可将 `audio/` 整体迁至 LFS，迁移成本仅是 `.gitattributes` 一行与一次重写历史之外的新增文件改道。

## 9. 质量风险与对策

| 风险 | 对策 |
|---|---|
| 英文同形异音词（`wind`、`live`、`read`、`bow`、`tear`、`desert` 等）读错 | QC 回环自动比对；未通过条目用注音改写文本重生成（音频输出不暴露改写文本） |
| A–Z 单字母朗读含混（TTS 易把 `a` 读作冠词弱读） | Phase 1 先试点 26 条；不达标则改为人工录制字母表，或以「字母名」引导句式合成后裁剪 |
| 汉字多音字 | 按整词合成（「行走」`xíng zǒu` /「银行」`yín háng` 整词出音频），单字不单独生成歧义音频 |
| 生成时长异常（过短截断 / 过长空白） | ffprobe 体检阈值 0.3–3.0 s，超限重生成 |
| 单词/单字合成结果读错（seed 敏感，实测 seed 42 对部分短词系统性失败） | `regen_by_asr.py`：ASR 回环失败条目换 seed（1–11）重生成并复验；多 seed 失败的英文词用「`The word is X.` 引导句合成 + 词级时间戳裁尾词」兜底；所选 seed 记入 `seed_map.json` 保证可复现 |
| Whisper 对孤立短词/单字听写幻觉率高、单字声调不可靠 | 回环通过判定只作「接受」依据（精度高、有漏检）；中文以整序列拼接听写复核（同音字混淆视为读音正确）；声调与字母归入人工试听 |
| iPad Safari 兼容 | 统一 mp3；`python3 -m http.server` 已返回 `audio/mpeg`，无需额外配置 |
| torch 运行环境冲突 | 一律经 `game-tts` 包装脚本调用，不直接使用 venv Python |

## 10. 交付拆分

| PR | 内容 | 说明 |
|---|---|---|
| PR 1 | 播放链路 + Phase 1 音频 | `core.speechAudioUrl` + 单元测试、`fx.playClip`、`script.js` 回退调度、开局预热、197 条音频（~1.5 MB）、`CACHE` → `schulte-v20`、README 与设置页文案更新 |
| PR 2 | 生成脚本入库 + Phase 2 全量音频 | `scripts/gen-audio/` 三件套 + 自录参考音频、KET/PET ~3,100 条（~15–20 MB）、`qc_report.json` |
| PR 3 | 字母表与易错词精修 | 依据 PR 1/2 的试点与 QC 结论处理字母朗读方案、重生成全部未通过条目 |

每个 PR 独立可回归：PR 1 合入后即使无 Phase 2 音频，缺失文件自动回退系统 TTS，游戏行为不回退。

## 11. 验收标准

1. `node --test tests/core.test.js` 全绿（含 `speechAudioUrl` 新用例）；所有改动文件过 `node --check`。
2. 在线完成一局英文考级模式（任选单元）后断网重开，本局 25 词全部播放预生成音频，无网络请求失败提示。
3. 英文四种玩法 + 汉字三种玩法逐项抽查：预生成音频正常播放；关闭「语音朗读」后完全静音。
4. 自定义词条（如 `rocket=火箭`）无预生成音频，回退系统 TTS 正常朗读。
5. iPad Safari 竖屏 / 横屏各完成一局：音频与点对节奏无明显延迟（开局预热生效）。
6. `qc_report.json`：全部音频时长在 0.3–3.0 s；ASR 回环英文通过率 ≥ 99%，汉字 100%；未通过条目有人工复核记录。
7. Service Worker：按 README 的离线验证流程（在线加载一次 → 断网重开）确认 `schulte-v20` 生效且应用完整可玩。
