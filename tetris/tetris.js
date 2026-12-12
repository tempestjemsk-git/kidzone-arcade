const canvas = document.getElementById("tetris-canvas");
const ctx = canvas.getContext("2d");
const nextCanvas = document.getElementById("next-canvas");
const nextCtx = nextCanvas.getContext("2d");

const COLS = 10;
const ROWS = 20;
const BLOCK_SIZE = 30;

const COLORS = {
  I: "#00f0f0",
  O: "#f0f000",
  T: "#a000f0",
  S: "#00f000",
  Z: "#f00000",
  J: "#0000f0",
  L: "#f0a000",
};

const SHAPES = {
  I: [[1, 1, 1, 1]],
  O: [
    [1, 1],
    [1, 1],
  ],
  T: [
    [0, 1, 0],
    [1, 1, 1],
  ],
  S: [
    [0, 1, 1],
    [1, 1, 0],
  ],
  Z: [
    [1, 1, 0],
    [0, 1, 1],
  ],
  J: [
    [1, 0, 0],
    [1, 1, 1],
  ],
  L: [
    [0, 0, 1],
    [1, 1, 1],
  ],
};

const PIECE_KEYS = Object.keys(SHAPES);

// UI Elements
const scoreEl = document.getElementById("score");
const highScoreEl = document.getElementById("high-score");
const linesEl = document.getElementById("lines");
const levelEl = document.getElementById("level");
const overlay = document.getElementById("game-overlay");
const overlayTitle = document.getElementById("overlay-title");
const overlaySubtitle = document.getElementById("overlay-subtitle");
const startBtn = document.getElementById("start-btn");
const pauseBtn = document.getElementById("pause-btn");
const restartBtn = document.getElementById("restart-btn");
const soundToggleBtn = document.getElementById("sound-toggle");

// Game State
let board = [];
let currentPiece = null;
let nextPiece = null;
let score = 0;
let lines = 0;
let level = 1;
let highScore = Number(localStorage.getItem("kidzone_tetris_best") || 0);
let dropCounter = 0;
let lastTime = 0;
let animationId = null;
let isPaused = false;
let isGameOver = false;
let isRunning = false;
let soundEnabled = true;

highScoreEl.textContent = highScore;

// Simple Web Audio API sound effects
let audioCtx = null;
function playTone(freq, duration = 0.08, type = "sine") {
  if (!soundEnabled) return;
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
  gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

function createBoard() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
}

function randomPiece() {
  const key = PIECE_KEYS[Math.floor(Math.random() * PIECE_KEYS.length)];
  const shape = SHAPES[key].map((row) => [...row]);
  return {
    key,
    color: COLORS[key],
    shape,
    x: Math.floor(COLS / 2) - Math.ceil(shape[0].length / 2),
    y: 0,
  };
}

function collide(piece, offsetX = 0, offsetY = 0, testShape = piece.shape) {
  for (let r = 0; r < testShape.length; r++) {
    for (let c = 0; c < testShape[r].length; c++) {
      if (!testShape[r][c]) continue;
      const newX = piece.x + c + offsetX;
      const newY = piece.y + r + offsetY;
      if (newX < 0 || newX >= COLS || newY >= ROWS) return true;
      if (newY >= 0 && board[newY][newX]) return true;
    }
  }
  return false;
}

function mergePiece() {
  currentPiece.shape.forEach((row, r) => {
    row.forEach((val, c) => {
      if (val && currentPiece.y + r >= 0) {
        board[currentPiece.y + r][currentPiece.x + c] = currentPiece.color;
      }
    });
  });
}

function clearLines() {
  let cleared = 0;
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r].every((cell) => cell !== null)) {
      board.splice(r, 1);
      board.unshift(Array(COLS).fill(null));
      cleared++;
      r++;
    }
  }
  if (cleared > 0) {
    const points = [0, 100, 300, 500, 800][cleared] || cleared * 200;
    score += points * level;
    lines += cleared;
    level = Math.floor(lines / 10) + 1;
    if (score > highScore) {
      highScore = score;
      localStorage.setItem("kidzone_tetris_best", highScore);
    }
    updateStats();
    playTone(520 + cleared * 100, 0.18, "triangle");
  }
}

function updateStats() {
  scoreEl.textContent = score;
  highScoreEl.textContent = highScore;
  linesEl.textContent = lines;
  levelEl.textContent = level;
}

function rotateMatrix(matrix) {
  return matrix[0].map((_, i) => matrix.map((row) => row[i]).reverse());
}

function rotatePiece() {
  if (!isRunning || isPaused || isGameOver) return;
  const rotated = rotateMatrix(currentPiece.shape);
  // Simple wall kick
  const kicks = [0, -1, 1, -2, 2];
  for (const kick of kicks) {
    if (!collide(currentPiece, kick, 0, rotated)) {
      currentPiece.shape = rotated;
      currentPiece.x += kick;
      playTone(360, 0.05);
      draw();
      return;
    }
  }
}

function movePiece(dx, dy) {
  if (!isRunning || isPaused || isGameOver) return false;
  if (!collide(currentPiece, dx, dy)) {
    currentPiece.x += dx;
    currentPiece.y += dy;
    if (dx !== 0) playTone(260, 0.04);
    draw();
    return true;
  }
  if (dy > 0) {
    mergePiece();
    clearLines();
    spawnNextPiece();
  }
  return false;
}

function hardDrop() {
  if (!isRunning || isPaused || isGameOver) return;
  let dropped = 0;
  while (!collide(currentPiece, 0, 1)) {
    currentPiece.y++;
    dropped++;
  }
  score += dropped * 2;
  updateStats();
  playTone(200, 0.09, "square");
  mergePiece();
  clearLines();
  spawnNextPiece();
  draw();
}

