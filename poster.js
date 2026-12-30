/**
 * 纸墨印刷风战报海报生成与 2× 速眼动轨迹回放引擎（零依赖原生 Canvas）。
 */
(function (root) {
  "use strict";

  const PALETTES = {
    aurora: {
      paper: "#0b3494",
      card: "#123fa8",
      border: "#3b6fd8",
      coverInk: "#0e47c2",
      coverInk2: "#2563eb",
      coverPaper: "#ffffff",
      accent: "#67e8f9",
      accentInk: "#082f49",
      ink: "#ffffff",
      muted: "#bfdbfe",
      primary: "#67e8f9",
      fast: "#67e8f9",
      mid: "#fde047",
      slow: "#fb7185",
      dot: "#60a5fa"
    },
    neon: {
      paper: "#070b18",
      card: "#111b36",
      border: "#263864",
      coverInk: "#0c1733",
      coverInk2: "#1e1b4b",
      coverPaper: "#f8fafc",
      accent: "#38bdf8",
      accentInk: "#061224",
      ink: "#f8fafc",
      muted: "#94a3b8",
      primary: "#38bdf8",
      fast: "#38bdf8",
      mid: "#fbbf24",
      slow: "#fb7185",
      dot: "#334775"
    },
    eyecare: {
      paper: "#eef2e7",
      card: "#faf9f2",
      border: "#d5decb",
      coverInk: "#2c473b",
      coverInk2: "#243c31",
      coverPaper: "#eef0df",
      accent: "#dedb92",
      accentInk: "#263d33",
      ink: "#273329",
      muted: "#606d61",
      primary: "#3f6d4f",
      fast: "#3f6d4f",
      mid: "#c99a32",
      slow: "#a94c3a",
      dot: "#c2ccb9"
    }
  };

  function paletteFor(theme) {
    return PALETTES[theme] || PALETTES.aurora;
  }

  function roundedRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function stepCategoryColor(ms, medianMs, pal) {
    if (!medianMs || ms <= medianMs * 1.15) return pal.fast;
    if (ms <= medianMs * 1.7) return pal.mid;
    return pal.slow;
  }

  /**
   * 在任意 Canvas 上绘制「眼动星座轨迹图」。
   * options.upToStep 用于 2× 速回放动画（绘制前 upToStep 个节点）。
   */
  function drawScanpathOnContext(ctx, box, data, options = {}) {
    const pal = paletteFor(data.theme);
    const size = Math.max(3, Math.min(5, Number(data.size) || 5));
    const coords = Array.isArray(data.coords) ? data.coords : [];
    const stepMs = Array.isArray(data.stepMs) ? data.stepMs : [];
    const medianMs = data.analysis?.medianMs || 700;
    const limit = Number.isFinite(options.upToStep)
      ? Math.max(0, Math.min(coords.length, Math.floor(options.upToStep)))
      : coords.length;

    const pad = Math.round(Math.min(box.w, box.h) * 0.13);
    const innerW = box.w - pad * 2;
    const innerH = box.h - pad * 2;
    const stepX = size > 1 ? innerW / (size - 1) : 0;
    const stepY = size > 1 ? innerH / (size - 1) : 0;
    const toXY = (row, col) => ({
      x: box.x + pad + col * stepX,
      y: box.y + pad + row * stepY
    });

    // 1. 底层印刷网格点与轻辅线
    ctx.save();
    ctx.strokeStyle = pal.border;
    ctx.lineWidth = 1;
    for (let i = 0; i < size; i++) {
      const p1 = toXY(i, 0);
      const p2 = toXY(i, size - 1);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();

      const q1 = toXY(0, i);
      const q2 = toXY(size - 1, i);
      ctx.beginPath();
      ctx.moveTo(q1.x, q1.y);
      ctx.lineTo(q2.x, q2.y);
      ctx.stroke();
    }

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const pt = toXY(r, c);
        ctx.fillStyle = pal.dot;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, Math.max(3, box.w * 0.011), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 2. 轨迹连线（按每步速度着色）
    for (let i = 1; i < limit; i++) {
      const prev = coords[i - 1];
      const curr = coords[i];
      if (!prev || !curr) continue;
      const a = toXY(prev.row, prev.col);
      const b = toXY(curr.row, curr.col);
      const ms = stepMs[i] || medianMs;
      const color = stepCategoryColor(ms, medianMs, pal);
      const isSlow = ms > medianMs * 1.7;

      ctx.strokeStyle = color;
      ctx.globalAlpha = isSlow ? 0.92 : 0.72;
      ctx.lineWidth = isSlow ? Math.max(3, box.w * 0.011) : Math.max(2, box.w * 0.007);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    // 3. 节点圆点与首尾/卡壳标注
    ctx.globalAlpha = 1;
    const nodeR = Math.max(4.5, box.w * 0.017);
    for (let i = 0; i < limit; i++) {
      const curr = coords[i];
      if (!curr) continue;
      const pt = toXY(curr.row, curr.col);
      const ms = stepMs[i] || medianMs;
      const color = stepCategoryColor(ms, medianMs, pal);
      const isFirst = i === 0;
      const isLast = i === limit - 1;
      const isSlow = ms > medianMs * 1.7;

      if (isSlow) {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, nodeR * 1.85, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.18;
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      ctx.beginPath();
      ctx.arc(pt.x, pt.y, isFirst || isLast ? nodeR * 1.35 : nodeR, 0, Math.PI * 2);
      ctx.fillStyle = isLast ? pal.accent : color;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = isLast ? pal.accentInk : pal.card;
      ctx.stroke();

      if (isFirst || isLast || (options.showActivePulse && i === limit - 1)) {
        ctx.fillStyle = isLast ? pal.accentInk : "#ffffff";
        ctx.font = `700 ${Math.max(10, Math.round(nodeR * 1.15))}px -apple-system, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(String(i + 1), pt.x, pt.y + 0.5);
      }
    }
    ctx.restore();
  }

  function renderPreview(canvas, data, upToStep = null) {
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssWidth = canvas.clientWidth || 280;
    const cssHeight = canvas.clientHeight || 220;
    if (canvas.width !== Math.round(cssWidth * dpr) || canvas.height !== Math.round(cssHeight * dpr)) {
      canvas.width = Math.round(cssWidth * dpr);
      canvas.height = Math.round(cssHeight * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const pal = paletteFor(data.theme);
    ctx.clearRect(0, 0, cssWidth, cssHeight);
    if (data.theme === "eyecare") {
      ctx.fillStyle = pal.card;
      ctx.fillRect(0, 0, cssWidth, cssHeight);
    }
    // 居中正方形视口绘制，保证 3×3 / 4×4 / 5×5 星座比例不拉伸
    const side = Math.min(cssWidth, cssHeight);
    const ox = (cssWidth - side) / 2;
    const oy = (cssHeight - side) / 2;
    drawScanpathOnContext(
      ctx,
      { x: ox, y: oy, w: side, h: side },
      data,
      { upToStep: upToStep === null ? undefined : upToStep }
    );
  }

  /**
   * 2× 速高燃轨迹回放：同步播放五声音阶，适合录屏分享。
   */
  function playReplay(canvas, data, { fx, soundOn = true, onStep = null, onDone = null } = {}) {
    let stopped = false;
    let timerId = null;
    const coords = Array.isArray(data.coords) ? data.coords : [];
    const stepMs = Array.isArray(data.stepMs) ? data.stepMs : [];
    const total = coords.length;
    if (!total) {
      if (onDone) onDone();
      return () => {};
    }

    let index = 0;
    renderPreview(canvas, data, 0);

    const next = () => {
      if (stopped) return;
      index += 1;
      renderPreview(canvas, data, index);
      if (onStep) onStep(index, total);
      if (index < total) {
        fx?.playNote(index - 1, total, soundOn, (stepMs[index - 1] || 9999) <= 1200);
        const rawDelay = (stepMs[index] || 500) / 2;
        const clamped = Math.max(75, Math.min(600, Math.round(rawDelay)));
        timerId = setTimeout(next, clamped);
      } else {
        fx?.playChord(soundOn);
        if (onDone) onDone();
      }
    };

    timerId = setTimeout(next, 140);

    return function stop() {
      stopped = true;
      clearTimeout(timerId);
    };
  }

  /**
   * 渲染 900×1260 高清纸墨印刷风战报海报，返回 Canvas。
   */
  function buildPosterCanvas(data) {
    const W = 900;
    const H = 1260;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    const pal = paletteFor(data.theme);

    // 1. 暖纸底
    ctx.fillStyle = pal.paper;
    ctx.fillRect(0, 0, W, H);

    // 外框细线
    roundedRect(ctx, 36, 36, W - 72, H - 72, 34);
    ctx.fillStyle = pal.card;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = pal.border;
    ctx.stroke();

    // 2. 顶部液态琉璃封面块
    roundedRect(ctx, 64, 64, W - 128, 320, 28);
    const headerGrad = ctx.createLinearGradient(64, 64, W - 64, 384);
    headerGrad.addColorStop(0, pal.coverInk);
    headerGrad.addColorStop(1, pal.coverInk2 || pal.coverInk);
    ctx.fillStyle = headerGrad;
    ctx.fill();

    // 液态玻璃曲面顶光与微网格装饰
    ctx.save();
    roundedRect(ctx, 64, 64, W - 128, 320, 28);
    ctx.clip();
    if (data.theme !== "eyecare") {
      const sheen = ctx.createRadialGradient(W * 0.25, 70, 20, W * 0.35, 110, 420);
      sheen.addColorStop(0, "rgba(255,255,255,0.28)");
      sheen.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = sheen;
      ctx.fillRect(64, 64, W - 128, 320);
    }
    ctx.strokeStyle = "rgba(255,255,255,0.06)";
    ctx.lineWidth = 1;
    for (let x = 84; x < W - 64; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, 64);
      ctx.lineTo(x, 384);
      ctx.stroke();
    }
    for (let y = 84; y < 384; y += 36) {
      ctx.beginPath();
      ctx.moveTo(64, y);
      ctx.lineTo(W - 64, y);
      ctx.stroke();
    }
    ctx.restore();

    // 顶部副标题与期号
    ctx.fillStyle = pal.coverPaper;
    ctx.globalAlpha = 0.78;
    ctx.font = "600 24px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(data.kicker || "舒尔特方格 · 专注力战报", 104, 124);
    ctx.globalAlpha = 1;

    // 右上角印刷印章（段位或胜负）
    const stampText = data.stamp || (data.rank ? `${data.rank.code} · ${data.rank.title}` : "专注达成");
    ctx.font = "800 24px -apple-system, BlinkMacSystemFont, sans-serif";
    const stampW = Math.max(170, ctx.measureText(stampText).width + 44);
    roundedRect(ctx, W - 104 - stampW, 92, stampW, 48, 24);
    ctx.fillStyle = pal.accent;
    ctx.fill();
    ctx.fillStyle = pal.accentInk;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(stampText, W - 104 - stampW / 2, 117);

    // 超大衬线用时 / 主指标
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = pal.coverPaper;
    ctx.font = "700 108px Georgia, 'Times New Roman', serif";
    ctx.fillText(data.headline || "00:00.0", 100, 268);

    // 副评价文案
    ctx.fillStyle = pal.accent;
    ctx.font = "600 26px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText(data.subtitle || (data.rank?.tagline || ""), 104, 336);

    // 3. 中部视觉主图：扫描轨迹星座图（或双人 PK 战况）
    const chartBox = { x: 84, y: 418, w: W - 168, h: 492 };
    roundedRect(ctx, chartBox.x, chartBox.y, chartBox.w, chartBox.h, 24);
    ctx.fillStyle = pal.paper;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = pal.border;
    ctx.stroke();

    if (data.duelSummary) {
      drawDuelCardOnPoster(ctx, chartBox, data.duelSummary, pal);
    } else {
      ctx.fillStyle = pal.muted;
      ctx.font = "700 22px -apple-system, BlinkMacSystemFont, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("眼动扫描轨迹 · SCANPATH", chartBox.x + 28, chartBox.y + 44);

      // 图例
      const legendY = chartBox.y + 38;
      const legends = [
        { color: pal.fast, label: "极速" },
        { color: pal.mid, label: "平稳" },
        { color: pal.slow, label: "卡顿" }
      ];
      let lx = chartBox.x + chartBox.w - 28;
      ctx.font = "600 19px -apple-system, sans-serif";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      for (let i = legends.length - 1; i >= 0; i--) {
        const leg = legends[i];
        ctx.fillStyle = pal.muted;
        ctx.fillText(leg.label, lx, legendY);
        const tw = ctx.measureText(leg.label).width;
        ctx.fillStyle = leg.color;
        ctx.beginPath();
        ctx.arc(lx - tw - 14, legendY, 7, 0, Math.PI * 2);
        ctx.fill();
        lx -= tw + 44;
      }

      drawScanpathOnContext(
        ctx,
        { x: chartBox.x + 110, y: chartBox.y + 62, w: chartBox.w - 220, h: chartBox.h - 90 },
        data
      );
    }

    // 4. 底部三列指标卡
    const metrics = Array.isArray(data.metrics) && data.metrics.length
      ? data.metrics.slice(0, 3)
      : [
        { label: "错误次数", value: String(data.errors ?? 0) },
        { label: "最高连击", value: `×${data.maxCombo ?? 0}` },
        { label: "最慢一格", value: data.slowestText || "无卡顿" }
      ];
    const colGap = 20;
    const colW = (W - 168 - colGap * (metrics.length - 1)) / metrics.length;
    metrics.forEach((metric, idx) => {
      const mx = 84 + idx * (colW + colGap);
      const my = 940;
      roundedRect(ctx, mx, my, colW, 134, 20);
      ctx.fillStyle = pal.paper;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = pal.border;
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillStyle = pal.muted;
      ctx.font = "600 21px -apple-system, sans-serif";
      ctx.fillText(metric.label, mx + 24, my + 48);

      ctx.fillStyle = pal.ink;
      ctx.font = "700 36px Georgia, -apple-system, sans-serif";
      ctx.fillText(metric.value, mx + 24, my + 104);
    });

    // 5. 页脚版权与挑战提示
    ctx.fillStyle = pal.muted;
    ctx.font = "600 22px -apple-system, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(data.footerLeft || "舒尔特方格 · 专注力训练战报", 88, 1146);

    ctx.textAlign = "right";
    ctx.fillStyle = pal.primary;
    ctx.font = "700 22px -apple-system, sans-serif";
    ctx.fillText(data.footerRight || "不服？打开链接挑战同一张盘面", W - 88, 1146);

    return canvas;
  }

  function drawDuelCardOnPoster(ctx, box, duel, pal) {
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = pal.muted;
    ctx.font = "700 24px -apple-system, sans-serif";
    ctx.fillText(duel.modeLabel || "同屏面对面双人对决", box.x + box.w / 2, box.y + 62);

    const cardW = (box.w - 96) / 2;
    const players = [duel.playerA, duel.playerB];
    players.forEach((p, idx) => {
      const px = box.x + 32 + idx * (cardW + 32);
      const py = box.y + 100;
      const isWinner = duel.winnerIndex === idx;
      roundedRect(ctx, px, py, cardW, 330, 22);
      ctx.fillStyle = isWinner ? pal.coverInk : pal.card;
      ctx.fill();
      ctx.lineWidth = isWinner ? 3 : 2;
      ctx.strokeStyle = isWinner ? pal.accent : pal.border;
      ctx.stroke();

      ctx.fillStyle = isWinner ? pal.accent : pal.muted;
      ctx.font = "700 28px -apple-system, sans-serif";
      ctx.fillText(isWinner ? `★ ${p.name} · 胜出` : p.name, px + cardW / 2, py + 72);

      ctx.fillStyle = isWinner ? pal.coverPaper : pal.ink;
      ctx.font = "700 62px Georgia, serif";
      ctx.fillText(p.scoreText, px + cardW / 2, py + 190);

      ctx.fillStyle = isWinner ? pal.coverPaper : pal.muted;
      ctx.globalAlpha = isWinner ? 0.85 : 1;
      ctx.font = "600 24px -apple-system, sans-serif";
      ctx.fillText(p.detailText, px + cardW / 2, py + 266);
      ctx.globalAlpha = 1;
    });
  }

  async function saveOrSharePoster(data, filename = "schulte-poster.png") {
    const canvas = buildPosterCanvas(data);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
    if (!blob) return "failed";

    if (typeof navigator !== "undefined" && navigator.canShare && typeof File === "function") {
      try {
        const file = new File([blob], filename, { type: "image/png" });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: data.kicker || "舒尔特方格战报",
            text: data.shareText || ""
          });
          return "shared";
        }
      } catch (error) {
        if (error && error.name === "AbortError") return "cancelled";
      }
    }

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    return "downloaded";
  }

  root.SchultePoster = {
    renderPreview,
    playReplay,
    buildPosterCanvas,
    saveOrSharePoster
  };
})(window);
