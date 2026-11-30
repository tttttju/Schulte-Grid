const test = require("node:test");
const assert = require("node:assert/strict");
const core = require("../core.js");

function evalMathExpression(expr) {
  const normalized = expr
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/（/g, "(")
    .replace(/）/g, ")");
  assert.match(normalized, /^[\d+\-*/()\s]+$/, `unexpected tokens in expression: ${expr}`);
  return Function(`"use strict"; return (${normalized});`)();
}

test("clampCountdownSeconds clamps and falls back properly", () => {
  assert.equal(core.clampCountdownSeconds(60), 60);
  assert.equal(core.clampCountdownSeconds(5), 10);
  assert.equal(core.clampCountdownSeconds(999), 300);
  assert.equal(core.clampCountdownSeconds(45.6), 46);
  assert.equal(core.clampCountdownSeconds("abc"), 60);
  assert.equal(core.clampCountdownSeconds(0), 60);
});

test("normalizeTheme validates themes and migrates legacy eyeCare", () => {
  assert.equal(core.normalizeTheme({ theme: "aurora" }), "aurora");
  assert.equal(core.normalizeTheme({ theme: "neon" }), "neon");
  assert.equal(core.normalizeTheme({ theme: "eyecare" }), "eyecare");
  assert.equal(core.normalizeTheme({ theme: "unknown" }), "aurora");
  assert.equal(core.normalizeTheme({ eyeCare: true }), "eyecare");
  assert.equal(core.normalizeTheme({ eyeCare: false }), "aurora");
  assert.equal(core.normalizeTheme({}), "aurora");
  assert.equal(core.normalizeTheme(null), "aurora");
  // 合法 theme 优先于旧 eyeCare 字段
  assert.equal(core.normalizeTheme({ theme: "neon", eyeCare: true }), "neon");
});

test("noteFrequencyForProgress rises monotonically across the scale", () => {
  const total = 16;
  const frequencies = Array.from({ length: total }, (_, index) =>
    core.noteFrequencyForProgress(index, total)
  );
  assert.equal(frequencies[0], 523.25);
  assert.equal(frequencies[total - 1], 2093);
  for (let i = 1; i < frequencies.length; i++) {
    assert.ok(frequencies[i] >= frequencies[i - 1], "frequency should not fall");
  }
  assert.equal(core.noteFrequencyForProgress(5, 1), 523.25);
  assert.equal(core.noteFrequencyForProgress(-1, 16), 523.25);
  assert.equal(core.noteFrequencyForProgress(99, 16), 2093);
  assert.equal(core.noteFrequencyForProgress("bad", 16), 523.25);
});

test("scoreKeyFor distinguishes countdown durations and preserves countup format", () => {
  assert.equal(
    core.scoreKeyFor({ mode: "number", size: 4, timerMode: "countup", difficulty: "normal", countdownSeconds: 60 }),
    "number_4_countup_normal"
  );
  assert.equal(
    core.scoreKeyFor({ mode: "math", size: 3, timerMode: "countdown", difficulty: "hard", countdownSeconds: 30 }),
    "math_3_countdown_30_hard"
  );
  assert.equal(
    core.scoreKeyFor({ mode: "math", size: 3, timerMode: "countdown", difficulty: "hard", countdownSeconds: 120 }),
    "math_3_countdown_120_hard"
  );
});

test("parseCustomWords filters invalid entries and deduplicates", () => {
  const en = core.parseCustomWords("Apple, rocket; cat\n123 apple，too_long_word_exceeding_twenty_chars", "english");
  assert.deepEqual(en, ["apple", "rocket", "cat"]);

  const zh = core.parseCustomWords("狮、虎，猫\n大熊猫 123 超过四个汉字 狮", "chinese");
  assert.deepEqual(zh, ["狮", "虎", "猫", "大熊猫"]);
});

test("mergeWordPool flattens categorized word banks and deduplicates", () => {
  const pool = core.mergeWordPool({ a: ["猫", "狗"], b: ["狗", "鸟"] }, ["鸟", "鱼"]);
  assert.deepEqual(pool, ["猫", "狗", "鸟", "鱼"]);
});

test("generateSequence handles all modes and difficulties", () => {
  assert.deepEqual(
    core.generateSequence({ mode: "number", size: 3, difficulty: "normal" }),
    [1, 2, 3, 4, 5, 6, 7, 8, 9]
  );
  assert.deepEqual(
    core.generateSequence({ mode: "number", size: 3, difficulty: "hard" }),
    [9, 8, 7, 6, 5, 4, 3, 2, 1]
  );

  const mathSeq = core.generateSequence({ mode: "math", size: 4, difficulty: "normal" });
  assert.equal(mathSeq.length, 16);
  assert.deepEqual([...mathSeq].sort((a, b) => a - b), Array.from({ length: 16 }, (_, i) => i + 1));

  assert.deepEqual(
    core.generateSequence({ mode: "english", size: 3, difficulty: "easy", letterCase: "lower" }),
    ["a", "b", "c", "d", "e", "f", "g", "h", "i"]
  );

  const words = core.generateSequence({
    mode: "english",
    size: 3,
    difficulty: "normal",
    letterCase: "upper",
    englishPool: ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"]
  });
  assert.equal(words.length, 9);
  assert.equal(new Set(words).size, 9);
  assert.ok(words.every(w => w === w.toUpperCase()));
});

test("mathExpressionFor always evaluates to the target value", () => {
  for (const difficulty of ["easy", "normal", "hard"]) {
    for (let value = 1; value <= 25; value++) {
      for (let trial = 0; trial < 10; trial++) {
        const expr = core.mathExpressionFor(value, difficulty);
        assert.equal(evalMathExpression(expr), value, `${difficulty} value=${value} expr="${expr}"`);
      }
    }
  }
});

test("elapsedMilliseconds accounts for pauses and penalties", () => {
  assert.equal(
    core.elapsedMilliseconds({ startTime: 1000, pausedTotalMs: 500, paused: false, pausedAt: null, penaltyMs: 2000 }, 5000),
    5500
  );
  // While paused at t=4000, advancing now to t=9000 should not increase elapsed time
  assert.equal(
    core.elapsedMilliseconds({ startTime: 1000, pausedTotalMs: 0, paused: true, pausedAt: 4000, penaltyMs: 0 }, 9000),
    3000
  );
  assert.equal(core.formatTime(125), "02:05");
  assert.equal(core.formatTime(-5), "00:00");
});

test("calculateStars applies time, error, difficulty, and math multipliers", () => {
  assert.equal(core.calculateStars({ time: 20, errors: 0, size: 4, difficulty: "normal", mode: "number" }), "★★★");
  assert.equal(core.calculateStars({ time: 20, errors: 1, size: 4, difficulty: "normal", mode: "number" }), "★★☆");
  assert.equal(core.calculateStars({ time: 200, errors: 5, size: 4, difficulty: "hard", mode: "number" }), "★☆☆");
  // Math mode relaxes 3-star threshold by 1.5x (4x4 normal: 16 * 3 * 1.5 = 72s)
  assert.equal(core.calculateStars({ time: 65, errors: 0, size: 4, difficulty: "normal", mode: "math" }), "★★★");
  assert.equal(core.calculateStars({ time: 65, errors: 0, size: 4, difficulty: "normal", mode: "number" }), "★★☆");
});
