const {
  ERROR_PENALTY_SECONDS,
  DIFFICULTY_LABEL,
  clampCountdownSeconds,
  mergeWordPool,
  parseCustomWords,
  shuffle,
  generateSequence: buildSequence,
  buildTargetLabels: buildLabels,
  formatTime,
  elapsedMilliseconds: calcElapsedMilliseconds,
  calculateStars: calcStars,
  scoreKeyFor: buildScoreKey
} = window.SchulteCore;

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

function getEnglishPool() {
  return mergeWordPool(window.SCHULTE_WORDS?.english, state.customEnglish);
}

function getChinesePool() {
  return mergeWordPool(window.SCHULTE_WORDS?.chinese, state.customChinese);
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
  state.countdownSeconds = clampCountdownSeconds(saved.countdownSeconds ?? 60);
  state.customEnglish = Array.isArray(saved.customEnglish) ? saved.customEnglish : [];
  state.customChinese = Array.isArray(saved.customChinese) ? saved.customChinese : [];
  applySettingsToUI();
}

function applySettingsToUI() {
  document.getElementById("soundToggle").checked = state.soundOn;
  document.getElementById("difficultySelect").value = state.difficulty;
  document.getElementById("caseSelect").value = state.case;
  document.getElementById("eyeCareToggle").checked = state.eyeCare;
  countdownSeconds.value = state.countdownSeconds;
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
    countdownSeconds: state.countdownSeconds,
    customEnglish: state.customEnglish,
    customChinese: state.customChinese
  });
}

function switchView(view) {
  Object.values(views).forEach(section => section.classList.remove("view-active"));
  views[view].classList.add("view-active");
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
  return buildLabels(sequence, state.mode, state.difficulty);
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
    if (!state.running) return;
    button.classList.add("wrong");
    playSound("wrong");
    setTimeout(() => button.classList.remove("wrong"), 300);
  }
}

function updateTarget() {
  const label = state.targetLabels[state.currentIndex];
  targetValue.textContent = label ?? state.sequence[state.currentIndex];
}

function elapsedMilliseconds(now = Date.now()) {
  return calcElapsedMilliseconds(state, now);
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
  return calcStars({
    time,
    errors,
    size: state.size,
    difficulty: state.difficulty,
    mode: state.mode
  });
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
  return buildScoreKey({
    mode,
    size: state.size,
    timerMode: state.timerMode,
    difficulty: state.difficulty,
    countdownSeconds: state.countdownSeconds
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
  const timerSuffix = state.timerMode === "countdown" ? ` · ${state.countdownSeconds}秒` : "";
  bestStats.innerHTML = "";
  modes.forEach(([mode, label]) => {
    const record = scores[scoreKeyFor(mode)]?.best;
    const card = document.createElement("div");
    card.className = "stats-card";
    const title = document.createElement("strong");
    title.textContent = `${label} · ${DIFFICULTY_LABEL[state.difficulty]}${timerSuffix}`;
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

function syncCustomWordsAndSave() {
  state.customEnglish = parseCustomWords(document.getElementById("customEnglish").value, "english");
  state.customChinese = parseCustomWords(document.getElementById("customChinese").value, "chinese");
  updateCustomWordStatus();
  saveSettings();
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
    state.countdownSeconds = clampCountdownSeconds(event.target.value);
    event.target.value = state.countdownSeconds;
    saveSettings();
    renderBestStats();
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

  document.getElementById("soundToggle").addEventListener("change", (event) => {
    state.soundOn = event.target.checked;
    if (state.soundOn) ensureAudio();
    saveSettings();
  });
  document.getElementById("difficultySelect").addEventListener("change", (event) => {
    state.difficulty = event.target.value;
    saveSettings();
    renderBestStats();
  });
  document.getElementById("caseSelect").addEventListener("change", (event) => {
    state.case = event.target.value;
    saveSettings();
  });
  document.getElementById("eyeCareToggle").addEventListener("change", (event) => {
    state.eyeCare = event.target.checked;
    document.body.classList.toggle("eye-care", state.eyeCare);
    saveSettings();
  });

  ["customEnglish", "customChinese"].forEach(id => {
    document.getElementById(id).addEventListener("input", syncCustomWordsAndSave);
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
