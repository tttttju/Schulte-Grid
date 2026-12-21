#!/usr/bin/env python3
"""QC 驱动的多种子重生成（doc/OFFLINE_AUDIO_PLAN.md §9 对策的自动化实现）。

流程：
1. 用 Whisper 对现有音频做「听写回环」，收集与原文不一致的条目；
2. 对失败条目按候选 seed 批量重生成（game-tts --batch），逐版听写校验；
3. 采纳首个校验通过的版本（mp3 单声道 32 kbps），把所选 seed 记入
   seed_map.json（保证换机重生成可复现）；全部候选都失败的条目保留
   seed 42 版本并列入人工复核清单。

注意：Whisper 对孤立短词有一定漏检（把对的听成错的概率低、把错的
听成对的概念上不存在），因此「校验通过」为高精度判定，未通过条目
进入人工复核而非直接丢弃。

用法（需 game-audio-gen venv，且 unset LD_LIBRARY_PATH）：
  env -u LD_LIBRARY_PATH \
    /home/moos/tools/game-audio-gen/venv/bin/python scripts/gen-audio/regen_by_asr.py \
    --kinds en zh --seeds 1 2 3 [--model small]
"""

import argparse
import json
import re
import subprocess
import sys
import urllib.parse
import unicodedata
from pathlib import Path
from urllib.parse import unquote

repo_root = Path(__file__).resolve().parents[2]

GAME_TTS = "/home/moos/.local/bin/game-tts"


def clip_filename(key: str) -> str:
    """与 extract_corpus.js / core.js 同一条编码规则。"""
    return urllib.parse.quote(key, safe="").replace("'", "%27") + ".mp3"
REFS = {
    "en": (repo_root / "scripts/gen-audio/refs/ref_en.wav",
           repo_root / "scripts/gen-audio/refs/ref_en.txt"),
    "zh": (repo_root / "scripts/gen-audio/refs/ref_zh.wav",
           repo_root / "scripts/gen-audio/refs/ref_zh.txt"),
}

try:
    from opencc import OpenCC
    _T2S = OpenCC("t2s")
except Exception:  # pragma: no cover
    _T2S = None


def normalize(text: str, lang: str) -> str:
    text = unicodedata.normalize("NFKC", text).strip().lower()
    if _T2S:
        text = _T2S.convert(text)
    if lang == "en":
        return re.sub(r"[^a-z']", "", text)
    return re.sub(r"[\s，。！？、,.!?·]", "", text)


def transcode_mp3(src: Path, dst: Path):
    tmp = dst.with_suffix(".tmp.mp3")
    subprocess.run(["ffmpeg", "-nostdin", "-y", "-loglevel", "error", "-i", str(src),
                    "-ac", "1", "-b:a", "32k", str(tmp)], check=True)
    tmp.replace(dst)


def transcribe(model, path: Path, lang: str) -> str:
    return model.transcribe(str(path), language=lang)["text"].strip()


