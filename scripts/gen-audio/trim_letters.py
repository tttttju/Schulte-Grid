#!/usr/bin/env python3
"""从引导句式音频中裁出字母名（doc/OFFLINE_AUDIO_PLAN.md §9 对策）。

A–Z 单字符直接合成会输出纯静音（F5-TTS 对弱读单字符推理失败），因此字母
先按引导句 `It is the letter X.` 合成，本脚本再用 Whisper 词级时间戳把
尾词（字母名）裁剪出来。

幂等：文件时长 ≤ 0.6 s 视为已裁剪，跳过；引导句范围（> 0.6 s）才裁剪。
质检项：输出时长 0.25–1.5 s、非静音（峰值 > -40 dB）、转码 mp3 单声道
32 kbps。字母的 ASR 回环对比不可靠（孤立音节识别率低），按方案归入
PR 3 人工复核，不在本脚本做文本比对。

用法（注意 torch 环境冲突，必须 unset LD_LIBRARY_PATH）：
  env -u LD_LIBRARY_PATH \
    /home/moos/tools/game-audio-gen/venv/bin/python scripts/gen-audio/trim_letters.py \
    [--dir audio/letter] [--model small]
"""

import argparse
import json
import subprocess
import sys
from pathlib import Path

repo_root = Path(__file__).resolve().parents[2]
GUIDE_MAX_DURATION = 0.6


def astats_peak_db(path: Path) -> float:
    result = subprocess.run(
        ["ffmpeg", "-i", str(path), "-af", "astats=metadata=1", "-f", "null", "-"],
        capture_output=True, text=True)
    for line in result.stderr.splitlines():
        if "Peak level dB:" in line:
            return float(line.split("Peak level dB:")[1].strip())
    return -100.0


def transcode_mp3(src: Path, dst: Path):
    tmp = dst.with_suffix(".tmp.mp3")
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-i", str(src),
         "-ac", "1", "-b:a", "32k", str(tmp)], check=True)
    tmp.replace(dst)


def trim_one(path: Path, model) -> dict:
    duration = float(subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "stream=duration",
         "-of", "default=nw=1:nk=1", str(path)],
        capture_output=True, text=True).stdout.strip() or 0)
    if duration <= GUIDE_MAX_DURATION:
        return {"file": path.name, "action": "skip", "duration": round(duration, 2)}

    result = model.transcribe(str(path), language="en", word_timestamps=True)
    words = [w for seg in result["segments"] for w in seg.get("words", [])]
    if not words:
        return {"file": path.name, "action": "no_words", "duration": round(duration, 2)}

    # 尾词（字母名）= 引导词 "letter" 之后到音频结尾的整段；
    # 像 W（double-u）会被拆成多个 token（含零长 token），需整段取。
    letter_idx = None
    for index, word in enumerate(words):
        if "letter" in word["word"].lower():
            letter_idx = index
    if letter_idx is not None and letter_idx + 1 < len(words):
        tail = words[letter_idx + 1:]
        start = max(0.0, tail[0]["start"] - 0.06)
        end = min(duration, max(w["end"] for w in tail) + 0.10)
    else:
        last = words[-1]
        start = max(0.0, last["start"] - 0.06)
        end = min(duration, last["end"] + 0.10)
    if end - start < 0.15:
        return {"file": path.name, "action": "span_too_short", "duration": round(duration, 2)}

    tmp = path.with_suffix(".tmp.wav")
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-ss", str(start),
         "-to", str(end), "-i", str(path), "-ac", "1", "-ar", "24000", str(tmp)],
        check=True)
    peak = astats_peak_db(tmp)
    if peak < -40:
        tmp.unlink(missing_ok=True)
        return {"file": path.name, "action": "silent_after_trim", "peak_db": round(peak, 1)}
    transcode_mp3(tmp, path)
    tmp.unlink(missing_ok=True)

    out_duration = float(subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "stream=duration",
         "-of", "default=nw=1:nk=1", str(path)],
        capture_output=True, text=True).stdout.strip() or 0)
    ok = 0.25 <= out_duration <= 1.5
    return {
        "file": path.name,
        "action": "trimmed" if ok else "trimmed_out_of_range",
        "duration": round(out_duration, 2),
        "peak_db": round(peak, 1),
        "heard": result["text"].strip(),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--dir", default=str(repo_root / "audio" / "letter"))
    parser.add_argument("--model", default="small")
    args = parser.parse_args()

    import whisper  # 需要 game-audio-gen venv 且 unset LD_LIBRARY_PATH
    model = whisper.load_model(args.model)

    letter_dir = Path(args.dir)
    report = {"dir": str(letter_dir), "items": [], "ok": True}
    for path in sorted(letter_dir.glob("*.mp3")):
        item = trim_one(path, model)
        if item["action"] in ("no_words", "span_too_short", "silent_after_trim",
                              "trimmed_out_of_range"):
            report["ok"] = False
        report["items"].append(item)
        print(item["file"], item["action"], item.get("duration"), item.get("heard", ""))

    out_path = repo_root / "scripts" / "gen-audio" / "build" / "trim_report.json"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n",
                        encoding="utf-8")
    sys.exit(0 if report["ok"] else 1)


if __name__ == "__main__":
    main()
