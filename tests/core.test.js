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
  assert.equal(core.formatTonePinyin("xyz"), "");
  assert.equal(core.formatTonePinyin("húo"), "");
  assert.equal(core.formatTonePinyin("shu\u030ci"), "");
  assert.equal(core.formatTonePinyin("shuǐ"), "shuǐ");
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
  assert.deepEqual(core.parseCustomChineseEntries("火车=huo3\n山=xyz\n火车=huo3 che1"), [
    { text: "火车", pinyin: "huǒ chē" }
  ]);
});

test("mergeChineseEntries deduplicates text and retains homophones for round selection", () => {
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
    { text: "机", pinyin: "jī" },
    { text: "绿", pinyin: "lǜ" },
    { text: "狮", pinyin: "shī" }
  ]);
  // 自定义未提供拼音时按整体覆盖，从拼音模式中排除
  const cleared = core.mergeChineseEntries(builtin, [{ text: "猫", pinyin: "" }], { requirePinyin: true });
  assert.equal(cleared.some(entry => entry.text === "猫"), false);
  const clearedAll = core.mergeChineseEntries(builtin, [{ text: "猫", pinyin: "" }]);
  assert.deepEqual(clearedAll.find(entry => entry.text === "猫"), { text: "猫", pinyin: "" });
});

