const test = require("node:test");
const assert = require("node:assert/strict");
const core = require("../core.js");

function evalMathExpression(expr) {
  const normalized = expr
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/（/g, "(")
    .replace(/）/g, ")");
  assert.match(normalized, /^[\d.+\-*/()\s]+$/, `unexpected tokens in expression: ${expr}`);
  return Function(`"use strict"; return (${normalized});`)();
}

function assertExpressionValue(expr, expected, label) {
  const actual = evalMathExpression(expr);
  assert.ok(
    Math.abs(actual - expected) < 1e-9,
    `${label} value=${expected} expr="${expr}" => ${actual}`
  );
  assert.ok(!/e[+-]/i.test(expr), `expression should not use exponent notation: ${expr}`);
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

test("normalizeEnglishStyle validates styles", () => {
  assert.equal(core.normalizeEnglishStyle("match"), "match");
  assert.equal(core.normalizeEnglishStyle("en2zh"), "en2zh");
  assert.equal(core.normalizeEnglishStyle("zh2en"), "zh2en");
  assert.equal(core.normalizeEnglishStyle("img2en"), "img2en");
  assert.equal(core.normalizeEnglishStyle("nope"), "match");
  assert.equal(core.normalizeEnglishStyle(undefined), "match");
});

test("parseCustomEnglishEntries supports icons and translated icons", () => {
  assert.deepEqual(
    core.parseCustomEnglishEntries(
      "rocket=火箭|🚀\nplanet 行星\nstar=星星\nmoon 🌙\nbad=火箭|not-an-emoji"
    ),
    [
      { word: "rocket", zh: "火箭", icon: "🚀" },
      { word: "planet", zh: "行星" },
      { word: "star", zh: "星星" },
      { word: "moon", zh: "", icon: "🌙" }
    ]
  );
  assert.deepEqual(core.parseCustomEnglishEntries("rocket 🚀"), [
    { word: "rocket", zh: "", icon: "🚀" }
  ]);
});

test("parseCustomEnglishEntries supports old and translated formats", () => {
  assert.deepEqual(
    core.parseCustomEnglishEntries("Apple, rocket; cat"),
    [
      { word: "apple", zh: "" },
      { word: "rocket", zh: "" },
      { word: "cat", zh: "" }
    ]
  );
  assert.deepEqual(
    core.parseCustomEnglishEntries(
      "rocket=火箭\nplanet:行星\ndolphin 海豚\nstar\napple：苹果\nbad=太长太长太长太长\nx=1"
    ),
    [
      { word: "rocket", zh: "火箭" },
      { word: "planet", zh: "行星" },
      { word: "dolphin", zh: "海豚" },
      { word: "star", zh: "" },
      { word: "apple", zh: "苹果" }
    ]
  );
  assert.deepEqual(
    core.parseCustomEnglishEntries("moon\nmoon=月亮"),
    [{ word: "moon", zh: "月亮" }]
  );
});

test("mergeEnglishEntries handles legacy strings and strict translation uniqueness", () => {
  const builtin = {
    common: [
      { word: "apple", zh: "苹果" },
      { word: "star", zh: "星星" },
      "ball"
    ]
  };
  const custom = [
    { word: "apple", zh: "果果" },
    { word: "star", zh: "" },
    { word: "rocket", zh: "火箭" },
    { word: "planet", zh: "星星" }
  ];
  assert.deepEqual(core.mergeEnglishEntries(builtin, custom), [
    { word: "apple", zh: "果果" },
    { word: "star", zh: "" },
    { word: "ball", zh: "" },
    { word: "rocket", zh: "火箭" },
    { word: "planet", zh: "星星" }
  ]);
  const translated = core.mergeEnglishEntries(builtin, custom, { requireTranslation: true });
  assert.deepEqual(translated, [
    { word: "apple", zh: "果果" },
    { word: "rocket", zh: "火箭" },
    { word: "planet", zh: "星星" }
  ]);
  // 英文单词与中文释义均唯一
  assert.equal(new Set(translated.map(entry => entry.word)).size, translated.length);
  assert.equal(new Set(translated.map(entry => entry.zh)).size, translated.length);
});

test("mergeEnglishEntries deduplicates visual identifiers", () => {
  const builtin = {
    common: [
      { word: "apple", zh: "苹果", icon: "🍎" },
      { word: "ball", zh: "球", icon: "⚽" },
      { word: "cat", zh: "猫" }
    ]
  };
  const custom = [
    { word: "rocket", zh: "火箭", icon: "🚀" },
    { word: "planet", zh: "行星", icon: "🚀" }
  ];
  const visual = core.mergeEnglishEntries(builtin, custom, { requireVisual: true });
  assert.deepEqual(visual.map(entry => entry.word), ["apple", "ball", "rocket"]);
  assert.equal(new Set(visual.map(core.englishVisualKey)).size, visual.length);
});

test("generateEnglishRound builds aligned board content and targets", () => {
  const pairs = Array.from({ length: 30 }, (_, index) => ({
    word: String.fromCharCode(97 + index) + "x",
    zh: String.fromCharCode(0x4e00 + index)
  }));
  const zhSet = new Set(pairs.map(entry => entry.zh));
  const wordToZh = new Map(pairs.map(entry => [entry.word, entry.zh]));

  const match = core.generateEnglishRound({
    size: 3, difficulty: "easy", englishStyle: "match", entries: pairs
  });
  assert.deepEqual(match.sequence, ["A", "B", "C", "D", "E", "F", "G", "H", "I"]);
  assert.deepEqual(match.targetLabels, match.sequence);

  for (let round = 0; round < 20; round++) {
    const en2zh = core.generateEnglishRound({
      size: 5, difficulty: "easy", letterCase: "upper", englishStyle: "en2zh", entries: pairs
    });
    assert.equal(en2zh.sequence.length, 25);
    assert.equal(new Set(en2zh.sequence).size, 25);
    assert.equal(new Set(en2zh.targetLabels).size, 25);
    en2zh.sequence.forEach(zh => assert.ok(zhSet.has(zh)));
    en2zh.targetLabels.forEach(word => {
      assert.ok(wordToZh.has(word.toLowerCase()), `unknown word ${word}`);
      const index = en2zh.targetLabels.indexOf(word);
      assert.equal(en2zh.sequence[index], wordToZh.get(word.toLowerCase()));
    });

    const zh2en = core.generateEnglishRound({
      size: 5, difficulty: "easy", letterCase: "lower", englishStyle: "zh2en", entries: pairs
    });
    assert.equal(zh2en.sequence.length, 25);
    assert.equal(new Set(zh2en.sequence).size, 25);
    assert.equal(new Set(zh2en.targetLabels).size, 25);
    zh2en.sequence.forEach(word => {
      assert.equal(word, word.toLowerCase());
      assert.ok(wordToZh.has(word));
    });
    zh2en.targetLabels.forEach(zh => assert.ok(zhSet.has(zh)));
  }
});

test("generateEnglishRound keeps match-mode word behavior", () => {
  const entries = [
    { word: "apple", zh: "苹果" },
    { word: "rocket", zh: "" },
    { word: "moon", zh: "月亮" }
  ];
  const round = core.generateEnglishRound({
    size: 3, difficulty: "normal", letterCase: "lower", englishStyle: "match", entries
  });
  assert.equal(round.sequence.length, 9);
  assert.deepEqual(round.targetLabels, round.sequence);
  round.sequence.forEach(word => assert.equal(word, word.toLowerCase()));
});

test("generateEnglishRound builds image targets for img2en", () => {
  const emojis = [
    "🍎", "🍊", "🍋", "🍌", "🍉", "🍇", "🍓", "🍒", "🍑", "🥭",
    "🍍", "🥥", "🥝", "🍅", "🥑", "🍆", "🥔", "🥕", "🌽", "🌶️",
    "🥒", "🥬", "🥦", "🧄", "🧅", "🍄", "🥜", "🌰", "🍞", "🥐"
  ];
  const entries = emojis.map((icon, index) => ({
    word: String.fromCharCode(97 + Math.floor(index / 26)) + String.fromCharCode(97 + (index % 26)),
    zh: String.fromCharCode(0x4e00 + index),
    icon
  }));

  for (let round = 0; round < 20; round++) {
    const generated = core.generateEnglishRound({
      size: 5,
      difficulty: "normal",
      letterCase: "upper",
      englishStyle: "img2en",
      entries
    });
    assert.equal(generated.sequence.length, 25);
    assert.equal(new Set(generated.sequence).size, 25);
    generated.sequence.forEach(word => assert.equal(word, word.toUpperCase()));
    assert.equal(generated.targetItems.length, 25);
    const visuals = generated.targetItems.map(item => item.image || item.svgKey || item.icon);
    assert.equal(new Set(visuals).size, 25);
    visuals.forEach(visual => assert.ok(visual));
    generated.targetItems.forEach(item => {
      assert.equal(item.type, "image");
      assert.equal(item.hint, "");
    });
    assert.deepEqual(generated.targetLabels, Array(25).fill(""));
  }

  const easy = core.generateEnglishRound({
    size: 4,
    difficulty: "easy",
    letterCase: "lower",
    englishStyle: "img2en",
    entries
  });
  easy.targetItems.forEach(item => assert.ok(item.hint.length > 0));
  easy.sequence.forEach(word => assert.equal(word, word.toLowerCase()));
});

test("built-in english entries have unique visuals and valid svg keys", () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const vm = require("node:vm");
  const sandbox = { window: {} };
  const dir = path.join(__dirname, "..");
  vm.runInNewContext(fs.readFileSync(path.join(dir, "words.js"), "utf8"), sandbox, { filename: "words.js" });
  vm.runInNewContext(fs.readFileSync(path.join(dir, "word-icons.js"), "utf8"), sandbox, { filename: "word-icons.js" });
  const builtin = sandbox.window.SCHULTE_WORDS.english;
  const entries = core.mergeEnglishEntries(builtin, [], { requireVisual: true });
  assert.equal(entries.length, 49);
  const visualKeys = entries.map(core.englishVisualKey);
  assert.equal(new Set(visualKeys).size, 49);
  entries.forEach(entry => {
    assert.ok(visualKeys.includes(core.englishVisualKey(entry)));
    if (entry.svgKey) {
      assert.ok(sandbox.window.SCHULTE_WORD_ICONS[entry.svgKey], `missing icon ${entry.svgKey}`);
    }
  });
});

