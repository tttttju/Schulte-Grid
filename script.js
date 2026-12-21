const {
  ERROR_PENALTY_SECONDS,
  DIFFICULTY_LABEL,
  CHINESE_STYLES,
  EXAM_UNIT_SIZE,
  clampCountdownSeconds,
  normalizeTheme,
  normalizeMathConfig,
  normalizeEnglishConfig,
  normalizeEnglishStyle,
  normalizeChineseStyle,
  splitExamUnits,
  getExamScope,
  selectExamWords,
  normalizeVocabProgress,
  applyVocabResult,
  MATH_PRESETS,
  mergeEnglishEntries,
  mergeChineseEntries,
  parseCustomEnglishEntries,
  parseCustomChineseEntries,
  shuffle,
  generateSequence: buildSequence,
  generateMathRound: buildMathRound,
  generateEnglishRound: buildEnglishRound,
  generateChineseRound: buildChineseRound,
  buildTargetLabels: buildLabels,
  formatTime,
  formatTimePrecise,
  formatScoreDate,
  elapsedMilliseconds: calcElapsedMilliseconds,
  calculateStars: calcStars,
  scoreKeyFor: buildScoreKey,
  GROWTH_BADGES,
  normalizeGrowthProfile,
  getDailyGoalProgress,
  getLevelInfo,
  applyRoundToGrowthProfile
} = window.SchulteCore;

const state = {
  mode: "number",
  size: 4,
  timerMode: "countup",
  countdownSeconds: 60,
  difficulty: "normal",
  mathConfig: normalizeMathConfig(),
  mathIntroCompleted: false,
  exampleActive: false,
  chineseIntroCompleted: [],
  chineseRounds: {},
  round: null,
  englishConfig: normalizeEnglishConfig(),
  englishStyle: "match",
  chineseStyle: "match",
  case: "upper",
  cellMode: "fade",
  soundOn: true,
  speechOn: false,
  theme: "aurora",
  fxOn: true,
  customEnglish: [],
  customChinese: [],
  sequence: [],
  targetLabels: [],
  targetItems: [],
  examWords: [],
  examRoles: [],
  targetErrorSet: new Set(),
  targetHintSet: new Set(),
  currentIndex: 0,
  errors: 0,
  combo: 0,
  maxCombo: 0,
  timer: null,
  startTime: null,
  pausedTotalMs: 0,
  pausedAt: null,
  penaltyMs: 0,
  elapsedSeconds: 0,
  paused: false,
  running: false
};

const views = {
  home: document.getElementById("homeView"),
  game: document.getElementById("gameView"),
  result: document.getElementById("resultView"),
  settings: document.getElementById("settingsView")
};

const grid = document.getElementById("grid");
const roundHint = document.getElementById("roundHint");
const roundHintButton = document.getElementById("showRoundHint");
const speakTargetBtn = document.getElementById("speakTargetBtn");
const targetValue = document.getElementById("targetValue");
const timerDisplay = document.getElementById("timerDisplay");
const penaltyFlash = document.getElementById("penaltyFlash");
const errorCount = document.getElementById("errorCount");
const overlay = document.getElementById("overlay");
const overlayText = document.getElementById("overlayText");

const homeRuleSummary = document.getElementById("homeRuleSummary");
const bestStats = document.getElementById("bestStats");
const recentScores = document.getElementById("recentScores");
const resultMistakes = document.getElementById("resultMistakes");
const resultMistakeList = document.getElementById("resultMistakeList");
const resultTitle = document.getElementById("resultTitle");
const resultMeta = document.getElementById("resultMeta");
const resultTime = document.getElementById("resultTime");
const resultErrors = document.getElementById("resultErrors");
const resultMaxCombo = document.getElementById("resultMaxCombo");
const resultXpMetric = document.getElementById("resultXpMetric");
const resultStars = document.getElementById("resultStars");
const newRecordBadge = document.getElementById("newRecordBadge");
const gameMeta = document.getElementById("gameMeta");
const comboBadge = document.getElementById("comboBadge");
const progressFill = document.getElementById("progressFill");

const growthBanner = document.getElementById("growthBanner");
const growthIcon = document.getElementById("growthIcon");
const growthLevel = document.getElementById("growthLevel");
const growthTitle = document.getElementById("growthTitle");
const growthXpText = document.getElementById("growthXpText");
const growthXpFill = document.getElementById("growthXpFill");
const growthDailyPill = document.getElementById("growthDailyPill");
const growthStreakPill = document.getElementById("growthStreakPill");
const growthBadgePill = document.getElementById("growthBadgePill");

const resultLevelUp = document.getElementById("resultLevelUp");
const resultPointsTotal = document.getElementById("resultPointsTotal");
const resultLevelLabel = document.getElementById("resultLevelLabel");
const resultPointsBreakdown = document.getElementById("resultPointsBreakdown");
const resultXpFill = document.getElementById("resultXpFill");
const resultXpText = document.getElementById("resultXpText");
const resultNewBadges = document.getElementById("resultNewBadges");

const growthModal = document.getElementById("growthModal");
const growthModalIcon = document.getElementById("growthModalIcon");
const growthModalLevel = document.getElementById("growthModalLevel");
const growthModalXpText = document.getElementById("growthModalXpText");
const growthModalXpFill = document.getElementById("growthModalXpFill");
const growthModalDaily = document.getElementById("growthModalDaily");
const growthStatRounds = document.getElementById("growthStatRounds");
const growthStatStars = document.getElementById("growthStatStars");
const growthStatPerfect = document.getElementById("growthStatPerfect");
const growthStatStreak = document.getElementById("growthStatStreak");
const growthStatStreakLabel = document.getElementById("growthStatStreakLabel");
const growthBadgeCount = document.getElementById("growthBadgeCount");
const growthBadgeGrid = document.getElementById("growthBadgeGrid");

const countdownConfig = document.getElementById("countdownConfig");
const countdownSeconds = document.getElementById("countdownSeconds");

const parentAccess = document.getElementById("parentAccess");
let longPressTimer = null;
let targetPopTimer = null;
let shakeTimer = null;
let penaltyFlashTimer = null;
let resultTimeRaf = null;
let mathStatusTimer = null;

const THEME_META_COLORS = { aurora: "#f4f1ea", neon: "#11151d", eyecare: "#eef2e7" };
const MODE_LABELS = { number: "数字", math: "数学", english: "英文", chinese: "汉字" };

function prefersReducedMotion() {
  return Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
}

function fx() {
  return window.SchulteFx;
}

function uiIconNode(key) {
  const markup = window.SCHULTE_UI_ICONS?.[key];
  if (!markup) return null;
  try {
    const parsed = new DOMParser().parseFromString(markup, "image/svg+xml");
    if (!parsed.documentElement || parsed.querySelector("parsererror")) return null;
    const node = document.importNode(parsed.documentElement, true);
    node.setAttribute("aria-hidden", "true");
    node.setAttribute("focusable", "false");
    return node;
  } catch (error) {
    return null;
  }
}

function setIconContent(container, key, fallbackText) {
  if (!container) return;
  container.textContent = "";
  const svg = uiIconNode(key);
  if (svg) {
    container.appendChild(svg);
    return;
  }
  container.textContent = fallbackText || "";
}

function appendIconLabel(container, key, text, fallbackIcon = "") {
  if (!container) return;
  container.textContent = "";
  const svg = uiIconNode(key);
  if (svg) {
    container.appendChild(svg);
    container.appendChild(document.createTextNode(text));
    return;
  }
  container.textContent = fallbackIcon ? `${fallbackIcon} ${text}` : text;
}

function levelIconKey(level) {
  const safe = Math.min(9, Math.max(1, Math.floor(Number(level) || 1)));
  return `level_${safe}`;
}

const scoresKey = "schulte_scores";
const settingsKey = "schulte_settings";
const profileKey = "schulte_profile";
const vocabKey = "schulte_vocab";

function readStore(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (error) {
    return fallback;
  }
}

function writeStore(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    // 隐私模式或存储空间不足时忽略，不影响游戏进行
  }
}

function loadVocab() {
  return normalizeVocabProgress(readStore(vocabKey, null));
}

function saveVocab(progress) {
  writeStore(vocabKey, progress);
}

function getEnglishPool() {
  return getEnglishEntries().map(entry => entry.word);
}

function getCustomEnglishEntries() {
  return parseCustomEnglishEntries(state.customEnglish.join("\n"));
}

function getEnglishEntries(options = {}) {
  const opts = typeof options === "boolean" ? { requireTranslation: options } : options;
  return mergeEnglishEntries(window.SCHULTE_WORDS?.english, getCustomEnglishEntries(), opts);
}

function getCustomChineseEntries() {
  return parseCustomChineseEntries(state.customChinese.join("\n"));
}

function getChineseEntries(requirePinyin = false) {
  return mergeChineseEntries(window.SCHULTE_WORDS?.chinese, getCustomChineseEntries(), {
    requirePinyin
  });
}

function getChinesePool() {
  return getChineseEntries(false).map(entry => entry.text);
}

const CHINESE_INSTRUCTIONS = {
  match: "找出同样的字。",
  hanzi2pinyin: "看上面的字，点它的拼音。",
  pinyin2hanzi: "看上面的拼音，点对应的字。"
};

function generateChinesePracticeRound() {
  const { starter, challenge, ...standard } = window.SCHULTE_WORDS.chinese;
  const { size, difficulty, intro } = state.round;
  const beginner = difficulty === "easy";
  const advanced = difficulty === "hard";
  const builtin = beginner ? starter : { starter, ...standard, challenge: advanced ? challenge : [] };
  const entries = mergeChineseEntries(builtin, intro ? [] : getCustomChineseEntries());
  const preferredTexts = advanced ? challenge.map(entry => entry.text) : [];
  if (state.round.preferredChineseText) preferredTexts.push(state.round.preferredChineseText);
  return buildChineseRound({
    size,
    chineseStyle: state.chineseStyle,
    entries,
    rotation: state.chineseRounds[state.chineseStyle] || 0,
    preferredTexts
  });
}

// ---------- 考级词汇（KET / PET） ----------

function getEnglishLevels() {
  return Array.isArray(window.SCHULTE_ENGLISH_LEVELS) ? window.SCHULTE_ENGLISH_LEVELS : [];
}

function getExamUnitCount(config) {
  return getExamScope(getEnglishLevels(), {
    list: config && config.list === "pet" ? "pet" : "ket",
    unitSize: EXAM_UNIT_SIZE
  }).unitCount;
}

