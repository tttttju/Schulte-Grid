/**
 * iPad 同屏面对面双人 PK 模块（镜像竞速 / 亲子让子 / 同步抢点）。
 * 使用 pointerdown 消除触屏延迟并支持双人同时点击。
 */
(function (root) {
  "use strict";

  const duelState = {
    active: false,
    mode: "mirror", // "mirror" | "tug"
    preset: "fair4", // "fair4" | "fair5" | "parentKid" | "tug4"
    nameA: "玩家 A",
    nameB: "玩家 B",
    sizeA: 4,
    sizeB: 4,
    cellModeA: "fade",
    cellModeB: "fade",
    boardA: null,
    boardB: null,
    indexA: 0,
    indexB: 0,
    scoreA: 0,
    scoreB: 0,
    errorsA: 0,
    errorsB: 0,
    sharedIndex: 0,
    startTime: null,
    timerId: null,
    lastSummary: null
  };

  const DUEL_PRESETS = {
    fair4: {
      label: "公平 4×4 镜像",
      mode: "mirror",
      nameA: "下方玩家",
      nameB: "上方玩家",
      sizeA: 4,
      sizeB: 4,
      cellModeA: "fade",
      cellModeB: "fade"
    },
    fair5: {
      label: "硬核 5×5 常亮",
      mode: "mirror",
      nameA: "下方玩家",
      nameB: "上方玩家",
      sizeA: 5,
      sizeB: 5,
      cellModeA: "classic",
      cellModeB: "classic"
    },
    parentKid: {
      label: "亲子让子（大人 5×5 常亮 vs 宝宝 4×4）",
      mode: "mirror",
      nameA: "宝宝",
      nameB: "大人",
      sizeA: 4,
      sizeB: 5,
      cellModeA: "fade",
      cellModeB: "classic"
    },
    tug4: {
      label: "同盘抢点 4×4（先点先得）",
      mode: "tug",
      nameA: "下方玩家",
      nameB: "上方玩家",
      sizeA: 4,
      sizeB: 4,
      cellModeA: "fade",
      cellModeB: "fade"
    }
  };

  function core() {
    return root.SchulteCore;
  }

  function fx() {
    return root.SchulteFx;
  }

  function getContext() {
    return root.__schulteDuelHost || {
      getTheme: () => "aurora",
      getSoundOn: () => true,
      getFxOn: () => true,
      onExit: () => {}
    };
  }

  function el(id) {
    return document.getElementById(id);
  }

  function applyPreset(presetKey) {
    const preset = DUEL_PRESETS[presetKey] || DUEL_PRESETS.fair4;
    duelState.preset = presetKey in DUEL_PRESETS ? presetKey : "fair4";
    duelState.mode = preset.mode;
    duelState.nameA = preset.nameA;
    duelState.nameB = preset.nameB;
    duelState.sizeA = preset.sizeA;
    duelState.sizeB = preset.sizeB;
    duelState.cellModeA = preset.cellModeA;
    duelState.cellModeB = preset.cellModeB;
  }

  function stopDuelTimer() {
    if (duelState.timerId) {
      clearInterval(duelState.timerId);
      duelState.timerId = null;
    }
  }

  function updateDuelTimer() {
    if (!duelState.active || !duelState.startTime) return;
    const sec = (Date.now() - duelState.startTime) / 1000;
    const text = core().formatTimePrecise(sec);
    const tA = el("duelTimerA");
    const tB = el("duelTimerB");
    if (tA) tA.textContent = text;
    if (tB) tB.textContent = text;
  }

  function updateDuelHud() {
    const targetA = el("duelTargetA");
    const targetB = el("duelTargetB");
    const scoreAEl = el("duelScoreA");
    const scoreBEl = el("duelScoreB");
    const nameAEl = el("duelNameA");
    const nameBEl = el("duelNameB");

    if (nameAEl) nameAEl.textContent = duelState.nameA;
    if (nameBEl) nameBEl.textContent = duelState.nameB;

    if (duelState.mode === "tug") {
      const target = duelState.boardA.sequence[duelState.sharedIndex] ?? "完";
      if (targetA) targetA.textContent = String(target);
      if (targetB) targetB.textContent = String(target);
      if (scoreAEl) scoreAEl.textContent = `抢得 ${duelState.scoreA}`;
      if (scoreBEl) scoreBEl.textContent = `抢得 ${duelState.scoreB}`;
    } else {
      const nextA = duelState.boardA.sequence[duelState.indexA] ?? "完";
      const nextB = duelState.boardB.sequence[duelState.indexB] ?? "完";
      if (targetA) targetA.textContent = String(nextA);
      if (targetB) targetB.textContent = String(nextB);
      if (scoreAEl) scoreAEl.textContent = `${duelState.indexA}/${duelState.boardA.sequence.length}`;
      if (scoreBEl) scoreBEl.textContent = `${duelState.indexB}/${duelState.boardB.sequence.length}`;
    }
  }

  function renderDuelGrid(side) {
    const gridEl = el(side === "A" ? "duelGridA" : "duelGridB");
    const board = side === "A" ? duelState.boardA : duelState.boardB;
    if (!gridEl || !board) return;
    gridEl.innerHTML = "";
    gridEl.classList.toggle("grid-5", board.size === 5);
    gridEl.style.gridTemplateColumns = `repeat(${board.size}, 1fr)`;

    board.cells.forEach(value => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = String(value);
      btn.dataset.value = String(value);
      btn.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        handleDuelTap(side, btn);
      });
      gridEl.appendChild(btn);
    });
  }

  function handleDuelTap(side, button) {
    if (!duelState.active) return;
    const host = getContext();
    const soundOn = host.getSoundOn();
    const value = Number(button.dataset.value);

    if (duelState.mode === "tug") {
      const expected = duelState.boardA.sequence[duelState.sharedIndex];
      if (value === expected) {
        if (side === "A") duelState.scoreA += 1;
        else duelState.scoreB += 1;
        duelState.sharedIndex += 1;

        const claimClass = side === "A" ? "duel-claimed-a" : "duel-claimed-b";
        [el("duelGridA"), el("duelGridB")].forEach(gridNode => {
          const match = [...(gridNode?.children || [])].find(b => Number(b.dataset.value) === value);
          if (match) {
            match.classList.add("completed", claimClass);
            match.disabled = true;
          }
        });

        fx()?.playNote(duelState.sharedIndex - 1, duelState.boardA.sequence.length, soundOn, false);
        updateDuelHud();

        if (duelState.sharedIndex >= duelState.boardA.sequence.length) {
          finishDuel();
        }
      } else {
        if (side === "A") duelState.errorsA += 1;
        else duelState.errorsB += 1;
        button.classList.add("wrong");
        fx()?.playError(soundOn);
        setTimeout(() => button.classList.remove("wrong"), 260);
      }
      return;
    }

    // 镜像竞速模式
    const isA = side === "A";
    const board = isA ? duelState.boardA : duelState.boardB;
    const cellMode = isA ? duelState.cellModeA : duelState.cellModeB;
    const expected = board.sequence[isA ? duelState.indexA : duelState.indexB];

    if (value === expected) {
      if (isA) duelState.indexA += 1;
      else duelState.indexB += 1;
      const doneCount = isA ? duelState.indexA : duelState.indexB;

      button.classList.add("correct");
      if (cellMode === "classic") {
        setTimeout(() => button.classList.remove("correct"), 200);
      } else {
        button.disabled = true;
        setTimeout(() => button.classList.add("completed"), 160);
      }
      if (host.getFxOn()) {
        const rect = button.getBoundingClientRect();
        fx()?.burstParticles(rect.left + rect.width / 2, rect.top + rect.height / 2, host.getTheme());
      }
      fx()?.playNote(doneCount - 1, board.sequence.length, soundOn, false);
      updateDuelHud();

      if (doneCount >= board.sequence.length) {
        finishDuel(side);
      }
    } else {
      if (isA) duelState.errorsA += 1;
      else duelState.errorsB += 1;
      button.classList.add("wrong");
      fx()?.playError(soundOn);
      setTimeout(() => button.classList.remove("wrong"), 260);
    }
  }

  function finishDuel(mirrorWinner = null) {
    if (!duelState.active) return;
    duelState.active = false;
    stopDuelTimer();
    const host = getContext();
    const elapsedSec = Math.round((Date.now() - duelState.startTime) / 100) / 10;
    const timeText = core().formatTimePrecise(elapsedSec);

    let winnerIndex = -1;
    let headline = "平局！势均力敌";
    let subtitle = `${DUEL_PRESETS[duelState.preset]?.label || "双人对决"} · 用时 ${timeText}`;

    if (duelState.mode === "tug") {
      if (duelState.scoreA > duelState.scoreB) {
        winnerIndex = 0;
        headline = `${duelState.nameA} 胜出！`;
      } else if (duelState.scoreB > duelState.scoreA) {
        winnerIndex = 1;
        headline = `${duelState.nameB} 胜出！`;
      }
      subtitle = `抢点比分 ${duelState.scoreA} : ${duelState.scoreB} · 总用时 ${timeText}`;
    } else {
      winnerIndex = mirrorWinner === "A" ? 0 : 1;
      const winName = winnerIndex === 0 ? duelState.nameA : duelState.nameB;
      const loseName = winnerIndex === 0 ? duelState.nameB : duelState.nameA;
      const loseLeft = winnerIndex === 0
        ? duelState.boardB.sequence.length - duelState.indexB
        : duelState.boardA.sequence.length - duelState.indexA;
      headline = duelState.preset === "parentKid" && winnerIndex === 0
        ? `${winName} 反杀成功！`
        : `${winName} 率先清盘！`;
      subtitle = `${winName} 用时 ${timeText} · ${loseName} 还剩 ${loseLeft} 格`;
    }

    const playerASummary = {
      name: duelState.nameA,
      scoreText: duelState.mode === "tug"
        ? `${duelState.scoreA} 格`
        : `${duelState.indexA}/${duelState.boardA.sequence.length}`,
      detailText: `${duelState.sizeA}×${duelState.sizeA}${duelState.cellModeA === "classic" ? " 常亮" : ""} · 错 ${duelState.errorsA}`
    };
    const playerBSummary = {
      name: duelState.nameB,
      scoreText: duelState.mode === "tug"
        ? `${duelState.scoreB} 格`
        : `${duelState.indexB}/${duelState.boardB.sequence.length}`,
      detailText: `${duelState.sizeB}×${duelState.sizeB}${duelState.cellModeB === "classic" ? " 常亮" : ""} · 错 ${duelState.errorsB}`
    };

    duelState.lastSummary = {
      theme: host.getTheme(),
      kicker: `舒尔特方格 · ${DUEL_PRESETS[duelState.preset]?.label || "双人 PK"}`,
      stamp: winnerIndex === -1 ? "平局" : `${winnerIndex === 0 ? duelState.nameA : duelState.nameB} 胜`,
      headline: timeText,
      subtitle: `${headline}（${subtitle}）`,
      duelSummary: {
        modeLabel: DUEL_PRESETS[duelState.preset]?.label || "同屏面对面双人对决",
        winnerIndex,
        playerA: playerASummary,
        playerB: playerBSummary
      },
      metrics: [
        { label: duelState.nameA, value: playerASummary.scoreText },
        { label: duelState.nameB, value: playerBSummary.scoreText },
        { label: "对决耗时", value: timeText }
      ],
      footerLeft: "舒尔特方格 · iPad 面对面双人 PK",
      footerRight: "不服再来一局！"
    };

    const resultOverlay = el("duelResultOverlay");
    if (el("duelResultTitle")) el("duelResultTitle").textContent = headline;
    if (el("duelResultSub")) el("duelResultSub").textContent = subtitle;
    if (resultOverlay) resultOverlay.classList.remove("is-hidden");

    fx()?.playChord(host.getSoundOn());
    if (host.getFxOn()) fx()?.launchConfetti(host.getTheme());
  }

  function startDuel(presetKey = duelState.preset) {
    applyPreset(presetKey);
    stopDuelTimer();
    const generated = core().generateDuelBoards({
      sizeA: duelState.sizeA,
      sizeB: duelState.sizeB,
      seed: Date.now(),
      mode: duelState.mode
    });
    duelState.boardA = generated.boardA;
    duelState.boardB = generated.boardB;
    duelState.indexA = 0;
    duelState.indexB = 0;
    duelState.scoreA = 0;
    duelState.scoreB = 0;
    duelState.errorsA = 0;
    duelState.errorsB = 0;
    duelState.sharedIndex = 0;
    duelState.startTime = Date.now();
    duelState.active = true;
    duelState.lastSummary = null;

    const resultOverlay = el("duelResultOverlay");
    if (resultOverlay) resultOverlay.classList.add("is-hidden");

    renderDuelGrid("A");
    renderDuelGrid("B");
    updateDuelHud();
    updateDuelTimer();
    duelState.timerId = setInterval(updateDuelTimer, 100);
  }

  function exitDuel() {
    duelState.active = false;
    stopDuelTimer();
    const resultOverlay = el("duelResultOverlay");
    if (resultOverlay) resultOverlay.classList.add("is-hidden");
    getContext().onExit();
  }

  function setupDuelControls() {
    const rematchBtn = el("duelRematchBtn");
    const posterBtn = el("duelPosterBtn");
    const exitBtns = [el("duelExitBtn"), el("duelResultExitBtn")];

    if (rematchBtn) {
      rematchBtn.addEventListener("click", () => startDuel(duelState.preset));
    }
    if (posterBtn) {
      posterBtn.addEventListener("click", async () => {
        if (!duelState.lastSummary || !root.SchultePoster) return;
        const status = await root.SchultePoster.saveOrSharePoster(duelState.lastSummary, "schulte-duel.png");
        if (status === "downloaded") {
          posterBtn.textContent = "海报已保存";
          setTimeout(() => { posterBtn.textContent = "生成对决海报"; }, 1800);
        }
      });
    }
    exitBtns.forEach(btn => {
      if (btn) btn.addEventListener("click", exitDuel);
    });
  }

  root.SchulteDuel = {
    DUEL_PRESETS,
    startDuel,
    exitDuel,
    setupDuelControls,
    isActive: () => duelState.active
  };
})(window);
