# 项目文档索引

本目录存放项目的规划、设计与进度文档。根目录 [`README.md`](../README.md) 是使用入口，本文件是文档索引。

| 文档 | 状态 | 内容 |
|---|---|---|
| [`NEXT_STEPS.md`](NEXT_STEPS.md) | 持续更新 | 项目进度、下一步计划与验收标准（进度的唯一来源） |
| [`UI_UPGRADE_PLAN.md`](UI_UPGRADE_PLAN.md) | ✅ 已实现 | 三套主题、炫酷动效、护眼模式与家长开关 |
| [`MATH_CUSTOM_DIFFICULTY_PLAN.md`](MATH_CUSTOM_DIFFICULTY_PLAN.md) | ✅ 已实现 | 小学数学自定义出题（年级预设、运算多选、数值上限、括号与小数） |
| [`ENGLISH_TRANSLATION_MODE_PLAN.md`](ENGLISH_TRANSLATION_MODE_PLAN.md) | ✅ 已实现 | 英语模式「中英翻译寻找」玩法（找相同词 / 看英找中 / 看中找英） |
| [`CHINESE_PINYIN_MODE_PLAN.md`](CHINESE_PINYIN_MODE_PLAN.md) | ✅ 已实现 | 汉字模式「看字找拼音」玩法（找相同字 / 看字找拼音 / 看拼音找字） |
| [`ENGLISH_IMAGE_MODE_PLAN.md`](ENGLISH_IMAGE_MODE_PLAN.md) | ✅ 已实现 | 英语模式「看图找单词」玩法（离线 SVG / 本地图片 / Emoji 图像目标） |
| [`ENGLISH_CUSTOM_DIFFICULTY_PLAN.md`](ENGLISH_CUSTOM_DIFFICULTY_PLAN.md) | ✅ 已实现 | 英语模式自定义难度：KET / PET 考级词汇范围、单元区间、掌握度与智能复习 |
| [`VISUAL_REFINEMENT_PLAN.md`](VISUAL_REFINEMENT_PLAN.md) | ✅ 已实现 | 视觉质感升级与去塑料感方案：统一纸墨印刷体系、三套主题重塑、去 Emoji 线性 SVG 与横屏 HUD 重构 |
| [`OFFLINE_AUDIO_PLAN.md`](OFFLINE_AUDIO_PLAN.md) | 🚧 Phase 1 已生成 | 离线发音音频：F5-TTS 预生成内置题库音频、运行时优先播放文件并回退系统 TTS、生成与质检脚本；播放链路与 Phase 1 音频（210 条）已落地（`CACHE` 升级至 `schulte-v20`），待真机验收与字母试听，Phase 2 待后 |
| [`VIRAL_PLAYABILITY_PLAN.md`](VIRAL_PLAYABILITY_PLAN.md) | ✅ 已实现 | 社交传播与可玩性三阶段升级：每日同盘、URL 异步挑战与幽灵赛跑、纸墨轨迹海报与 2× 回放、iPad 双人 PK、无尽街机、黑猩猩记忆、双色红黑、Stroop 色词与挑战词条 |
| [`LIQUID_GLASS_UI_PLAN.md`](LIQUID_GLASS_UI_PLAN.md) | ✅ 已实现 | iOS 26 Liquid Glass（液态玻璃）全站视觉升级：日光琉璃 / 极夜琉璃 / 宣纸护眼三套主题、流动光场与菲涅尔镜面描边、弹性水滴分段器、iPad 60fps 雕刻水晶方格与战报/图标统一 |

## 维护约定

- 新增规划、设计或记录文档时放入本目录，并在上表登记状态。
- 功能实现后，把对应文档状态改为「✅ 已实现」，并同步更新 [`NEXT_STEPS.md`](NEXT_STEPS.md)。
- `NEXT_STEPS.md` 负责进度与交付拆分；其他文档只描述具体方案细节，避免重复维护进度。