// 合并所选词表单元区间与家长自定义词条：按 word 合并，释义/图像覆盖内置值
function buildExamEntries(config) {
  const scope = getExamScope(getEnglishLevels(), {
    list: config.list,
    unitFrom: config.unitFrom,
    unitTo: config.unitTo,
    unitSize: EXAM_UNIT_SIZE
  });
  const byWord = new Map();
  scope.entries.forEach(entry => byWord.set(entry.word, entry));
  getCustomEnglishEntries().forEach(custom => {
    const existing = byWord.get(custom.word);
    if (existing) {
      const merged = { ...existing };
      if (custom.zh) merged.zh = custom.zh;
      if (custom.icon) {
        delete merged.svgKey;
        delete merged.image;
        merged.icon = custom.icon;
      }
      byWord.set(custom.word, merged);
    } else {
      // 不在考级词表中的自定义词追加在所选范围末尾
      byWord.set(custom.word, custom);
    }
  });
  return { scope, entries: [...byWord.values()] };
}

// 按玩法过滤有效词条；看图找词不足一格时先用其他单元有图像的词补齐，再用内置词补齐
function buildExamPool(style, entries, scope) {
  if (style === "img2en") {
    const pool = [];
    const seenWord = new Set();
    const addWithIcon = entry => {
      if (entry.icon && !seenWord.has(entry.word)) {
        seenWord.add(entry.word);
        pool.push(entry);
      }
    };
    entries.forEach(addWithIcon);
    if (pool.length >= state.size * state.size) return pool;
    const rangeWords = new Set(scope.entries.map(entry => entry.word));
    getExamScope(getEnglishLevels(), {
      list: state.englishConfig.list,
      unitFrom: 1,
      unitTo: 0,
      unitSize: EXAM_UNIT_SIZE
    }).entries.forEach(addWithIcon);
    getEnglishEntries({ requireVisual: true }).forEach(addWithIcon);
    return pool;
  }
  if (style === "en2zh" || style === "zh2en") {
    return entries.filter(entry => entry.zh);
  }
  return entries;
}

function examRoundActive() {
  return state.mode === "english"
    && state.englishConfig.mode === "exam"
    && state.examWords.length > 0;
}

function generateExamRound() {
  const count = state.size * state.size;
  const { scope, entries } = buildExamEntries(state.englishConfig);
  const pool = buildExamPool(state.englishStyle, entries, scope);
  const picks = selectExamWords(pool, loadVocab(), {
    count,
    // 找相同词按单元顺序轮换，不计掌握度
    review: state.englishStyle === "match" ? false : state.englishConfig.review,
    rng: Math.random,
    now: Date.now(),
    requireTranslation: state.englishStyle === "en2zh" || state.englishStyle === "zh2en",
    requireVisual: state.englishStyle === "img2en"
  });
  state.examWords = picks.map(pick => pick.word);
  state.examRoles = picks.map(pick => pick.role);
  return buildEnglishRound({
    size: state.size,
    difficulty: state.difficulty,
    letterCase: state.case,
    englishStyle: state.englishStyle,
    entries: [],
    pickedEntries: picks
  });
}

// 结算一局词汇：按目标逐词记录对错并更新掌握阶段
function recordRoundVocab() {
  if (!examRoundActive() || state.currentIndex <= 0) return null;
  const style = state.englishStyle;
  const words = state.examWords;
  const roles = state.examRoles;
  const completed = Math.min(state.currentIndex, words.length);
  const now = Date.now();

  const stats = { newCount: 0, dueCount: 0, mastered: 0 };
  const counted = new Set();
  for (let index = 0; index < words.length; index++) {
    if (counted.has(words[index])) continue;
    counted.add(words[index]);
    if (roles[index] === "new") stats.newCount += 1;
    else if (roles[index] === "due") stats.dueCount += 1;
  }

  let progress = loadVocab();
  const touched = new Set();
  for (let index = 0; index < completed; index++) {
    const word = words[index];
    if (touched.has(word)) continue;
    touched.add(word);
    let hadError = false;
    for (let check = 0; check < completed; check++) {
      if (words[check] === word && (state.targetErrorSet.has(check) || state.targetHintSet.has(check))) {
        hadError = true;
        break;
      }
    }
    const effect = style === "match" ? "record" : roles[index] === "fill" ? "fill" : "promote";
    const recordBefore = progress.words[word];
    const stageBefore = recordBefore ? recordBefore.s : 0;
    progress = applyVocabResult(progress, word, { correct: !hadError, effect }, now);
    const stageAfter = progress.words[word].s;
    if (style !== "match" && stageBefore < 5 && stageAfter === 5) {
      stats.mastered += 1;
    }
  }
  saveVocab(progress);
  return stats;
}

// 当前词汇表掌握率（0-1），用于徽章判定
function computeExamMasteryRates() {
  const progress = loadVocab();
  const rate = words => {
    if (!words.length) return 0;
    const mastered = words.filter(entry => {
      const record = progress.words[entry.word];
      return record && record.s >= 5;
    }).length;
    return mastered / words.length;
  };
  const tables = new Map(getEnglishLevels().map(table => [table.id, table]));
  const ketWords = tables.get("ket") ? tables.get("ket").words : [];
  const petWords = tables.get("pet") ? tables.get("pet").words : [];
  const allWords = [...ketWords, ...petWords];
  const hasMasteredUnit = splitExamUnits(allWords, EXAM_UNIT_SIZE).some(
    unit => unit.length > 0 && unit.every(entry => {
      const record = progress.words[entry.word];
      return record && record.s >= 5;
    })
  );
  return { ket: rate(ketWords), pet: rate(allWords), hasMasteredUnit };
}

function examListLabel() {
  return state.englishConfig.list === "pet" ? "PET" : "KET";
}

function updateCustomWordStatus() {
  const status = document.getElementById("wordBankStatus");
  if (!status) return;
  const englishEntries = parseCustomEnglishEntries(document.getElementById("customEnglish").value);
  const translatedCount = englishEntries.filter(entry => entry.zh).length;
  const visualCount = englishEntries.filter(entry => entry.icon).length;
  const chineseEntries = parseCustomChineseEntries(document.getElementById("customChinese").value);
  const pinyinCount = chineseEntries.filter(entry => entry.pinyin).length;
  status.textContent = `当前自定义：英文 ${englishEntries.length} 个（含中文翻译 ${translatedCount} 个、含图像 ${visualCount} 个）、汉字 ${chineseEntries.length} 个（含拼音 ${pinyinCount} 个）；格式不符或重复的条目会被忽略。`;
  const pronunciationEntries = mergeChineseEntries([], chineseEntries, { requirePinyin: true });
  const paired = new Set(pronunciationEntries.map(entry => entry.text));
  const samples = chineseEntries.slice(0, 6).map(entry => {
    if (paired.has(entry.text)) return `${entry.text} · ${entry.pinyin}`;
    return `${entry.text}（找相同字）`;
  });
  const invalid = state.customChinese.filter(line => !parseCustomChineseEntries(line).length);
  const preview = document.getElementById("customChinesePreview");
  const messages = [];
  if (samples.length) messages.push(`预览 ${samples.join("、")}`);
  if (invalid.length) messages.push(`请检查「${invalid.slice(0, 3).join("、")}」的音节拼写和数量`);
  preview.textContent = messages.join("。");
  preview.classList.toggle("is-hidden", !messages.length);
}

function showMathStatus(message, warning = false) {
  const status = document.getElementById("mathConfigStatus");
  if (!status) return;
  clearTimeout(mathStatusTimer);
  status.textContent = message;
  status.classList.toggle("is-warning", warning);
  if (message) {
    mathStatusTimer = setTimeout(() => {
      status.textContent = "";
      status.classList.remove("is-warning");
    }, 1800);
  }
}

function mathPresetMatches(config, preset) {
  return config.ops.length === preset.config.ops.length
    && preset.config.ops.every(op => config.ops.includes(op))
    && config.maxNumber === preset.config.maxNumber
    && config.allowParentheses === preset.config.allowParentheses
    && config.allowDecimal === preset.config.allowDecimal;
}

function renderMathPreview() {
  const preview = document.getElementById("mathPreview");
  if (!preview) return;
  preview.innerHTML = "";
  if (state.mathConfig.mode !== "custom") return;
  const { targetLabels } = buildMathRound({ size: 3, mathConfig: state.mathConfig });
  targetLabels.slice(0, 3).forEach(label => {
    const item = document.createElement("div");
    item.className = "math-preview-item";
    item.textContent = label;
    preview.appendChild(item);
  });
}

function applyMathConfigToUI() {
  const modeButtons = document.querySelectorAll(".segmented-btn[data-math-mode]");
  const activeMode = [...modeButtons].find(button => button.dataset.mathMode === state.mathConfig.mode);
  if (activeMode) setActive(modeButtons, activeMode);

  const panel = document.getElementById("mathCustomPanel");
  panel.classList.toggle("is-hidden", state.mathConfig.mode !== "custom");

  document.querySelectorAll(".chip-btn[data-math-op]").forEach(button => {
    const active = state.mathConfig.ops.includes(button.dataset.mathOp);
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });

  document.querySelectorAll(".math-preset[data-math-preset]").forEach(button => {
    const preset = MATH_PRESETS.find(item => item.id === button.dataset.mathPreset);
    button.classList.toggle("is-active", Boolean(preset) && mathPresetMatches(state.mathConfig, preset));
  });

  document.getElementById("mathMaxNumber").value = String(state.mathConfig.maxNumber);

  const parentheses = document.getElementById("mathParentheses");
  parentheses.checked = state.mathConfig.allowParentheses;
  parentheses.disabled = !state.mathConfig.ops.includes("mixed");

  const decimal = document.getElementById("mathDecimal");
  decimal.checked = state.mathConfig.allowDecimal;
  decimal.disabled = !(state.mathConfig.ops.includes("add") || state.mathConfig.ops.includes("sub"));

  if (state.mathConfig.mode === "custom") renderMathPreview();
}

function applyEnglishStyleToUI() {
  const config = document.getElementById("englishStyleConfig");
  if (!config) return;
  config.classList.toggle("is-hidden", state.mode !== "english");
  const buttons = document.querySelectorAll(".segmented-btn[data-english-style]");
  const active = [...buttons].find(button => button.dataset.englishStyle === state.englishStyle);
  if (active) setActive(buttons, active);
  updateExamSummary();
  requestAnimationFrame(updateAllSegmentIndicators);
}

let examStatusTimer = null;

function showExamStatus(message, warning = false) {
  const status = document.getElementById("examConfigStatus");
  if (!status) return;
  clearTimeout(examStatusTimer);
  status.textContent = message;
  status.classList.toggle("is-warning", warning);
  if (message) {
    examStatusTimer = setTimeout(() => {
      status.textContent = "";
      status.classList.remove("is-warning");
    }, 2400);
  }
}

function applyEnglishConfigToUI() {
  const modeButtons = document.querySelectorAll(".segmented-btn[data-english-config-mode]");
  const activeMode = [...modeButtons].find(button =>
    button.dataset.englishConfigMode === state.englishConfig.mode
  );
  if (activeMode) setActive(modeButtons, activeMode);

  const panel = document.getElementById("englishExamPanel");
  panel.classList.toggle("is-hidden", state.englishConfig.mode !== "exam");

  document.querySelectorAll(".chip-btn[data-exam-list]").forEach(button => {
    const active = button.dataset.examList === state.englishConfig.list;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });

  updateExamUnitSelects();
  document.getElementById("examReview").checked = state.englishConfig.review;
  renderExamProgress();
  renderExamPreview();
}

