const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const scoreElement = document.getElementById("score");
const bestScoreElement = document.getElementById("bestScore");
const overlay = document.getElementById("overlay");
const overlayLabel = document.getElementById("overlayLabel");
const overlayTitle = document.getElementById("overlayTitle");
const startButton = document.getElementById("startButton");
const soundButton = document.getElementById("soundButton");
const soundOnIcon = document.getElementById("soundOnIcon");
const soundOffIcon = document.getElementById("soundOffIcon");

const gridSize = 20;
const cellSize = canvas.width / gridSize;
const moveInterval = 95;

let snake;
let food;
let direction;
let nextDirection;
let score;
let bestScore = Number(localStorage.getItem("snakeBestScore")) || 0;
let state = "ready";
let lastMoveTime = 0;
let muted = false;
let audioContext;

bestScoreElement.textContent = formatScore(bestScore);

function formatScore(value) {
  return String(value).padStart(3, "0");
}

function resetGame() {
  snake = [
    { x: 10, y: 10 },
    { x: 9, y: 10 },
    { x: 8, y: 10 },
  ];
  direction = { x: 1, y: 0 };
  nextDirection = { x: 1, y: 0 };
  score = 0;
  scoreElement.textContent = "000";
  placeFood();
}

function placeFood() {
  do {
    food = {
      x: Math.floor(Math.random() * gridSize),
      y: Math.floor(Math.random() * gridSize),
    };
  } while (snake.some((segment) => segment.x === food.x && segment.y === food.y));
}

function drawBoard() {
  ctx.fillStyle = "#10271f";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = "rgba(237, 243, 230, 0.035)";
  ctx.lineWidth = 1;
  for (let i = 1; i < gridSize; i++) {
    const position = i * cellSize + 0.5;
    ctx.beginPath();
    ctx.moveTo(position, 0);
    ctx.lineTo(position, canvas.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, position);
    ctx.lineTo(canvas.width, position);
    ctx.stroke();
  }

  ctx.fillStyle = "#ff6b57";
  ctx.beginPath();
  ctx.arc(
    food.x * cellSize + cellSize / 2,
    food.y * cellSize + cellSize / 2,
    cellSize * 0.33,
    0,
    Math.PI * 2
  );
  ctx.fill();

  snake.forEach((segment, index) => {
    const inset = index === 0 ? 2 : 3;
    ctx.fillStyle = index === 0 ? "#baff55" : "#9ce83d";
    ctx.fillRect(
      segment.x * cellSize + inset,
      segment.y * cellSize + inset,
      cellSize - inset * 2,
      cellSize - inset * 2
    );
  });
}

function playTone(frequency, duration) {
  if (muted) return;
  audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.frequency.value = frequency;
  oscillator.type = "square";
  gain.gain.setValueAtTime(0.025, audioContext.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + duration);
  oscillator.connect(gain);
  gain.connect(audioContext.destination);
  oscillator.start();
  oscillator.stop(audioContext.currentTime + duration);
}

function move() {
  direction = nextDirection;
  const head = snake[0];
  const newHead = {
    x: head.x + direction.x,
    y: head.y + direction.y,
  };

  const hitWall = newHead.x < 0 || newHead.x >= gridSize || newHead.y < 0 || newHead.y >= gridSize;
  const eating = newHead.x === food.x && newHead.y === food.y;
  const collisionSegments = eating ? snake : snake.slice(0, -1);
  const hitSelf = collisionSegments.some((segment) => segment.x === newHead.x && segment.y === newHead.y);

  if (hitWall || hitSelf) {
    endGame();
    return;
  }

  snake.unshift(newHead);

  if (newHead.x === food.x && newHead.y === food.y) {
    score += 10;
    scoreElement.textContent = formatScore(score);
    if (score > bestScore) {
      bestScore = score;
      bestScoreElement.textContent = formatScore(bestScore);
      localStorage.setItem("snakeBestScore", String(bestScore));
    }
    playTone(520, 0.08);
    placeFood();
  } else {
    snake.pop();
  }
}

function endGame() {
  state = "gameover";
  playTone(150, 0.22);
  overlayLabel.textContent = "GAME OVER";
  overlayTitle.textContent = `${score} points`;
  startButton.textContent = "Play again";
  overlay.classList.remove("hidden-overlay");
}

function startGame() {
  resetGame();
  state = "running";
  lastMoveTime = performance.now();
  overlay.classList.add("hidden-overlay");
  startButton.blur();
}

function togglePause() {
  if (state === "running") {
    state = "paused";
    overlayLabel.textContent = "PAUSED";
    overlayTitle.textContent = "Catch your breath";
    startButton.textContent = "Resume";
    overlay.classList.remove("hidden-overlay");
  } else if (state === "paused") {
    state = "running";
    lastMoveTime = performance.now();
    overlay.classList.add("hidden-overlay");
  }
}

function setDirection(name) {
  const directions = {
    up: { x: 0, y: -1 },
    down: { x: 0, y: 1 },
    left: { x: -1, y: 0 },
    right: { x: 1, y: 0 },
  };
  const proposed = directions[name];
  if (proposed && proposed.x !== -direction.x && proposed.y !== -direction.y) {
    nextDirection = proposed;
  }
}

function gameLoop(timestamp) {
  if (state === "running" && timestamp - lastMoveTime >= moveInterval) {
    move();
    lastMoveTime = timestamp;
  }
  drawBoard();
  requestAnimationFrame(gameLoop);
}

document.addEventListener("keydown", (event) => {
  const keyMap = {
    ArrowUp: "up",
    w: "up",
    W: "up",
    ArrowDown: "down",
    s: "down",
    S: "down",
    ArrowLeft: "left",
    a: "left",
    A: "left",
    ArrowRight: "right",
    d: "right",
    D: "right",
  };

  if (keyMap[event.key]) {
    event.preventEvent?.();
    event.preventDefault();
    setDirection(keyMap[event.key]);
  }

  if (event.code === "Space") {
    event.preventDefault();
    if (state === "running" || state === "paused") togglePause();
  }

  if (event.key === "Enter" && (state === "ready" || state === "gameover")) {
    startGame();
  }
});

document.querySelectorAll("[data-direction]").forEach((button) => {
  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    setDirection(button.dataset.direction);
  });
});

startButton.addEventListener("click", () => {
  if (state === "paused") {
    togglePause();
  } else {
    startGame();
  }
});

soundButton.addEventListener("click", () => {
  muted = !muted;
  soundOnIcon.classList.toggle("hidden", muted);
  soundOffIcon.classList.toggle("hidden", !muted);
  soundButton.setAttribute("aria-label", muted ? "Enable sound" : "Mute sound");
  soundButton.title = muted ? "Enable sound" : "Mute sound";
});

resetGame();
drawBoard();
requestAnimationFrame(gameLoop);
