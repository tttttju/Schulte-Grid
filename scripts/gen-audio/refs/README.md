# 参考音频（voice cloning references）

F5-TTS 通过 3–10 秒参考音频克隆音色。本目录参考音频**禁止使用 F5-TTS 内置
参考音频**（内置中文参考是电影《哪吒》中太乙真人的台词，克隆影视角色声音
发布到儿童教育应用存在版权与声音权益风险，见
[doc/OFFLINE_AUDIO_PLAN.md](../../doc/OFFLINE_AUDIO_PLAN.md) 第 6 节）。

## 当前音色来源（2026-12-21）

首选方案是维护者自录自有内容；在未完成自录前，本目录暂以**公有领域**
（public domain）录音代替，来源为 LibriVox（librivox.org，志愿者朗读，
录音进入公有领域）：

| 文件 | 音色 | 来源与段落 | 许可 |
|---|---|---|---|
| `ref_en.wav` + `ref_en.txt` | 英文女声（叙事朗读） | 《The Tale of Peter Rabbit and Others》（Beatrix Potter，公有领域文本），LibriVox 版 `thetaleofpeterrabbitandothers_2008_librivox` 第 1 轨 47.0–55.0 s | 录音为 public domain（LibriVox） |
| `ref_zh.wav` + `ref_zh.txt` | 中文男声（白话朗读） | 鲁迅《朝花夕拾·狗·猫·鼠》（1926，公有领域文本），LibriVox 版 `chao_hua_si_she_jl_librivox` 第 1 章 129.0–138.6 s | 录音为 public domain（LibriVox） |

- `.txt` 为对应音频的逐字转写（英文按实际朗读转写；中文已转为简体）。
- 转写与音频逐字一致，克隆音质依赖转写准确。
- 两条音频均为 24 kHz 单声道 WAV，时长 8–10 s。
- 后续如维护者完成自录，可直接覆盖同名文件（保持文件名不变）并重跑
  `run_batch.sh` 全量重生成。

## 文件要求（自录或替换时）

| 文件 | 用途 | 要求 |
|---|---|---|
| `ref_en.wav` | 全库英文音色 | 3–10 秒，16 kHz 以上，单声道，安静环境 |
| `ref_en.txt` | `ref_en.wav` 的逐字转写 | 普通陈述句 |
| `ref_zh.wav` | 全库中文音色 | 3–10 秒，16 kHz 以上，单声道，安静环境 |
| `ref_zh.txt` | `ref_zh.txt` 的逐字转写 | 普通陈述句，与音频逐字一致 |

全库固定一套英文音色 + 一套中文音色，保证听觉体验一致。

参考音频就位后，运行：

```bash
bash scripts/gen-audio/run_batch.sh 1     # Phase 1：内置题库
python3 scripts/gen-audio/qc_check.py     # 质检
```