function updateExamUnitSelects() {
  const unitCount = getExamUnitCount(state.englishConfig);
  const fromSelect = document.getElementById("examUnitFrom");
  const toSelect = document.getElementById("examUnitTo");
  [fromSelect, toSelect].forEach((select, index) => {
    select.innerHTML = "";
    if (index === 1) {
      const all = document.createElement("option");
      all.value = "0";
      all.textContent = "全部";
      select.appendChild(all);
    }
    for (let unit = 1; unit <= unitCount; unit++) {
      const option = document.createElement("option");
      option.value = String(unit);
      option.textContent = `第 ${unit} 单元`;
      select.appendChild(option);
    }
    select.value = index === 0
      ? String(state.englishConfig.unitFrom)
      : String(state.englishConfig.unitTo);
  });
}

function renderExamProgress() {
  const newSeg = document.getElementById("examProgressNew");
  const learningSeg = document.getElementById("examProgressLearning");
  const masteredSeg = document.getElementById("examProgressMastered");
  if (!newSeg) return;
  const { entries } = buildExamEntries(state.englishConfig);
  const progress = loadVocab();
  let fresh = 0;
  let learning = 0;
  let mastered = 0;
  entries.forEach(entry => {
    const record = progress.words[entry.word];
    const stage = record ? record.s : 0;
    if (stage >= 5) mastered += 1;
    else if (stage >= 1) learning += 1;
    else fresh += 1;
  });
  const total = entries.length;
  const pct = value => (total ? `${Math.round((value / total) * 100)}%` : "0%");
  newSeg.style.width = pct(fresh);
  learningSeg.style.width = pct(learning);
  masteredSeg.style.width = pct(mastered);
  document.getElementById("examProgressText").textContent =
    `已掌握 ${mastered} / ${total}（${total ? Math.round((mastered / total) * 100) : 0}%）`;
  document.getElementById("examProgressLegend").textContent =
    `未学 ${fresh} · 学习中 ${learning} · 已掌握 ${mastered}`;
}

function buildExamPicks(count) {
  const { scope, entries } = buildExamEntries(state.englishConfig);
  const pool = buildExamPool(state.englishStyle, entries, scope);
  return selectExamWords(pool, loadVocab(), {
    count,
    review: state.englishStyle === "match" ? false : state.englishConfig.review,
    rng: Math.random,
    now: Date.now(),
    requireTranslation: state.englishStyle === "en2zh" || state.englishStyle === "zh2en",
    requireVisual: state.englishStyle === "img2en"
  });
}

function renderExamPreview() {
  const preview = document.getElementById("examPreview");
  if (!preview) return;
  preview.innerHTML = "";
  if (state.englishConfig.mode !== "exam") return;
  const picks = buildExamPicks(3);
  picks.forEach(pick => {
    const item = document.createElement("div");
    item.className = "math-preview-item";
    item.textContent = `${pick.word} — ${pick.zh || "（无释义）"}`;
    preview.appendChild(item);
  });
  const uniqueCount = new Set(picks.map(pick => pick.word)).size;
  if (uniqueCount < 3) {
    showExamStatus("当前范围有效词较少，局内可能出现重复词条，建议扩大单元区间");
  }
}

// 首页英文玩法下方的考级范围摘要
function updateExamSummary() {
  const element = document.getElementById("examSummary");
  if (!element) return;
  const show = state.mode === "english" && state.englishConfig.mode === "exam";
  element.classList.toggle("is-hidden", !show);
  if (!show) return;
  const config = state.englishConfig;
  const unitCount = getExamUnitCount(config);
  const unitTo = config.unitTo === 0 ? unitCount : config.unitTo;
  const unitText = config.unitFrom === unitTo
    ? `第 ${config.unitFrom} 单元`
    : `第 ${config.unitFrom}–${unitTo} 单元`;
  const { entries } = buildExamEntries(config);
  const progress = loadVocab();
  const mastered = entries.filter(entry => {
    const record = progress.words[entry.word];
    return record && record.s >= 5;
  }).length;
  const percent = entries.length ? Math.round((mastered / entries.length) * 100) : 0;
  element.textContent = `${examListLabel()} · ${unitText} · 已掌握 ${percent}%`;
}

function applyChineseStyleToUI() {
  const config = document.getElementById("chineseStyleConfig");
  if (!config) return;
  config.classList.toggle("is-hidden", state.mode !== "chinese");
  const buttons = document.querySelectorAll(".segmented-btn[data-chinese-style]");
  const active = [...buttons].find(button => button.dataset.chineseStyle === state.chineseStyle);
  if (active) setActive(buttons, active);
  requestAnimationFrame(updateAllSegmentIndicators);
}

function loadSettings() {
  const saved = readStore(settingsKey, {});
  state.soundOn = saved.soundOn ?? true;
  state.speechOn = saved.speechOn === true;
  state.difficulty = saved.difficulty ?? "normal";
  state.mathConfig = normalizeMathConfig(saved.mathConfig);
  state.mathIntroCompleted = saved.mathIntroCompleted === true;
  const savedEnglishConfig = saved.englishConfig && typeof saved.englishConfig === "object"
    ? saved.englishConfig
    : {};
  state.englishConfig = normalizeEnglishConfig(savedEnglishConfig, getExamUnitCount(savedEnglishConfig));
  state.englishStyle = normalizeEnglishStyle(saved.englishStyle);
  state.chineseStyle = normalizeChineseStyle(saved.chineseStyle);
  state.chineseIntroCompleted = Array.isArray(saved.chineseIntroCompleted)
    ? CHINESE_STYLES.filter(style => saved.chineseIntroCompleted.includes(style)) : [];
  state.chineseRounds = Object.fromEntries(CHINESE_STYLES.map(style => {
    const count = saved.chineseRounds?.[style];
    return [style, Number.isSafeInteger(count) && count >= 0 ? count : 0];
  }));
  state.case = saved.case ?? "upper";
  state.cellMode = saved.cellMode === "classic" ? "classic" : "fade";
  state.theme = normalizeTheme(saved);
  state.fxOn = typeof saved.fxOn === "boolean" ? saved.fxOn : !prefersReducedMotion();
  state.countdownSeconds = clampCountdownSeconds(saved.countdownSeconds ?? 60);
  state.customEnglish = Array.isArray(saved.customEnglish) ? saved.customEnglish : [];
  state.customChinese = Array.isArray(saved.customChinese) ? saved.customChinese : [];
  applySettingsToUI();
}

function applyTheme() {
  document.documentElement.dataset.theme = state.theme;
  document.body.classList.toggle("fx-off", !state.fxOn);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute("content", THEME_META_COLORS[state.theme] || THEME_META_COLORS.aurora);
  }
}

function applySettingsToUI() {
  document.getElementById("soundToggle").checked = state.soundOn;
  document.getElementById("speechToggle").checked = state.speechOn;
  document.getElementById("difficultySelect").value = state.difficulty;
  document.getElementById("caseSelect").value = state.case;
  document.getElementById("fxToggle").checked = state.fxOn;
  countdownSeconds.value = state.countdownSeconds;
  document.getElementById("customEnglish").value = state.customEnglish.join("\n");
  document.getElementById("customChinese").value = state.customChinese.join("\n");

  const themeButtons = document.querySelectorAll(".segmented-btn[data-theme]");
  const activeTheme = [...themeButtons].find(button => button.dataset.theme === state.theme);
  if (activeTheme) {
    setActive(themeButtons, activeTheme);
  }

  const cellModeButtons = document.querySelectorAll(".segmented-btn[data-cell-mode]");
  const activeCellMode = [...cellModeButtons].find(button => button.dataset.cellMode === state.cellMode);
  if (activeCellMode) {
    setActive(cellModeButtons, activeCellMode);
  }

  applyTheme();
  applyMathConfigToUI();
  applyEnglishConfigToUI();
  applyEnglishStyleToUI();
  applyChineseStyleToUI();
  updateCustomWordStatus();
  updateExamSummary();
  renderHomeRuleSummary();
}

function renderHomeRuleSummary() {
  if (!homeRuleSummary) return;
  const parts = [];
  const diffLabel = DIFFICULTY_LABEL[state.difficulty] || "标准";
  const penalty = ERROR_PENALTY_SECONDS[state.difficulty] ?? 0;
  const penaltyText = penalty > 0
    ? (state.timerMode === "countdown" ? `错误 -${penalty}秒` : `错误 +${penalty}秒`)
    : "无错误罚时";
  parts.push(`${diffLabel}难度（${penaltyText}）`);
  if (state.mode === "math" && state.mathConfig.mode === "custom") {
    parts.push(`自定义数学 · ${state.mathConfig.maxNumber} 以内`);
  } else if (state.mode === "english" && state.englishConfig.mode === "exam") {
    parts.push(`${examListLabel()} 考级`);
  }
  parts.push(state.cellMode === "classic" ? "经典常亮" : "点对消隐");
  homeRuleSummary.textContent = `当前规则：${parts.join(" · ")}`;
}

function saveSettings() {
  writeStore(settingsKey, {
    soundOn: state.soundOn,
    speechOn: state.speechOn,
    difficulty: state.difficulty,
    case: state.case,
    cellMode: state.cellMode,
    theme: state.theme,
    eyeCare: state.theme === "eyecare",
    fxOn: state.fxOn,
    countdownSeconds: state.countdownSeconds,
    mathConfig: state.mathConfig,
    mathIntroCompleted: state.mathIntroCompleted,
    englishConfig: state.englishConfig,
    englishStyle: state.englishStyle,
    chineseStyle: state.chineseStyle,
    chineseIntroCompleted: state.chineseIntroCompleted,
    chineseRounds: state.chineseRounds,
    customEnglish: state.customEnglish,
    customChinese: state.customChinese
  });
}

function switchView(view) {
  Object.values(views).forEach(section => section.classList.remove("view-active"));
  views[view].classList.add("view-active");
  document.body.classList.toggle("is-playing", view === "game");
  if (view !== "game") {
    document.body.classList.remove("is-image-target");
  }
  requestAnimationFrame(updateAllSegmentIndicators);
}

function updateProgress() {
  const total = state.sequence.length || state.size * state.size;
  const percent = total ? Math.min(100, (state.currentIndex / total) * 100) : 0;
  progressFill.style.width = `${percent}%`;
}

function updateComboUI() {
  const visible = state.combo >= 3;
  comboBadge.hidden = !visible;
  comboBadge.textContent = `COMBO ×${state.combo}`;
  comboBadge.classList.toggle("is-hot", state.combo >= 8);
  grid.classList.toggle("combo-hot", visible && state.combo >= 8 && state.fxOn);
}

function resetHud() {
  state.combo = 0;
  updateComboUI();
  updateProgress();
  timerDisplay.classList.remove("is-warning");
  grid.classList.remove("combo-hot", "is-shaking");
  newRecordBadge.classList.add("is-hidden");
  document.body.classList.remove("is-image-target");
}