function spawnNextPiece() {
  currentPiece = nextPiece || randomPiece();
  nextPiece = randomPiece();
  drawNextPiece();
  if (collide(currentPiece, 0, 0)) {
    endGame();
  }
}

function getGhostY() {
  let ghostY = currentPiece.y;
  while (!collide(currentPiece, 0, ghostY - currentPiece.y + 1)) {
    ghostY++;
  }
  return ghostY;
}

function drawBlock(context, x, y, color, size = BLOCK_SIZE, alpha = 1) {
  context.save();
  context.globalAlpha = alpha;
  context.fillStyle = color;
  context.fillRect(x * size + 1, y * size + 1, size - 2, size - 2);
  context.fillStyle = "rgba(255,255,255,0.25)";
  context.fillRect(x * size + 2, y * size + 2, size - 4, 5);
  context.restore();
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Subtle grid
  ctx.strokeStyle = "rgba(255, 255, 255, 0.05)";
  ctx.lineWidth = 1;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      ctx.strokeRect(c * BLOCK_SIZE, r * BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);
    }
  }

  // Placed blocks
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (board[r][c]) {
        drawBlock(ctx, c, r, board[r][c]);
      }
    }
  }

  if (currentPiece) {
    // Ghost piece
    const ghostY = getGhostY();
    currentPiece.shape.forEach((row, r) => {
      row.forEach((val, c) => {
        if (val) {
          drawBlock(ctx, currentPiece.x + c, ghostY + r, currentPiece.color, BLOCK_SIZE, 0.25);
        }
      });
    });

    // Active piece
    currentPiece.shape.forEach((row, r) => {
      row.forEach((val, c) => {
        if (val) {
          drawBlock(ctx, currentPiece.x + c, currentPiece.y + r, currentPiece.color);
        }
      });
    });
  }
}

function drawNextPiece() {
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  if (!nextPiece) return;
  const size = 24;
  const offsetX = (nextCanvas.width - nextPiece.shape[0].length * size) / 2;
  const offsetY = (nextCanvas.height - nextPiece.shape.length * size) / 2;
  nextPiece.shape.forEach((row, r) => {
    row.forEach((val, c) => {
      if (val) {
        nextCtx.fillStyle = nextPiece.color;
        nextCtx.fillRect(offsetX + c * size + 1, offsetY + r * size + 1, size - 2, size - 2);
      }
    });
  });
}

function update(time = 0) {
  if (!isRunning || isPaused || isGameOver) return;
  const deltaTime = time - lastTime;
  lastTime = time;
  dropCounter += deltaTime;

  const dropInterval = Math.max(120, 800 - (level - 1) * 70);
  if (dropCounter > dropInterval) {
    movePiece(0, 1);
    dropCounter = 0;
  }

  draw();
  animationId = requestAnimationFrame(update);
}

function startGame() {
  board = createBoard();
  score = 0;
  lines = 0;
  level = 1;
  isPaused = false;
  isGameOver = false;
  isRunning = true;
  dropCounter = 0;
  updateStats();
  nextPiece = randomPiece();
  spawnNextPiece();
  overlay.classList.add("hidden");
  pauseBtn.disabled = false;
  pauseBtn.textContent = "⏸ Pause";
  lastTime = performance.now();
  cancelAnimationFrame(animationId);
  animationId = requestAnimationFrame(update);
}

function togglePause() {
  if (!isRunning || isGameOver) return;
  isPaused = !isPaused;
  if (isPaused) {
    pauseBtn.textContent = "▶ Resume";
    overlayTitle.textContent = "Game Paused";
    overlaySubtitle.textContent = "Take a breather!";
    startBtn.textContent = "▶ Resume";
    overlay.classList.remove("hidden");
  } else {
    pauseBtn.textContent = "⏸ Pause";
    overlay.classList.add("hidden");
    lastTime = performance.now();
    animationId = requestAnimationFrame(update);
  }
}

function endGame() {
  isGameOver = true;
  isRunning = false;
  pauseBtn.disabled = true;
  playTone(160, 0.35, "sawtooth");
  overlayTitle.textContent = "Game Over!";
  overlaySubtitle.textContent = `Final Score: ${score}`;
  startBtn.textContent = "🔄 Play Again";
  overlay.classList.remove("hidden");
}

// Event Listeners
startBtn.addEventListener("click", () => {
  if (isPaused) {
    togglePause();
  } else {
    startGame();
  }
});

pauseBtn.addEventListener("click", togglePause);
restartBtn.addEventListener("click", startGame);

soundToggleBtn.addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  soundToggleBtn.textContent = soundEnabled ? "🔊 Sound On" : "🔇 Sound Off";
});

document.addEventListener("keydown", (e) => {
  if (!isRunning || isGameOver) return;
  if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
    e.preventDefault();
    movePiece(-1, 0);
  } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
    e.preventDefault();
    movePiece(1, 0);
  } else if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") {
    e.preventDefault();
    movePiece(0, 1);
  } else if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") {
    e.preventDefault();
    rotatePiece();
  } else if (e.code === "Space") {
    e.preventDefault();
    hardDrop();
  } else if (e.key === "p" || e.key === "P") {
    togglePause();
  }
});

// Touch / Click Controls
document.getElementById("btn-left").addEventListener("click", () => movePiece(-1, 0));
document.getElementById("btn-right").addEventListener("click", () => movePiece(1, 0));
document.getElementById("btn-down").addEventListener("click", () => movePiece(0, 1));
document.getElementById("btn-rotate").addEventListener("click", rotatePiece);
document.getElementById("btn-drop").addEventListener("click", hardDrop);

// Initial draw
board = createBoard();
draw();
