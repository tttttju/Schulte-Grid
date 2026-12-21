#!/usr/bin/env node
/**
 * 提取发音音频语料（doc/OFFLINE_AUDIO_PLAN.md 第 3、4 节）。
 *
 * 零依赖 Node 脚本：读取 words.js 与 english-levels.js，输出 corpus.json，
 * 供 run_batch.sh 调用 game-tts --batch 批量生成。
 *
 * 生成参数约定（保证换机可复现，见 run_batch.sh 头部注释）：
 * - 语速 1.0、NFE 32、seed 42、--remove-silence、输出 mp3；
 * - 参考音色为 scripts/gen-audio/refs/ 下的自录音频（禁止使用 F5-TTS 内置参考）。
 *
 * 用法：
 *   node scripts/gen-audio/extract_corpus.js [--out build/corpus.json]
 *   node scripts/gen-audio/extract_corpus.js --batch <kind> <phase> <outDir>
 *       <refWav> <refTxt>      # 输出 game-tts --batch 所需 JSON（stdout）
 */

"use strict";

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const repoRoot = path.resolve(__dirname, "..", "..");
const BATCH_BUILD_DIR = path.join(__dirname, "build");

// 磁盘文件名 = 解码后的 key（如 银行.mp3、don't.mp3）。静态服务器会把
// URL 百分号编码解码后再查找文件，因此磁盘必须存解码名，浏览器编码的
// URL 才能命中（双端同用 core.js speechAudioUrl 的 key 校验，见方案 §3.2）。
function clipFilename(key) {
  return `${key}.mp3`;
}

function loadWindowScript(file) {
  const sandbox = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(repoRoot, file), "utf8"), sandbox, {
    filename: file
  });
  return sandbox.window;
}

function buildCorpus() {
  const bank = loadWindowScript("words.js").SCHULTE_WORDS;
  const levels = loadWindowScript("english-levels.js").SCHULTE_ENGLISH_LEVELS;

  const items = [];
  const seen = new Set();

  const push = item => {
    if (!item.key || seen.has(`${item.kind}:${item.key}`)) return;
    seen.add(`${item.kind}:${item.key}`);
    items.push(item);
  };

  // Phase 1：内置英文词（原形小写合成）
  Object.values(bank.english).flat().forEach(entry => {
    if (!entry || typeof entry !== "object" || !entry.word) return;
    const key = String(entry.word).trim().toLowerCase();
    push({ kind: "en", key, text: key, lang: "en", phase: 1 });
  });

  // Phase 1：A–Z 字母。单字符直接合成会输出静音（F5 弱读/失败），
  // 按方案 §9 用「字母名引导句式」合成，再由 trim_letters.py 裁出尾词。
  for (let code = 97; code <= 122; code++) {
    const key = String.fromCharCode(code);
    push({
      kind: "letter",
      key,
      text: `It is the letter ${key.toUpperCase()}.`,
      lang: "en",
      phase: 1
    });
  }

  // Phase 1：汉字字词按完整文本整词合成（多音字读音由上下文决定）
  Object.values(bank.chinese).flat().forEach(entry => {
    if (!entry || typeof entry !== "object" || !entry.text) return;
    const key = String(entry.text).trim();
    if (!key) return;
    push({ kind: "zh", key, text: key, lang: "zh", phase: 1 });
  });

  // Phase 2：考级词表（与 Phase 1 全局去重）
  levels.forEach(table => {
    (table.words || []).forEach(entry => {
      const key = String(entry.word || "").trim().toLowerCase();
      push({ kind: "en", key, text: key, lang: "en", phase: 2 });
    });
  });

  return items.map(item => ({ ...item, output: clipFilename(item.key) }));
}

function emitBatch(argv) {
  const [kind, phaseArg, outDir, refWav, refTxt] = argv;
  if (!kind || !phaseArg || !outDir || !refWav || !refTxt) {
    console.error("用法: extract_corpus.js --batch <kind> <phase> <outDir> <refWav> <refTxt>");
    process.exit(2);
  }
  const phase = phaseArg === "all" ? null : Number(phaseArg);
  const refText = fs.readFileSync(refTxt, "utf8").trim();
  const items = buildCorpus()
    .filter(item => item.kind === kind && (phase === null || item.phase === phase))
    .filter(item => !fs.existsSync(path.join(outDir, item.output)))
    .map(item => ({
      text: item.text,
      output: item.output,
      ref: refWav,
      ref_text: refText,
      lang: item.lang
    }));
  process.stdout.write(JSON.stringify(items));
}

function main() {
  const outIndex = process.argv.indexOf("--out");
  const batchIndex = process.argv.indexOf("--batch");
  if (batchIndex >= 0) {
    emitBatch(process.argv.slice(batchIndex + 1));
    return;
  }
  const outPath = outIndex >= 0 && process.argv[outIndex + 1]
    ? path.resolve(process.argv[outIndex + 1])
    : path.join(BATCH_BUILD_DIR, "corpus.json");

  const items = buildCorpus();
  const counts = {};
  items.forEach(item => {
    const label = `phase${item.phase}_${item.kind}`;
    counts[label] = (counts[label] || 0) + 1;
  });

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const payload = {
    generatedAt: new Date().toISOString(),
    counts,
    items
  };
  fs.writeFileSync(outPath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
  console.log(`corpus: ${items.length} items -> ${path.relative(repoRoot, outPath)}`);
  console.log(counts);
}

main();