function renderStars(count) {
  resultStars.innerHTML = "";
  for (let index = 0; index < 3; index++) {
    const star = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    star.setAttribute("viewBox", "0 0 24 24");
    star.setAttribute("class", index < count ? "star is-filled" : "star");
    star.setAttribute("aria-hidden", "true");
    star.style.setProperty("--delay", `${index * 180}ms`);
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", "M12 2.6l2.86 5.8 6.4.93-4.63 4.51 1.09 6.37L12 17.2l-5.72 3.01 1.09-6.37L2.74 9.33l6.4-.93L12 2.6z");
    star.appendChild(path);
    resultStars.appendChild(star);
  }
  resultStars.setAttribute("aria-label", `${count} 颗星`);
}

function animateResultTime(targetSeconds) {
  cancelAnimationFrame(resultTimeRaf);
  if (!state.fxOn || prefersReducedMotion()) {
    resultTime.textContent = formatTimePrecise(targetSeconds);
    return;
  }
  const start = performance.now();
  const duration = 450;
  resultTime.textContent = "00:00.0";
  const frame = (now) => {
    const progress = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - progress, 3);
    resultTime.textContent = formatTimePrecise(targetSeconds * eased);
    if (progress < 1) {
      resultTimeRaf = requestAnimationFrame(frame);
    } else {
      resultTime.textContent = formatTimePrecise(targetSeconds);
    }
  };
  resultTimeRaf = requestAnimationFrame(frame);
}

function generateSequence() {
  return buildSequence({
    mode: state.mode,
    size: state.size,
    difficulty: state.difficulty,
    letterCase: state.case,
    englishPool: getEnglishPool(),
    chinesePool: getChinesePool()
  });
}

function buildTargetLabels(sequence) {
  return buildLabels(sequence, state.mode, state.difficulty, Math.random, state.mathConfig);
}

function generateRound() {
  if (state.mode === "english" && state.englishConfig.mode === "exam") {
    return generateExamRound();
  }
  state.examWords = [];
  state.examRoles = [];
  if (state.mode === "math") {
    const { size, difficulty, intro } = state.round;
    const mathConfig = intro
      ? { mode: "custom", maxNumber: 10, ops: ["add", "sub"] }
      : state.mathConfig;
    return buildMathRound({ size, difficulty, mathConfig });
  }
  if (state.mode === "english") {
    const options = state.englishStyle === "img2en"
      ? { requireVisual: true }
      : state.englishStyle !== "match"
        ? { requireTranslation: true }
        : {};
    return buildEnglishRound({
      size: state.size,
      difficulty: state.difficulty,
      letterCase: state.case,
      englishStyle: state.englishStyle,
      entries: getEnglishEntries(options),
      rng: Math.random
    });
  }
  if (state.mode === "chinese") {
    return generateChinesePracticeRound();
  }
  const sequence = generateSequence();
  return { sequence, targetLabels: buildTargetLabels(sequence) };
}

function createGrid() {
  grid.innerHTML = "";
  grid.classList.toggle("grid-5", state.round.size === 5);
  grid.classList.toggle("numeric-grid", state.mode === "number" || state.mode === "math");
  grid.style.gridTemplateColumns = `repeat(${state.round.size}, 1fr)`;
  shuffle(state.sequence).forEach(value => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = value;
    button.dataset.value = value;
    const textLength = String(value).length;
    if (textLength > 10) {
      // 11–14 个字母的考级长词用更小字号
      button.classList.add("extra-long-text");
    } else if (textLength > 6) {
      button.classList.add("long-text");
    }
    if (state.mode === "english") {
      button.classList.add("english-cell");
    }
    if (/^[㐀-鿿]+$/u.test(String(value))) {
      button.classList.add("zh-text");
    }
    if (state.mode === "chinese" && state.chineseStyle === "hanzi2pinyin") {
      button.classList.add("pinyin-cell");
    }
    button.addEventListener("click", () => handleCellClick(button));
    grid.appendChild(button);
  });
}

function flashPenalty(seconds) {
  if (!penaltyFlash || !seconds) return;
  const sign = state.round?.timerMode === "countdown" ? "-" : "+";
  penaltyFlash.textContent = `${sign}${seconds}s`;
  penaltyFlash.classList.remove("is-hidden");
  penaltyFlash.style.animation = "none";
  void penaltyFlash.offsetWidth;
  penaltyFlash.style.animation = "";
  clearTimeout(penaltyFlashTimer);
  penaltyFlashTimer = setTimeout(() => {
    penaltyFlash.classList.add("is-hidden");
  }, 780);
}

function roundSupportsHint() {
  if (state.mode === "chinese" || state.mode === "math") return true;
  if (state.mode === "english") {
    return state.englishStyle !== "match" || state.englishConfig.mode === "exam";
  }
  return false;
}

function getPromptSpeech(index) {
  const label = state.targetLabels[index];
  if (!label) return null;
  if (state.mode === "english") {
    if (state.englishStyle === "match" || state.englishStyle === "en2zh") {
      return { text: String(label).toLowerCase(), lang: "en-US" };
    }
    if (state.englishStyle === "zh2en") {
      return { text: String(label), lang: "zh-CN" };
    }
    return null;
  }
  if (state.mode === "chinese" && state.chineseStyle === "match") {
    return { text: String(label), lang: "zh-CN" };
  }
  return null;
}

function getConfirmSpeech(index) {
  const answer = state.sequence[index];
  const label = state.targetLabels[index];
  if (state.mode === "english" && (state.englishStyle === "zh2en" || state.englishStyle === "img2en") && answer) {
    return { text: String(answer).toLowerCase(), lang: "en-US" };
  }
  if (state.mode === "chinese" && state.chineseStyle !== "match") {
    const hanzi = state.chineseStyle === "hanzi2pinyin" ? label : answer;
    if (hanzi) return { text: String(hanzi), lang: "zh-CN" };
  }
  return null;
}

// 解析语音对应的预生成音频路径（audio/ 目录）；拼音或自定义词条等无音频返回 null
function resolveSpeechClipUrl(speech) {
  if (!speech) return null;
  const text = String(speech.text || "").trim();
  const lang = String(speech.lang || "");
  const speechAudioUrl = window.SchulteCore?.speechAudioUrl;
  if (typeof speechAudioUrl !== "function") return null;
  if (lang.startsWith("zh")) {
    return speechAudioUrl("zh", text) || null;
  }
  const key = text.toLowerCase();
  // 简单难度的找相同词是单个字母，对应字母表音频
  if (/^[a-z]$/.test(key)) {
    return speechAudioUrl("letter", key) || null;
  }
  return speechAudioUrl("en", key) || null;
}

// 优先播放预生成音频，缺失或加载失败时回退系统 TTS
function speakSpeech(speech) {
  if (!speech) return;
  const clipUrl = resolveSpeechClipUrl(speech);
  if (clipUrl) {
    fx()?.playClip(clipUrl, true, () => fx()?.speak(speech.text, speech.lang, true));
    return;
  }
  fx()?.speak(speech.text, speech.lang, true);
}

// 开局预热：后台预载本局全部目标的音频，在线时顺带写入 Service Worker 按需缓存
function preloadRoundSpeech() {
  if (!state.speechOn || state.exampleActive) return;
  const seen = new Set();
  for (let index = 0; index < state.sequence.length; index++) {
    [getPromptSpeech(index), getConfirmSpeech(index)].forEach(speech => {
      const url = resolveSpeechClipUrl(speech);
      if (url && !seen.has(url)) {
        seen.add(url);
        fx()?.preloadClip(url);
      }
    });
  }
}

function handleCellClick(button) {
  if (state.exampleActive) {
    if (button.dataset.value === String(state.sequence[0])) startGame({ skipExample: true });
    else setRoundHint(state.mode === "math" ? "从 2 开始往后数 3 个数，再点答案。" : chineseAnswerHint());
    return;
  }
  if (state.paused || !state.running) return;
  const expected = state.sequence[state.currentIndex];
  const value = button.dataset.value;
  if (`${value}` === `${expected}`) {
    const completedIndex = state.currentIndex;
    const rect = button.getBoundingClientRect();
    state.currentIndex += 1;
    state.round.targetMistakes = 0;
    grid.querySelectorAll(".is-hinted").forEach(cell => cell.classList.remove("is-hinted"));
    roundHintButton.classList.add("is-hidden");
    setRoundHint(state.round.message);
    state.combo += 1;
    if (state.combo > state.maxCombo) {
      state.maxCombo = state.combo;
    }
    button.classList.add("correct");
    if (state.cellMode === "classic") {
      setTimeout(() => {
        if (button.isConnected) {
          button.classList.remove("correct");
        }
      }, 220);
    } else {
      button.disabled = true;
      setTimeout(() => {
        if (button.isConnected) {
          button.classList.add("completed");
        }
      }, 180);
    }
    if (state.fxOn) {
      fx()?.burstParticles(rect.left + rect.width / 2, rect.top + rect.height / 2, state.theme);
    }
    updateProgress();
    updateComboUI();
    if (state.speechOn) {
      speakSpeech(getConfirmSpeech(completedIndex));
    }
    if (state.currentIndex >= state.sequence.length) {
      // 最后一格交给结算和弦，避免与普通音阶音重叠
      finishGame();
    } else {
      fx()?.playNote(state.currentIndex - 1, state.sequence.length, state.soundOn);
      updateTarget();
    }
  } else {
    state.errors += 1;
    errorCount.textContent = state.errors;
    // 记录当前目标发生过点错，供结算词汇掌握度与错题复盘使用
    state.targetErrorSet.add(state.currentIndex);
    const penalty = ERROR_PENALTY_SECONDS[state.round.difficulty] ?? 0;
    if (penalty > 0) {
      state.penaltyMs += penalty * 1000;
      flashPenalty(penalty);
      updateTimerDisplay();
    }
    if (!state.running) return;
    if (roundSupportsHint()) {
      state.round.targetMistakes += 1;
      if (state.round.targetMistakes === 2) roundHintButton.classList.remove("is-hidden");
    }
    state.combo = 0;
    updateComboUI();
    button.classList.add("wrong");
    if (state.fxOn) {
      grid.classList.add("is-shaking");
      clearTimeout(shakeTimer);
      shakeTimer = setTimeout(() => grid.classList.remove("is-shaking"), 260);
    }
    fx()?.playError(state.soundOn);
    setTimeout(() => button.classList.remove("wrong"), 300);
  }
}

function importSvgIcon(svgKey) {
  const markup = window.SCHULTE_WORD_ICONS?.[svgKey];
  if (!markup) return null;
  try {
    const parsed = new DOMParser().parseFromString(markup, "image/svg+xml");
    if (!parsed.documentElement || parsed.querySelector("parsererror")) return null;
    const node = document.importNode(parsed.documentElement, true);
    node.setAttribute("aria-hidden", "true");
    node.setAttribute("focusable", "false");
    return node;
  } catch (error) {
    return null;
  }
}

