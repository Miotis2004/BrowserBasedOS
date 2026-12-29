// Snake: arrow/WASD controls, growing snake, speed-up, high score (localStorage).
// Keyboard only responds while this window is focused.

const COLS = 20, ROWS = 20, CELL = 20;
const HIGH = 'bos.snake.high';

export default {
  id: 'snake',
  name: 'Snake',
  icon: '🐍',
  width: 480,
  height: 560,
  create(root, os) {
    root.innerHTML = `
      <div class="app-fill" style="align-items:center;gap:10px;padding:12px">
        <div class="toolbar" style="width:100%">
          <button class="btn primary" id="sk-start">▶ Start</button>
          <span class="small">Score: <b id="sk-score">0</b></span>
          <span class="muted small">Best: <span id="sk-high">0</span></span>
          <span class="spacer"></span>
          <span class="muted small">Arrows / WASD</span>
        </div>
        <div style="position:relative">
          <canvas id="sk-canvas" width="${COLS * CELL}" height="${ROWS * CELL}"
            style="background:#0d1117;border-radius:8px;display:block"></canvas>
          <div id="sk-overlay" style="position:absolute;inset:0;display:flex;flex-direction:column;
            align-items:center;justify-content:center;gap:10px;background:rgba(0,0,0,.55);
            border-radius:8px;color:#fff;text-align:center">
            <div id="sk-msg" style="font-size:20px">Press Start</div>
            <button class="btn primary" id="sk-again" style="display:none">Play again</button>
          </div>
        </div>
      </div>`;

    const canvas = root.querySelector('#sk-canvas');
    const ctx = canvas.getContext('2d');
    const scoreEl = root.querySelector('#sk-score');
    const highEl = root.querySelector('#sk-high');
    const overlay = root.querySelector('#sk-overlay');
    const msgEl = root.querySelector('#sk-msg');
    const againBtn = root.querySelector('#sk-again');
    const startBtn = root.querySelector('#sk-start');
    const winEl = root.closest('.window');

    let snake, dir, pending, food, score, running, ended, timer;
    let high = +(localStorage.getItem(HIGH) || 0);
    highEl.textContent = high;

    const isFocused = () => !winEl || winEl.classList.contains('focused');
    const delay = () => Math.max(60, 150 - score * 4);

    function reset() {
      snake = [{ x: 9, y: 10 }, { x: 8, y: 10 }, { x: 7, y: 10 }];
      dir = { x: 1, y: 0 };
      pending = dir;
      score = 0;
      ended = false;
      running = false;
      spawnFood();
      scoreEl.textContent = '0';
      draw();
    }

    function spawnFood() {
      do {
        food = { x: Math.floor(Math.random() * COLS), y: Math.floor(Math.random() * ROWS) };
      } while (snake.some((s) => s.x === food.x && s.y === food.y));
    }

    function draw() {
      ctx.fillStyle = '#0d1117';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      // food
      ctx.fillStyle = '#e5484d';
      ctx.beginPath();
      ctx.arc(food.x * CELL + CELL / 2, food.y * CELL + CELL / 2, CELL / 2 - 2, 0, Math.PI * 2);
      ctx.fill();
      // snake
      snake.forEach((s, i) => {
        ctx.fillStyle = i === 0 ? '#30a46c' : '#46a758';
        ctx.fillRect(s.x * CELL + 1, s.y * CELL + 1, CELL - 2, CELL - 2);
      });
    }

    function tick() {
      if (!running || ended) return;
      dir = pending;
      const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
      // wall or self collision
      if (head.x < 0 || head.y < 0 || head.x >= COLS || head.y >= ROWS ||
          snake.some((s) => s.x === head.x && s.y === head.y)) {
        return gameOver();
      }
      snake.unshift(head);
      if (head.x === food.x && head.y === food.y) {
        score++;
        scoreEl.textContent = score;
        spawnFood();
      } else {
        snake.pop();
      }
      draw();
      timer = setTimeout(tick, delay());
    }

    function gameOver() {
      ended = true;
      running = false;
      clearTimeout(timer);
      if (score > high) { high = score; localStorage.setItem(HIGH, high); highEl.textContent = high; }
      msgEl.textContent = 'Game over — score ' + score;
      againBtn.style.display = '';
      overlay.style.display = 'flex';
      startBtn.textContent = '▶ Start';
    }

    function start() {
      if (ended) reset();
      running = true;
      overlay.style.display = 'none';
      startBtn.textContent = '⏸ Pause';
      clearTimeout(timer);
      timer = setTimeout(tick, delay());
    }

    function pause() {
      running = false;
      clearTimeout(timer);
      startBtn.textContent = '▶ Resume';
      msgEl.textContent = 'Paused';
      againBtn.style.display = 'none';
      overlay.style.display = 'flex';
    }

    startBtn.addEventListener('click', () => { (running ? pause : start)(); });
    againBtn.addEventListener('click', () => { reset(); start(); });

    const DIRS = {
      ArrowUp: { x: 0, y: -1 }, w: { x: 0, y: -1 },
      ArrowDown: { x: 0, y: 1 }, s: { x: 0, y: 1 },
      ArrowLeft: { x: -1, y: 0 }, a: { x: -1, y: 0 },
      ArrowRight: { x: 1, y: 0 }, d: { x: 1, y: 0 },
    };
    const onKey = (e) => {
      if (!isFocused()) return;
      const d = DIRS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
      if (!d) return;
      e.preventDefault();
      // ignore direct reversal
      if (d.x === -dir.x && d.y === -dir.y) return;
      pending = d;
    };
    window.addEventListener('keydown', onKey);

    reset();
    os.addCleanup(() => {
      clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    });
  },
};