def batch_generate(kind: str, items: list, seed: int, tmp_dir: Path):
    """用指定 seed 批量生成失败条目到临时目录，返回 {key: wav_path}。"""
    batch_file = tmp_dir / f"redo_{kind}_{seed}.json"
    payload = []
    for key, text in items:
        payload.append({
            "text": text,
            "output": clip_filename(key) + ".wav",
            "ref": str(REFS[kind][0]),
            "ref_text": REFS[kind][1].read_text(encoding="utf-8").strip(),
            "lang": kind,
        })
    batch_file.write_text(json.dumps(payload), encoding="utf-8")
    subprocess.run(
        [GAME_TTS, "--batch", str(batch_file), "--out-dir", str(tmp_dir),
         "--seed", str(seed), "--remove-silence"],
        check=True, stdout=subprocess.DEVNULL)
    return {
        key: tmp_dir / (clip_filename(key) + ".wav")
        for key, text in items
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--kinds", nargs="+", default=["en", "zh"],
                        choices=["en", "zh"])
    parser.add_argument("--seeds", nargs="+", type=int, default=[1, 2, 3])
    parser.add_argument("--model", default="small")
    args = parser.parse_args()

    import whisper
    model = whisper.load_model(args.model)

    corpus = json.loads((repo_root / "scripts/gen-audio/build/corpus.json")
                        .read_text(encoding="utf-8"))
    seed_map_path = repo_root / "scripts/gen-audio/seed_map.json"
    seed_map = json.loads(seed_map_path.read_text(encoding="utf-8")) \
        if seed_map_path.exists() else {}

    tmp_dir = repo_root / "scripts/gen-audio/build/redo"
    tmp_dir.mkdir(parents=True, exist_ok=True)
    manual_review = []

    for kind in args.kinds:
        audio_dir = repo_root / "audio" / kind
        lang = kind
        items = [(item["key"], item["text"], audio_dir / item["output"])
                 for item in corpus["items"]
                 if item["kind"] == kind and item["phase"] == 1
                 and (audio_dir / item["output"]).exists()]

        # 1) 听写回环，收集失败条目
        failures = []
        for key, text, path in items:
            heard = transcribe(model, path, lang)
            if normalize(heard, lang) != normalize(text, lang):
                failures.append((key, text, path))
        print(f"[{kind}] 听写回环失败 {len(failures)}/{len(items)} 条，进入多种子重生成")

        # 2) 逐 seed 重生成并校验
        remaining = list(failures)
        for seed in args.seeds:
            if not remaining:
                break
            print(f"[{kind}] seed {seed}: 重生成 {len(remaining)} 条 ...")
            generated = batch_generate(kind, [(k, t) for k, t, _ in remaining],
                                       seed, tmp_dir)
            next_round = []
            for key, text, final_path in remaining:
                wav = generated[key]
                heard = transcribe(model, wav, lang)
                if wav.exists() and normalize(heard, lang) == normalize(text, lang):
                    transcode_mp3(wav, final_path)
                    seed_map[f"{kind}/{key}"] = seed
                    print(f"  ✓ {key} (seed {seed})")
                else:
                    next_round.append((key, text, final_path))
            remaining = next_round

        # 3) 引导句兜底：`The word is X.` 合成 → 校验整句 → 裁出尾词
        #    （与 trim_letters.py 同技术；多 seed 直接合成都失败的顽固词用）
        for key, text, path in list(remaining):
            if kind != "en":
                continue
            guide_text = f"The word is {text}."
            guide_wav = tmp_dir / f"guide_{key}.wav"
            subprocess.run(
                [GAME_TTS, guide_text, "--ref", str(REFS["en"][0]),
                 "--ref-text", REFS["en"][1].read_text(encoding="utf-8").strip(),
                 "--seed", "42", "--remove-silence", "-o", str(guide_wav)],
                check=True, stdout=subprocess.DEVNULL)
            heard = transcribe(model, guide_wav, "en")
            if normalize(heard, "en") != normalize(guide_text, "en"):
                continue  # 引导句本身也不合格，留待人工复核
            words = [w for seg in model.transcribe(str(guide_wav), language="en",
                     word_timestamps=True)["segments"] for w in seg.get("words", [])]
            if not words:
                continue
            duration = float(subprocess.run(
                ["ffprobe", "-v", "error", "-show_entries", "stream=duration",
                 "-of", "default=nw=1:nk=1", str(guide_wav)],
                capture_output=True, text=True).stdout.strip() or 0)
            # 裁剪区间 = 倒数第二词结束 → 音频结尾：固定 +0.10s 容差会截掉
            # 擦音尾音（曾把 box 的 /s/ 裁掉），取到结尾更稳
            if len(words) >= 2:
                start = max(0.0, words[-2]["end"])
            else:
                start = max(0.0, words[-1]["start"] - 0.06)
            end = duration
            if end - start < 0.15:
                continue
            trimmed = tmp_dir / f"guide_{key}_trim.wav"
            subprocess.run(
                ["ffmpeg", "-nostdin", "-y", "-loglevel", "error", "-ss", str(start),
                 "-to", str(end), "-i", str(guide_wav), "-ac", "1", "-ar", "24000",
                 str(trimmed)], check=True)
            peak = subprocess.run(
                ["ffmpeg", "-i", str(trimmed), "-af", "astats=metadata=1", "-f", "null", "-"],
                capture_output=True, text=True).stderr
            peak_db = -100.0
            for line in peak.splitlines():
                if "Peak level dB:" in line:
                    peak_db = float(line.split("Peak level dB:")[1].strip())
                    break
            if peak_db < -40:
                continue
            transcode_mp3(trimmed, path)
            seed_map[f"en/{key}"] = "guide:42"
            print(f"  ✓ {key} (引导句+裁尾词)")
            remaining.remove((key, text, path))

        # 4) 全部手段未通过 → 保留原版，人工复核
        for key, text, path in remaining:
            seed_map[f"{kind}/{key}"] = seed_map.get(f"{kind}/{key}", 42)
            manual_review.append({"kind": kind, "key": key, "text": text,
                                  "file": str(path.relative_to(repo_root))})
            print(f"  ✗ {key}: 全部候选 seed 未通过，保留原版待人工复核")

    seed_map_path.write_text(json.dumps(seed_map, ensure_ascii=False, indent=2,
                                        sort_keys=True) + "\n", encoding="utf-8")
    if manual_review:
        report = repo_root / "scripts/gen-audio/build/manual_review.json"
        report.parent.mkdir(parents=True, exist_ok=True)
        report.write_text(json.dumps(manual_review, ensure_ascii=False, indent=2) + "\n",
                          encoding="utf-8")
        print(f"人工复核清单: {report}（{len(manual_review)} 条）")
    print(f"seed 映射: {seed_map_path}")


if __name__ == "__main__":
    main()