function appendTargetIcon(container, item) {
  if (item.svgKey) {
    const svg = importSvgIcon(item.svgKey);
    if (svg) {
      container.appendChild(svg);
      return;
    }
  }
  const emoji = document.createElement("span");
  emoji.className = "target-emoji";
  emoji.setAttribute("aria-hidden", "true");
  emoji.textContent = item.icon || "❓";
  container.appendChild(emoji);
}

function renderImageTarget(item) {
  const visual = document.createElement("span");
  visual.className = "target-visual";
  visual.dataset.visual = item.image
    ? `image:${item.image}`
    : item.svgKey
      ? `svg:${item.svgKey}`
      : `icon:${item.icon || ""}`;
  if (item.image) {
    const img = document.createElement("img");
    img.alt = "";
    img.src = item.image;
    img.addEventListener("error", () => {
      img.remove();
      if (!visual.childNodes.length) {
        appendTargetIcon(visual, item);
      }
    }, { once: true });
    visual.appendChild(img);
  } else {
    appendTargetIcon(visual, item);
  }

  targetValue.textContent = "";
  targetValue.appendChild(visual);
  if (item.hint) {
    const hint = document.createElement("span");
    hint.className = "target-hint";
    hint.textContent = item.hint;
    targetValue.appendChild(hint);
  }
}

function updateTarget() {
  const item = state.targetItems[state.currentIndex];
  const isImage = item && item.type === "image";
  const container = targetValue.closest(".game-target");

  const isNumericMode = state.mode === "number" || state.mode === "math";
  const isWordMode = state.mode === "english" || state.mode === "chinese";
  if (isImage) {
    renderImageTarget(item);
    targetValue.setAttribute("role", "img");
    targetValue.setAttribute("aria-label", item.hint || "图片目标");
    if (container) container.classList.add("is-image-target");
    document.body.classList.add("is-image-target");
  } else {
    const label = state.targetLabels[state.currentIndex];
    targetValue.textContent = label ?? state.sequence[state.currentIndex];
    targetValue.removeAttribute("role");
    targetValue.removeAttribute("aria-label");
    if (container) container.classList.remove("is-image-target");
    document.body.classList.remove("is-image-target");
  }
  if (container) {
    container.classList.toggle("is-numeric-target", !isImage && isNumericMode);
    container.classList.toggle("is-word-target", !isImage && isWordMode);
  }

  if (container) {
    container.classList.remove("is-popping");
    void container.offsetWidth;
    container.classList.add("is-popping");
    clearTimeout(targetPopTimer);
    targetPopTimer = setTimeout(() => container.classList.remove("is-popping"), 220);
  }

  const promptSpeech = getPromptSpeech(state.currentIndex);
  if (speakTargetBtn) {
    const canSpeak = Boolean(promptSpeech)
      && (Boolean(resolveSpeechClipUrl(promptSpeech)) || Boolean(fx()?.speechSupported()));
    speakTargetBtn.classList.toggle("is-hidden", !canSpeak);
  }
  if (state.speechOn && !state.exampleActive && promptSpeech) {
    speakSpeech(promptSpeech);
  }
}

function elapsedMilliseconds(now = Date.now()) {
  return calcElapsedMilliseconds(state, now);
}

function updateTimerDisplay() {
  const elapsed = Math.floor(elapsedMilliseconds() / 1000);
  const countdown = state.round.timerMode === "countdown";
  const limit = countdown ? state.countdownSeconds : Infinity;
  state.elapsedSeconds = Math.min(elapsed, limit);
  const shown = countdown
    ? state.countdownSeconds - state.elapsedSeconds
    : state.elapsedSeconds;
  timerDisplay.textContent = formatTime(shown);
  const warning = countdown
    && state.running
    && shown <= 10
    && shown > 0;
  timerDisplay.classList.toggle("is-warning", warning);
  if (countdown && state.running && !state.paused && elapsed >= state.countdownSeconds) {
    finishGame(true);
  }
}

function startTimer() {
  stopTimer();
  state.startTime = Date.now();
  state.pausedTotalMs = 0;
  state.pausedAt = null;
  state.penaltyMs = 0;
  state.elapsedSeconds = 0;
  state.paused = false;
  state.running = true;
  updateTimerDisplay();
  state.timer = setInterval(updateTimerDisplay, 200);
}

function stopTimer() {
  if (state.timer) clearInterval(state.timer);
  state.timer = null;
  state.running = false;
}

function setRoundHint(message) {
  roundHint.textContent = message;
  roundHint.classList.toggle("is-hidden", !message);
}

function chineseAnswerHint() {
  const { currentIndex, sequence, targetLabels, chineseStyle } = state;
  const answer = sequence[currentIndex];
  const target = targetLabels[currentIndex];
  if (chineseStyle === "hanzi2pinyin") return `「${target}」读 ${answer}。试着点它的拼音。`;
  if (chineseStyle === "pinyin2hanzi") return `${target} 对应「${answer}」。试着点这个字词。`;
  return `看看「${target}」的笔画，再找一个一模一样的字。`;
}

function needsIntro() {
  const scoreKeys = Object.keys(readStore(scoresKey, {}) || {});
  if (state.mode === "math") {
    return state.mathConfig.mode === "default" && !state.mathIntroCompleted
      && !scoreKeys.some(key => key.startsWith("math_"));
  }
  if (state.mode === "chinese") {
    const prefix = state.chineseStyle === "match" ? /^chinese_\d/ : new RegExp(`^chinese_${state.chineseStyle}_`);
    return !state.chineseIntroCompleted.includes(state.chineseStyle) && !scoreKeys.some(key => prefix.test(key));
  }
  return false;
}

function introExample() {
  if (state.mode === "math") return { sequence: [5, 3, 7], targetLabels: ["2 + 3 = ?"] };
  return buildChineseRound({
    size: 3,
    chineseStyle: state.chineseStyle,
    entries: window.SCHULTE_WORDS.chinese.starter.slice(0, 3)
  });
}

function updateGameMeta() {
  if (!gameMeta) return;
  const size = state.round?.size || state.size;
  const label = MODE_LABELS[state.mode] || "数字";
  gameMeta.textContent = `${label} · ${size}×${size}`;
}

function startGame({ skipExample = false } = {}) {
  fx()?.unlockAudio();
  cancelAnimationFrame(resultTimeRaf);
  fx()?.clear();
  stopTimer();
  const intro = needsIntro();
  let preferredChineseText = "";
  if (intro && state.mode === "chinese" && skipExample) {
    preferredChineseText = state.exampleActive
      ? (state.chineseStyle === "hanzi2pinyin" ? state.targetLabels[0] : state.sequence[0])
      : state.round.preferredChineseText;
  }
  state.round = {
    intro,
    size: intro ? 3 : state.size,
    difficulty: intro ? "easy" : state.difficulty,
    timerMode: intro ? "countup" : state.timerMode,
    short: false,
    targetMistakes: 0,
    usedHint: false,
    preferredChineseText,
    message: ""
  };
  state.exampleActive = intro && !skipExample;
  const round = state.exampleActive ? introExample() : generateRound();
  if (!state.exampleActive && (state.mode === "math" || state.mode === "chinese")
    && round.sequence.length < state.round.size ** 2) {
    state.round.short = true;
    state.round.size = Math.max(3, Math.ceil(Math.sqrt(round.sequence.length)));
  }
  updateGameMeta();
  state.sequence = round.sequence;
  state.targetLabels = round.targetLabels;
  state.targetItems = round.targetItems || [];
  state.currentIndex = 0;
  state.errors = 0;
  state.maxCombo = 0;
  state.targetErrorSet = new Set();
  state.targetHintSet = new Set();
  state.paused = false;
  state.pausedAt = null;
  errorCount.textContent = "0";
  preloadRoundSpeech();
  if (penaltyFlash) penaltyFlash.classList.add("is-hidden");
  resetHud();
  updateTarget();
  createGrid();
  overlay.classList.add("is-hidden");
  if (state.exampleActive) {
    const instruction = state.mode === "math" ? "算出上面的题，再点击答案。" : CHINESE_INSTRUCTIONS[state.chineseStyle];
    state.round.message = `先试一道。${instruction}`;
  } else if (intro) {
    state.round.message = state.mode === "math" ? "入门练习 · 10 以内加减" : "入门练习 · 基础字";
  } else if (state.round.short) {
    state.round.message = `本局练习 ${state.sequence.length} 题。`;
  }
  setRoundHint(state.round.message);
  roundHintButton.classList.add("is-hidden");
  document.getElementById("pauseGame").disabled = state.exampleActive;
  if (state.exampleActive) {
    timerDisplay.textContent = "00:00";
    timerDisplay.classList.remove("is-warning");
  } else {
    if (state.mode === "chinese") {
      state.chineseRounds[state.chineseStyle] = (state.chineseRounds[state.chineseStyle] || 0) + 1;
      saveSettings();
    }
    startTimer();
  }
  switchView("game");
}

function finishGame(timeout = false) {
  if (!state.running) return;
  const elapsedPrecise = Math.round(elapsedMilliseconds() / 100) / 10;
  stopTimer();
  state.paused = false;
  state.pausedAt = null;
  overlay.classList.add("is-hidden");
  timerDisplay.classList.remove("is-warning");

  const capped = state.round.timerMode === "countdown"
    ? Math.min(elapsedPrecise, state.countdownSeconds)
    : elapsedPrecise;
  const resultTimeValue = timeout ? state.countdownSeconds : capped;
  state.elapsedSeconds = Math.floor(capped);

  const starText = timeout ? "☆☆☆" : calculateStars(resultTimeValue, state.errors);
  const starCount = (starText.match(/★/g) || []).length;
  if (state.round.intro) {
    if (state.mode === "math") state.mathIntroCompleted = true;
    else state.chineseIntroCompleted.push(state.chineseStyle);
    saveSettings();
  }
  const isNewBest = !state.round.intro && saveScore(resultTimeValue, state.errors, timeout);
  // 超时也结算已完成词的 SRS 进度，避免浪费学习记录
  const vocabOutcome = recordRoundVocab();
  const growthOutcome = recordRoundGrowth({
    mode: state.mode,
    size: state.round.size,
    difficulty: state.round.difficulty,
    stars: starCount,
    errors: state.errors,
    timeout,
    isNewBest,
    maxCombo: state.maxCombo,
    newMastered: vocabOutcome ? vocabOutcome.mastered : 0,
    examMasteryRates: examRoundActive() ? computeExamMasteryRates() : undefined
  });

  resultTitle.textContent = timeout ? "时间到！" : state.round.intro ? "入门练习完成！" : "完成！";
  resultMeta.textContent = `${MODE_LABELS[state.mode] || "数字"} · ${state.round.size}×${state.round.size} · ${state.round.intro ? "入门练习" : (DIFFICULTY_LABEL[state.round.difficulty] || "标准")}`;
  resultErrors.textContent = state.errors;
  resultMaxCombo.textContent = state.maxCombo;
  renderStars(starCount);
  newRecordBadge.classList.toggle("is-hidden", !isNewBest);
  animateResultTime(resultTimeValue);
  renderResultMistakes();
  renderResultGrowth(growthOutcome);
  renderVocabStats(vocabOutcome);
  updateExamSummary();
  renderRecentScores();
  switchView("result");

  if (timeout) {
    fx()?.playTimeout(state.soundOn);
  } else if (growthOutcome.leveledUp) {
    fx()?.playLevelUp(state.soundOn);
  } else {
    fx()?.playChord(state.soundOn);
  }
  if (state.fxOn && (starCount === 3 || isNewBest || growthOutcome.leveledUp || growthOutcome.newBadges.length > 0)) {
    fx()?.launchConfetti(state.theme);
  }
}

