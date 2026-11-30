// 每次点错按钮给正计时增加 / 从倒计时扣除的秒数
const ERROR_PENALTY_SECONDS = { easy: 0, normal: 2, hard: 5 };
const DIFFICULTY_LABEL = { easy: "简单", normal: "标准", hard: "挑战" };

const state = {
  mode: "number",
  size: 4,
  timerMode: "countup",
  countdownSeconds: 60,
  difficulty: "normal",
  case: "upper",
  soundOn: true,
  eyeCare: false,
  customEnglish: [],
  customChinese: [],
  sequence: [],
  targetLabels: [],
  currentIndex: 0,
  errors: 0,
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
const targetValue = document.getElementById("targetValue");
const timerDisplay = document.getElementById("timerDisplay");
const errorCount = document.getElementById("errorCount");
const overlay = document.getElementById("overlay");
const overlayText = document.getElementById("overlayText");

const bestStats = document.getElementById("bestStats");
const recentScores = document.getElementById("recentScores");
const resultTitle = document.getElementById("resultTitle");
const resultTime = document.getElementById("resultTime");
const resultErrors = document.getElementById("resultErrors");
const resultStars = document.getElementById("resultStars");

const countdownConfig = document.getElementById("countdownConfig");
const countdownSeconds = document.getElementById("countdownSeconds");

const parentAccess = document.getElementById("parentAccess");
let longPressTimer = null;
let audioCtx = null;

const scoresKey = "schulte_scores";
const settingsKey = "schulte_settings";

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

function flattenWordBank(entry) {
  if (!entry) return [];
  const values = Array.isArray(entry) ? entry : Object.values(entry).flat();
  return values.map(value => String(value).trim()).filter(Boolean);
}

function getEnglishPool() {
  const builtin = flattenWordBank(window.SCHULTE_WORDS?.english);
  return [...new Set([...builtin, ...state.customEnglish])];
}

function getChinesePool() {
  const builtin = flattenWordBank(window.SCHULTE_WORDS?.chinese);
  return [...new Set([...builtin, ...state.customChinese])];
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

function updateCustomWordStatus() {
  const status = document.getElementById("wordBankStatus");
  if (!status) return;
  const englishCount = parseCustomWords(document.getElementById("customEnglish").value, "english").length;
  const chineseCount = parseCustomWords(document.getElementById("customChinese").value, "chinese").length;
  status.textContent = `当前自定义：英文 ${englishCount} 个、汉字 ${chineseCount} 个；格式不符或重复的条目会被忽略。`;
}

function loadSettings() {
  const saved = readStore(settingsKey, {});
  state.soundOn = saved.soundOn ?? true;
  state.difficulty = saved.difficulty ?? "normal";
  state.case = saved.case ?? "upper";
  state.eyeCare = saved.eyeCare ?? false;
  state.customEnglish = Array.isArray(saved.customEnglish) ? saved.customEnglish : [];
  state.customChinese = Array.isArray(saved.customChinese) ? saved.customChinese : [];
  applySettingsToUI();
}

function applySettingsToUI() {
  document.getElementById("soundToggle").checked = state.soundOn;
  document.getElementById("difficultySelect").value = state.difficulty;
  document.getElementById("caseSelect").value = state.case;
  document.getElementById("eyeCareToggle").checked = state.eyeCare;
  document.getElementById("customEnglish").value = state.customEnglish.join("\n");
  document.getElementById("customChinese").value = state.customChinese.join("\n");
  document.body.classList.toggle("eye-care", state.eyeCare);
  updateCustomWordStatus();
}

function saveSettings() {
  writeStore(settingsKey, {
    soundOn: state.soundOn,
    difficulty: state.difficulty,
    case: state.case,
    eyeCare: state.eyeCare,
    customEnglish: state.customEnglish,
    customChinese: state.customChinese
  });
}

function switchView(view) {
  Object.values(views).forEach(section => section.classList.remove("view-active"));
  views[view].classList.add("view-active");
}

function randomSample(array, count) {
  const copy = [...array];
  const result = [];
  while (result.length < count) {
    if (!copy.length) {
      // 样本不足时允许重复，保证格子数量完整
      if (!array.length) break;
      result.push(array[Math.floor(Math.random() * array.length)]);
      continue;
    }
    const index = Math.floor(Math.random() * copy.length);
    result.push(copy.splice(index, 1)[0]);
  }
  return result;
}

function generateSequence() {
  const total = state.size * state.size;
  if (state.mode === "math") {
    // 目标顺序随机，避免玩家不计算、直接按 1→N 顺序点击
    return shuffle(Array.from({ length: total }, (_, i) => i + 1));
  }
  if (state.mode === "number") {
    const ascending = Array.from({ length: total }, (_, i) => i + 1);
    // 挑战难度改为从大到小点击
    return state.difficulty === "hard" ? ascending.reverse() : ascending;
  }
  if (state.mode === "english") {
    if (state.difficulty === "easy") {
      const letters = Array.from({ length: total }, (_, i) => String.fromCharCode(65 + i));
      return letters.map(letter => state.case === "upper" ? letter : letter.toLowerCase());
    }
    const words = randomSample(getEnglishPool(), total);
    return words.map(word => state.case === "upper" ? word.toUpperCase() : word.toLowerCase());
  }
  // 内置词库与自定义词已在 getChinesePool 中去重，避免同一局出现重复汉字
  return randomSample(getChinesePool(), total);
}

function shuffle(array) {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pickRandom(items) {
  return items[Math.floor(Math.random() * items.length)];
}

// 为某个目标数字生成一道结果等于它的算式
function mathExpressionFor(value) {
  const difficulty = state.difficulty;

  const addition = () => {
    if (value < 2) return null;
    let a;
    if (difficulty === "easy") {
      if (value <= 10) a = randomInt(1, value - 1);
      else if (value <= 20) a = randomInt(10, value - 1);
      else a = 20;
    } else if (difficulty === "normal") {
      const minA = Math.max(1, value - 20);
      a = randomInt(minA, Math.min(20, value - 1));
    } else {
      a = randomInt(1, Math.min(40, value - 1));
    }
    return `${a} + ${value - a}`;
  };

  const subtraction = () => {
    const maxOffset = difficulty === "easy" ? 5 : difficulty === "hard" ? 25 : 12;
    const b = randomInt(1, maxOffset);
    return `${value + b} - ${b}`;
  };

  const multiplication = () => {
    const pairs = [];
    for (let a = 2; a <= 9; a++) {
      const b = value / a;
      if (Number.isInteger(b) && b >= 2 && b <= 9) pairs.push([a, b]);
    }
    if (!pairs.length) return null;
    const [a, b] = pickRandom(pairs);
    return `${a} × ${b}`;
  };

  const division = () => {
    const b = randomInt(2, 4);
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
    const [a, b, c] = pickRandom(options);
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
    const [a, b, c] = pickRandom(options);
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
    const [a, b, c] = pickRandom(options);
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
    const [a, b, c] = pickRandom(options);
    return `（${a} + ${b}）÷ ${c}`;
  };

  const candidates = difficulty === "easy"
    ? [addition, subtraction]
    : difficulty === "normal"
      ? [addition, subtraction, multiplication]
      : [addition, subtraction, multiplication, division, productPlus, productMinus, productGroup, sumDivided];

  for (const builder of shuffle(candidates)) {
    const expression = builder();
    if (expression) return expression;
  }
  return String(value);
}

function buildTargetLabels(sequence) {
  if (state.mode !== "math") {
    return sequence.map(value => String(value));
  }
  return sequence.map(value => `${mathExpressionFor(value)} = ?`);
}

function createGrid() {
  grid.innerHTML = "";
  grid.style.gridTemplateColumns = `repeat(${state.size}, 1fr)`;
  shuffle(state.sequence).forEach(value => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = value;
    button.dataset.value = value;
    if (String(value).length > 6) {
      button.classList.add("long-text");
    }
    button.addEventListener("click", () => handleCellClick(button));
    grid.appendChild(button);
  });
}

function handleCellClick(button) {
  if (state.paused || !state.running) return;
  const expected = state.sequence[state.currentIndex];
  const value = button.dataset.value;
  if (`${value}` === `${expected}`) {
    state.currentIndex += 1;
    button.classList.add("correct", "completed");
    button.disabled = true;
    playSound("correct");
    if (state.currentIndex >= state.sequence.length) {
      finishGame();
    } else {
      updateTarget();
    }
  } else {
    state.errors += 1;
    errorCount.textContent = state.errors;
    const penalty = ERROR_PENALTY_SECONDS[state.difficulty] ?? 0;
    if (penalty > 0) {
      state.penaltyMs += penalty * 1000;
      updateTimerDisplay();
    }
    button.classList.add("wrong");
    playSound("wrong");
    setTimeout(() => button.classList.remove("wrong"), 300);
  }
}

function updateTarget() {
  const label = state.targetLabels[state.currentIndex];
  targetValue.textContent = label ?? state.sequence[state.currentIndex];
}

function formatTime(seconds) {
  const safe = Math.max(0, Math.floor(seconds));
  const min = String(Math.floor(safe / 60)).padStart(2, "0");
  const sec = String(safe % 60).padStart(2, "0");
  return `${min}:${sec}`;
}

function elapsedMilliseconds(now = Date.now()) {
  if (state.startTime === null) return 0;
  const paused = state.pausedTotalMs + (state.paused && state.pausedAt ? now - state.pausedAt : 0);
  return Math.max(0, now - state.startTime - paused + state.penaltyMs);
}

function updateTimerDisplay() {
  const elapsed = Math.floor(elapsedMilliseconds() / 1000);
  const limit = state.timerMode === "countdown" ? state.countdownSeconds : Infinity;
  state.elapsedSeconds = Math.min(elapsed, limit);
  const shown = state.timerMode === "countdown"
    ? state.countdownSeconds - state.elapsedSeconds
    : state.elapsedSeconds;
  timerDisplay.textContent = formatTime(shown);
  if (state.timerMode === "countdown" && state.running && !state.paused && elapsed >= state.countdownSeconds) {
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

function startGame() {
  ensureAudio();
  state.sequence = generateSequence();
  state.targetLabels = buildTargetLabels(state.sequence);
  state.currentIndex = 0;
  state.errors = 0;
  state.paused = false;
  state.pausedAt = null;
  errorCount.textContent = "0";
  updateTarget();
  createGrid();
  overlay.classList.add("is-hidden");
  startTimer();
  switchView("game");
}

function finishGame(timeout = false) {
  if (!state.running) return;
  const elapsed = Math.floor(elapsedMilliseconds() / 1000);
  stopTimer();
  state.paused = false;
  state.pausedAt = null;
  overlay.classList.add("is-hidden");

  const capped = state.timerMode === "countdown"
    ? Math.min(elapsed, state.countdownSeconds)
    : elapsed;
  const resultTimeValue = timeout ? state.countdownSeconds : capped;
  state.elapsedSeconds = capped;

  resultTitle.textContent = timeout ? "时间到！" : "完成！";
  resultTime.textContent = formatTime(resultTimeValue);
  resultErrors.textContent = state.errors;
  resultStars.textContent = timeout ? "☆☆☆" : calculateStars(resultTimeValue, state.errors);
  saveScore(resultTimeValue, state.errors, timeout);
  renderRecentScores();
  switchView("result");
}

function calculateStars(time, errors) {
  const cells = state.size * state.size;
  const difficultyMultiplier = state.difficulty === "easy" ? 1.2 : state.difficulty === "hard" ? 0.85 : 1;
  // 数学模式多一步心算，时间阈值相应放宽
  const modeMultiplier = state.mode === "math" ? 1.5 : 1;
  const multiplier = difficultyMultiplier * modeMultiplier;
  let score = 3;
  if (time > cells * 3 * multiplier) score -= 1;
  if (time > cells * 5 * multiplier) score -= 1;
  if (errors > 0) score -= 1;
  if (errors > 3) score -= 1;
  score = Math.max(1, score);
  return "★".repeat(score) + "☆".repeat(3 - score);
}

function ensureAudio() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;
  if (!audioCtx) {
    try {
      audioCtx = new AudioContextClass();
    } catch (error) {
      return null;
    }
  }
  // iOS 需要在用户手势中恢复音频上下文
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playSound(type) {
  if (!state.soundOn) return;
  const ctx = ensureAudio();
  if (!ctx) return;
  try {
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = type === "correct" ? 560 : 220;
    gain.gain.value = 0.15;
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start();
    oscillator.stop(ctx.currentTime + 0.15);
  } catch (error) {
    // 音频失败不应影响游戏
  }
}

function scoreKeyFor(mode) {
  return `${mode}_${state.size}_${state.timerMode}_${state.difficulty}`;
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
    date: new Date().toLocaleDateString()
  };
  const bucket = scores[key] || { best: null, recent: [] };
  bucket.recent.unshift(entry);
  bucket.recent = bucket.recent.slice(0, 10);
  if (!timeout && (!bucket.best || time < bucket.best.time || (time === bucket.best.time && errors < bucket.best.errors))) {
    bucket.best = entry;
  }
  scores[key] = bucket;
  writeStore(scoresKey, scores);
  renderBestStats();
}

function renderBestStats() {
  const scores = readStore(scoresKey, {});
  const modes = [
    ["number", "数字"],
    ["math", "数学"],
    ["english", "英文"],
    ["chinese", "汉字"]
  ];
  bestStats.innerHTML = "";
  modes.forEach(([mode, label]) => {
    const record = scores[scoreKeyFor(mode)]?.best;
    const card = document.createElement("div");
    card.className = "stats-card";
    const title = document.createElement("strong");
    title.textContent = `${label} · ${DIFFICULTY_LABEL[state.difficulty]}`;
    const detail = document.createElement("div");
    detail.textContent = record ? `${formatTime(record.time)} / 错误 ${record.errors}` : "暂无成绩";
    card.append(title, detail);
    bestStats.appendChild(card);
  });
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
    const suffix = item.timeout ? " · 超时" : "";
    div.textContent = `${item.date} - ${formatTime(item.time)} - 错误 ${item.errors}${suffix}`;
    recentScores.appendChild(div);
  });
}

function clearScores() {
  if (!window.confirm("确定要清除所有成绩记录吗？")) return;
  writeStore(scoresKey, {});
  renderBestStats();
}

function toggleCountdown() {
  countdownConfig.classList.toggle("is-hidden", state.timerMode !== "countdown");
}

function pauseGame() {
  if (!state.running || state.paused) return;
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
  stopTimer();
  state.paused = false;
  state.pausedAt = null;
  overlay.classList.add("is-hidden");
  switchView("home");
  renderBestStats();
}

function restartGame() {
  startGame();
}

function setActive(buttons, activeButton) {
  buttons.forEach(button => {
    const active = button === activeButton;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-selected", String(active));
  });
}

function setupControls() {
  const modeButtons = document.querySelectorAll(".segmented-btn[data-mode]");
  modeButtons.forEach(button => {
    button.addEventListener("click", () => {
      setActive(modeButtons, button);
      state.mode = button.dataset.mode;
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
      renderBestStats();
    });
  });

  countdownSeconds.addEventListener("change", (event) => {
    const value = Number(event.target.value);
    state.countdownSeconds = Math.min(300, Math.max(10, value || 60));
    event.target.value = state.countdownSeconds;
  });

  document.getElementById("startGame").addEventListener("click", () => startGame());
  document.getElementById("pauseGame").addEventListener("click", pauseGame);
  document.getElementById("resumeGame").addEventListener("click", resumeGame);
  document.getElementById("restartGame").addEventListener("click", restartGame);
  document.getElementById("backHome").addEventListener("click", leaveGame);
  document.getElementById("overlayBackHome").addEventListener("click", leaveGame);
  document.getElementById("playAgain").addEventListener("click", () => startGame());
  document.getElementById("backHomeFromResult").addEventListener("click", () => {
    switchView("home");
    renderBestStats();
  });

  parentAccess.addEventListener("touchstart", handleLongPressStart);
  parentAccess.addEventListener("mousedown", handleLongPressStart);
  parentAccess.addEventListener("touchend", handleLongPressEnd);
  parentAccess.addEventListener("touchcancel", handleLongPressEnd);
  parentAccess.addEventListener("touchmove", handleLongPressEnd, { passive: true });
  parentAccess.addEventListener("mouseup", handleLongPressEnd);
  parentAccess.addEventListener("mouseleave", handleLongPressEnd);
  parentAccess.addEventListener("contextmenu", (event) => event.preventDefault());

  document.getElementById("closeSettings").addEventListener("click", () => {
    state.customEnglish = parseCustomWords(document.getElementById("customEnglish").value, "english");
    state.customChinese = parseCustomWords(document.getElementById("customChinese").value, "chinese");
    saveSettings();
    renderBestStats();
    switchView("home");
  });

  document.getElementById("clearScores").addEventListener("click", clearScores);

  document.getElementById("soundToggle").addEventListener("change", (event) => {
    state.soundOn = event.target.checked;
    if (state.soundOn) ensureAudio();
  });
  document.getElementById("difficultySelect").addEventListener("change", (event) => {
    state.difficulty = event.target.value;
  });
  document.getElementById("caseSelect").addEventListener("change", (event) => {
    state.case = event.target.value;
  });
  document.getElementById("eyeCareToggle").addEventListener("change", (event) => {
    state.eyeCare = event.target.checked;
    document.body.classList.toggle("eye-care", state.eyeCare);
  });

  ["customEnglish", "customChinese"].forEach(id => {
    document.getElementById(id).addEventListener("input", updateCustomWordStatus);
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && state.running && !state.paused) {
      pauseGame();
    }
  });
}

function handleLongPressStart(event) {
  if (event.type === "mousedown" && event.button !== 0) return;
  clearTimeout(longPressTimer);
  longPressTimer = setTimeout(openSettings, 3000);
}

function handleLongPressEnd() {
  clearTimeout(longPressTimer);
  longPressTimer = null;
}

function openSettings() {
  longPressTimer = null;
  if (views.game.classList.contains("view-active")) {
    // 进入设置时结束当前这一局，避免计时器在后台继续运行
    stopTimer();
    state.paused = false;
    state.pausedAt = null;
    overlay.classList.add("is-hidden");
  }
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
renderBestStats();
toggleCountdown();
registerServiceWorker();