test("scoreKeyFor isolates translated english styles", () => {
  const base = { mode: "english", size: 4, timerMode: "countup", difficulty: "normal" };
  assert.equal(core.scoreKeyFor(base), "english_4_countup_normal");
  assert.equal(core.scoreKeyFor({ ...base, englishStyle: "match" }), "english_4_countup_normal");
  assert.equal(core.scoreKeyFor({ ...base, englishStyle: "en2zh" }), "english_en2zh_4_countup_normal");
  assert.equal(
    core.scoreKeyFor({ ...base, timerMode: "countdown", countdownSeconds: 60, englishStyle: "zh2en" }),
    "english_zh2en_4_countdown_60_normal"
  );
  assert.equal(
    core.scoreKeyFor({ ...base, englishStyle: "img2en" }),
    "english_img2en_4_countup_normal"
  );
  assert.equal(
    core.scoreKeyFor({ ...base, mode: "number", englishStyle: "en2zh" }),
    "number_4_countup_normal"
  );
});

test("calculateStars relaxes time thresholds for translated english", () => {
  assert.equal(
    core.calculateStars({ time: 55, errors: 0, size: 4, difficulty: "normal", mode: "english", englishStyle: "match" }),
    "★★☆"
  );
  assert.equal(
    core.calculateStars({ time: 55, errors: 0, size: 4, difficulty: "normal", mode: "english", englishStyle: "en2zh" }),
    "★★★"
  );
  assert.equal(
    core.calculateStars({ time: 62, errors: 0, size: 4, difficulty: "normal", mode: "english", englishStyle: "zh2en" }),
    "★★★"
  );
  assert.equal(
    core.calculateStars({ time: 55, errors: 0, size: 4, difficulty: "normal", mode: "english", englishStyle: "img2en" }),
    "★★★"
  );
});