function calculateStars(time, errors) {
  return calcStars({
    time,
    errors,
    size: state.round.size,
    questionCount: state.round.short ? state.sequence.length : undefined,
    difficulty: state.round.difficulty,
    mode: state.mode,
    englishStyle: state.englishStyle,
    chineseStyle: state.chineseStyle
  });
}

function scoreKeyFor(mode) {
  return buildScoreKey({
    mode,
    size: state.size,
    timerMode: state.timerMode,
    difficulty: state.difficulty,
    countdownSeconds: state.countdownSeconds,
    mathConfig: state.mathConfig,
    englishConfig: state.englishConfig,
    englishStyle: state.englishStyle,
    chineseStyle: state.chineseStyle
  });
}

function currentScoreKey() {
  return scoreKeyFor(state.mode);
}

function saveScore(time, errors, timeout) {
  const key = currentScoreKey();
  const scores = readStore(scoresKey, {});
  const entry = {
    time,
    errors,
    timeout,
    difficulty: state.difficulty,
    playedAt: Date.now(),
    date: new Date().toLocaleDateString()
  };
  if (state.round.short) entry.questionCount = state.sequence.length;
  if (state.round.usedHint) entry.usedHint = true;
  const bucket = scores[key] || { best: null, recent: [] };
  bucket.recent.unshift(entry);
  bucket.recent = bucket.recent.slice(0, 10);
  const isNewBest = !timeout && !state.round.short && !state.round.usedHint && (
    !bucket.best
    || time < bucket.best.time
    || (time === bucket.best.time && errors < bucket.best.errors)
  );
  if (isNewBest) {
    bucket.best = entry;
  }
  scores[key] = bucket;
  writeStore(scoresKey, scores);
  renderBestStats();
  return isNewBest;
}

function renderBestStats() {
  const scores = readStore(scoresKey, {});
  const modes = [
    ["number", "数字"],
    ["math", "数学"],
    ["english", "英文"],
    ["chinese", "汉字"]
  ];
  const timerSuffix = state.timerMode === "countdown" ? ` · ${state.countdownSeconds}秒` : "";
  bestStats.innerHTML = "";
  modes.forEach(([mode, label]) => {
    const record = scores[scoreKeyFor(mode)]?.best;
    if (!record) return;
    const card = document.createElement("div");
    card.className = "stats-card";
    const title = document.createElement("strong");
    const bucketLabel = mode === "math" && state.mathConfig.mode === "custom"
      ? "自定义"
      : mode === "english" && state.englishConfig.mode === "exam"
        ? examListLabel()
        : DIFFICULTY_LABEL[state.difficulty];
    const translatedEnglish = mode === "english" && state.englishStyle !== "match";
    const translatedChinese = mode === "chinese" && state.chineseStyle !== "match";
    let displayLabel = label;
    if (translatedEnglish) {
      displayLabel = state.englishStyle === "en2zh"
        ? "英文(英→中)"
        : state.englishStyle === "zh2en"
          ? "英文(中→英)"
          : "英文(看图找词)";
    } else if (translatedChinese) {
      displayLabel = state.chineseStyle === "hanzi2pinyin" ? "汉字(字→拼)" : "汉字(拼→字)";
    }
    title.textContent = `${displayLabel} · ${bucketLabel}${timerSuffix}`;
    const detail = document.createElement("div");
    detail.textContent = `${formatTimePrecise(record.time)} / 错误 ${record.errors}`;
    card.append(title, detail);
    bestStats.appendChild(card);
  });
  bestStats.parentElement.hidden = !bestStats.childElementCount;
}

function renderRecentScores() {
  const scores = readStore(scoresKey, {});
  const recent = scores[currentScoreKey()]?.recent || [];
  recentScores.innerHTML = "<h3>最近 10 次</h3>";
  if (!recent.length) {
    const empty = document.createElement("p");
    empty.textContent = "暂无记录";
    recentScores.appendChild(empty);
    return;
  }
  recent.forEach(item => {
    const div = document.createElement("div");
    const questionCount = item.questionCount ? ` · ${item.questionCount} 题练习` : "";
    const timeout = item.timeout ? " · 超时" : "";
    const hint = item.usedHint ? " · 使用提示" : "";
    div.textContent = `${formatScoreDate(item)} - ${formatTimePrecise(item.time)} - 错误 ${item.errors}${questionCount}${hint}${timeout}`;
    recentScores.appendChild(div);
  });
}

function clearScores() {
  if (!window.confirm("确定要清除所有成绩记录吗？")) return;
  writeStore(scoresKey, {});
  renderBestStats();
}

function loadGrowthProfile() {
  return normalizeGrowthProfile(readStore(profileKey, null));
}

function saveGrowthProfile(profile) {
  writeStore(profileKey, profile);
}

function recordRoundGrowth(round) {
  const current = loadGrowthProfile();
  const outcome = applyRoundToGrowthProfile(current, round);
  saveGrowthProfile(outcome.profile);
  renderGrowthBanner(outcome.profile);
  return outcome;
}

function renderGrowthBanner(profile = loadGrowthProfile()) {
  const info = getLevelInfo(profile.totalPoints);
  const daily = getDailyGoalProgress(profile);
  growthBanner.classList.toggle("first-session", profile.totalPoints === 0);
  setIconContent(growthIcon, levelIconKey(info.level), info.icon);
  growthLevel.textContent = `Lv.${info.level}`;
  growthTitle.textContent = info.title;
  growthXpText.textContent = `${info.pointsIntoLevel} / ${info.pointsForNextLevel} XP`;
  growthXpFill.style.width = `${Math.round(info.progress * 100)}%`;
  if (growthDailyPill) {
    growthDailyPill.textContent = daily.achieved
      ? `今日达成 ✓`
      : `今日 ${daily.completed}/${daily.target}`;
    growthDailyPill.classList.toggle("is-done", daily.achieved);
  }
  appendIconLabel(growthStreakPill, "streak", `${profile.streakDays} 天`, "🔥");
  appendIconLabel(growthBadgePill, "badge", `${profile.badges.length}/${GROWTH_BADGES.length}`, "🏅");
}

function renderResultMistakes() {
  if (!resultMistakes || !resultMistakeList) return;
  resultMistakeList.innerHTML = "";
  const indices = [...state.targetErrorSet].sort((a, b) => a - b);
  if (!indices.length) {
    resultMistakes.classList.add("is-hidden");
    return;
  }
  const seen = new Set();
  indices.forEach(index => {
    const answer = state.sequence[index];
    if (answer === undefined) return;
    const item = state.targetItems[index];
    let prompt = state.targetLabels[index];
    if (item && item.type === "image") {
      prompt = item.icon || item.hint || "图像";
    } else if (state.mode === "math" && typeof prompt === "string") {
      prompt = prompt.replace(/\s*=\s*\?$/, "");
    }
    const promptText = String(prompt ?? answer);
    const answerText = String(answer);
    const dedupKey = `${promptText}=>${answerText}`;
    if (seen.has(dedupKey)) return;
    seen.add(dedupKey);

    const chip = document.createElement("span");
    chip.className = "mistake-chip";
    if (promptText === answerText) {
      const only = document.createElement("span");
      only.className = "mistake-chip-answer";
      only.textContent = answerText;
      chip.appendChild(only);
    } else {
      const p = document.createElement("span");
      p.className = "mistake-chip-prompt";
      p.textContent = promptText;
      const arrow = document.createElement("span");
      arrow.className = "mistake-chip-arrow";
      arrow.textContent = "→";
      const a = document.createElement("span");
      a.className = "mistake-chip-answer";
      a.textContent = answerText;
      chip.append(p, arrow, a);
    }
    resultMistakeList.appendChild(chip);
  });
  resultMistakes.classList.toggle("is-hidden", !resultMistakeList.childElementCount);
}

function renderVocabStats(outcome) {
  const element = document.getElementById("resultVocabStats");
  if (!element) return;
  if (!outcome) {
    element.textContent = "";
    element.classList.add("is-hidden");
    return;
  }
  element.textContent = `新词 ${outcome.newCount} · 复习 ${outcome.dueCount} · 新掌握 ${outcome.mastered}`;
  element.classList.remove("is-hidden");
}

function renderResultGrowth(outcome) {
  const { reward, levelBefore, levelAfter, leveledUp, newBadges } = outcome;
  if (leveledUp) {
    resultLevelUp.innerHTML = "";
    const starIcon = uiIconNode("star");
    if (starIcon) resultLevelUp.appendChild(starIcon);
    const levelText = document.createElement("span");
    levelText.textContent = `晋升 Lv.${levelAfter.level} ${levelAfter.title}`;
    resultLevelUp.appendChild(levelText);
    const xpNote = document.createElement("span");
    xpNote.className = "level-up-xp";
    xpNote.textContent = `距下一级 ${levelAfter.pointsToNext} XP`;
    resultLevelUp.appendChild(xpNote);
    resultLevelUp.classList.remove("is-hidden");
  } else {
    resultLevelUp.classList.add("is-hidden");
  }

  resultPointsTotal.textContent = `+${reward.total} XP`;
  if (resultXpMetric) resultXpMetric.textContent = `+${reward.total}`;
  appendIconLabel(resultLevelLabel, levelIconKey(levelAfter.level), `Lv.${levelAfter.level} ${levelAfter.title}`, levelAfter.icon);

  resultPointsBreakdown.innerHTML = "";
  reward.items.forEach(item => {
    const chip = document.createElement("span");
    chip.className = "xp-chip";
    chip.textContent = `${item.label} +${item.points}`;
    resultPointsBreakdown.appendChild(chip);
  });

  const startPercent = leveledUp ? 0 : Math.round(levelBefore.progress * 100);
  const endPercent = Math.round(levelAfter.progress * 100);
  resultXpFill.style.width = `${startPercent}%`;
  requestAnimationFrame(() => {
    resultXpFill.style.width = `${endPercent}%`;
  });
  resultXpText.textContent = `累计 ${levelAfter.totalPoints} XP · 距离下一级还差 ${levelAfter.pointsToNext} XP`;

  resultNewBadges.innerHTML = "";
  if (newBadges.length > 0) {
    const title = document.createElement("div");
    title.className = "result-new-badges-title";
    title.textContent = "解锁新徽章";
    const list = document.createElement("div");
    list.className = "result-new-badges-list";
    newBadges.forEach(badge => {
      const chip = document.createElement("span");
      chip.className = "unlocked-badge-chip";
      appendIconLabel(chip, `badge_${badge.id}`, badge.name, badge.icon);
      list.appendChild(chip);
    });
    resultNewBadges.append(title, list);
    resultNewBadges.classList.remove("is-hidden");
  } else {
    resultNewBadges.classList.add("is-hidden");
  }
}

