(function (root) {
  "use strict";

  // 每次点错按钮给正计时增加 / 从倒计时扣除的秒数
  const ERROR_PENALTY_SECONDS = { easy: 0, normal: 2, hard: 5 };
  const DIFFICULTY_LABEL = { easy: "简单", normal: "标准", hard: "挑战" };
  const THEMES = ["aurora", "neon", "eyecare"];
  // C 大调五声音阶，跨两个八度，用于连击/进度音效
  const PENTATONIC_FREQUENCIES = [
    523.25, 587.33, 659.25, 783.99, 880.0,
    1046.5, 1174.66, 1318.51, 1567.98, 1760.0, 2093.0
  ];

  const MATH_OPS = ["add", "sub", "mul", "div", "mixed"];
  const MATH_OP_LABELS = {
    add: "加法",
    sub: "减法",
    mul: "乘法",
    div: "除法",
    mixed: "混合运算"
  };
  const MATH_MAX_NUMBERS = [10, 20, 50, 100, 200];
  const ENGLISH_STYLES = ["match", "en2zh", "zh2en"];

  function normalizeEnglishStyle(value) {
    return ENGLISH_STYLES.includes(value) ? value : "match";
  }
  const MATH_PRESETS = [
    {
      id: "grade12",
      label: "1–2 年级",
      config: { ops: ["add", "sub"], maxNumber: 20, allowParentheses: false, allowDecimal: false }
    },
    {
      id: "grade23",
      label: "2–3 年级",
      config: { ops: ["add", "sub", "mul"], maxNumber: 100, allowParentheses: false, allowDecimal: false }
    },
    {
      id: "grade34",
      label: "3–4 年级",
      config: { ops: ["add", "sub", "mul", "div", "mixed"], maxNumber: 100, allowParentheses: false, allowDecimal: false }
    },
    {
      id: "grade46",
      label: "4–6 年级",
      config: { ops: ["add", "sub", "mul", "div", "mixed"], maxNumber: 200, allowParentheses: true, allowDecimal: true }
    }
  ];

  function normalizeMathConfig(raw) {
    const source = raw && typeof raw === "object" ? raw : {};
    const mode = source.mode === "custom" ? "custom" : "default";
    const ops = Array.isArray(source.ops)
      ? [...new Set(source.ops.filter(op => MATH_OPS.includes(op)))]
      : [];
    if (!ops.length) ops.push("add", "sub");
    const maxNumber = MATH_MAX_NUMBERS.includes(Number(source.maxNumber)) ? Number(source.maxNumber) : 100;
    return {
      mode,
      ops,
      maxNumber,
      allowParentheses: source.allowParentheses === true,
      allowDecimal: source.allowDecimal === true
    };
  }

  function normalizeTheme(saved) {
    const source = saved && typeof saved === "object" ? saved : {};
    if (THEMES.includes(source.theme)) return source.theme;
    return source.eyeCare === true ? "eyecare" : "aurora";
  }

  function noteFrequencyForProgress(index, total) {
    if (!Number.isFinite(index) || !Number.isFinite(total) || total <= 1) {
      return PENTATONIC_FREQUENCIES[0];
    }
    const ratio = Math.min(1, Math.max(0, index / (total - 1)));
    const step = Math.round(ratio * (PENTATONIC_FREQUENCIES.length - 1));
    return PENTATONIC_FREQUENCIES[step];
  }

  function clampCountdownSeconds(value) {
    const num = Number(value);
    if (!Number.isFinite(num) || num <= 0) return 60;
    return Math.min(300, Math.max(10, Math.round(num)));
  }

  function flattenWordBank(entry) {
    if (!entry) return [];
    const values = Array.isArray(entry) ? entry : Object.values(entry).flat();
    return values.map(value => String(value).trim()).filter(Boolean);
  }

  function mergeWordPool(builtinEntry, customWords = []) {
    const builtin = flattenWordBank(builtinEntry);
    const custom = Array.isArray(customWords) ? customWords : [];
    return [...new Set([...builtin, ...custom])];
  }

  function parseCustomWords(text, language) {
    const pattern = language === "english" ? /^[a-z]{1,20}$/i : /^[㐀-鿿]{1,4}$/u;
    const seen = new Set();
    const words = [];
    String(text || "").split(/[\s,，、;；]+/).forEach(raw => {
      const item = raw.trim();
      if (!item) return;
      const normalized = language === "english" ? item.toLowerCase() : item;
      if (!pattern.test(normalized) || seen.has(normalized)) return;
      seen.add(normalized);
      words.push(normalized);
    });
    return words;
  }

  function normalizeEnglishEntry(item) {
    if (typeof item === "string") {
      const word = item.trim().toLowerCase();
      if (!/^[a-z]{1,20}$/.test(word)) return null;
      return { word, zh: "" };
    }
    if (item && typeof item === "object") {
      const word = String(item.word ?? "").trim().toLowerCase();
      const zh = String(item.zh ?? "").trim();
      if (!/^[a-z]{1,20}$/.test(word)) return null;
      if (zh && !/^[㐀-鿿]{1,6}$/u.test(zh)) return null;
      return { word, zh };
    }
    return null;
  }

  function flattenEnglishEntrySource(entry) {
    if (!entry) return [];
    const values = Array.isArray(entry) ? entry : Object.values(entry).flat();
    return values.map(normalizeEnglishEntry).filter(Boolean);
  }

  // 解析家长自定义英文：兼容纯单词，以及 word=中文 / word:中文 / word 中文
  function parseCustomEnglishEntries(text) {
    const map = new Map();
    String(text || "").split(/[\n,，、;；]+/).forEach(chunk => {
      const entry = chunk.trim();
      if (!entry) return;
      const parts = entry.replace(/[=:：]/g, " ").trim().split(/\s+/);
      if (!parts.length || parts.length > 2) return;
      const word = parts[0].toLowerCase();
      const zh = parts[1] || "";
      if (!/^[a-z]{1,20}$/.test(word)) return;
      if (zh && !/^[㐀-鿿]{1,6}$/u.test(zh)) return;
      const existing = map.get(word);
      // 后输入的中文释义优先；纯单词不会覆盖已有释义
      if (!existing || zh) map.set(word, { word, zh });
    });
    return [...map.values()];
  }

  function mergeEnglishEntries(builtinEntry, customEntries = [], options = {}) {
    const requireTranslation = options.requireTranslation === true;
    const byWord = new Map();
    flattenEnglishEntrySource(builtinEntry).forEach(entry => {
      if (!byWord.has(entry.word)) byWord.set(entry.word, entry);
    });
    (Array.isArray(customEntries) ? customEntries : []).forEach(raw => {
      const entry = normalizeEnglishEntry(raw);
      if (!entry) return;
      // 自定义词条按单词整体覆盖内置词条（不写翻译即从翻译模式中排除）
      byWord.set(entry.word, entry);
    });

    let entries = [...byWord.values()];
    if (requireTranslation) {
      const seenZh = new Set();
      entries = entries.filter(entry => {
        if (!entry.zh || seenZh.has(entry.zh)) return false;
        seenZh.add(entry.zh);
        return true;
      });
    }
    return entries;
  }

  function shuffle(array, rng = Math.random) {
    const copy = [...array];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function randomSample(array, count, rng = Math.random) {
    const copy = [...array];
    const result = [];
    while (result.length < count) {
      if (!copy.length) {
        // 样本不足时允许重复，保证格子数量完整
        if (!array.length) break;
        result.push(array[Math.floor(rng() * array.length)]);
        continue;
      }
      const index = Math.floor(rng() * copy.length);
      result.push(copy.splice(index, 1)[0]);
    }
    return result;
  }

  function randomInt(min, max, rng = Math.random) {
    return Math.floor(rng() * (max - min + 1)) + min;
  }

  function pickRandom(items, rng = Math.random) {
    return items[Math.floor(rng() * items.length)];
  }

  function generateSequence({
    mode,
    size,
    difficulty = "normal",
    letterCase = "upper",
    englishPool = [],
    chinesePool = [],
    rng = Math.random
  }) {
    const total = size * size;
    if (mode === "math") {
      // 目标顺序随机，避免玩家不计算、直接按 1→N 顺序点击
      return shuffle(Array.from({ length: total }, (_, i) => i + 1), rng);
    }
    if (mode === "number") {
      const ascending = Array.from({ length: total }, (_, i) => i + 1);
      // 挑战难度改为从大到小点击
      return difficulty === "hard" ? ascending.reverse() : ascending;
    }
    if (mode === "english") {
      if (difficulty === "easy") {
        const letters = Array.from({ length: total }, (_, i) => String.fromCharCode(65 + i));
        return letters.map(letter => (letterCase === "upper" ? letter : letter.toLowerCase()));
      }
      const words = randomSample(englishPool, total, rng);
      return words.map(word => (letterCase === "upper" ? word.toUpperCase() : word.toLowerCase()));
    }
    return randomSample(chinesePool, total, rng);
  }

  // 根据家长自定义规则为某个目标数字生成算式
  function customMathExpressionFor(value, config, rng = Math.random) {
    const maxNumber = MATH_MAX_NUMBERS.includes(Number(config.maxNumber))
      ? Number(config.maxNumber)
      : 100;
    // 防止 5×5 中 value 大于家长下限导致无解
    const effectiveMax = Math.max(maxNumber, value + 5);
    const ops = Array.isArray(config.ops)
      ? config.ops.filter(op => MATH_OPS.includes(op))
      : [];
    if (!ops.length) ops.push("add", "sub");

    const addition = () => {
      if (value < 2) return null;
      const a = randomInt(1, value - 1, rng);
      return `${a} + ${value - a}`;
    };

    const subtraction = () => {
      const maxB = Math.max(1, effectiveMax - value);
      const cap = Math.max(1, Math.min(maxB, Math.max(5, Math.floor(effectiveMax / 2))));
      const b = randomInt(1, cap, rng);
      return `${value + b} - ${b}`;
    };

    const multiplication = () => {
      const factorMax = maxNumber >= 100 ? 12 : 9;
      const pairs = [];
      for (let a = 2; a <= factorMax; a++) {
        const b = value / a;
        if (Number.isInteger(b) && b >= 2 && b <= factorMax) pairs.push([a, b]);
      }
      if (!pairs.length) return null;
      const [a, b] = pickRandom(pairs, rng);
      return `${a} × ${b}`;
    };

    const division = () => {
      const maxDivisor = Math.min(9, Math.floor(effectiveMax / value));
      if (maxDivisor < 2) return null;
      const b = randomInt(2, maxDivisor, rng);
      return `${value * b} ÷ ${b}`;
    };

    const productPlus = () => {
      const options = [];
      for (let a = 2; a <= 9; a++) {
        for (let b = 2; b <= 9; b++) {
          const product = a * b;
          const c = value - product;
          if (c >= 1 && c <= 9 && product <= effectiveMax) options.push([a, b, c]);
        }
      }
      if (!options.length) return null;
      const [a, b, c] = pickRandom(options, rng);
      return `${a} × ${b} + ${c}`;
    };

    const productMinus = () => {
      const options = [];
      for (let a = 2; a <= 9; a++) {
        for (let b = 2; b <= 9; b++) {
          const product = a * b;
          const c = product - value;
          if (c >= 1 && c <= 9 && product <= effectiveMax) options.push([a, b, c]);
        }
      }
      if (!options.length) return null;
      const [a, b, c] = pickRandom(options, rng);
      return `${a} × ${b} - ${c}`;
    };

    const addSubChain = () => {
      const options = [];
      const cap = Math.min(9, effectiveMax - 1);
      for (let b = 1; b <= cap; b++) {
        for (let c = 1; c <= cap; c++) {
          const a = value - b + c;
          if (a >= 1 && a <= effectiveMax && a + b <= effectiveMax) {
            options.push([a, b, c]);
          }
        }
      }
      if (!options.length) return null;
      const [a, b, c] = pickRandom(options, rng);
      return `${a} + ${b} - ${c}`;
    };

    const productGroup = () => {
      const options = [];
      for (let a = 2; a <= 9; a++) {
        if (value % a !== 0) continue;
        const sum = value / a;
        if (sum > effectiveMax) continue;
        for (let b = 1; b < sum; b++) {
          const c = sum - b;
          if (b <= effectiveMax && c <= effectiveMax) options.push([a, b, c]);
        }
      }
      if (!options.length) return null;
      const [a, b, c] = pickRandom(options, rng);
      return `${a} × （${b} + ${c}）`;
    };

    const sumDivided = () => {
      const options = [];
      for (let c = 2; c <= 9; c++) {
        const sum = value * c;
        if (sum > effectiveMax) continue;
        for (let a = 1; a < sum; a++) {
          const b = sum - a;
          if (a <= effectiveMax && b <= effectiveMax) options.push([a, b, c]);
        }
      }
      if (!options.length) return null;
      const [a, b, c] = pickRandom(options, rng);
      return `（${a} + ${b}）÷ ${c}`;
    };

    const decimalAdd = () => {
      if (value < 2) return null;
      const d = randomInt(1, 9, rng);
      const aInt = randomInt(0, value - 2, rng);
      const bInt = value - 1 - aInt;
      return `${aInt}.${d} + ${bInt}.${10 - d}`;
    };

    const decimalSub = () => {
      const maxBInt = Math.max(0, Math.min(9, effectiveMax - value - 1));
      const bInt = randomInt(0, maxBInt, rng);
      const d = randomInt(1, 9, rng);
      return `${value + bInt}.${d} - ${bInt}.${d}`;
    };

    const candidates = [];
    if (ops.includes("add")) candidates.push(addition);
    if (ops.includes("sub")) candidates.push(subtraction);
    if (ops.includes("mul")) candidates.push(multiplication);
    if (ops.includes("div")) candidates.push(division);
    if (ops.includes("mixed")) {
      candidates.push(productPlus, productMinus, addSubChain);
      if (config.allowParentheses === true) {
        candidates.push(productGroup, sumDivided);
      }
    }
    if (config.allowDecimal === true) {
      if (ops.includes("add")) candidates.push(decimalAdd);
      if (ops.includes("sub")) candidates.push(decimalSub);
    }

    for (const builder of shuffle(candidates, rng)) {
      const expression = builder();
      if (expression) return expression;
    }
    // 单一运算无解时（如只选乘法且目标为质数）回退到基础加减
    for (const builder of [addition, subtraction]) {
      const expression = builder();
      if (expression) return expression;
    }
    return String(value);
  }

  // 为某个目标数字生成一道结果等于它的算式
  function mathExpressionFor(value, difficulty = "normal", rng = Math.random, mathConfig = null) {
    if (mathConfig && mathConfig.mode === "custom") {
      return customMathExpressionFor(value, mathConfig, rng);
    }
    const addition = () => {
      if (value < 2) return null;
      let a;
      if (difficulty === "easy") {
        if (value <= 10) a = randomInt(1, value - 1, rng);
        else if (value <= 20) a = randomInt(10, value - 1, rng);
        else a = 20;
      } else if (difficulty === "normal") {
        const minA = Math.max(1, value - 20);
        a = randomInt(minA, Math.min(20, value - 1), rng);
      } else {
        a = randomInt(1, Math.min(40, value - 1), rng);
      }
      return `${a} + ${value - a}`;
    };

    const subtraction = () => {
      const maxOffset = difficulty === "easy" ? 5 : difficulty === "hard" ? 25 : 12;
      const b = randomInt(1, maxOffset, rng);
      return `${value + b} - ${b}`;
    };

    const multiplication = () => {
      const pairs = [];
      for (let a = 2; a <= 9; a++) {
        const b = value / a;
        if (Number.isInteger(b) && b >= 2 && b <= 9) pairs.push([a, b]);
      }
      if (!pairs.length) return null;
      const [a, b] = pickRandom(pairs, rng);
      return `${a} × ${b}`;
    };

    const division = () => {
      const b = randomInt(2, 4, rng);
      return `${value * b} ÷ ${b}`;
    };

    const productPlus = () => {
      const options = [];
      for (let a = 2; a <= 9; a++) {
        for (let b = 2; b <= 9; b++) {
          const c = value - a * b;
          if (c >= 1 && c <= 9) options.push([a, b, c]);
        }
      }
      if (!options.length) return null;
      const [a, b, c] = pickRandom(options, rng);
      return `${a} × ${b} + ${c}`;
    };

    const productMinus = () => {
      const options = [];
      for (let a = 2; a <= 9; a++) {
        for (let b = 2; b <= 9; b++) {
          const c = a * b - value;
          if (c >= 1 && c <= 9) options.push([a, b, c]);
        }
      }
      if (!options.length) return null;
      const [a, b, c] = pickRandom(options, rng);
      return `${a} × ${b} - ${c}`;
    };

    const productGroup = () => {
      const options = [];
      for (let a = 2; a <= 5; a++) {
        if (value % a !== 0) continue;
        const sum = value / a;
        for (let b = 1; b < sum; b++) {
          const c = sum - b;
          if (b <= 9 && c >= 1 && c <= 9) options.push([a, b, c]);
        }
      }
      if (!options.length) return null;
      const [a, b, c] = pickRandom(options, rng);
      return `${a} × （${b} + ${c}）`;
    };

    const sumDivided = () => {
      const options = [];
      for (let c = 2; c <= 4; c++) {
        const sum = value * c;
        for (let a = 1; a < sum; a++) {
          const b = sum - a;
          if (a <= 30 && b >= 1 && b <= 30) options.push([a, b, c]);
        }
      }
      if (!options.length) return null;
      const [a, b, c] = pickRandom(options, rng);
      return `（${a} + ${b}）÷ ${c}`;
    };

    const candidates = difficulty === "easy"
      ? [addition, subtraction]
      : difficulty === "normal"
        ? [addition, subtraction, multiplication]
        : [addition, subtraction, multiplication, division, productPlus, productMinus, productGroup, sumDivided];

    for (const builder of shuffle(candidates, rng)) {
      const expression = builder();
      if (expression) return expression;
    }
    return String(value);
  }

  function buildTargetLabels(sequence, mode, difficulty = "normal", rng = Math.random, mathConfig = null) {
    if (mode !== "math") {
      return sequence.map(value => String(value));
    }
    return sequence.map(value => `${mathExpressionFor(value, difficulty, rng, mathConfig)} = ?`);
  }

  function generateEnglishRound({
    size,
    difficulty = "normal",
    letterCase = "upper",
    englishStyle = "match",
    entries = [],
    rng = Math.random
  } = {}) {
    const style = normalizeEnglishStyle(englishStyle);
    const total = size * size;
    const normalized = (Array.isArray(entries) ? entries : [])
      .map(normalizeEnglishEntry)
      .filter(Boolean);
    const applyCase = word => (letterCase === "upper" ? word.toUpperCase() : word.toLowerCase());

    if (style === "match") {
      const sequence = generateSequence({
        mode: "english",
        size,
        difficulty,
        letterCase,
        englishPool: normalized.map(entry => entry.word),
        rng
      });
      return { sequence, targetLabels: sequence.map(value => String(value)) };
    }

    const seenZh = new Set();
    const translated = [];
    normalized.forEach(entry => {
      if (!entry.zh || seenZh.has(entry.zh)) return;
      seenZh.add(entry.zh);
      translated.push(entry);
    });
    const picked = randomSample(translated, total, rng);

    if (style === "en2zh") {
      return {
        sequence: picked.map(entry => entry.zh),
        targetLabels: picked.map(entry => applyCase(entry.word))
      };
    }
    return {
      sequence: picked.map(entry => applyCase(entry.word)),
      targetLabels: picked.map(entry => entry.zh)
    };
  }

  function formatTime(seconds) {
    const safe = Math.max(0, Math.floor(seconds));
    const min = String(Math.floor(safe / 60)).padStart(2, "0");
    const sec = String(safe % 60).padStart(2, "0");
    return `${min}:${sec}`;
  }

  function elapsedMilliseconds({ startTime, pausedTotalMs = 0, paused = false, pausedAt = null, penaltyMs = 0 }, now = Date.now()) {
    if (startTime === null || startTime === undefined) return 0;
    const pausedMs = pausedTotalMs + (paused && pausedAt !== null ? now - pausedAt : 0);
    return Math.max(0, now - startTime - pausedMs + penaltyMs);
  }

  function calculateStars({ time, errors, size, difficulty = "normal", mode = "number", englishStyle = "match" }) {
    const cells = size * size;
    const difficultyMultiplier = difficulty === "easy" ? 1.2 : difficulty === "hard" ? 0.85 : 1;
    const translatedEnglish = mode === "english" && normalizeEnglishStyle(englishStyle) !== "match";
    // 数学模式多一步心算、英语翻译模式多一步词义联想，时间阈值相应放宽
    const modeMultiplier = mode === "math" ? 1.5 : translatedEnglish ? 1.3 : 1;
    const multiplier = difficultyMultiplier * modeMultiplier;
    let score = 3;
    if (time > cells * 3 * multiplier) score -= 1;
    if (time > cells * 5 * multiplier) score -= 1;
    if (errors > 0) score -= 1;
    if (errors > 3) score -= 1;
    score = Math.max(1, score);
    return "★".repeat(score) + "☆".repeat(3 - score);
  }

  function scoreKeyFor({ mode, size, timerMode, difficulty, countdownSeconds, mathConfig, englishStyle }) {
    const bucket = mode === "math" && mathConfig && mathConfig.mode === "custom"
      ? "custom"
      : difficulty;
    const style = normalizeEnglishStyle(englishStyle);
    const modePart = mode === "english" && style !== "match" ? `english_${style}` : mode;
    if (timerMode === "countdown") {
      return `${modePart}_${size}_countdown_${clampCountdownSeconds(countdownSeconds)}_${bucket}`;
    }
    return `${modePart}_${size}_${timerMode}_${bucket}`;
  }

  const api = {
    ERROR_PENALTY_SECONDS,
    DIFFICULTY_LABEL,
    THEMES,
    MATH_OPS,
    MATH_OP_LABELS,
    MATH_MAX_NUMBERS,
    MATH_PRESETS,
    ENGLISH_STYLES,
    clampCountdownSeconds,
    normalizeTheme,
    normalizeMathConfig,
    normalizeEnglishStyle,
    noteFrequencyForProgress,
    flattenWordBank,
    mergeWordPool,
    parseCustomWords,
    parseCustomEnglishEntries,
    mergeEnglishEntries,
    shuffle,
    randomSample,
    generateSequence,
    generateEnglishRound,
    mathExpressionFor,
    buildTargetLabels,
    formatTime,
    elapsedMilliseconds,
    calculateStars,
    scoreKeyFor
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.SchulteCore = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