test("formatTonePinyin applies numeric tone marks and preserves marked pinyin", () => {
  const cases = {
    shi1: "shī",
    lv4: "lǜ",
    "lü4": "lǜ",
    "lu:4": "lǜ",
    gui1: "guī",
    liu2: "liú",
    hui4: "huì",
    xue2: "xué",
    zhuang1: "zhuāng",
    xiang3: "xiǎng",
    "da4 xiong2 mao1": "dà xióng māo",
    māo: "māo",
    lǜ: "lǜ",
    ma5: "ma",
    ma: "ma"
  };
  Object.entries(cases).forEach(([input, expected]) => {
    assert.equal(core.formatTonePinyin(input), expected, input);
  });
  assert.equal(core.formatTonePinyin(""), "");
  assert.equal(core.formatTonePinyin("shi6"), "");
  assert.equal(core.formatTonePinyin("bad!"), "");
  assert.equal(core.formatTonePinyin("māo1"), "");
});

test("parseCustomChineseEntries supports pinyin, numeric tones and legacy text", () => {
  const parsed = core.parseCustomChineseEntries(
    "狮=shi1\n绿=lv4\n猫=māo\n鸟\n大熊猫 da4 xiong2 mao1\n熊:xiong2\n坏=bad!\n狮 虎"
  );
  assert.deepEqual(parsed, [
    { text: "狮", pinyin: "shī" },
    { text: "绿", pinyin: "lǜ" },
    { text: "猫", pinyin: "māo" },
    { text: "鸟", pinyin: "" },
    { text: "大熊猫", pinyin: "dà xióng māo" },
    { text: "熊", pinyin: "xióng" },
    { text: "虎", pinyin: "" }
  ]);
  assert.deepEqual(core.parseCustomChineseEntries("狮,虎,猫"), [
    { text: "狮", pinyin: "" },
    { text: "虎", pinyin: "" },
    { text: "猫", pinyin: "" }
  ]);
  assert.deepEqual(core.parseCustomChineseEntries("猫\n猫=māo"), [
    { text: "猫", pinyin: "māo" }
  ]);
});

