#!/usr/bin/env bash
#
# 批量生成离线发音音频（doc/OFFLINE_AUDIO_PLAN.md 第 4 节）。
#
# 固定生成参数（换机可复现）：
#   - 工具链：game-tts（F5-TTS + Vocos），一律经 game-tts 包装脚本调用，
#     不直接使用 venv Python（系统 LD_LIBRARY_PATH 与 torch cu124 冲突会报
#     libnvJitLink 符号错误）。
#   - 参考音色：scripts/gen-audio/refs/ref_en.wav + ref_en.txt（英文）、
#     refs/ref_zh.wav + ref_zh.txt（中文）。必须为维护者自录自有内容
#     （3-10 秒普通陈述句），禁止使用 F5-TTS 内置参考音频（影视角色声音，
#     见方案第 6 节版权风险）。
#   - 语速 1.0、NFE 步数 32（默认）、seed 42、--remove-silence。
#   - 输出 mp3 单声道 32 kbps（生成后统一用 ffmpeg 转码，iPad Safari 兼容）。
#   - 文件名 = encodeURIComponent(key) + ".mp3"，与 core.js speechAudioUrl
#     一致，无需 manifest。
#
# 用法：bash scripts/gen-audio/run_batch.sh [phase]
#   phase = 1（默认，内置题库 210 条）| 2（KET/PET 考级词）| all
# 增量：已存在的目标 mp3 自动跳过；词表更新后重跑即可只补新词条。

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
BUILD_DIR="$SCRIPT_DIR/build"
AUDIO_ROOT="$REPO_ROOT/audio"

PHASE="${1:-1}"
case "$PHASE" in
  1|2|all) ;;
  *) echo "用法: $0 [1|2|all]" >&2; exit 2 ;;
esac

GAME_TTS="${GAME_TTS:-$(command -v game-tts || true)}"
if [ -z "$GAME_TTS" ]; then
  GAME_TTS="$HOME/.local/bin/game-tts"
fi
if [ ! -x "$GAME_TTS" ]; then
  echo "错误: 找不到 game-tts（可用环境变量 GAME_TTS 指定路径）" >&2
  exit 2
fi

REF_EN_WAV="$SCRIPT_DIR/refs/ref_en.wav"
REF_EN_TXT="$SCRIPT_DIR/refs/ref_en.txt"
REF_ZH_WAV="$SCRIPT_DIR/refs/ref_zh.wav"
REF_ZH_TXT="$SCRIPT_DIR/refs/ref_zh.txt"
for ref_file in "$REF_EN_WAV" "$REF_EN_TXT" "$REF_ZH_WAV" "$REF_ZH_TXT"; do
  if [ ! -f "$ref_file" ]; then
    echo "错误: 缺少自录参考音频 $ref_file" >&2
    echo "请按 scripts/gen-audio/refs/README.md 自录参考音频后再运行。" >&2
    echo "禁止使用 F5-TTS 内置参考音色（版权风险，见 doc/OFFLINE_AUDIO_PLAN.md 第 6 节）。" >&2
    exit 2
  fi
done

mkdir -p "$BUILD_DIR"

node "$SCRIPT_DIR/extract_corpus.js" --out "$BUILD_DIR/corpus.json"

# 按阶段 + 语言切分语料为 batch json；已存在的目标文件跳过（增量生成）
batch_count=0
for kind in en zh letter; do
  out_dir="$AUDIO_ROOT/$kind"
  mkdir -p "$out_dir"
  if [ "$kind" = "zh" ]; then
    ref_wav="$REF_ZH_WAV"; ref_txt="$REF_ZH_TXT"
  else
    ref_wav="$REF_EN_WAV"; ref_txt="$REF_EN_TXT"
  fi
  batch_file="$BUILD_DIR/batch_${kind}_phase${PHASE}.json"
  node "$SCRIPT_DIR/extract_corpus.js" --batch "$kind" "$PHASE" "$out_dir" \
    "$ref_wav" "$ref_txt" > "$batch_file"
  count=$(node -e 'process.stdout.write(String(JSON.parse(require("node:fs").readFileSync(process.argv[1], "utf8")).length))' "$batch_file")
  if [ "$count" -eq 0 ]; then
    echo "[$kind] 无待生成词条，跳过"
    continue
  fi
  echo "[$kind] 生成 $count 条 -> $out_dir"
  "$GAME_TTS" --batch "$batch_file" --out-dir "$out_dir" --seed 42 --remove-silence
  batch_count=$((batch_count + count))
done

# 统一转码为 mp3 单声道 32 kbps（game-tts 输出为 -q:a 2 VBR，需二次转码）
echo "统一转码为 mp3 单声道 32 kbps ..."
for dir in "$AUDIO_ROOT"/en "$AUDIO_ROOT"/zh "$AUDIO_ROOT"/letter; do
  [ -d "$dir" ] || continue
  find "$dir" -name "*.mp3" -print0 | while IFS= read -r -d '' file; do
    meta=$(ffprobe -v error -select_streams a:0 \
      -show_entries stream=channels,bit_rate -of default=nw=1 "$file" 2>/dev/null || true)
    channels=$(printf '%s\n' "$meta" | sed -n 's/^channels=//p' | head -1)
    rate=$(printf '%s\n' "$meta" | sed -n 's/^bit_rate=//p' | head -1 | tr -d 'N/A ')
    # 已是单声道且码率不高于 48 kbps 的视为已完成转码
    if [ "$channels" = "1" ] && [ -n "$rate" ] && [ "$rate" -le 48000 ] 2>/dev/null; then
      continue
    fi
    tmp="${file%.mp3}.tmp.mp3"
    # -nostdin: 防止 ffmpeg 吞掉 find 管道中剩余的文件名（曾导致路径被截断）
    ffmpeg -nostdin -y -loglevel error -i "$file" -ac 1 -b:a 32k "$tmp"
    mv "$tmp" "$file"
  done
done

# 字母档后处理：从引导句 `It is the letter X.` 中裁出字母名（见方案 §9）
LETTER_TRIM_PY="/home/moos/tools/game-audio-gen/venv/bin/python"
if [ -d "$AUDIO_ROOT/letter" ] && [ -n "$(find "$AUDIO_ROOT/letter" -name '*.mp3' -print -quit)" ]; then
  if [ -x "$LETTER_TRIM_PY" ]; then
    echo "裁剪字母引导句音频 ..."
    env -u LD_LIBRARY_PATH -u PYTHONPATH "$LETTER_TRIM_PY" \
      "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/trim_letters.py" \
      --dir "$AUDIO_ROOT/letter" || true
  else
    echo "提示: 未找到 game-audio-gen venv，跳过字母裁剪（audio/letter 仍为引导句音频）" >&2
  fi
fi

echo "完成：本轮新增 $batch_count 条。QC 体检请运行 python3 scripts/gen-audio/qc_check.py"
