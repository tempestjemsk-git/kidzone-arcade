(() => {
  const COLS = 10;
  const ROWS = 20;
  const BLOCK = 30;

  const COLORS = [
    null,
    "#22d3ee",
    "#facc15",
    "#c084fc",
    "#4ade80",
    "#fb7185",
    "#60a5fa",
    "#fb923c",
  ];

  const SHAPES = [
    null,
    [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]],
    [[2, 2], [2, 2]],
    [[0, 3, 0], [3, 3, 3], [0, 0, 0]],
    [[0, 4, 4], [4, 4, 0], [0, 0, 0]],
    [[5, 5, 0], [0, 5, 5], [0, 0, 0]],
    [[6, 0, 0], [6, 6, 6], [0, 0, 0]],
    [[0, 0, 7], [7, 7, 7], [0, 0, 0]],
  ];

  const boardCanvas = document.getElementById("board");
  const ctx = boardCanvas.getContext("2d");
  const nextCanvas = document.getElementById("nextCanvas");
  const nextCtx = nextCanvas.getContext("2d");

  const scoreEl = document.getElementById("score");
  const bestEl = document.getElementById("best");
  const levelEl = document.getElementById("level");
  const overlay = document.getElementById("overlay");
  const overlayTitle = document.getElementById("overlayTitle");
  const overlayText = document.getElementById("overlayText");
  const overlayBtn = document.getElementById("overlayBtn");
  const overlayRestartBtn = document.getElementById("overlayRestartBtn");
  const pauseBtn = document.getElementById("pauseBtn");
  const restartBtn = document.getElementById("restartBtn");
  const soundBtn = document.getElementById("soundBtn");

  const MUTE_KEY = "kidzone_tetris_muted";
  let soundEnabled = localStorage.getItem(MUTE_KEY) !== "1";
  let audioCtx = null;

  function syncSoundBtn() {
    soundBtn.textContent = soundEnabled ? "🔊" : "🔇";
    soundBtn.setAttribute("aria-pressed", String(!soundEnabled));
  }
  syncSoundBtn();

  function playTone(freq, duration = 0.07, type = "sine") {
    if (!soundEnabled) return;
    try {
      if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      }
      if (audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
      }
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch {
      // Ignore audio errors
    }
  }

  let grid = createGrid();
  let score = 0;
  let lines = 0;
  let level = 1;
  let best = Number(localStorage.getItem("sunny_tetris_best") || 0);
  let paused = false;
  let gameOver = false;
  let dropCounter = 0;
  let lastTime = 0;

  let current = randomPiece();
  let next = randomPiece();

  bestEl.textContent = best;

  function createGrid() {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(0));
  }

  function randomPiece() {
    const id = Math.floor(Math.random() * 7) + 1;
    const matrix = SHAPES[id].map((row) => [...row]);
    return {
      matrix,
      x: Math.floor((COLS - matrix[0].length) / 2),
      y: 0,
    };
  }

  function collide(piece, offsetX = 0, offsetY = 0, testMatrix = piece.matrix) {
    for (let y = 0; y < testMatrix.length; y++) {
      for (let x = 0; x < testMatrix[y].length; x++) {
        if (!testMatrix[y][x]) continue;
        const nx = piece.x + x + offsetX;
        const ny = piece.y + y + offsetY;
        if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
        if (ny >= 0 && grid[ny][nx]) return true;
      }
    }
    return false;
  }

  function merge(piece) {
    piece.matrix.forEach((row, y) => {
      row.forEach((val, x) => {
        if (val && piece.y + y >= 0) {
          grid[piece.y + y][piece.x + x] = val;
        }
      });
    });
  }

  function clearLines() {
    let cleared = 0;
    for (let y = ROWS - 1; y >= 0; y--) {
      if (grid[y].every((v) => v !== 0)) {
        grid.splice(y, 1);
        grid.unshift(Array(COLS).fill(0));
        cleared++;
        y++;
      }
    }
    if (cleared > 0) {
      const points = [0, 100, 300, 500, 800][cleared] || 800;
      score += points * level;
      lines += cleared;
      level = Math.floor(lines / 10) + 1;
      if (score > best) {
        best = score;
        localStorage.setItem("sunny_tetris_best", String(best));
      }
      playTone(523.25, 0.12, "triangle");
      updateHud();
    }
  }

  function updateHud() {
    scoreEl.textContent = score;
    bestEl.textContent = best;
    levelEl.textContent = level;
  }

  function rotateMatrix(matrix) {
    return matrix[0].map((_, i) => matrix.map((row) => row[i]).reverse());
  }

  function move(dir) {
    if (paused || gameOver) return;
    if (!collide(current, dir, 0)) {
      current.x += dir;
      playTone(260, 0.04);
    }
  }

  function rotate() {
    if (paused || gameOver) return;
    const rotated = rotateMatrix(current.matrix);
    const kicks = [0, -1, 1, -2, 2];
    for (const kick of kicks) {
      if (!collide(current, kick, 0, rotated)) {
        current.matrix = rotated;
        current.x += kick;
        playTone(380, 0.05);
        return;
      }
    }
  }

  function drop() {
    if (paused || gameOver) return;
    if (!collide(current, 0, 1)) {
      current.y++;
    } else {
      lockPiece();
    }
    dropCounter = 0;
  }

  function hardDrop() {
    if (paused || gameOver) return;
    while (!collide(current, 0, 1)) {
      current.y++;
      score += 2;
    }
    playTone(180, 0.08, "square");
    lockPiece();
    updateHud();
  }

  function lockPiece() {
    merge(current);
    clearLines();
    current = next;
    next = randomPiece();
    drawNext();
    if (collide(current, 0, 0)) {
      gameOver = true;
      showOverlay("Game Over!", `Final Score: ${score}`, "Play Again", false);
    }
  }

  function drawBlock(context, x, y, val, size, alpha = 1) {
    context.save();
    context.globalAlpha = alpha;
    context.fillStyle = COLORS[val];
    context.beginPath();
    context.roundRect(x * size + 1, y * size + 1, size - 2, size - 2, 6);
    context.fill();
    context.fillStyle = "rgba(255,255,255,0.22)";
    context.fillRect(x * size + 4, y * size + 3, size - 8, 4);
    context.restore();
  }

  function drawBoard() {
    ctx.clearRect(0, 0, boardCanvas.width, boardCanvas.height);
    ctx.strokeStyle = "rgba(255,255,255,0.04)";
    ctx.lineWidth = 1;
    for (let x = 1; x < COLS; x++) {
      ctx.beginPath();
      ctx.moveTo(x * BLOCK, 0);
      ctx.lineTo(x * BLOCK, ROWS * BLOCK);
      ctx.stroke();
    }
    for (let y = 1; y < ROWS; y++) {
      ctx.beginPath();
      ctx.moveTo(0, y * BLOCK);
      ctx.lineTo(COLS * BLOCK, y * BLOCK);
      ctx.stroke();
    }

    grid.forEach((row, y) => {
      row.forEach((val, x) => {
        if (val) drawBlock(ctx, x, y, val, BLOCK);
      });
    });

    let ghostY = current.y;
    while (!collide(current, 0, ghostY - current.y + 1)) {
      ghostY++;
    }
    current.matrix.forEach((row, y) => {
      row.forEach((val, x) => {
        if (val) drawBlock(ctx, current.x + x, ghostY + y, val, BLOCK, 0.22);
      });
    });

    current.matrix.forEach((row, y) => {
      row.forEach((val, x) => {
        if (val) drawBlock(ctx, current.x + x, current.y + y, val, BLOCK);
      });
    });
  }

  function drawNext() {
    nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
    const m = next.matrix;
    let minX = m[0].length, maxX = -1, minY = m.length, maxY = -1;
    m.forEach((row, y) => {
      row.forEach((val, x) => {
        if (val) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      });
    });
    const pieceW = maxX - minX + 1;
    const pieceH = maxY - minY + 1;
    const size = 13;
    const startX = (nextCanvas.width - pieceW * size) / 2;
    const startY = (nextCanvas.height - pieceH * size) / 2;
    m.forEach((row, y) => {
      row.forEach((val, x) => {
        if (val) {
          nextCtx.save();
          nextCtx.fillStyle = COLORS[val];
          nextCtx.beginPath();
          nextCtx.roundRect(startX + (x - minX) * size + 1, startY + (y - minY) * size + 1, size - 2, size - 2, 4);
          nextCtx.fill();
          nextCtx.restore();
        }
      });
    });
  }

  function showOverlay(title, text, btnLabel, showSecondary = true) {
    overlayTitle.textContent = title;
    overlayText.textContent = text;
    overlayBtn.textContent = btnLabel;
    overlayRestartBtn.style.display = showSecondary ? "inline-block" : "none";
    overlay.classList.remove("hidden");
  }

  function hideOverlay() {
    overlay.classList.add("hidden");
  }

  function resetGame() {
    grid = createGrid();
    score = 0;
    lines = 0;
    level = 1;
    gameOver = false;
    paused = false;
    current = randomPiece();
    next = randomPiece();
    updateHud();
    drawNext();
    hideOverlay();
  }

  function togglePause() {
    if (gameOver) return;
    paused = !paused;
    if (paused) {
      showOverlay("Paused", "Take a breather!", "Resume", true);
    } else {
      hideOverlay();
    }
  }

  // Press-and-hold helper for movement buttons with pointer capture
  function bindHoldButton(id, action, intervalMs = 95) {
    const el = document.getElementById(id);
    let timer = null;
    let repeat = null;
    let activeId = null;

    const start = (e) => {
      e.preventDefault();
      if (activeId !== null) return;
      activeId = e.pointerId;
      if (el.setPointerCapture) {
        try { el.setPointerCapture(e.pointerId); } catch {}
      }
      el.classList.add("pressed");
      action();
      clearTimeout(timer);
      clearInterval(repeat);
      timer = setTimeout(() => {
        repeat = setInterval(action, intervalMs);
      }, 210);
    };

    const stop = (e) => {
      if (e && activeId !== null && e.pointerId !== activeId) return;
      activeId = null;
      el.classList.remove("pressed");
      clearTimeout(timer);
      clearInterval(repeat);
    };

    el.addEventListener("pointerdown", start);
    el.addEventListener("pointerup", stop);
    el.addEventListener("pointercancel", stop);
  }

  bindHoldButton("btnLeft", () => move(-1));
  bindHoldButton("btnRight", () => move(1));
  bindHoldButton("btnDown", drop, 70);

  document.getElementById("btnRotate").addEventListener("pointerdown", (e) => {
    e.preventDefault();
    rotate();
  });
  document.getElementById("btnDrop").addEventListener("pointerdown", (e) => {
    e.preventDefault();
    hardDrop();
  });

  overlayBtn.addEventListener("click", () => {
    if (gameOver) resetGame();
    else togglePause();
  });
  overlayRestartBtn.addEventListener("click", resetGame);
  pauseBtn.addEventListener("click", togglePause);
  restartBtn.addEventListener("click", resetGame);

  soundBtn.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    localStorage.setItem(MUTE_KEY, soundEnabled ? "0" : "1");
    syncSoundBtn();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") move(-1);
    else if (e.key === "ArrowRight") move(1);
    else if (e.key === "ArrowUp") rotate();
    else if (e.key === "ArrowDown") drop();
    else if (e.key === " ") {
      e.preventDefault();
      hardDrop();
    } else if (e.key.toLowerCase() === "p") togglePause();
    else if (e.key.toLowerCase() === "r") resetGame();
  });

  let rafId = null;

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      lastTime = performance.now();
    }
  });

  function update(time = 0) {
    const delta = Math.min(100, Math.max(0, time - lastTime));
    lastTime = time;
    if (!paused && !gameOver) {
      dropCounter += delta;
      const interval = Math.max(140, 800 - (level - 1) * 65);
      if (dropCounter > interval) {
        drop();
      }
    }
    drawBoard();
    rafId = requestAnimationFrame(update);
  }

  window.addEventListener("pagehide", () => {
    if (rafId) cancelAnimationFrame(rafId);
  });

  drawNext();
  updateHud();
  rafId = requestAnimationFrame(update);
})();
