const { test, expect } = require("@playwright/test");

function evalMathExpr(text) {
  const expr = text
    .replace(/\s*=\s*\?$/, "")
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/（/g, "(")
    .replace(/）/g, ")");
  return Function(`"use strict"; return (${expr});`)();
}

async function openParentSettings(page) {
  const btn = page.locator("#parentAccess");
  await btn.dispatchEvent("mousedown", { button: 0 });
  await page.waitForTimeout(3150);
  await btn.dispatchEvent("mouseup");
  await expect(page.locator("#settingsView")).toHaveClass(/view-active/);
}

test.describe("Schulte Grid E2E", () => {
  test("home screen renders all modes cleanly with zero runtime errors", async ({ page }) => {
    const errors = [];
    page.on("pageerror", err => errors.push(err.message));

    await page.goto("/");
    await expect(page.locator("#homeView")).toHaveClass(/view-active/);
    await expect(page.locator(".segmented-btn[data-mode]")).toHaveCount(4);
    await expect(page.locator(".mode-chip[data-mode]")).toHaveCount(4);
    await expect(page.locator(".segmented-btn[data-size]")).toHaveCount(3);
    await expect(page.locator("#dailyCard")).toBeVisible();
    await expect(page.locator("#duelPanel")).toBeVisible();
    await expect(page.locator("#homeRuleSummary")).toContainText("当前规则");
    expect(errors).toEqual([]);
  });

  test("number 4x4 round settles with best score, minute timestamp, and growth XP", async ({ page }) => {
    await page.goto("/");
    await page.click("#startGame");
    await expect(page.locator("#gameView")).toHaveClass(/view-active/);
    await expect(page.locator("#grid button")).toHaveCount(16);

    for (let n = 1; n <= 16; n++) {
      await page.locator(`#grid button[data-value="${n}"]`).click();
    }

    await expect(page.locator("#resultView")).toHaveClass(/view-active/);
    await expect(page.locator("#resultTitle")).toHaveText("完成！");
    await expect(page.locator("#resultErrors")).toHaveText("0");
    await expect(page.locator("#resultMaxCombo")).toHaveText("16");
    await expect(page.locator("#newRecordBadge")).not.toHaveClass(/is-hidden/);
    await expect(page.locator("#recentScores")).toContainText(/\d{4}\/\d{1,2}\/\d{1,2} \d{2}:\d{2}/);

    await page.click("#backHomeFromResult");
    await expect(page.locator("#bestStats")).toContainText("数字 · 标准");
  });

  test("countup pause freezes elapsed time and pause overlay restart resets state", async ({ page }) => {
    await page.clock.install({ time: new Date("2026-12-29T10:00:00") });
    await page.goto("/");
    await page.click("#startGame");

    await page.clock.fastForward(4000);
    await expect(page.locator("#timerDisplay")).toHaveText("00:04");

    // Wrong click in normal difficulty adds +2s penalty and flashes badge
    await page.locator('#grid button[data-value="2"]').click();
    await expect(page.locator("#errorCount")).toHaveText("1");
    await expect(page.locator("#timerDisplay")).toHaveText("00:06");
    await expect(page.locator("#penaltyFlash")).toHaveText("+2s");

    // Pause freezes timer across 10s
    await page.click("#pauseGame");
    await expect(page.locator("#overlay")).not.toHaveClass(/is-hidden/);
    await page.clock.fastForward(10000);
    await expect(page.locator("#timerDisplay")).toHaveText("00:06");

    // Resume continues from 00:06 without adding pause duration
    await page.click("#resumeGame");
    await page.clock.fastForward(2000);
    await expect(page.locator("#timerDisplay")).toHaveText("00:08");

    // Pause overlay direct restart resets errors and timer to 0
    await page.click("#pauseGame");
    await page.click("#overlayRestart");
    await expect(page.locator("#overlay")).toHaveClass(/is-hidden/);
    await expect(page.locator("#errorCount")).toHaveText("0");
    await expect(page.locator("#timerDisplay")).toHaveText("00:00");
  });

  test("countdown timeout settles with zero stars and marks timeout in recent scores", async ({ page }) => {
    await page.clock.install({ time: new Date("2026-12-29T10:00:00") });
    await page.goto("/");
    await page.click('.segmented-btn[data-timer="countdown"]');
    await page.fill("#countdownSeconds", "15");
    await page.locator("#countdownSeconds").dispatchEvent("change");
    await page.click("#startGame");

    await expect(page.locator("#timerDisplay")).toHaveText("00:15");
    await page.clock.fastForward(15500);

    await expect(page.locator("#resultView")).toHaveClass(/view-active/);
    await expect(page.locator("#resultTitle")).toHaveText("时间到！");
    await expect(page.locator("#resultStars .star.is-filled")).toHaveCount(0);
    await expect(page.locator("#recentScores")).toContainText("超时");
  });

  test("math mode intro example and computed expressions settle cleanly", async ({ page }) => {
    await page.goto("/");
    await page.click('.segmented-btn[data-mode="math"]');
    await page.click("#startGame");

    // First-time intro example: 2 + 3 = ?
    await expect(page.locator("#targetValue")).toHaveText("2 + 3 = ?");
    await page.locator('#grid button[data-value="5"]').click();

    // Now in 3x3 intro round (9 questions)
    await expect(page.locator("#grid button")).toHaveCount(9);
    for (let step = 0; step < 9; step++) {
      const expr = await page.locator("#targetValue").textContent();
      const answer = evalMathExpr(expr);
      await page.locator(`#grid button[data-value="${answer}"]`).click();
    }
    await expect(page.locator("#resultView")).toHaveClass(/view-active/);
    await expect(page.locator("#resultTitle")).toHaveText("入门练习完成！");
  });

  test("chinese 5x5 generates 25 unique cells and english match works", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => {
      localStorage.setItem("schulte_settings", JSON.stringify({
        chineseIntroCompleted: ["match", "hanzi2pinyin", "pinyin2hanzi"]
      }));
    });
    await page.reload();

    await page.click('.segmented-btn[data-mode="chinese"]');
    await page.click('.segmented-btn[data-size="5"]');
    await page.click("#startGame");
    const zhCells = await page.locator("#grid button").allTextContents();
    expect(zhCells.length).toBe(25);
    expect(new Set(zhCells).size).toBe(25);
    await page.click("#backHome");

    await page.click('.segmented-btn[data-mode="english"]');
    await page.click('.segmented-btn[data-size="4"]');
    await page.click("#startGame");
    const enCells = await page.locator("#grid button").allTextContents();
    expect(enCells.length).toBe(16);
    expect(new Set(enCells).size).toBe(16);
  });

  test("countdown clamping, legacy score compatibility, and custom words persist across reload", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => {
      localStorage.setItem("schulte_scores", JSON.stringify({
        number_4_countup_normal: {
          best: { time: 20, errors: 0, timeout: false, difficulty: "normal", date: "2025/10/01" },
          recent: [{ time: 20, errors: 0, timeout: false, difficulty: "normal", date: "2025/10/01" }]
        }
      }));
    });
    await page.reload();

    // Countdown clamping and persistence
    await page.click('.segmented-btn[data-timer="countdown"]');
    await page.fill("#countdownSeconds", "5");
    await page.locator("#countdownSeconds").dispatchEvent("change");
    await expect(page.locator("#countdownSeconds")).toHaveValue("10");

    await page.fill("#countdownSeconds", "999");
    await page.locator("#countdownSeconds").dispatchEvent("change");
    await expect(page.locator("#countdownSeconds")).toHaveValue("300");

    // Open parent settings via 3s long press and save custom words
    await openParentSettings(page);
    await page.fill("#customEnglish", "rocket=火箭|🚀\nplanet=行星");
    await page.fill("#customChinese", "狮=shi1\n虎=hu3");
    await page.click("#closeSettings");

    await page.reload();
    await expect(page.locator("#countdownSeconds")).toHaveValue("300");
    await openParentSettings(page);
    await expect(page.locator("#customEnglish")).toHaveValue(/rocket=火箭\|🚀/);
    await expect(page.locator("#customChinese")).toHaveValue(/狮=shi1/);
    await page.click("#closeSettings");

    // Verify legacy date renders cleanly without Invalid Date
    await page.click('.segmented-btn[data-timer="countup"]');
    await page.click("#startGame");
    for (let n = 1; n <= 16; n++) {
      await page.locator(`#grid button[data-value="${n}"]`).click();
    }
    await expect(page.locator("#recentScores")).toContainText("2025/10/01");
    await expect(page.locator("#recentScores")).not.toContainText("Invalid Date");
  });

  test("daily global challenge, scanpath poster, and URL async challenge with ghost HUD", async ({ page }) => {
    await page.goto("/");
    await page.click("#startDailyBtn");
    await expect(page.locator("#gameMeta")).toContainText("日报 #");
    const firstBoard = await page.locator("#grid button").allTextContents();
    expect(firstBoard.length).toBe(25);

    // Reloading and starting daily again yields identical board
    await page.click("#backHome");
    await page.click("#startDailyBtn");
    const secondBoard = await page.locator("#grid button").allTextContents();
    expect(secondBoard).toEqual(firstBoard);

    for (let n = 1; n <= 25; n++) {
      await page.locator(`#grid button[data-value="${n}"]`).click();
    }
    await expect(page.locator("#resultView")).toHaveClass(/view-active/);
    await expect(page.locator("#resultRankBadge")).not.toHaveClass(/is-hidden/);
    await expect(page.locator("#resultScanpathCard")).not.toHaveClass(/is-hidden/);

    const challengeHash = await page.evaluate(() => {
      const poster = window.SchultePoster.buildPosterCanvas(state.lastPosterData);
      if (poster.width !== 900 || poster.height !== 1260) throw new Error("bad poster dimensions");
      return window.SchulteCore.encodeChallengeHash({
        mode: "number",
        size: 5,
        cellMode: "classic",
        difficulty: "normal",
        seed: state.round.seed,
        time: 22.5,
        errors: 0,
        stepMs: state.stepMs
      });
    });

    // Open challenge link in clean page state
    await page.click("#backHomeFromResult");
    await page.evaluate(hash => {
      window.location.hash = hash;
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    }, challengeHash);
    await expect(page.locator("#incomingChallengeBanner")).not.toHaveClass(/is-hidden/);
    await page.click("#acceptChallengeBtn");
    const challengedBoard = await page.locator("#grid button").allTextContents();
    expect(challengedBoard).toEqual(firstBoard);
    await page.waitForTimeout(200);
    await expect(page.locator("#ghostMarker")).not.toHaveClass(/is-hidden/);
  });

  test("dual-color, Stroop, memory flip, endless arcade, sudden death, and 2P duel all work", async ({ page }) => {
    await page.goto("/");

    // 1. Dual-color 4x4
    await page.click('.mode-chip[data-mode="dualcolor"]');
    await page.click("#startGame");
    const dcSeq = await page.evaluate(() => state.sequence.slice());
    expect(dcSeq.length).toBe(16);
    for (const id of dcSeq) {
      await page.locator(`#grid button[data-value="${id}"]`).click();
    }
    await expect(page.locator("#resultView")).toHaveClass(/view-active/);
    await page.click("#backHomeFromResult");

    // 2. Stroop 4x4
    await page.click('.mode-chip[data-mode="stroop"]');
    await page.click("#startGame");
    const stSeq = await page.evaluate(() => state.sequence.slice());
    expect(stSeq.length).toBe(16);
    for (const id of stSeq) {
      await page.locator(`#grid button[data-value="${id}"]`).click();
    }
    await expect(page.locator("#resultView")).toHaveClass(/view-active/);
    await page.click("#backHomeFromResult");

    // 3. Sudden Death modifier on Number 3x3
    await page.click('.segmented-btn[data-mode="number"]');
    await page.click('.segmented-btn[data-size="3"]');
    await page.click('.chip-btn[data-modifier="suddenDeath"]');
    await page.click("#startGame");
    await page.locator('#grid button[data-value="2"]').click();
    await expect(page.locator("#resultView")).toHaveClass(/view-active/);
    await expect(page.locator("#resultTitle")).toHaveText("一命出局！");
    await page.click("#backHomeFromResult");
    await page.click('.chip-btn[data-modifier="suddenDeath"]');

    // 4. Chimpanzee Memory Flip
    await page.click('.mode-chip[data-mode="memory"]');
    await page.click("#startGame");
    await expect(page.locator("#memoryReadyBtn")).not.toHaveClass(/is-hidden/);
    await page.click("#memoryReadyBtn");
    await expect(page.locator("#grid button").first()).toHaveClass(/memory-hidden/);
    for (let n = 1; n <= 9; n++) {
      await page.locator(`#grid button[data-value="${n}"]`).click();
    }
    await expect(page.locator("#resultView")).toHaveClass(/view-active/);
    await page.click("#backHomeFromResult");

    // 5. Endless Arcade Wave 1 -> Wave 2
    await page.click('.mode-chip[data-mode="arcade"]');
    await page.click("#startGame");
    for (let n = 1; n <= 9; n++) {
      await page.locator(`#grid button[data-value="${n}"]`).click();
    }
    await expect(page.locator("#gameMeta")).toContainText("第 2 波");
    await page.click("#backHome");

    // 6. iPad 2P Tabletop Duel (Parent-Kid handicap)
    await page.click('.chip-btn[data-duel-preset="parentKid"]');
    await page.click("#startDuelBtn");
    await expect(page.locator("#duelView")).toHaveClass(/view-active/);
    await expect(page.locator("#duelGridA button")).toHaveCount(16);
    await expect(page.locator("#duelGridB button")).toHaveCount(25);
    for (let n = 1; n <= 16; n++) {
      await page.locator(`#duelGridA button[data-value="${n}"]`).dispatchEvent("pointerdown");
    }
    await expect(page.locator("#duelResultOverlay")).not.toHaveClass(/is-hidden/);
    await expect(page.locator("#duelResultTitle")).toContainText("宝宝");
    await page.click("#duelResultExitBtn");
    await expect(page.locator("#homeView")).toHaveClass(/view-active/);
  });

  test("Liquid Glass quick theme toggle switches aurora/neon and respects eyecare lock", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "aurora");
    await expect(page.locator("#themeQuickToggle")).toBeVisible();

    // Quick toggle flips Light Glass -> Dark Glass and persists
    await page.click("#themeQuickToggle");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "neon");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "neon");

    // Switching to Eye-Care in parent settings hides quick toggle
    await openParentSettings(page);
    await page.click('.segmented-btn[data-theme="eyecare"]');
    await expect(page.locator("html")).toHaveAttribute("data-theme", "eyecare");
    await page.click("#closeSettings");
    await expect(page.locator("#themeQuickToggle")).toBeHidden();
  });
});