test("generateChineseRound aligns hanzi and pinyin across both styles", () => {
  const syllables = "a ai an ang ao ba bai ban bang bao bei ben beng bi bian biao bie bin bing bo bu ca cai can cang cao".split(" ");
  const entries = syllables.map((syllable, index) => ({
    text: String.fromCharCode(0x4e00 + index),
    pinyin: core.formatTonePinyin(`${syllable}1`)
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

test("Chinese short rounds rotate homophones and keep contextual readings", () => {
  const entries = core.parseCustomChineseEntries("鸡=ji1\n机=ji1\n山=shan1\n行=xing2\n银行=yin2 hang2");
  const options = { size: 3, entries, rng: () => 0.5 };
  for (const chineseStyle of ["hanzi2pinyin", "pinyin2hanzi"]) {
    const first = core.generateChineseRound({ ...options, chineseStyle });
    const second = core.generateChineseRound({ ...options, chineseStyle, rotation: 1 });
    const texts = round => chineseStyle === "hanzi2pinyin" ? round.targetLabels : round.sequence;
    assert.deepEqual([...texts(first)].sort(), ["山", "银行", "鸡"].sort());
    assert.deepEqual([...texts(second)].sort(), ["山", "机", "银行"].sort());
    assert.equal(new Set(first.sequence).size, first.sequence.length);
  }
  const match = core.generateChineseRound(options);
  assert.equal(match.sequence.length, entries.length);
  assert.ok(match.sequence.includes("行"));
});

test("a preferred challenge entry appears without removing the short-round safeguards", () => {
  const entries = core.parseCustomChineseEntries("山=shan1\n水=shui3\n火=huo3\n银行=yin2 hang2");
  const round = core.generateChineseRound({
    size: 1, chineseStyle: "hanzi2pinyin", entries, preferredTexts: ["银行"], rng: () => 0.5
  });
  assert.deepEqual(round.targetLabels, ["银行"]);
  assert.deepEqual(round.sequence, ["yín háng"]);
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

test("built-in Chinese starter and challenge pools contain valid pinyin", () => {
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
  assert.equal(new Set(all.map(entry => entry.text)).size, all.length);
  assert.equal(core.mergeChineseEntries(builtin.starter, [], { requirePinyin: true }).length, 25);
  assert.equal(core.mergeChineseEntries(builtin.challenge, [], { requirePinyin: true }).length, 12);
  assert.ok(withPinyin.some(entry => entry.text === "鸡"));
  assert.ok(withPinyin.some(entry => entry.text === "机"));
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

test("custom math boards honor the number cap and enabled operations", () => {
  const allOps = core.MATH_OPS;
  for (const maxNumber of core.MATH_MAX_NUMBERS) {
    for (let mask = 1; mask < (1 << allOps.length); mask++) {
      const ops = allOps.filter((_, index) => mask & (1 << index));
      const config = { mode: "custom", ops, maxNumber, allowParentheses: true, allowDecimal: true };
      const round = core.generateMathRound({ size: 5, mathConfig: config });
      assert.ok(round.sequence.length > 0 && round.sequence.length <= 25);
      assert.equal(new Set(round.sequence).size, round.sequence.length);
      assert.equal(round.targetLabels.length, round.sequence.length);
      round.targetLabels.forEach((label, index) => {
        const expression = label.replace(" = ?", "");
        assertExpressionValue(expression, round.sequence[index], ops.join("+"));
        assert.ok(round.sequence[index] <= maxNumber);
        assert.ok(expression.match(/\d+(?:\.\d+)?/g).every(value => Number(value) <= maxNumber));
        if (!ops.includes("mixed")) {
          const operators = { "+": "add", "-": "sub", "×": "mul", "÷": "div" };
          assert.ok(ops.includes(operators[expression.split(" ")[1]]), expression);
        }
      });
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

test("math presets fill a 3×3 board", () => {
  assert.equal(core.MATH_PRESETS.length, 4);
  for (const preset of core.MATH_PRESETS) {
    const round = core.generateMathRound({ size: 3, mathConfig: { mode: "custom", ...preset.config } });
    assert.equal(round.sequence.length, 9, preset.id);
  }
});

test("restricted math uses a short board when legal answers run out", () => {
  const mathConfig = { mode: "custom", ops: ["mul"], maxNumber: 10 };
  const round = core.generateMathRound({ size: 5, mathConfig });
  assert.deepEqual([...round.sequence].sort((a, b) => a - b), [4, 6, 8, 9, 10]);
  assert.ok(round.targetLabels.every(label => label.includes(" × ")));
  assert.equal(core.mathExpressionFor(7, "normal", Math.random, mathConfig), null);
  assert.equal(core.mathExpressionFor(25, "normal", Math.random, mathConfig), null);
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
  const labels = core.buildTargetLabels([2, 3, 5, 12], "math", "normal", Math.random, config);
  assert.equal(labels.length, 4);
  labels.forEach((label, index) => {
    assert.match(label, / = \?$/);
    assertExpressionValue(label.replace(" = ?", ""), [2, 3, 5, 12][index], "buildTargetLabels");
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
  assert.equal(core.formatTimePrecise(12.44), "00:12.4");
  assert.equal(core.formatTimePrecise(125), "02:05.0");
  assert.equal(core.formatTimePrecise(-3), "00:00.0");

  // formatScoreDate: playedAt -> local YYYY/M/D HH:mm, fallback to legacy date or 时间未知
  const sampleTs = new Date(2026, 11, 21, 9, 5).getTime();
  assert.equal(core.formatScoreDate({ playedAt: sampleTs, date: "2026/12/21" }), "2026/12/21 09:05");
  assert.equal(core.formatScoreDate({ date: "2026/12/20" }), "2026/12/20");
  assert.equal(core.formatScoreDate({ playedAt: "bad", date: "" }), "时间未知");
  assert.equal(core.formatScoreDate(null), "时间未知");
});

test("calculateStars applies time, error, difficulty, size, and math multipliers", () => {
  assert.equal(core.calculateStars({ time: 20, errors: 0, size: 4, difficulty: "normal", mode: "number" }), "★★★");
  assert.equal(core.calculateStars({ time: 20, errors: 1, size: 4, difficulty: "normal", mode: "number" }), "★★☆");
  assert.equal(core.calculateStars({ time: 200, errors: 5, size: 4, difficulty: "hard", mode: "number" }), "★☆☆");
  // Math mode relaxes 3-star threshold by 1.5x (4x4 normal: 16 * 3 * 1.5 = 72s)
  assert.equal(core.calculateStars({ time: 65, errors: 0, size: 4, difficulty: "normal", mode: "math" }), "★★★");
  assert.equal(core.calculateStars({ time: 65, errors: 0, size: 4, difficulty: "normal", mode: "number" }), "★★☆");
  // 5x5 allows 1 touch-slip error for 3 stars and relaxes time threshold by 1.15x (25 * 3 * 1.15 = 86.25s)
  assert.equal(core.calculateStars({ time: 80, errors: 1, size: 5, difficulty: "normal", mode: "number" }), "★★★");
  assert.equal(core.calculateStars({ time: 80, errors: 2, size: 5, difficulty: "normal", mode: "number" }), "★★☆");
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
    modeCounts: { number: 0, math: 0, english: 0, chinese: 0 },
    streakDays: 0,
    bestStreakDays: 0,
    lastPlayDate: null,
    dailyDate: null,
    dailyCompleted: 0,
    dailyGoalAwarded: false,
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

  const hardCombo = core.calculateRoundPoints({
    size: 5,
    stars: 3,
    errors: 0,
    timeout: false,
    difficulty: "hard",
    maxCombo: 16
  });
  // 35 (5x5) + 20 (3 stars) + 10 (hard) + 10 (zero error) + 10 (combo >= 16) = 85
  assert.equal(hardCombo.total, 85);
  assert.ok(hardCombo.items.some(item => item.key === "difficulty" && item.points === 10));
  assert.ok(hardCombo.items.some(item => item.key === "combo" && item.points === 10));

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
  // 20 (4x4) + 20 (3 stars) + 10 (zero error) + 10 (combo >= 16) + 15 (new best) + 15 (daily first) = 90
  assert.equal(first.reward.total, 90);
  assert.equal(first.leveledUp, true);
  assert.equal(first.levelBefore.level, 1);
  assert.equal(first.levelAfter.level, 2);
  assert.equal(first.profile.bestStreakDays, 1);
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
  dates.forEach((date, index) => {
    profile = core.applyRoundToGrowthProfile(
      profile,
      {
        mode: "number",
        size: 3,
        stars: 3,
        errors: 0,
        timeout: false,
        isNewBest: false,
        maxCombo: 9,
        // 最后一轮携带考级掌握率，解锁 KET / PET 词汇徽章
        examMasteryRates: index === dates.length - 1 ? { ket: 0.95, pet: 0.92 } : undefined
      },
      date
    ).profile;
  });
  assert.equal(profile.threeStarRounds, 10);
  assert.equal(profile.streakDays, 7);
  assert.equal(profile.bestStreakDays, 7);
  assert.ok(profile.badges.includes("ten_three_stars"));
  assert.ok(profile.badges.includes("streak_7"));

  // Continue through day 14 and reach 20 completed rounds to unlock rounds_20 and streak_14
  for (let day = 8; day <= 14; day++) {
    const dateKey = `2026-12-${String(day).padStart(2, "0")}`;
    profile = core.applyRoundToGrowthProfile(
      profile,
      { mode: "number", size: 3, stars: 2, errors: 1, timeout: false, maxCombo: 5 },
      dateKey
    ).profile;
  }
  for (let extra = 0; extra < 3; extra++) {
    profile = core.applyRoundToGrowthProfile(
      profile,
      { mode: "number", size: 3, stars: 2, errors: 1, timeout: false, maxCombo: 5 },
      "2026-12-14"
    ).profile;
  }
  assert.equal(profile.completedRounds, 20);
  assert.equal(profile.streakDays, 14);
  assert.equal(profile.bestStreakDays, 14);
  assert.ok(profile.badges.includes("rounds_20"));
  assert.ok(profile.badges.includes("streak_14"));

  // Reach 10 rounds each in math/english/chinese, 50 total rounds, and unit mastery to unlock all remaining badges
  for (let i = 0; i < 9; i++) {
    profile = core.applyRoundToGrowthProfile(
      profile,
      { mode: "math", size: 3, stars: 2, errors: 1, timeout: false, maxCombo: 5 },
      "2026-12-14"
    ).profile;
    profile = core.applyRoundToGrowthProfile(
      profile,
      { mode: "english", size: 3, stars: 2, errors: 1, timeout: false, maxCombo: 5 },
      "2026-12-14"
    ).profile;
    profile = core.applyRoundToGrowthProfile(
      profile,
      { mode: "chinese", size: 3, stars: 2, errors: 1, timeout: false, maxCombo: 5 },
      "2026-12-14"
    ).profile;
  }
  for (let i = 0; i < 3; i++) {
    profile = core.applyRoundToGrowthProfile(
      profile,
      {
        mode: "english",
        size: 3,
        stars: 2,
        errors: 1,
        timeout: false,
        maxCombo: 5,
        examMasteryRates: { ket: 0.95, pet: 0.92, hasMasteredUnit: true }
      },
      "2026-12-14"
    ).profile;
  }
  assert.equal(profile.completedRounds, 50);
  assert.ok(profile.badges.includes("rounds_50"));
  assert.ok(profile.badges.includes("math_10"));
  assert.ok(profile.badges.includes("english_10"));
  assert.ok(profile.badges.includes("chinese_10"));
  assert.ok(profile.badges.includes("unit_master"));
  assert.equal(profile.badges.length, core.GROWTH_BADGES.length);

  // Gap resets streakDays to 1 while preserving bestStreakDays
  const afterGap = core.applyRoundToGrowthProfile(
    profile,
    { mode: "number", size: 3, stars: 2, errors: 0, timeout: false, maxCombo: 9 },
    "2026-12-20"
  ).profile;
  assert.equal(afterGap.streakDays, 1);
  assert.equal(afterGap.bestStreakDays, 14);
});

test("daily goal tracks progress, awards bonus once per day, and resets next day", () => {
  let profile = null;
  const r1 = core.applyRoundToGrowthProfile(
    profile,
    { mode: "number", size: 3, stars: 2, errors: 1, timeout: false, maxCombo: 3 },
    "2026-12-21"
  );
  profile = r1.profile;
  assert.deepEqual(core.getDailyGoalProgress(profile, "2026-12-21"), {
    completed: 1,
    target: 3,
    achieved: false
  });
  assert.equal(r1.reward.items.some(item => item.key === "daily_goal"), false);

  const r2 = core.applyRoundToGrowthProfile(
    profile,
    { mode: "number", size: 3, stars: 2, errors: 1, timeout: false, maxCombo: 3 },
    "2026-12-21"
  );
  profile = r2.profile;
  assert.equal(r2.reward.items.some(item => item.key === "daily_goal"), false);

  // 3rd completed round reaches daily goal and awards +25 XP
  const r3 = core.applyRoundToGrowthProfile(
    profile,
    { mode: "number", size: 3, stars: 2, errors: 1, timeout: false, maxCombo: 3 },
    "2026-12-21"
  );
  profile = r3.profile;
  assert.deepEqual(core.getDailyGoalProgress(profile, "2026-12-21"), {
    completed: 3,
    target: 3,
    achieved: true
  });
  assert.ok(r3.reward.items.some(item => item.key === "daily_goal" && item.points === 25));

  // 4th round same day does not re-award daily goal bonus
  const r4 = core.applyRoundToGrowthProfile(
    profile,
    { mode: "number", size: 3, stars: 2, errors: 1, timeout: false, maxCombo: 3 },
    "2026-12-21"
  );
  assert.equal(r4.reward.items.some(item => item.key === "daily_goal"), false);

  // Next day resets daily progress
  assert.deepEqual(core.getDailyGoalProgress(r4.profile, "2026-12-22"), {
    completed: 0,
    target: 3,
    achieved: false
  });
});

// ---------- 考级词汇（KET / PET）与掌握度 ----------

test("normalizeEnglishConfig falls back to defaults and clamps unit ranges", () => {
  assert.deepEqual(core.normalizeEnglishConfig(), {
    mode: "default",
    list: "ket",
    unitFrom: 1,
    unitTo: 0,
    review: true
  });
  assert.deepEqual(core.normalizeEnglishConfig(null), core.normalizeEnglishConfig());
  assert.deepEqual(core.normalizeEnglishConfig({ mode: "exam", list: "pet" }), {
    mode: "exam",
    list: "pet",
    unitFrom: 1,
    unitTo: 0,
    review: true
  });
  // 非法取值回退默认
  assert.equal(core.normalizeEnglishConfig({ mode: "weird" }).mode, "default");
  assert.equal(core.normalizeEnglishConfig({ list: "toefl" }).list, "ket");
  assert.equal(core.normalizeEnglishConfig({ review: "yes" }).review, false);
  assert.equal(core.normalizeEnglishConfig({}).review, true);
  // 已知单元总数时夹取范围
  const clamped = core.normalizeEnglishConfig(
    { mode: "exam", unitFrom: 9, unitTo: 2 }, 6
  );
  assert.equal(clamped.unitFrom, 6);
  assert.equal(clamped.unitTo, 6);
  const allUnits = core.normalizeEnglishConfig({ mode: "exam", unitFrom: 3, unitTo: 0 }, 6);
  assert.equal(allUnits.unitTo, 0);
});

test("splitExamUnits chunks entries into fixed-size units", () => {
  const units = core.splitExamUnits([1, 2, 3, 4, 5, 6, 7], 3);
  assert.deepEqual(units, [[1, 2, 3], [4, 5, 6], [7]]);
  assert.deepEqual(core.splitExamUnits([], 25), []);
  assert.deepEqual(core.splitExamUnits([1], 0), [[1]]);
});

test("getExamScope merges tables and slices unit ranges", () => {
  const levels = [
    { id: "ket", words: [{ word: "a", zh: "一" }, { word: "b", zh: "二" }, { word: "c", zh: "三" }] },
    { id: "pet", words: [{ word: "d", zh: "四" }, { word: "e", zh: "五" }] }
  ];
  const size = 2;
  const ketScope = core.getExamScope(levels, { list: "ket", unitSize: size });
  assert.equal(ketScope.unitCount, 2);
  assert.deepEqual(ketScope.entries, [
    { word: "a", zh: "一" }, { word: "b", zh: "二" }, { word: "c", zh: "三" }
  ]);

  const petMiddle = core.getExamScope(levels, { list: "pet", unitFrom: 2, unitTo: 3, unitSize: size });
  assert.equal(petMiddle.unitCount, 3);
  assert.equal(petMiddle.unitFrom, 2);
  assert.equal(petMiddle.unitTo, 3);
  assert.deepEqual(
    petMiddle.entries.map(entry => entry.word),
    ["c", "d", "e"] // 3、4 属第 2 单元，5 属第 3 单元
  );
  // unitTo 超界被夹取
  const clamped = core.getExamScope(levels, { list: "pet", unitFrom: 3, unitTo: 9, unitSize: size });
  assert.equal(clamped.unitTo, 3);
  assert.deepEqual(clamped.entries.map(entry => entry.word), ["e"]);
  // 未知词表回退为空
  assert.deepEqual(core.getExamScope(levels, { list: "toefl" }).entries, []);
});

test("relaxed entry validation accepts hyphens and apostrophes", () => {
  const merged = core.mergeEnglishEntries(
    { all: [{ word: "t-shirt", zh: "T恤" }, { word: "don't", zh: "不要" }] },
    [],
    { requireTranslation: true }
  );
  assert.deepEqual(merged, [
    { word: "t-shirt", zh: "T恤" },
    { word: "don't", zh: "不要" }
  ]);
  // 首字符必须是字母
  assert.equal(core.mergeEnglishEntries({ all: ["-abc"] }, []).length, 0);
  assert.equal(core.mergeEnglishEntries({ all: ["123"] }, []).length, 0);
  // 自定义解析同样支持连字符与撇号
  const parsed = core.parseCustomEnglishEntries("t-shirt=T恤\ndon't=不要\nbad!=错");
  assert.deepEqual(parsed, [
    { word: "t-shirt", zh: "T恤" },
    { word: "don't", zh: "不要" }
  ]);
});

test("normalizeVocabProgress sanitizes records and drops invalid words", () => {
  assert.deepEqual(core.normalizeVocabProgress(null), { version: 1, words: {} });
  const normalized = core.normalizeVocabProgress({
    version: 9,
    words: {
      "apple": { s: 2, c: 4, w: 1, t: 1733300000000 },
      "bad!": { s: 5, c: 1, w: 0, t: 1 },
      "pear": { s: 99, c: -3, w: "x", t: -5 }
    }
  });
  assert.deepEqual(normalized, {
    version: 1,
    words: {
      "apple": { s: 2, c: 4, w: 1, t: 1733300000000 },
      "pear": { s: 5, c: 0, w: 0, t: 0 }
    }
  });
});

test("applyVocabResult promotes due words and resets on error", () => {
  const now = 1733300000000;
  const progress = { version: 1, words: { apple: { s: 3, c: 2, w: 1, t: now } } };

  // 到期词答对：阶段 +1
  let next = core.applyVocabResult(progress, "apple", { correct: true, effect: "promote" }, now + 1);
  assert.deepEqual(next.words.apple, { s: 4, c: 3, w: 1, t: now + 1 });
  // 答错回到阶段 1
  next = core.applyVocabResult(progress, "apple", { correct: false, effect: "promote" }, now + 1);
  assert.equal(next.words.apple.s, 1);
  // 未到期填充词答对不升阶，答错仍然回 1
  next = core.applyVocabResult(progress, "apple", { correct: true, effect: "fill" }, now + 1);
  assert.equal(next.words.apple.s, 3);
  next = core.applyVocabResult(progress, "apple", { correct: false, effect: "fill" }, now + 1);
  assert.equal(next.words.apple.s, 1);
  // 仅记录出现（如找相同词）不改变阶段
  next = core.applyVocabResult(progress, "apple", { correct: false, effect: "record" }, now + 1);
  assert.equal(next.words.apple.s, 3);
  assert.equal(next.words.apple.w, 2);
  // 新词答对进入阶段 1，最高到 5
  next = core.applyVocabResult({}, "banana", { correct: true, effect: "promote" }, now);
  assert.equal(next.words.banana.s, 1);
  const maxed = { version: 1, words: { banana: { s: 5, c: 9, w: 0, t: now } } };
  next = core.applyVocabResult(maxed, "banana", { correct: true, effect: "promote" }, now + 1);
  assert.equal(next.words.banana.s, 5);
});

test("selectExamWords prioritises due words and caps fresh words", () => {
  const examWord = index => "w"
    + String.fromCharCode(97 + Math.floor(index / 26))
    + String.fromCharCode(97 + (index % 26));
  const scope = Array.from({ length: 30 }, (_, index) => ({
    word: examWord(index),
    zh: `词${index}`
  }));
  const now = 1733300000000;
  let progress = { version: 1, words: {} };
  // 前 10 个为阶段 1（间隔 0 天，立即到期）；第 11-20 个为阶段 2 且 1 小时前作答（23 小时后到期）
  scope.slice(0, 10).forEach((entry, index) => {
    progress = core.applyVocabResult(progress, entry.word, { correct: true, effect: "promote" }, now - 100000);
  });
  scope.slice(10, 20).forEach((entry, index) => {
    progress = core.applyVocabResult(progress, entry.word, { correct: true, effect: "promote" }, now - 3600000);
  });
  scope.slice(10, 20).forEach((entry, index) => {
    progress = core.applyVocabResult(progress, entry.word, { correct: true, effect: "promote" }, now - 3600000);
  });

  const picked = core.selectExamWords(scope, progress, { count: 25, now });
  assert.equal(picked.length, 25);
  const roles = picked.map(entry => entry.role);
  assert.equal(roles.filter(role => role === "due").length, 10);
  assert.equal(roles.filter(role => role === "new").length, 10);
  // 新词上限 ceil(25*0.4)=10
  assert.equal(roles.filter(role => role === "fill").length, 5);
  assert.ok(new Set(picked.map(entry => entry.word)).size === 25);
});

test("selectExamWords pads repeats when scope is too small", () => {
  const scope = [
    { word: "a", zh: "一" },
    { word: "b", zh: "二" }
  ];
  const picked = core.selectExamWords(scope, null, { count: 9 });
  assert.equal(picked.length, 9);
  assert.ok(picked.every(entry => entry.word === "a" || entry.word === "b"));
});

test("selectExamWords rotates least-seen words with review off", () => {
  const scope = Array.from({ length: 6 }, (_, index) => ({
    word: "word" + String.fromCharCode(97 + index),
    zh: `字${index}`
  }));
  const now = 1733300000000;
  let progress = { version: 1, words: {} };
  // 后 3 个词已出现过一次
  scope.slice(3).forEach(entry => {
    progress = core.applyVocabResult(progress, entry.word, { correct: true, effect: "record" }, now);
  });
  const picked = core.selectExamWords(scope, progress, {
    count: 3, review: false, now
  });
  assert.deepEqual(
    picked.map(entry => entry.word).sort(),
    ["worda", "wordb", "wordc"]
  );
});

test("selectExamWords keeps translations unique within a round", () => {
  const unique = [
    { word: "big", zh: "大的" },
    { word: "huge", zh: "巨大的" },
    { word: "small", zh: "小的" },
    { word: "tiny", zh: "极小的" }
  ];
  const picked = core.selectExamWords(unique, null, {
    count: 3, requireTranslation: true
  });
  const translations = picked.map(entry => entry.zh);
  assert.equal(new Set(translations).size, translations.length);

  // 释义冲突的词顺延：big 与 large 同释义，large 被跳过
  const conflicting = [
    { word: "big", zh: "大的" },
    { word: "large", zh: "大的" },
    { word: "huge", zh: "巨大的" }
  ];
  const deferred = core.selectExamWords(conflicting, null, {
    count: 4, requireTranslation: true
  });
  assert.ok(!deferred.some(entry => entry.word === "large"));
  assert.deepEqual(
    [...new Set(deferred.map(entry => entry.word))].sort(),
    ["big", "huge"]
  );
});

test("scoreKeyFor isolates exam buckets without touching defaults", () => {
  const base = {
    mode: "english", size: 4, timerMode: "countup",
    difficulty: "normal", englishStyle: "en2zh"
  };
  const examConfig = core.normalizeEnglishConfig({ mode: "exam", list: "ket" });
  const petConfig = core.normalizeEnglishConfig({ mode: "exam", list: "pet" });
  assert.equal(
    core.scoreKeyFor({ ...base, englishConfig: examConfig }),
    "english_en2zh_4_countup_ket_normal"
  );
  assert.equal(
    core.scoreKeyFor({ ...base, timerMode: "countdown", countdownSeconds: 60, englishConfig: petConfig }),
    "english_en2zh_4_countdown_60_pet_normal"
  );
  // 默认模式键名不变
  assert.equal(core.scoreKeyFor(base), "english_en2zh_4_countup_normal");
  assert.equal(
    core.scoreKeyFor({ ...base, mode: "number", englishConfig: examConfig }),
    "number_4_countup_normal"
  );
  assert.equal(
    core.scoreKeyFor({
      ...base, englishStyle: "match", englishConfig: examConfig
    }),
    "english_4_countup_ket_normal"
  );
});

test("calculateRoundPoints awards mastery bonus on completed rounds", () => {
  const withMastery = core.calculateRoundPoints({
    size: 4, stars: 3, errors: 0, timeout: false, newMastered: 3
  });
  assert.equal(withMastery.total, 20 + 20 + 10 + 9);
  const item = withMastery.items.find(entry => entry.key === "mastered");
  assert.deepEqual(item, { key: "mastered", label: "新掌握 ×3", points: 9 });

  const hardCombo = core.calculateRoundPoints({
    size: 5,
    stars: 3,
    errors: 0,
    timeout: false,
    difficulty: "hard",
    maxCombo: 16
  });
  // 35 (5x5) + 20 (3 stars) + 10 (hard) + 10 (zero error) + 10 (combo >= 16) = 85
  assert.equal(hardCombo.total, 85);
  assert.ok(hardCombo.items.some(item => item.key === "difficulty" && item.points === 10));
  assert.ok(hardCombo.items.some(item => item.key === "combo" && item.points === 10));

  const timedOut = core.calculateRoundPoints({ size: 5, timeout: true, newMastered: 3 });
  assert.equal(timedOut.total, 5);
});

test("exam mastery badges unlock through mastery rates", () => {
  const first = core.applyRoundToGrowthProfile(
    null,
    { mode: "english", size: 4, stars: 3, errors: 0, timeout: false, maxCombo: 16 },
    "2026-12-01"
  );
  assert.equal(first.newBadges.some(badge => badge.id === "ket_mastery_half"), false);

  const second = core.applyRoundToGrowthProfile(
    first.profile,
    {
      mode: "english", size: 4, stars: 2, errors: 1, timeout: false, maxCombo: 12,
      examMasteryRates: { ket: 0.52, pet: 0.2 }
    },
    "2026-12-02"
  );
  assert.ok(second.newBadges.some(badge => badge.id === "ket_mastery_half"));

  const third = core.applyRoundToGrowthProfile(
    second.profile,
    {
      mode: "english", size: 4, stars: 3, errors: 0, timeout: false, maxCombo: 16,
      examMasteryRates: { ket: 0.91, pet: 0.93 }
    },
    "2026-12-03"
  );
  const ids = third.newBadges.map(badge => badge.id);
  assert.ok(ids.includes("ket_mastery_full"));
  assert.ok(ids.includes("pet_mastery_full"));
});

test("generateEnglishRound uses preset entries without sampling", () => {
  const preset = [
    { word: "apple", zh: "苹果", icon: "🍎" },
    { word: "ball", zh: "球", icon: "⚽" },
    { word: "cat", zh: "猫", icon: "🐱" },
    { word: "dog", zh: "狗", icon: "🐶" },
    { word: "egg", zh: "蛋", icon: "🥚" },
    { word: "fish", zh: "鱼", icon: "🐟" },
    { word: "goat", zh: "山羊", icon: "🐐" },
    { word: "hat", zh: "帽子", icon: "👒" },
    { word: "ice", zh: "冰", icon: "🧊" }
  ];
  const en2zh = core.generateEnglishRound({
    size: 3, difficulty: "easy", letterCase: "upper",
    englishStyle: "en2zh", entries: [], pickedEntries: preset
  });
  assert.equal(en2zh.sequence.length, 9);
  assert.ok(en2zh.sequence.every(value => value.endsWith("果") || value.length <= 4));
  assert.ok(en2zh.targetLabels.every(label => preset.some(entry => entry.word === label.toLowerCase())));

  const img = core.generateEnglishRound({
    size: 3, difficulty: "normal", letterCase: "upper",
    englishStyle: "img2en", entries: [], pickedEntries: preset
  });
  assert.equal(img.targetItems.length, 9);
  assert.ok(img.targetItems.every(item => item.icon));
  assert.equal(img.targetItems.filter(item => item.hint).length, 0);

  const match = core.generateEnglishRound({
    size: 3, difficulty: "easy", letterCase: "lower",
    englishStyle: "match", entries: [], pickedEntries: preset
  });
  assert.equal(match.sequence.length, 9);
  assert.ok(match.sequence.every(word => word === word.toLowerCase()));
});

test("built-in english level tables satisfy exam data rules", () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const vm = require("node:vm");
  const sandbox = { window: {} };
  vm.runInNewContext(
    fs.readFileSync(path.join(__dirname, "..", "english-levels.js"), "utf8"),
    sandbox,
    { filename: "english-levels.js" }
  );
  const levels = sandbox.window.SCHULTE_ENGLISH_LEVELS;
  assert.ok(Array.isArray(levels) && levels.length === 2);

  const byId = new Map(levels.map(table => [table.id, table]));
  assert.equal(levels.map(table => table.id).sort().join(","), "ket,pet");
  const ket = byId.get("ket").words;
  const pet = byId.get("pet").words;
  // 数量下限
  assert.ok(ket.length >= 1800, `KET words ${ket.length}`);
  assert.ok(pet.length >= 1100, `PET words ${pet.length}`);
  // 格式与长度
  [...ket, ...pet].forEach(entry => {
    assert.ok(core.EXAM_WORD_PATTERN.test(entry.word), `bad word ${entry.word}`);
    assert.ok(entry.word.length <= 14, `too long ${entry.word}`);
    assert.ok(!entry.word.includes(" "), `space in ${entry.word}`);
    assert.ok(entry.zh, `missing zh for ${entry.word}`);
  });
  // 合并后词与释义唯一，两表不相交
  const merged = core.mergeExamLevelTables(levels, "pet");
  assert.equal(merged.length, ket.length + pet.length);
  assert.equal(new Set(merged.map(entry => entry.word)).size, merged.length);
  assert.equal(new Set(merged.map(entry => entry.zh)).size, merged.length);
  // 图像标识唯一且每表有足够配图词
  const icons = merged.filter(entry => entry.icon).map(entry => entry.icon);
  assert.equal(new Set(icons).size, icons.length);
  const ketIcons = ket.filter(entry => entry.icon).length;
  const petIcons = pet.filter(entry => entry.icon).length;
  assert.ok(ketIcons >= 280, `KET icons ${ketIcons}`);
  assert.ok(petIcons >= 150, `PET icons ${petIcons}`);
  // 全部词条能被 normalize 接受
  assert.equal(core.mergeEnglishEntries({ all: merged }, []).length, merged.length);
});

test("computeExamMastery recognizes trailing KET unit independently of PET", () => {
  const letters = "abcdefghijklmnopqrstuvwxyz";
  const wordFor = (prefix, index) => `${prefix}${letters[Math.floor(index / 26)]}${letters[index % 26]}`;
  const ketWords = Array.from({ length: 30 }, (_, index) => ({ word: wordFor("kword-", index), zh: `词${index}` }));
  const petWords = Array.from({ length: 30 }, (_, index) => ({ word: wordFor("pword-", index), zh: `进阶${index}` }));
  const levels = [
    { id: "ket", words: ketWords },
    { id: "pet", words: petWords }
  ];
  const vocab = { version: 1, words: {} };
  ketWords.slice(25).forEach(entry => {
    vocab.words[entry.word] = { s: 5, c: 5, w: 0, t: 1000 };
  });

  const mastery = core.computeExamMastery(levels, vocab, 25);
  assert.equal(mastery.hasMasteredUnit, true);
  assert.equal(mastery.ket, 5 / 30);
  assert.equal(mastery.pet, 5 / 60);

  const outcome = core.applyRoundToGrowthProfile(
    null,
    { mode: "english", size: 4, stars: 3, errors: 0, timeout: false, maxCombo: 16, examMasteryRates: mastery },
    "2026-12-24"
  );
  assert.ok(outcome.newBadges.some(badge => badge.id === "unit_master"));

  // Real english-levels.js: completing only KET unit 75 (last 20 words) unlocks unit_master
  const fs = require("node:fs");
  const path = require("node:path");
  const vm = require("node:vm");
  const sandbox = { window: {} };
  vm.runInNewContext(
    fs.readFileSync(path.join(__dirname, "..", "english-levels.js"), "utf8"),
    sandbox,
    { filename: "english-levels.js" }
  );
  const realLevels = sandbox.window.SCHULTE_ENGLISH_LEVELS;
  const realKet = realLevels.find(table => table.id === "ket").words;
  const realVocab = { version: 1, words: {} };
  realKet.slice(74 * 25).forEach(entry => {
    realVocab.words[entry.word] = { s: 5, c: 5, w: 0, t: 1000 };
  });
  const realMastery = core.computeExamMastery(realLevels, realVocab, core.EXAM_UNIT_SIZE);
  assert.equal(realMastery.hasMasteredUnit, true);
  assert.equal(realMastery.ket, 20 / realKet.length);
});

test("speechAudioUrl builds encoded clip paths for every kind", () => {
  assert.equal(core.speechAudioUrl("en", "apple"), "audio/en/apple.mp3");
  assert.equal(core.speechAudioUrl("en", "APPLE"), "audio/en/apple.mp3");
  assert.equal(core.speechAudioUrl("en", "don't"), "audio/en/don%27t.mp3");
  assert.equal(core.speechAudioUrl("en", "t-shirt"), "audio/en/t-shirt.mp3");
  assert.equal(core.speechAudioUrl("zh", "银行"), "audio/zh/%E9%93%B6%E8%A1%8C.mp3");
  assert.equal(core.speechAudioUrl("letter", "a"), "audio/letter/a.mp3");
  assert.equal(core.speechAudioUrl("letter", "z"), "audio/letter/z.mp3");
});

test("speechAudioUrl rejects invalid keys instead of guessing", () => {
  assert.equal(core.speechAudioUrl("en", ""), null);
  assert.equal(core.speechAudioUrl("en", "  "), null);
  assert.equal(core.speechAudioUrl("en", "bad word"), null);
  assert.equal(core.speechAudioUrl("en", "a/b"), null);
  assert.equal(core.speechAudioUrl("en", "你好"), null);
  assert.equal(core.speechAudioUrl("zh", ""), null);
  assert.equal(core.speechAudioUrl("zh", "a b"), null);
  assert.equal(core.speechAudioUrl("zh", "银行/x"), null);
  assert.equal(core.speechAudioUrl("letter", "ab"), null);
  assert.equal(core.speechAudioUrl("letter", "AB"), null);
  assert.equal(core.speechAudioUrl("letter", ""), null);
  assert.equal(core.speechAudioUrl("unknown", "apple"), null);
  assert.equal(core.speechAudioUrl("en", null), null);
  assert.equal(core.speechAudioUrl("en", 42), null);
});

test("every built-in word, hanzi and letter resolves to a unique clip path", () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const vm = require("node:vm");
  const sandbox = { window: {} };
  vm.runInNewContext(
    fs.readFileSync(path.join(__dirname, "..", "words.js"), "utf8"),
    sandbox,
    { filename: "words.js" }
  );
  const bank = sandbox.window.SCHULTE_WORDS;

  const items = [
    ...bank.english.common.map(entry => ({ kind: "en", key: entry.word.toLowerCase() })),
    ...Object.values(bank.chinese).flat().map(entry => ({ kind: "zh", key: entry.text })),
    ...Array.from({ length: 26 }, (_, index) => ({
      kind: "letter",
      key: String.fromCharCode(97 + index)
    }))
  ];

  const urls = items.map(item => core.speechAudioUrl(item.kind, item.key));
  urls.forEach(url => assert.match(url, /^audio\/(en|zh|letter)\/[^/?#]+\.mp3$/));
  // 词条共 212 条；「灯」「门」在词库中重复出现，去重后 210 个文件名互不冲突
  assert.equal(items.length, 212);
  assert.equal(new Set(urls).size, 210);
});

// ---------- 社交传播与可玩性三阶段核心单测 ----------

test("createSeededRng and getDailyChallengeInfo are deterministic across runs", () => {
  const dailyA = core.getDailyChallengeInfo("2026-12-29");
  const dailyB = core.getDailyChallengeInfo("2026-12-29");
  const nextDay = core.getDailyChallengeInfo("2026-12-30");
  assert.deepEqual(dailyA, dailyB);
  assert.equal(dailyA.issue, 363);
  assert.equal(nextDay.issue, 364);
  assert.notEqual(dailyA.seed, nextDay.seed);

  const nums = Array.from({ length: 25 }, (_, i) => i + 1);
  const board1 = core.shuffle(nums, core.createSeededRng(dailyA.seed));
  const board2 = core.shuffle(nums, core.createSeededRng(dailyA.seed));
  const boardNext = core.shuffle(nums, core.createSeededRng(nextDay.seed));
  assert.deepEqual(board1, board2);
  assert.notDeepEqual(board1, boardNext);
});

test("encodeChallengeHash and decodeChallengeHash round-trip and reject invalid hashes", () => {
  const payload = {
    mode: "dualcolor",
    size: 5,
    cellMode: "classic",
    difficulty: "hard",
    seed: 987654,
    time: 21.4,
    errors: 1,
    stepMs: [450, 800, 1250, 600],
    dailyDate: "2026-12-29"
  };
  const hash = core.encodeChallengeHash(payload);
  assert.match(hash, /^#c=v1\./);
  const decoded = core.decodeChallengeHash(hash);
  assert.equal(decoded.type, "challenge");
  assert.equal(decoded.mode, "dualcolor");
  assert.equal(decoded.size, 5);
  assert.equal(decoded.cellMode, "classic");
  assert.equal(decoded.difficulty, "hard");
  assert.equal(decoded.seed, 987654);
  assert.equal(decoded.challengerTime, 21.4);
  assert.equal(decoded.challengerErrors, 1);
  assert.deepEqual(decoded.challengerStepMs, [450, 800, 1250, 600]);
  assert.equal(decoded.dailyDate, "2026-12-29");
  assert.equal(decoded.issue, 363);

  const dailyDecoded = core.decodeChallengeHash("#d=2026-12-29");
  assert.equal(dailyDecoded.type, "daily");
  assert.equal(dailyDecoded.issue, 363);

  assert.equal(core.decodeChallengeHash(""), null);
  assert.equal(core.decodeChallengeHash("#c=v2.bad"), null);
  assert.equal(core.decodeChallengeHash("#d=2026-02-30"), null);
  assert.equal(core.decodeChallengeHash("#c=v1.zz.9.x.n.1.10.0.1"), null);
});

test("ghostProgressAt, evaluateFocusRank, analyzeStepTimings and buildShareText work together", () => {
  const steps = [500, 500, 1000, 2000];
  const mid = core.ghostProgressAt(steps, 1000);
  assert.equal(mid.completed, 2);
  assert.equal(mid.progress, 0.5);
  assert.equal(mid.finished, false);
  assert.equal(core.ghostProgressAt(steps, 5000).finished, true);

  assert.equal(core.evaluateFocusRank(14.2, 5, "number").code, "S+");
  assert.equal(core.evaluateFocusRank(18.5, 5, "number").code, "S");
  assert.equal(core.evaluateFocusRank(42, 5, "number").code, "C");

  const stepMs = [400, 420, 410, 430, 440, 400, 410, 1800, 1200];
  const coords = [
    { row: 0, col: 0, label: "1" }, { row: 0, col: 1, label: "2" }, { row: 0, col: 2, label: "3" },
    { row: 1, col: 0, label: "4" }, { row: 1, col: 1, label: "5" }, { row: 1, col: 2, label: "6" },
    { row: 2, col: 0, label: "7" }, { row: 2, col: 2, label: "8" }, { row: 2, col: 1, label: "9" }
  ];
  const analysis = core.analyzeStepTimings(stepMs, coords, 3);
  assert.equal(analysis.slowest[0].label, "8");
  assert.equal(analysis.slowest[0].ms, 1800);
  assert.equal(analysis.emojiRows.length, 3);
  assert.ok(analysis.emojiRows[2].includes("🟥"));
  assert.ok(analysis.weakestQuadrant);

  const shareText = core.buildShareText({
    dailyInfo: core.getDailyChallengeInfo("2026-12-29"),
    size: 5,
    cellMode: "classic",
    time: 18.5,
    errors: 0,
    rank: core.evaluateFocusRank(18.5, 5, "number"),
    stepAnalysis: analysis,
    challengeUrl: "https://example.com/#d=2026-12-29"
  });
  assert.ok(shareText.includes("舒尔特日报 #363"));
  assert.ok(shareText.includes("飞行员级"));
  assert.ok(shareText.includes("https://example.com/#d=2026-12-29"));
});

test("generateDuelBoards, arcadeWaveConfig and memoryPreviewMs produce valid configurations", () => {
  const fair = core.generateDuelBoards({ sizeA: 4, sizeB: 4, seed: 42, mode: "mirror" });
  assert.deepEqual(fair.boardA.cells, fair.boardB.cells);
  assert.equal(fair.boardA.cells.length, 16);

  const handicap = core.generateDuelBoards({ sizeA: 4, sizeB: 5, seed: 42, mode: "mirror" });
  assert.equal(handicap.boardA.cells.length, 16);
  assert.equal(handicap.boardB.cells.length, 25);

  const tug = core.generateDuelBoards({ sizeA: 4, sizeB: 5, seed: 42, mode: "tug" });
  assert.deepEqual(tug.boardA.cells, tug.boardB.cells);

  assert.equal(core.arcadeWaveConfig(1).size, 3);
  assert.equal(core.arcadeWaveConfig(5).mode, "dualcolor");
  assert.equal(core.arcadeWaveConfig(7).size, 5);
  assert.ok(core.memoryPreviewMs(5, "easy") > core.memoryPreviewMs(5, "hard"));
});

test("generateDualColorRound, generateStroopRound and modifiers satisfy invariants", () => {
  const dual4 = core.generateDualColorRound({ size: 4, rng: core.createSeededRng(7) });
  assert.equal(dual4.sequence.length, 16);
  assert.equal(dual4.sequence[0], "r1");
  assert.equal(dual4.sequence[1], "b8");
  assert.equal(dual4.sequence[2], "r2");
  assert.equal(dual4.sequence[3], "b7");
  assert.equal(new Set(dual4.cells.map(c => c.id)).size, 16);

  const dual5 = core.generateDualColorRound({ size: 5, rng: core.createSeededRng(8) });
  assert.equal(dual5.sequence.length, 25);
  assert.equal(dual5.sequence[0], "r1");
  assert.equal(dual5.sequence[1], "b12");
  assert.equal(dual5.sequence[24], "r13");

  for (const size of [3, 4, 5]) {
    const stroop = core.generateStroopRound({ size, rng: core.createSeededRng(size * 100) });
    assert.equal(stroop.sequence.length, size * size);
    assert.equal(new Set(stroop.sequence).size, size * size);
    assert.equal(new Set(stroop.cells.map(c => c.id)).size, size * size);
  }

  const mods = core.normalizeModifiers({ swap: true, suddenDeath: true, bad: true });
  assert.deepEqual(mods, { swap: true, flashlight: false, suddenDeath: true });
  assert.ok(Math.abs(core.modifierBonusRate(mods) - 0.6) < 1e-9);

  const pts = core.calculateRoundPoints({ size: 4, stars: 3, errors: 0, modifierBonus: 0.6 });
  assert.ok(pts.items.some(item => item.key === "modifier" && item.points === 12));
});