test("mergeChineseEntries deduplicates text and pinyin", () => {
  const builtin = {
    animals: [
      { text: "猫", pinyin: "māo" },
      { text: "鸡", pinyin: "jī" },
      "狗"
    ],
    colors: [
      { text: "机", pinyin: "jī" },
      { text: "绿", pinyin: "lǜ" }
    ]
  };
  const custom = [
    { text: "猫", pinyin: "máo" },
    { text: "狗", pinyin: "gǒu" },
    { text: "狮", pinyin: "shī" }
  ];
  assert.deepEqual(core.mergeChineseEntries(builtin, custom), [
    { text: "猫", pinyin: "máo" },
    { text: "鸡", pinyin: "jī" },
    { text: "狗", pinyin: "gǒu" },
    { text: "机", pinyin: "jī" },
    { text: "绿", pinyin: "lǜ" },
    { text: "狮", pinyin: "shī" }
  ]);
  const withPinyin = core.mergeChineseEntries(builtin, custom, { requirePinyin: true });
  assert.deepEqual(withPinyin, [
    { text: "猫", pinyin: "máo" },
    { text: "鸡", pinyin: "jī" },
    { text: "狗", pinyin: "gǒu" },
    { text: "绿", pinyin: "lǜ" },
    { text: "狮", pinyin: "shī" }
  ]);
  assert.equal(new Set(withPinyin.map(entry => entry.pinyin)).size, withPinyin.length);
  // 自定义未提供拼音时按整体覆盖，从拼音模式中排除
  const cleared = core.mergeChineseEntries(builtin, [{ text: "猫", pinyin: "" }], { requirePinyin: true });
  assert.equal(cleared.some(entry => entry.text === "猫"), false);
  const clearedAll = core.mergeChineseEntries(builtin, [{ text: "猫", pinyin: "" }]);
  assert.deepEqual(clearedAll.find(entry => entry.text === "猫"), { text: "猫", pinyin: "" });
});

test("generateChineseRound aligns hanzi and pinyin across both styles", () => {
  const entries = Array.from({ length: 26 }, (_, index) => ({
    text: String.fromCharCode(0x4e00 + index),
    pinyin: core.formatTonePinyin("ma" + String.fromCharCode(97 + index) + "1")
  }));
  const textToPinyin = new Map(entries.map(entry => [entry.text, entry.pinyin]));
  const pinyinSet = new Set(entries.map(entry => entry.pinyin));

  const match = core.generateChineseRound({ size: 3, chineseStyle: "match", entries });
  assert.equal(match.sequence.length, 9);
  assert.deepEqual(match.targetLabels, match.sequence);

  for (let round = 0; round < 20; round++) {
    const forward = core.generateChineseRound({ size: 5, chineseStyle: "hanzi2pinyin", entries });
    assert.equal(forward.sequence.length, 25);
    assert.equal(new Set(forward.sequence).size, 25);
    assert.equal(new Set(forward.targetLabels).size, 25);
    forward.sequence.forEach(pinyin => assert.ok(pinyinSet.has(pinyin)));
    forward.targetLabels.forEach((hanzi, index) => {
      assert.equal(forward.sequence[index], textToPinyin.get(hanzi));
    });

    const reverse = core.generateChineseRound({ size: 5, chineseStyle: "pinyin2hanzi", entries });
    reverse.sequence.forEach(hanzi => assert.ok(textToPinyin.has(hanzi)));
    reverse.targetLabels.forEach((pinyin, index) => {
      assert.equal(reverse.targetLabels[index], textToPinyin.get(reverse.sequence[index]));
      assert.ok(pinyinSet.has(pinyin));
    });
  }
});

