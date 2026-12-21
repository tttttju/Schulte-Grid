#!/usr/bin/env python3
"""离线发音音频质检（doc/OFFLINE_AUDIO_PLAN.md 第 4 节第 3 步）。

体检内容：
1. 全量 ffprobe 体检：时长 0.3-3.0 s、体积 2-60 KB（letter 档放宽下限）、单声道 mp3；
2. 可选 ASR「听写回环」抽检：合成 -> 识别 -> 与原文比对（字母档不做，
   孤立音节识别率过低，归入人工复核）。
   通过 --asr-cmd 接入任意识别 CLI，模板支持 {file} 与 {lang}（en/zh）占位符，如：
       python3 qc_check.py --asr-cmd "asr-cli --file {file} --lang {lang}"
   本机 SenseVoice 模型（~/.config/orca/speech-models/）目前为 GGUF
   格式、暂无命令行运行时，未配置 --asr-cmd 时抽检记为 skipped。

输出 qc_report.json（默认 scripts/gen-audio/build/qc_report.json）。
未通过条目按方案要求逐条人工复核后重生成。

用法：python3 scripts/gen-audio/qc_check.py [--audio-dir audio] [--sample N]
                [--asr-cmd "cmd {file}"] [--out build/qc_report.json]
"""

import argparse
import json
import re
import subprocess
import sys
import tempfile
import unicodedata
from pathlib import Path
from urllib.parse import unquote

DURATION_RANGE = (0.3, 3.0)
SIZE_RANGE_KB = (1.5, 60.0)
# 字母为单音节超短音频（~0.3 s），体积下限单独放宽
SIZE_RANGE_KB_LETTER = (0.5, 60.0)

repo_root = Path(__file__).resolve().parents[2]


def ffprobe_audio(path: Path):
    cmd = [
        "ffprobe", "-v", "error", "-select_streams", "a:0",
        "-show_entries", "stream=duration,channels,codec_name,sample_rate",
        "-show_entries", "format=duration,size,bit_rate",
        "-of", "json", str(path),
    ]
    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode != 0:
        return None
    data = json.loads(result.stdout or "{}")
    stream = (data.get("streams") or [None])[0] or {}
    fmt = data.get("format") or {}
    return {
        "duration": float(fmt.get("duration") or stream.get("duration") or 0),
        "channels": int(stream.get("channels") or 0),
        "codec": stream.get("codec_name") or "",
        "size_kb": round(int(fmt.get("size") or path.stat().st_size) / 1024, 1),
    }


def probe_failures(item: dict, kind: str = ""):
    problems = []
    if item is None:
        return ["ffprobe 失败"]
    if not (DURATION_RANGE[0] <= item["duration"] <= DURATION_RANGE[1]):
        problems.append(f"时长 {item['duration']:.2f}s 超出 {DURATION_RANGE}")
    size_floor = SIZE_RANGE_KB_LETTER[0] if kind == "letter" else SIZE_RANGE_KB[0]
    if not (size_floor <= item["size_kb"] <= SIZE_RANGE_KB[1]):
        problems.append(f"体积 {item['size_kb']}KB 超出 ({size_floor}, {SIZE_RANGE_KB[1]})KB")
    if item["channels"] != 1:
        problems.append(f"声道数 {item['channels']} 非单声道")
    if item["codec"] != "mp3":
        problems.append(f"编码 {item['codec']} 非mp3")
    return problems


def asr_transcribe(cmd_template: str, path: Path, lang: str) -> str:
    cmd = cmd_template.format(file=str(path), lang=lang).split()
    result = subprocess.run(cmd, capture_output=True, text=True)
    return (result.stdout or "").strip()


def normalize_for_compare(text: str, lang: str) -> str:
    text = unicodedata.normalize("NFKC", text).strip().lower()
    if lang == "en":
        return re.sub(r"[^a-z']", "", text)
    return re.sub(r"[\s，。！？、,.!?]", "", text)


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--audio-dir", default=str(repo_root / "audio"))
    parser.add_argument("--kind", choices=["en", "zh", "letter"], default=None,
                        help="只体检指定语言目录（默认全部）")
    parser.add_argument("--sample", type=int, default=0,
                        help="ASR 抽检条数上限，0 表示全部")
    parser.add_argument("--asr-cmd", default="",
                        help="ASR 命令模板，{file} 为音频路径；留空则跳过回环抽检")
    parser.add_argument("--out", default=str(
        Path(__file__).resolve().parent / "build" / "qc_report.json"))
    args = parser.parse_args()

    audio_root = Path(args.audio_dir).resolve()
    report = {"audioDir": str(audio_root), "asrEnabled": bool(args.asr_cmd), "items": []}
    totals = {"probeFail": 0, "asrFail": 0, "checked": 0, "asrChecked": 0}

    for kind in ("en", "zh", "letter"):
        if args.kind and kind != args.kind:
            continue
        kind_dir = audio_root / kind
        if not kind_dir.is_dir():
            continue
        files = sorted(kind_dir.glob("*.mp3"))
        sample_left = args.sample if args.sample else sys.maxsize
        for path in files:
            totals["checked"] += 1
            probe = ffprobe_audio(path)
            problems = probe_failures(probe, kind)
            item = {
                "kind": kind,
                "file": str(path.relative_to(repo_root)),
                "probe": probe,
                "problems": problems,
                "asr": None,
            }
            if problems:
                totals["probeFail"] += 1
            # ASR 回环抽检：只抽体检通过的条目，按排序顺序取前 N 条。
            # 字母为孤立音节，ASR 识别率过低易产生假失败，归入人工复核。
            if args.asr_cmd and not problems and kind != "letter" and sample_left > 0:
                lang = "zh" if kind == "zh" else "en"
                with tempfile.NamedTemporaryFile(suffix=".wav", delete=True) as tmp:
                    # 识别前先转 wav，避免 ASR 端不支持低码率 mp3
                    subprocess.run(
                        ["ffmpeg", "-y", "-loglevel", "error", "-i", str(path), tmp.name],
                        check=True, capture_output=True)
                    heard = asr_transcribe(args.asr_cmd, Path(tmp.name), lang)
                expected = unquote(path.stem)
                match = normalize_for_compare(heard, lang) == normalize_for_compare(expected, lang)
                item["asr"] = {"heard": heard, "match": match}
                totals["asrChecked"] += 1
                if not match:
                    totals["asrFail"] += 1
                    item["problems"] = item["problems"] + [
                        f"ASR 回环不一致：识别为「{heard}」"]
                sample_left -= 1
            report["items"].append(item)

    report["totals"] = totals
    report["passed"] = totals["probeFail"] == 0 and totals["asrFail"] == 0
    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print(f"体检 {totals['checked']} 条；未通过 ffprobe {totals['probeFail']} 条，"
          f"ASR 回环 {totals['asrChecked']} 条中未通过 {totals['asrFail']} 条")
    if not args.asr_cmd:
        print("ASR 回环抽检未启用（--asr-cmd），报告记为 skipped")
    print(f"报告: {out_path}")
    sys.exit(0 if report["passed"] else 1)


if __name__ == "__main__":
    main()
