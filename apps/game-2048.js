// 2048: 4×4 grid, arrow/WASD to slide & merge, score + best (localStorage).

const N = 4;
const BEST = 'bos.2048.best';
const TILE_COLORS = {
  0: 'var(--panel2)', 2: '#eee4da', 4: '#ede0c8', 8: '#f2b179', 16: '#f59563',
  32: '#f67c5f', 64: '#f65e3b', 128: '#edcf72', 256: '#edcc61', 512: '#edc850',
  1024: '#edc53f', 2048: '#edc22e',
};

export default {
  id: 'game-2048',
  name: '2048',
  icon: '🔢',
  width: 460,
  height: 560,
  create(root, os) {
    root.innerHTML = `
      <div class="app-fill" style="align-items:center;gap:10px;padding:12px">
        <div class="toolbar" style="width:100%">
          <button class="btn primary" id="gt-new">New game</button>
          <span class="small">Score: <b id="gt-score">0</b></span>
          <span class="muted small">Best: <span id="gt-best">0</span></span>
          <span class="spacer"></span>
          <span class="muted small">Arrows / WASD</span>
        </div>
        <div id="gt-board" style="position:relative;display:grid;gap:8px;padding:8px;
          grid-template-columns:repeat(4,1fr);background:var(--panel2);border-radius:10px"></div>
        <div class="muted small" id="gt-status">Merge matching tiles to reach 2048!</div>
      </div>`;

    const boardEl = root.querySelector('#gt-board');
    const scoreEl = root.querySelector('#gt-score');
    const bestEl = root.querySelector('#gt-best');
    const statusEl = root.querySelector('#gt-status');
    const winEl = root.closest('.window');

    let grid, score, over, won;
    let best = +(localStorage.getItem(BEST) || 0);
    bestEl.textContent = best;

    boardEl.style.gridTemplateColumns = `repeat(${N}, 90px)`;
    boardEl.style.gridTemplateRows = `repeat(${N}, 90px)`;
    const cells = [];
    for (let i = 0; i < N * N; i++) {
      const d = document.createElement('div');
      d.style.cssText = 'width:90px;height:90px;border-radius:6px;display:flex;align-items:center;' +
        'justify-content:center;font-size:28px;font-weight:800;transition:background .1s';
      boardEl.appendChild(d);
      cells.push(d);
    }

    function newGame() {
      grid = Array.from({ length: N }, () => Array(N).fill(0));
      score = 0; over = false; won = false;
      statusEl.textContent = 'Merge matching tiles to reach 2048!';
      spawn(); spawn();
      draw();
    }

    function spawn() {
      const empty = [];
      for (let r = 0; r < N; r++)
        for (let c = 0; c < N; c++) if (!grid[r][c]) empty.push([r, c]);
      if (!empty.length) return;
      const [r, c] = empty[Math.floor(Math.random() * empty.length)];
      grid[r][c] = Math.random() < 0.9 ? 2 : 4;
    }

    function draw() {
      for (let r = 0; r < N; r++)
        for (let c = 0; c < N; c++) {
          const v = grid[r][c];
          const el = cells[r * N + c];
          el.textContent = v || '';
          el.style.background = TILE_COLORS[v] || '#3c3a32';
          el.style.color = (v === 2 || v === 4) ? '#776e65' : '#f9f6f2';
        }
      scoreEl.textContent = score;
      if (score > best) { best = score; localStorage.setItem(BEST, best); bestEl.textContent = best; }
    }

    // slide+merge one row to the left; returns {row, gained}
    function slideRow(row) {
      const vals = row.filter((v) => v);
      const out = [];
      let gained = 0;
      for (let i = 0; i < vals.length; i++) {
        if (i + 1 < vals.length && vals[i] === vals[i + 1]) {
          const merged = vals[i] * 2;
          out.push(merged);
          gained += merged;
          i++;
        } else out.push(vals[i]);
      }
      while (out.length < N) out.push(0);
      return { row: out, gained };
    }

    const transpose = (g) => g[0].map((_, c) => g.map((row) => row[c]));
    const reverse = (g) => g.map((r) => [...r].reverse());

    function move(dir) {
      if (over) return;
      let g = grid.map((r) => [...r]);
      let gained = 0;
      if (dir === 'left') g = g.map((row) => { const { row: nr, gained: gg } = slideRow(row); gained += gg; return nr; });
      if (dir === 'right') g = reverse(g).map((row) => { const { row: nr, gained: gg } = slideRow(row); gained += gg; return nr; });
      if (dir === 'up' || dir === 'down') {
        let t = transpose(g);
        const doRight = dir === 'down';
        if (doRight) t = reverse(t);
        t = t.map((row) => { const { row: nr, gained: gg } = slideRow(row); gained += gg; return nr; });
        if (doRight) t = reverse(t);
        g = transpose(t);
      }
      // did anything change?
      const changed = JSON.stringify(g) !== JSON.stringify(grid);
      if (!changed) return;
      grid = g;
      score += gained;
      spawn();
      draw();
      if (!won && grid.some((row) => row.includes(2048))) {
        won = true;
        statusEl.textContent = '🎉 You made 2048! Keep going for a higher score.';
      }
      if (isGameOver()) {
        over = true;
        statusEl.textContent = 'Game over — final score ' + score + '.';
      }
    }

    function isGameOver() {
      for (let r = 0; r < N; r++)
        for (let c = 0; c < N; c++) {
          if (!grid[r][c]) return false;
          if (c + 1 < N && grid[r][c] === grid[r][c + 1]) return false;
          if (r + 1 < N && grid[r][c] === grid[r + 1][c]) return false;
        }
      return true;
    }

    root.querySelector('#gt-new').addEventListener('click', newGame);

    const KEYS = {
      ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down',
      ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right',
    };
    const onKey = (e) => {
      if (!winEl || !winEl.classList.contains('focused')) return;
      const dir = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
      if (!dir) return;
      e.preventDefault();
      move(dir);
    };
    window.addEventListener('keydown', onKey);

    newGame();
    os.addCleanup(() => window.removeEventListener('keydown', onKey));
  },
};