/**
 * 轻量 Canvas 粒子 / 礼花与 Web Audio 音效引擎。
 * 只在产生特效时启动 requestAnimationFrame；粒子清空后自动停止。
 */
(function (root) {
  "use strict";

  const canvas = document.getElementById("fxCanvas");
  const ctx = canvas ? canvas.getContext("2d") : null;
  const reduceMotion = window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : { matches: false };

  const THEME_COLORS = {
    aurora: ["#67e8f9", "#ffffff", "#fde047", "#38bdf8", "#f472b6"],
    neon: ["#67e8f9", "#a855f7", "#f472b6", "#ffffff", "#38bdf8"],
    eyecare: ["#376146", "#243c31", "#dfd88a", "#b5573c"]
  };

  let dpr = 1;
  let viewWidth = 0;
  let viewHeight = 0;
  let rafId = null;
  let lastFrame = 0;
  let particles = [];
  let confetti = [];

  if (ctx) {
    resize();
    window.addEventListener("resize", resize, { passive: true });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) clear();
    });
  }

  function resize() {
    if (!canvas || !ctx) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewWidth = window.innerWidth;
    viewHeight = window.innerHeight;
    canvas.width = Math.round(viewWidth * dpr);
    canvas.height = Math.round(viewHeight * dpr);
    canvas.style.width = `${viewWidth}px`;
    canvas.style.height = `${viewHeight}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, viewWidth, viewHeight);
  }

  function colorsFor(theme) {
    return THEME_COLORS[theme] || THEME_COLORS.aurora;
  }

  function effectsAllowed(theme) {
    // 柔和护眼主题强制关闭强闪光和全屏粒子
    return Boolean(ctx) && theme !== "eyecare";
  }

  function startLoop() {
    if (rafId !== null) return;
    lastFrame = performance.now();
    rafId = requestAnimationFrame(tick);
  }

  function tick(now) {
    if (!ctx) return;
    const delta = Math.min(3, Math.max(0.2, (now - lastFrame) / 16.667));
    lastFrame = now;
    ctx.clearRect(0, 0, viewWidth, viewHeight);

    particles = particles.filter(particle => {
      particle.life += delta;
      if (particle.life >= particle.ttl) return false;
      if (particle.kind === "ring") {
        const progress = particle.life / particle.ttl;
        particle.radius = particle.startRadius + progress * particle.growth;
        drawRing(particle, 1 - progress);
        return true;
      }
      particle.x += particle.vx * delta;
      particle.y += particle.vy * delta;
      particle.vy += particle.gravity * delta;
      particle.vx *= particle.drag;
      particle.vy *= particle.drag;
      const alpha = 1 - particle.life / particle.ttl;
      drawSpark(particle, alpha);
      return true;
    });

    confetti = confetti.filter(piece => {
      piece.life += delta * 16.667;
      if (piece.life >= piece.ttl) return false;
      piece.x += piece.vx * delta;
      piece.y += piece.vy * delta;
      piece.vy += piece.gravity * delta;
      piece.rotation += piece.spin * delta;
      piece.flip += piece.flipSpeed * delta;
      const alpha = Math.min(1, (piece.ttl - piece.life) / 420);
      drawConfetti(piece, alpha);
      return true;
    });

    if (particles.length || confetti.length) {
      rafId = requestAnimationFrame(tick);
    } else {
      rafId = null;
      ctx.clearRect(0, 0, viewWidth, viewHeight);
    }
  }

  function drawSpark(particle, alpha) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawRing(particle, alpha) {
    const soft = alpha * alpha;
    ctx.save();
    ctx.globalAlpha = Math.max(0, soft * 0.55);
    ctx.strokeStyle = particle.color;
    ctx.lineWidth = Math.max(1, particle.lineWidth * (0.35 + soft * 0.65));
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawConfetti(piece, alpha) {
    const flipScale = Math.max(0.12, Math.abs(Math.cos(piece.flip)));
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.translate(piece.x, piece.y);
    ctx.rotate(piece.rotation);
    ctx.scale(flipScale, 1);
    ctx.fillStyle = piece.color;
    ctx.fillRect(-piece.width / 2, -piece.height / 2, piece.width, piece.height);
    ctx.restore();
  }

  function burstParticles(x, y, theme) {
    if (!effectsAllowed(theme) || reduceMotion.matches) return;
    const colors = colorsFor(theme);
    const count = 12;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.35;
      const speed = 2.6 + Math.random() * 3.4;
      particles.push({
        kind: "spark",
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        gravity: 0.08,
        drag: 0.97,
        size: 2 + Math.random() * 2.4,
        color: colors[i % colors.length],
        life: 0,
        ttl: 34 + Math.random() * 16
      });
    }
    particles.push({
      kind: "ring",
      x,
      y,
      radius: 10,
      startRadius: 10,
      growth: 54,
      lineWidth: 2.4,
      color: colors[0],
      life: 0,
      ttl: 22
    });
    particles.push({
      kind: "ring",
      x,
      y,
      radius: 6,
      startRadius: 6,
      growth: 38,
      lineWidth: 1.5,
      color: "#ffffff",
      life: 0,
      ttl: 17
    });
    startLoop();
  }

  function launchConfetti(theme) {
    if (!effectsAllowed(theme) || reduceMotion.matches) return;
    const colors = colorsFor(theme);
    const count = 96;
    for (let i = 0; i < count; i++) {
      confetti.push({
        x: Math.random() * viewWidth,
        y: -20 - Math.random() * viewHeight * 0.35,
        vx: (Math.random() - 0.5) * 2.2,
        vy: 2.2 + Math.random() * 3.2,
        gravity: 0.045,
        width: 4 + Math.random() * 3,
        height: 12 + Math.random() * 8,
        rotation: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.32,
        flip: Math.random() * Math.PI * 2,
        flipSpeed: 0.08 + Math.random() * 0.1,
        color: colors[i % colors.length],
        life: 0,
        ttl: 2050 + Math.random() * 350
      });
    }
    startLoop();
  }

  function clear() {
    particles = [];
    confetti = [];
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (ctx) ctx.clearRect(0, 0, viewWidth, viewHeight);
  }

  /* ---------------- Audio ---------------- */

  let audioCtx = null;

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
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function tone(freq, offset, duration, type, volume) {
    const audio = ensureAudio();
    if (!audio) return;
    try {
      const start = audio.currentTime + offset;
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = type || "triangle";
      oscillator.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.03);
    } catch (error) {
      // 音频失败不应影响游戏
    }
  }

  function noteFrequency(index, total) {
    const core = root.SchulteCore;
    if (core && typeof core.noteFrequencyForProgress === "function") {
      return core.noteFrequencyForProgress(index, total);
    }
    return 560;
  }

  function marimbaTone(freq, offset, duration, volume) {
    // 温润马林巴木琴音色：主正弦波 + 极短 4 倍木质泛音敲击瞬态
    tone(freq, offset, duration, "sine", volume);
    tone(freq * 4, offset, Math.min(0.055, duration * 0.28), "triangle", volume * 0.22);
  }

  function playNote(index, total, soundOn, flowBoost = false) {
    if (!soundOn) return;
    const frequency = noteFrequency(index, total);
    marimbaTone(frequency, 0, 0.2, 0.14);
    if (flowBoost) {
      // 速度连击心流态：叠加柔和五度泛音，增强节奏爽感
      tone(frequency * 1.5, 0.012, 0.14, "triangle", 0.055);
    }
  }

  function playWaveUp(soundOn) {
    if (!soundOn) return;
    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((freq, idx) => {
      marimbaTone(freq, idx * 0.065, 0.24, 0.11);
    });
  }

  function playError(soundOn) {
    if (!soundOn) return;
    tone(185, 0, 0.09, "triangle", 0.065);
    tone(145, 0.075, 0.14, "triangle", 0.055);
  }

  function playChord(soundOn) {
    if (!soundOn) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((frequency, index) => {
      marimbaTone(frequency, index * 0.105, 0.46, 0.11);
    });
  }

  function playLevelUp(soundOn) {
    if (!soundOn) return;
    [523.25, 659.25, 783.99, 987.77, 1046.5].forEach((frequency, index) => {
      marimbaTone(frequency, index * 0.085, 0.42, 0.12);
    });
  }

  function playTimeout(soundOn) {
    if (!soundOn) return;
    tone(392, 0, 0.2, "sine", 0.1);
    tone(261.63, 0.16, 0.24, "sine", 0.09);
    tone(196, 0.34, 0.34, "sine", 0.08);
  }

  /* ---------------- Speech (Web Speech API) ---------------- */

  function speechSupported() {
    return typeof window !== "undefined"
      && "speechSynthesis" in window
      && typeof window.SpeechSynthesisUtterance === "function";
  }

  /* ---------------- 预生成发音音频（audio/ 目录 mp3） ---------------- */

  let currentClip = null;
  const preloaders = new Set();
  const PRELOAD_LIMIT = 48;

  function stopClip() {
    if (!currentClip) return;
    try {
      currentClip.pause();
      currentClip.currentTime = 0;
    } catch (error) {
      // 音频元素异常不应影响游戏
    }
    currentClip = null;
  }

  // 播放预生成音频；加载或播放失败时回调 onFail，由调用方回退系统 TTS
  function playClip(url, enabled = true, onFail = null) {
    if (!enabled || !url) {
      if (onFail) onFail();
      return;
    }
    if (typeof window === "undefined" || typeof window.Audio !== "function") {
      if (onFail) onFail();
      return;
    }
    stopClip();
    let audio;
    try {
      audio = new window.Audio(url);
    } catch (error) {
      currentClip = null;
      if (onFail) onFail();
      return;
    }
    currentClip = audio;
    audio.addEventListener("error", () => {
      if (currentClip === audio) currentClip = null;
      if (onFail) onFail();
    }, { once: true });
    audio.addEventListener("ended", () => {
      if (currentClip === audio) currentClip = null;
    }, { once: true });
    try {
      const playing = audio.play();
      if (playing && typeof playing.catch === "function") {
        playing.catch(() => {
          // 自动播放被拒或解码失败时回退系统 TTS
          if (currentClip === audio) currentClip = null;
          if (onFail) onFail();
        });
      }
    } catch (error) {
      if (currentClip === audio) currentClip = null;
      if (onFail) onFail();
    }
  }

  // 开局预热：后台拉取音频文件，成功响应会被 Service Worker 按需缓存
  function preloadClip(url) {
    if (!url || preloaders.size >= PRELOAD_LIMIT) return;
    if (typeof window === "undefined" || typeof window.Audio !== "function") return;
    try {
      const audio = new window.Audio();
      audio.preload = "auto";
      let done = false;
      const release = () => {
        if (done) return;
        done = true;
        preloaders.delete(url);
      };
      preloaders.add(url);
      audio.addEventListener("canplaythrough", release, { once: true });
      audio.addEventListener("error", release, { once: true });
      audio.src = url;
    } catch (error) {
      preloaders.delete(url);
    }
  }

  function stopSpeech() {
    stopClip();
    if (!speechSupported()) return;
    try {
      window.speechSynthesis.cancel();
    } catch (error) {
      // 语音接口异常不应影响游戏
    }
  }

  function speak(text, lang = "en-US", enabled = true, options = {}) {
    if (!enabled || !text || !speechSupported()) return;
    const clean = String(text).trim();
    if (!clean) return;
    const interrupt = options?.interrupt !== false;
    try {
      if (interrupt) window.speechSynthesis.cancel();
      const utterance = new window.SpeechSynthesisUtterance(clean);
      utterance.lang = lang;
      utterance.rate = lang.startsWith("en") ? 0.92 : 0.95;
      window.speechSynthesis.speak(utterance);
    } catch (error) {
      // 语音失败静默降级
    }
  }

  root.SchulteFx = {
    burstParticles,
    launchConfetti,
    clear,
    unlockAudio: ensureAudio,
    playNote,
    playWaveUp,
    playError,
    playChord,
    playLevelUp,
    playTimeout,
    speechSupported,
    speak,
    playClip,
    preloadClip,
    stopSpeech
  };
})(window);