function renderGrowthModal(profile = loadGrowthProfile()) {
  const info = getLevelInfo(profile.totalPoints);
  const daily = getDailyGoalProgress(profile);
  setIconContent(growthModalIcon, levelIconKey(info.level), info.icon);
  growthModalLevel.textContent = `Lv.${info.level} ${info.title}`;
  growthModalXpText.textContent = `累计 ${info.totalPoints} XP · 距离下一级还差 ${info.pointsToNext} XP`;
  growthModalXpFill.style.width = `${Math.round(info.progress * 100)}%`;
  if (growthModalDaily) {
    growthModalDaily.textContent = daily.achieved
      ? `今日目标：${daily.completed} / ${daily.target} 局（已达成 +25 XP）`
      : `今日目标：${daily.completed} / ${daily.target} 局`;
  }

  growthStatRounds.textContent = `${profile.completedRounds}`;
  growthStatStars.textContent = `${profile.totalStars}`;
  growthStatPerfect.textContent = `${profile.perfectRounds}`;
  growthStatStreak.textContent = `${profile.streakDays} 天`;
  if (growthStatStreakLabel) {
    growthStatStreakLabel.textContent = profile.bestStreakDays > profile.streakDays
      ? `连续练习（最高 ${profile.bestStreakDays} 天）`
      : "连续练习";
  }

  const unlockedSet = new Set(profile.badges);
  growthBadgeCount.textContent = `${profile.badges.length} / ${GROWTH_BADGES.length}`;
  growthBadgeGrid.innerHTML = "";
  GROWTH_BADGES.forEach(badge => {
    const unlocked = unlockedSet.has(badge.id);
    const card = document.createElement("div");
    card.className = `badge-card ${unlocked ? "is-unlocked" : "is-locked"}`;

    const icon = document.createElement("div");
    icon.className = "badge-card-icon";
    setIconContent(icon, `badge_${badge.id}`, badge.icon);

    const name = document.createElement("div");
    name.className = "badge-card-name";
    name.textContent = badge.name;

    const desc = document.createElement("div");
    desc.className = "badge-card-desc";
    desc.textContent = badge.desc;

    const badgeState = document.createElement("span");
    badgeState.className = "badge-card-state";
    badgeState.textContent = unlocked ? "已获得" : "未解锁";

    card.append(icon, name, desc, badgeState);
    growthBadgeGrid.appendChild(card);
  });
}

function openGrowthModal() {
  renderGrowthModal();
  growthModal.classList.remove("is-hidden");
}

function closeGrowthModal() {
  growthModal.classList.add("is-hidden");
}

function resetGrowthProfile() {
  if (!window.confirm("确定要重置所有积分、等级和徽章吗？")) return;
  const fresh = normalizeGrowthProfile(null);
  saveGrowthProfile(fresh);
  renderGrowthBanner(fresh);
  if (!growthModal.classList.contains("is-hidden")) {
    renderGrowthModal(fresh);
  }
  if (window.confirm("是否同时清空词汇学习进度？")) {
    saveVocab(normalizeVocabProgress(null));
    applyEnglishConfigToUI();
    updateExamSummary();
  }
}

function toggleCountdown() {
  countdownConfig.classList.toggle("is-hidden", state.timerMode !== "countdown");
}

function pauseGame() {
  if (!state.running || state.paused) return;
  fx()?.stopSpeech();
  state.paused = true;
  state.pausedAt = Date.now();
  overlay.classList.remove("is-hidden");
  overlayText.textContent = "已暂停";
}

function resumeGame() {
  if (!state.paused) return;
  if (state.pausedAt !== null) {
    state.pausedTotalMs += Date.now() - state.pausedAt;
    state.pausedAt = null;
  }
  state.paused = false;
  overlay.classList.add("is-hidden");
  updateTimerDisplay();
}

function leaveGame() {
  cancelAnimationFrame(resultTimeRaf);
  fx()?.clear();
  fx()?.stopSpeech();
  stopTimer();
  state.exampleActive = false;
  state.paused = false;
  state.pausedAt = null;
  state.combo = 0;
  state.maxCombo = 0;
  grid.classList.remove("combo-hot", "is-shaking");
  overlay.classList.add("is-hidden");
  switchView("home");
  renderBestStats();
  renderGrowthBanner();
}

function restartGame() {
  startGame({ skipExample: state.round.intro && !state.exampleActive });
}

function ensureSegmentIndicator(segmented) {
  let pill = segmented.querySelector(".segmented-pill");
  if (!pill) {
    pill = document.createElement("span");
    pill.className = "segmented-pill";
    pill.setAttribute("aria-hidden", "true");
    segmented.prepend(pill);
  }
  return pill;
}

function updateSegmentIndicator(segmented, instant = false) {
  const pill = ensureSegmentIndicator(segmented);
  const active = segmented.querySelector(".segmented-btn.is-active");
  if (!active) {
    pill.style.opacity = "0";
    return;
  }
  const segmentRect = segmented.getBoundingClientRect();
  const activeRect = active.getBoundingClientRect();
  if (activeRect.width === 0 || activeRect.height === 0) {
    pill.dataset.ready = "false";
    pill.style.opacity = "0";
    return;
  }
  const skipTransition = instant || pill.dataset.ready !== "true";
  if (skipTransition) {
    pill.style.transition = "none";
  }
  pill.style.opacity = "1";
  pill.style.width = `${activeRect.width}px`;
  pill.style.height = `${activeRect.height}px`;
  pill.style.transform = `translate(${activeRect.left - segmentRect.left}px, ${activeRect.top - segmentRect.top}px)`;
  if (skipTransition) {
    void pill.offsetWidth;
    pill.style.transition = "";
    pill.dataset.ready = "true";
  }
}

function updateAllSegmentIndicators() {
  document.querySelectorAll(".segmented").forEach(segmented => updateSegmentIndicator(segmented));
}

function initSegmentIndicators() {
  updateAllSegmentIndicators();
  requestAnimationFrame(updateAllSegmentIndicators);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(updateAllSegmentIndicators).catch(() => {});
  }
  window.addEventListener("resize", () => requestAnimationFrame(updateAllSegmentIndicators), { passive: true });
}

function setActive(buttons, activeButton) {
  buttons.forEach(button => {
    const active = button === activeButton;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-selected", String(active));
  });
  const segmented = activeButton.closest(".segmented");
  if (segmented) {
    updateSegmentIndicator(segmented);
  }
}

function syncCustomWordsAndSave() {
  const entries = parseCustomEnglishEntries(document.getElementById("customEnglish").value);
  state.customEnglish = entries.map(entry => {
    if (entry.zh && entry.icon) return `${entry.word}=${entry.zh}|${entry.icon}`;
    if (entry.zh) return `${entry.word}=${entry.zh}`;
    if (entry.icon) return `${entry.word}=${entry.icon}`;
    return entry.word;
  });
  state.customChinese = document.getElementById("customChinese").value.split(/[\n,，、;；]+/)
    .map(line => line.trim()).filter(Boolean);
  updateCustomWordStatus();
  saveSettings();
}

const LESSON_PREVIEWS = {
  number: ["数字训练", "跟随目标，依次找到对应的数字。", "8 3 6 4 1 9 2 7 5"],
  math: ["数学训练", "先心算，再点出方格里的答案。", "8 3 6 4 5 9 2 7 1"],
  english: ["英文训练", "看清目标，在方格中找到对应的词。", "sun fox sea pen cat egg bus dog cup"],
  chinese: ["汉字训练", "跟随字音和字形，找到对应的方格。", "云 日 山 月 木 火 水 土 田"]
};

function showLessonPreview(mode) {
  const [title, hint, sample] = LESSON_PREVIEWS[mode];
  document.getElementById("lessonTitle").textContent = title;
  document.getElementById("lessonHint").textContent = hint;
  document.getElementById("startGame").textContent = `开始${title}`;
  const board = document.getElementById("lessonSample");
  board.classList.toggle("word-sample", mode === "english");
  sample.split(" ").forEach((value, index) => {
    board.children[index].textContent = value;
  });
}