test("scoreKeyFor isolates chinese pinyin styles", () => {
  const base = { mode: "chinese", size: 4, timerMode: "countup", difficulty: "normal" };
  assert.equal(core.scoreKeyFor(base), "chinese_4_countup_normal");
  assert.equal(core.scoreKeyFor({ ...base, chineseStyle: "match" }), "chinese_4_countup_normal");
  assert.equal(
    core.scoreKeyFor({ ...base, chineseStyle: "hanzi2pinyin" }),
    "chinese_hanzi2pinyin_4_countup_normal"
  );
  assert.equal(
    core.scoreKeyFor({ ...base, timerMode: "countdown", countdownSeconds: 60, chineseStyle: "pinyin2hanzi" }),
    "chinese_pinyin2hanzi_4_countdown_60_normal"
  );
});

test("calculateStars relaxes time thresholds for chinese pinyin styles", () => {
  assert.equal(
    core.calculateStars({ time: 55, errors: 0, size: 4, difficulty: "normal", mode: "chinese", chineseStyle: "match" }),
    "★★☆"
  );
  assert.equal(
    core.calculateStars({ time: 55, errors: 0, size: 4, difficulty: "normal", mode: "chinese", chineseStyle: "hanzi2pinyin" }),
    "★★★"
  );
  assert.equal(
    core.calculateStars({ time: 62, errors: 0, size: 4, difficulty: "normal", mode: "chinese", chineseStyle: "pinyin2hanzi" }),
    "★★★"
  );
});

test("built-in chinese word bank has valid unique pinyin data", () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const vm = require("node:vm");
  const sandbox = { window: {} };
  vm.runInNewContext(
    fs.readFileSync(path.join(__dirname, "..", "words.js"), "utf8"),
    sandbox,
    { filename: "words.js" }
  );
  const builtin = sandbox.window.SCHULTE_WORDS.chinese;
  const all = core.mergeChineseEntries(builtin, []);
  const withPinyin = core.mergeChineseEntries(builtin, [], { requirePinyin: true });
  assert.equal(all.length, 98);
  assert.equal(new Set(all.map(entry => entry.text)).size, 98);
  assert.ok(withPinyin.length >= 90, `expected 90+ unique pinyin, got ${withPinyin.length}`);
  assert.equal(new Set(withPinyin.map(entry => entry.pinyin)).size, withPinyin.length);
  assert.equal(new Set(withPinyin.map(entry => entry.text)).size, withPinyin.length);
  withPinyin.forEach(entry => {
    assert.equal(core.formatTonePinyin(entry.pinyin), entry.pinyin);
    assert.match(entry.pinyin, /^[a-züāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ ]+$/);
  });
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

test("default math difficulties still generate exact expressions", () => {
  for (const difficulty of ["easy", "normal", "hard"]) {
    for (let value = 1; value <= 25; value++) {
      for (let trial = 0; trial < 10; trial++) {
        const expr = core.mathExpressionFor(value, difficulty);
        assertExpressionValue(expr, value, `default-${difficulty}`);
      }
    }
  }
});

test("every legal operation combination generates valid expressions", () => {
  const allOps = core.MATH_OPS;
  for (let mask = 1; mask < (1 << allOps.length); mask++) {
    const ops = allOps.filter((_, index) => mask & (1 << index));
    const config = core.normalizeMathConfig({
      mode: "custom",
      ops,
      maxNumber: 20,
      allowParentheses: true,
      allowDecimal: true
    });
    for (let value = 1; value <= 25; value++) {
      for (let trial = 0; trial < 5; trial++) {
        const expr = core.mathExpressionFor(value, "easy", Math.random, config);
        assert.ok(expr && expr.length > 0, `empty for ops=${ops.join("+")} value=${value}`);
        assertExpressionValue(expr, value, `ops=${ops.join("+")}`);
      }
    }
  }
});

test("normalizeMathConfig normalizes invalid custom settings", () => {
  assert.deepEqual(core.normalizeMathConfig(), {
    mode: "default",
    ops: ["add", "sub"],
    maxNumber: 100,
    allowParentheses: false,
    allowDecimal: false
  });
  assert.deepEqual(core.normalizeMathConfig(null), {
    mode: "default",
    ops: ["add", "sub"],
    maxNumber: 100,
    allowParentheses: false,
    allowDecimal: false
  });
  assert.deepEqual(
    core.normalizeMathConfig({
      mode: "custom",
      ops: ["mul", "bad", "mul", "add"],
      maxNumber: 50,
      allowParentheses: true,
      allowDecimal: true
    }),
    {
      mode: "custom",
      ops: ["mul", "add"],
      maxNumber: 50,
      allowParentheses: true,
      allowDecimal: true
    }
  );
  assert.deepEqual(core.normalizeMathConfig({ mode: "nope", ops: [], maxNumber: 999 }), {
    mode: "default",
    ops: ["add", "sub"],
    maxNumber: 100,
    allowParentheses: false,
    allowDecimal: false
  });
  assert.deepEqual(core.normalizeMathConfig({ maxNumber: "20", allowDecimal: "yes" }), {
    mode: "default",
    ops: ["add", "sub"],
    maxNumber: 20,
    allowParentheses: false,
    allowDecimal: false
  });
});

test("math presets generate valid expressions for all target values", () => {
  assert.equal(core.MATH_PRESETS.length, 4);
  for (const preset of core.MATH_PRESETS) {
    const config = core.normalizeMathConfig({ mode: "custom", ...preset.config });
    for (let value = 1; value <= 25; value++) {
      for (let trial = 0; trial < 20; trial++) {
        const expr = core.mathExpressionFor(value, "normal", Math.random, config);
        assert.ok(expr && expr.length > 0, `empty expression for ${preset.id} value=${value}`);
        assertExpressionValue(expr, value, preset.id);
      }
    }
  }
});

test("single-operation custom configs fall back safely", () => {
  const configs = [
    core.normalizeMathConfig({ mode: "custom", ops: ["mul"], maxNumber: 10 }),
    core.normalizeMathConfig({ mode: "custom", ops: ["div"], maxNumber: 10 }),
    core.normalizeMathConfig({ mode: "custom", ops: ["mul"], maxNumber: 200 })
  ];
  for (const config of configs) {
    for (let value = 1; value <= 25; value++) {
      for (let trial = 0; trial < 10; trial++) {
        const expr = core.mathExpressionFor(value, "normal", Math.random, config);
        assert.ok(expr && expr.length > 0);
        assertExpressionValue(expr, value, `ops=${config.ops.join("+")}`);
      }
    }
  }
});

test("parentheses and decimal configs stay exact and well formed", () => {
  const parenthesized = core.normalizeMathConfig({
    mode: "custom",
    ops: ["mixed"],
    maxNumber: 100,
    allowParentheses: true
  });
  for (let value = 1; value <= 25; value++) {
    for (let trial = 0; trial < 20; trial++) {
      assertExpressionValue(
        core.mathExpressionFor(value, "normal", Math.random, parenthesized),
        value,
        "parenthesized"
      );
    }
  }

  const decimal = core.normalizeMathConfig({
    mode: "custom",
    ops: ["add", "sub"],
    maxNumber: 100,
    allowDecimal: true
  });
  let decimalSeen = false;
  for (let value = 1; value <= 25; value++) {
    for (let trial = 0; trial < 40; trial++) {
      const expr = core.mathExpressionFor(value, "normal", Math.random, decimal);
      if (expr.includes(".")) {
        decimalSeen = true;
        assert.match(expr, /^\d+\.\d [+\-] \d+\.\d$/, `unexpected decimal format: ${expr}`);
      }
      assertExpressionValue(expr, value, "decimal");
    }
  }
  assert.ok(decimalSeen, "expected at least one decimal expression");
});

test("scoreKeyFor isolates custom math buckets", () => {
  const custom = core.normalizeMathConfig({ mode: "custom", ops: ["add"], maxNumber: 20 });
  const defaultConfig = core.normalizeMathConfig({});
  assert.equal(
    core.scoreKeyFor({
      mode: "math", size: 4, timerMode: "countup", difficulty: "easy", mathConfig: custom
    }),
    "math_4_countup_custom"
  );
  assert.equal(
    core.scoreKeyFor({
      mode: "math", size: 4, timerMode: "countdown", countdownSeconds: 90, difficulty: "easy", mathConfig: custom
    }),
    "math_4_countdown_90_custom"
  );
  assert.equal(
    core.scoreKeyFor({
      mode: "math", size: 4, timerMode: "countup", difficulty: "easy", mathConfig: defaultConfig
    }),
    "math_4_countup_easy"
  );
  assert.equal(
    core.scoreKeyFor({
      mode: "number", size: 4, timerMode: "countup", difficulty: "easy", mathConfig: custom
    }),
    "number_4_countup_easy"
  );
});

test("buildTargetLabels uses custom math rules when provided", () => {
  const config = core.normalizeMathConfig({ mode: "custom", ops: ["add"], maxNumber: 20 });
  const labels = core.buildTargetLabels([1, 2, 3, 12], "math", "normal", Math.random, config);
  assert.equal(labels.length, 4);
  labels.forEach((label, index) => {
    assert.match(label, / = \?$/);
    assertExpressionValue(label.replace(" = ?", ""), [1, 2, 3, 12][index], "buildTargetLabels");
  });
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

test("normalizeGrowthProfile sanitizes missing and corrupted data", () => {
  assert.deepEqual(core.normalizeGrowthProfile(null), {
    version: 1,
    totalPoints: 0,
    totalStars: 0,
    totalRounds: 0,
    completedRounds: 0,
    perfectRounds: 0,
    threeStarRounds: 0,
    modesPlayed: [],
    streakDays: 0,
    lastPlayDate: null,
    badges: []
  });

  const normalized = core.normalizeGrowthProfile({
    totalPoints: -50,
    totalStars: 12.8,
    modesPlayed: ["number", "invalid", "number", "math"],
    badges: ["first_win", "unknown", "first_win"],
    streakDays: 4,
    lastPlayDate: "2026-02-30"
  });
  assert.equal(normalized.totalPoints, 0);
  assert.equal(normalized.totalStars, 12);
  assert.deepEqual(normalized.modesPlayed, ["number", "math"]);
  assert.deepEqual(normalized.badges, ["first_win"]);
  assert.equal(normalized.lastPlayDate, null);
  assert.equal(normalized.streakDays, 0);
});

test("calculateRoundPoints scores grid size, stars, bonuses, and timeouts", () => {
  const full = core.calculateRoundPoints({
    size: 4,
    stars: 3,
    errors: 0,
    timeout: false,
    isNewBest: true,
    isDailyFirst: true
  });
  // 20 (4x4) + 20 (3 stars) + 10 (zero error) + 15 (new best) + 15 (daily first) = 80
  assert.equal(full.total, 80);
  assert.equal(full.items.length, 5);

  const smallWithErrors = core.calculateRoundPoints({
    size: 3,
    stars: 1,
    errors: 2,
    timeout: false,
    isNewBest: false,
    isDailyFirst: false
  });
  // 10 (3x3) + 5 (1 star) = 15
  assert.equal(smallWithErrors.total, 15);

  const big = core.calculateRoundPoints({
    size: 5,
    stars: 2,
    errors: 1,
    timeout: false,
    isNewBest: false,
    isDailyFirst: false
  });
  // 35 (5x5) + 12 (2 stars) = 47
  assert.equal(big.total, 47);

  const timedOut = core.calculateRoundPoints({
    size: 5,
    stars: 3,
    errors: 0,
    timeout: true,
    isNewBest: true,
    isDailyFirst: true
  });
  assert.equal(timedOut.total, 5);
  assert.deepEqual(timedOut.items, [{ key: "encourage", label: "坚持鼓励", points: 5 }]);
});

test("getLevelInfo computes level thresholds and scales beyond Lv.9", () => {
  const lv1 = core.getLevelInfo(0);
  assert.equal(lv1.level, 1);
  assert.equal(lv1.pointsToNext, 60);
  assert.equal(lv1.progress, 0);

  const lv2 = core.getLevelInfo(60);
  assert.equal(lv2.level, 2);
  assert.equal(lv2.pointsIntoLevel, 0);
  assert.equal(lv2.pointsToNext, 100);

  const lv9 = core.getLevelInfo(2350);
  assert.equal(lv9.level, 9);
  assert.equal(lv9.pointsToNext, 600);

  const lv11 = core.getLevelInfo(2350 + 600 * 2 + 150);
  assert.equal(lv11.level, 11);
  assert.equal(lv11.pointsIntoLevel, 150);
  assert.equal(lv11.pointsToNext, 450);
});

test("updateStreak handles first play, same day, consecutive day, gaps, and clock rollback", () => {
  const day1 = core.updateStreak(null, "2026-12-01");
  assert.deepEqual(day1, { streakDays: 1, lastPlayDate: "2026-12-01", isDailyFirst: true });

  const sameDay = core.updateStreak({ streakDays: 2, lastPlayDate: "2026-12-01" }, "2026-12-01");
  assert.deepEqual(sameDay, { streakDays: 2, lastPlayDate: "2026-12-01", isDailyFirst: false });

  const nextDay = core.updateStreak({ streakDays: 2, lastPlayDate: "2026-12-01" }, "2026-12-02");
  assert.deepEqual(nextDay, { streakDays: 3, lastPlayDate: "2026-12-02", isDailyFirst: true });

  const afterGap = core.updateStreak({ streakDays: 5, lastPlayDate: "2026-12-01" }, "2026-12-04");
  assert.deepEqual(afterGap, { streakDays: 1, lastPlayDate: "2026-12-04", isDailyFirst: true });

  const rollback = core.updateStreak({ streakDays: 3, lastPlayDate: "2026-12-04" }, "2026-12-03");
  assert.deepEqual(rollback, { streakDays: 3, lastPlayDate: "2026-12-04", isDailyFirst: false });
});

test("applyRoundToGrowthProfile awards XP, detects level-up, and unlocks badges once", () => {
  const first = core.applyRoundToGrowthProfile(
    null,
    { mode: "number", size: 4, stars: 3, errors: 0, timeout: false, isNewBest: true, maxCombo: 16 },
    "2026-12-01"
  );
  assert.equal(first.reward.total, 80);
  assert.equal(first.leveledUp, true);
  assert.equal(first.levelBefore.level, 1);
  assert.equal(first.levelAfter.level, 2);
  assert.deepEqual(
    first.newBadges.map(b => b.id),
    ["first_win", "zero_error", "full_combo"]
  );

  // Timeout round gives encouragement XP without incrementing completedRounds or streak
  const timedOut = core.applyRoundToGrowthProfile(
    first.profile,
    { mode: "math", size: 5, stars: 0, errors: 3, timeout: true, isNewBest: false, maxCombo: 2 },
    "2026-12-02"
  );
  assert.equal(timedOut.reward.total, 5);
  assert.equal(timedOut.profile.completedRounds, 1);
  assert.equal(timedOut.profile.streakDays, 1);
  assert.equal(timedOut.newBadges.length, 0);

  // Playing remaining modes and 5x5 across consecutive days unlocks all_modes, grid_5x5, streak_3, streak_7, ten_three_stars
  let profile = timedOut.profile;
  const modes = ["math", "english", "chinese"];
  modes.forEach((mode, index) => {
    const res = core.applyRoundToGrowthProfile(
      profile,
      { mode, size: mode === "chinese" ? 5 : 4, stars: 3, errors: 0, timeout: false, isNewBest: false, maxCombo: 25 },
      `2026-12-0${index + 2}`
    );
    profile = res.profile;
  });
  assert.ok(profile.badges.includes("all_modes"));
  assert.ok(profile.badges.includes("grid_5x5"));
  assert.ok(profile.badges.includes("streak_3"));
  assert.equal(profile.streakDays, 4);

  // Complete 6 more 3-star rounds across days 5..7 to reach 10 three-star rounds and 7-day streak
  const dates = ["2026-12-05", "2026-12-06", "2026-12-07", "2026-12-07", "2026-12-07", "2026-12-07"];
  dates.forEach(date => {
    profile = core.applyRoundToGrowthProfile(
      profile,
      { mode: "number", size: 3, stars: 3, errors: 0, timeout: false, isNewBest: false, maxCombo: 9 },
      date
    ).profile;
  });
  assert.equal(profile.threeStarRounds, 10);
  assert.equal(profile.streakDays, 7);
  assert.ok(profile.badges.includes("ten_three_stars"));
  assert.ok(profile.badges.includes("streak_7"));
  assert.equal(profile.badges.length, core.GROWTH_BADGES.length);
});