function setupControls() {
  const modeButtons = document.querySelectorAll(".segmented-btn[data-mode]");
  modeButtons.forEach(button => {
    button.addEventListener("click", () => {
      setActive(modeButtons, button);
      state.mode = button.dataset.mode;
      showLessonPreview(state.mode);
      applyEnglishStyleToUI();
      applyChineseStyleToUI();
      renderHomeRuleSummary();
      renderBestStats();
    });
  });

  const englishStyleButtons = document.querySelectorAll(".segmented-btn[data-english-style]");
  englishStyleButtons.forEach(button => {
    button.addEventListener("click", () => {
      state.englishStyle = normalizeEnglishStyle(button.dataset.englishStyle);
      applyEnglishStyleToUI();
      saveSettings();
      renderBestStats();
    });
  });

  const chineseStyleButtons = document.querySelectorAll(".segmented-btn[data-chinese-style]");
  chineseStyleButtons.forEach(button => {
    button.addEventListener("click", () => {
      state.chineseStyle = normalizeChineseStyle(button.dataset.chineseStyle);
      applyChineseStyleToUI();
      saveSettings();
      renderBestStats();
    });
  });

  const sizeButtons = document.querySelectorAll(".segmented-btn[data-size]");
  sizeButtons.forEach(button => {
    button.addEventListener("click", () => {
      setActive(sizeButtons, button);
      state.size = Number(button.dataset.size);
      renderBestStats();
    });
  });

  const timerButtons = document.querySelectorAll(".segmented-btn[data-timer]");
  timerButtons.forEach(button => {
    button.addEventListener("click", () => {
      setActive(timerButtons, button);
      state.timerMode = button.dataset.timer;
      toggleCountdown();
      renderHomeRuleSummary();
      renderBestStats();
    });
  });

  const themeButtons = document.querySelectorAll(".segmented-btn[data-theme]");
  themeButtons.forEach(button => {
    button.addEventListener("click", () => {
      setActive(themeButtons, button);
      state.theme = button.dataset.theme;
      applyTheme();
      saveSettings();
    });
  });

  const cellModeButtons = document.querySelectorAll(".segmented-btn[data-cell-mode]");
  cellModeButtons.forEach(button => {
    button.addEventListener("click", () => {
      setActive(cellModeButtons, button);
      state.cellMode = button.dataset.cellMode === "classic" ? "classic" : "fade";
      saveSettings();
      renderHomeRuleSummary();
    });
  });

  const mathModeButtons = document.querySelectorAll(".segmented-btn[data-math-mode]");
  mathModeButtons.forEach(button => {
    button.addEventListener("click", () => {
      state.mathConfig = normalizeMathConfig({
        ...state.mathConfig,
        mode: button.dataset.mathMode
      });
      applyMathConfigToUI();
      saveSettings();
      renderHomeRuleSummary();
      renderBestStats();
    });
  });

  document.querySelectorAll(".math-preset[data-math-preset]").forEach(button => {
    button.addEventListener("click", () => {
      const preset = MATH_PRESETS.find(item => item.id === button.dataset.mathPreset);
      if (!preset) return;
      state.mathConfig = normalizeMathConfig({ mode: "custom", ...preset.config });
      applyMathConfigToUI();
      saveSettings();
      renderHomeRuleSummary();
      renderBestStats();
      showMathStatus(`已应用「${preset.label}」预设`);
    });
  });

  document.querySelectorAll(".chip-btn[data-math-op]").forEach(button => {
    button.addEventListener("click", () => {
      const op = button.dataset.mathOp;
      const ops = new Set(state.mathConfig.ops);
      if (ops.has(op)) {
        if (ops.size === 1) {
          showMathStatus("至少保留一种运算", true);
          return;
        }
        ops.delete(op);
      } else {
        ops.add(op);
      }
      state.mathConfig = normalizeMathConfig({
        ...state.mathConfig,
        ops: [...ops]
      });
      applyMathConfigToUI();
      saveSettings();
      renderHomeRuleSummary();
      renderBestStats();
    });
  });

  document.getElementById("mathMaxNumber").addEventListener("change", (event) => {
    state.mathConfig = normalizeMathConfig({
      ...state.mathConfig,
      maxNumber: Number(event.target.value)
    });
    applyMathConfigToUI();
    saveSettings();
    renderBestStats();
  });

  document.getElementById("mathParentheses").addEventListener("change", (event) => {
    state.mathConfig = normalizeMathConfig({
      ...state.mathConfig,
      allowParentheses: event.target.checked
    });
    applyMathConfigToUI();
    saveSettings();
    renderBestStats();
  });

  document.getElementById("mathDecimal").addEventListener("change", (event) => {
    state.mathConfig = normalizeMathConfig({
      ...state.mathConfig,
      allowDecimal: event.target.checked
    });
    applyMathConfigToUI();
    saveSettings();
    renderBestStats();
  });

  document.getElementById("mathPreviewRefresh").addEventListener("click", renderMathPreview);

  const englishConfigModeButtons = document.querySelectorAll(".segmented-btn[data-english-config-mode]");
  englishConfigModeButtons.forEach(button => {
    button.addEventListener("click", () => {
      const next = { ...state.englishConfig, mode: button.dataset.englishConfigMode };
      state.englishConfig = normalizeEnglishConfig(next, getExamUnitCount(next));
      applyEnglishConfigToUI();
      saveSettings();
      renderBestStats();
      updateExamSummary();
      renderHomeRuleSummary();
    });
  });

  document.querySelectorAll(".chip-btn[data-exam-list]").forEach(button => {
    button.addEventListener("click", () => {
      const next = { ...state.englishConfig, list: button.dataset.examList };
      state.englishConfig = normalizeEnglishConfig(next, getExamUnitCount(next));
      applyEnglishConfigToUI();
      saveSettings();
      renderBestStats();
      updateExamSummary();
      renderHomeRuleSummary();
      showExamStatus(`已切换到 ${examListLabel()} 词表`);
    });
  });

  document.getElementById("examUnitFrom").addEventListener("change", (event) => {
    const next = { ...state.englishConfig, unitFrom: Number(event.target.value) };
    state.englishConfig = normalizeEnglishConfig(next, getExamUnitCount(next));
    applyEnglishConfigToUI();
    saveSettings();
    renderBestStats();
    updateExamSummary();
  });

  document.getElementById("examUnitTo").addEventListener("change", (event) => {
    const next = { ...state.englishConfig, unitTo: Number(event.target.value) };
    state.englishConfig = normalizeEnglishConfig(next, getExamUnitCount(next));
    applyEnglishConfigToUI();
    saveSettings();
    renderBestStats();
    updateExamSummary();
  });

  document.getElementById("examReview").addEventListener("change", (event) => {
    const next = { ...state.englishConfig, review: event.target.checked };
    state.englishConfig = normalizeEnglishConfig(next, getExamUnitCount(next));
    applyEnglishConfigToUI();
    saveSettings();
  });

  document.getElementById("examPreviewRefresh").addEventListener("click", renderExamPreview);

  document.getElementById("resetVocab").addEventListener("click", () => {
    if (!window.confirm("确定要清空全部词汇学习进度吗？此操作无法撤销。")) return;
    saveVocab(normalizeVocabProgress(null));
    applyEnglishConfigToUI();
    updateExamSummary();
    showExamStatus("词汇进度已清空");
  });

  countdownSeconds.addEventListener("change", (event) => {
    state.countdownSeconds = clampCountdownSeconds(event.target.value);
    event.target.value = state.countdownSeconds;
    saveSettings();
    renderBestStats();
  });

  document.getElementById("startGame").addEventListener("click", () => startGame());
  if (speakTargetBtn) {
    speakTargetBtn.addEventListener("click", () => {
      const promptSpeech = getPromptSpeech(state.currentIndex);
      if (promptSpeech) speakSpeech(promptSpeech);
    });
  }
  document.getElementById("pauseGame").addEventListener("click", pauseGame);
  roundHintButton.addEventListener("click", () => {
    if (!roundSupportsHint() || !state.running || state.paused || state.round.targetMistakes < 2) return;
    state.round.usedHint = true;
    state.targetHintSet.add(state.currentIndex);
    const answer = state.sequence[state.currentIndex];
    const target = state.targetLabels[state.currentIndex];
    const cell = [...grid.children].find(button => button.dataset.value === String(answer));
    cell?.classList.add("is-hinted");
    if (state.mode === "chinese") {
      setRoundHint(state.chineseStyle === "match"
        ? `和目标一起比较标出的「${answer}」，再点选它。`
        : chineseAnswerHint());
    } else if (state.mode === "math") {
      setRoundHint(`${target} 答案是 ${answer}，已为你标出。`);
    } else if (state.mode === "english") {
      if (state.englishStyle === "img2en") {
        setRoundHint(`这张图对应 ${answer}，已为你标出。`);
      } else if (state.englishStyle === "en2zh" || state.englishStyle === "zh2en") {
        setRoundHint(`「${target}」对应「${answer}」，已为你标出。`);
      } else {
        setRoundHint(`找到和「${target}」一样的单词，已为你标出。`);
      }
    }
    roundHintButton.classList.add("is-hidden");
  });
  document.getElementById("resumeGame").addEventListener("click", resumeGame);
  document.getElementById("overlayRestart").addEventListener("click", restartGame);
  document.getElementById("restartGame").addEventListener("click", restartGame);
  document.getElementById("backHome").addEventListener("click", leaveGame);
  document.getElementById("overlayBackHome").addEventListener("click", leaveGame);
  document.getElementById("playAgain").addEventListener("click", () => startGame());
  document.getElementById("backHomeFromResult").addEventListener("click", leaveGame);

  parentAccess.addEventListener("touchstart", handleLongPressStart, { passive: true });
  parentAccess.addEventListener("mousedown", handleLongPressStart);
  parentAccess.addEventListener("touchend", handleLongPressEnd);
  parentAccess.addEventListener("touchcancel", handleLongPressEnd);
  parentAccess.addEventListener("touchmove", handleLongPressEnd, { passive: true });
  parentAccess.addEventListener("mouseup", handleLongPressEnd);
  parentAccess.addEventListener("mouseleave", handleLongPressEnd);
  parentAccess.addEventListener("contextmenu", (event) => event.preventDefault());

  document.getElementById("closeSettings").addEventListener("click", () => {
    syncCustomWordsAndSave();
    renderBestStats();
    switchView("home");
  });

  document.getElementById("clearScores").addEventListener("click", clearScores);
  document.getElementById("resetGrowth").addEventListener("click", resetGrowthProfile);
  growthBanner.addEventListener("click", openGrowthModal);
  document.getElementById("closeGrowthModal").addEventListener("click", closeGrowthModal);
  growthModal.addEventListener("click", (event) => {
    if (event.target === growthModal) closeGrowthModal();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !growthModal.classList.contains("is-hidden")) {
      closeGrowthModal();
    }
  });

  document.getElementById("soundToggle").addEventListener("change", (event) => {
    state.soundOn = event.target.checked;
    if (state.soundOn) fx()?.unlockAudio();
    saveSettings();
  });
  document.getElementById("speechToggle").addEventListener("change", (event) => {
    state.speechOn = event.target.checked;
    if (!state.speechOn) fx()?.stopSpeech();
    saveSettings();
  });
  document.getElementById("difficultySelect").addEventListener("change", (event) => {
    state.difficulty = event.target.value;
    saveSettings();
    renderHomeRuleSummary();
    renderBestStats();
  });
  document.getElementById("caseSelect").addEventListener("change", (event) => {
    state.case = event.target.value;
    saveSettings();
  });
  document.getElementById("fxToggle").addEventListener("change", (event) => {
    state.fxOn = event.target.checked;
    applyTheme();
    updateComboUI();
    if (!state.fxOn) fx()?.clear();
    saveSettings();
  });

  ["customEnglish", "customChinese"].forEach(id => {
    document.getElementById(id).addEventListener("input", syncCustomWordsAndSave);
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      fx()?.clear();
      fx()?.stopSpeech();
      if (state.running && !state.paused) {
        pauseGame();
      }
    }
  });
}

function handleLongPressStart(event) {
  if (event.type === "mousedown" && event.button !== 0) return;
  clearTimeout(longPressTimer);
  parentAccess.classList.remove("is-pressing");
  // 触发重排以重新开始 CSS 进度动画
  void parentAccess.offsetWidth;
  parentAccess.classList.add("is-pressing");
  longPressTimer = setTimeout(openSettings, 3000);
}

function handleLongPressEnd() {
  clearTimeout(longPressTimer);
  longPressTimer = null;
  parentAccess.classList.remove("is-pressing");
}

function openSettings() {
  longPressTimer = null;
  parentAccess.classList.remove("is-pressing");
  cancelAnimationFrame(resultTimeRaf);
  fx()?.clear();
  fx()?.stopSpeech();
  if (views.game.classList.contains("view-active")) {
    // 进入设置时结束当前这一局，避免计时器在后台继续运行
    stopTimer();
    state.paused = false;
    state.pausedAt = null;
    overlay.classList.add("is-hidden");
  }
  closeGrowthModal();
  renderBestStats();
  switchView("settings");
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  if (location.protocol !== "http:" && location.protocol !== "https:") return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

loadSettings();
setupControls();
initSegmentIndicators();
renderBestStats();
renderGrowthBanner();
toggleCountdown();
registerServiceWorker();
