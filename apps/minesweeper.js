// Minesweeper: first click is always safe (mines placed after it, excluding
// the clicked cell and its neighbours). Left-click reveals, right-click flags.

const LEVELS = {
  beginner: { cols: 9, rows: 9, mines: 10 },
  custom: { cols: 16, rows: 16, mines: 40 },
};

export default {
  id: 'minesweeper',
  name: 'Minesweeper',
  icon: '💣',
  width: 520,
  height: 600,
  create(root, os) {
    let level = 'beginner';
    let cols, rows, mines;
    let board;          // array of {mine, revealed, flagged, adj}
    let started, over, won;
    let flagsUsed, revealedCount;
    let timerId = null, seconds = 0;

    root.innerHTML = `
      <div class="app-fill" style="align-items:center;gap:10px;padding:12px">
        <div class="toolbar" style="width:100%">
          <select id="ms-level" class="input" style="width:auto">
            <option value="beginner">Beginner 9×9</option>
            <option value="custom">Custom 16×16</option>
          </select>
          <button class="btn" id="ms-new">🙂 New game</button>
          <span class="spacer"></span>
          <span class="small">💣 <b id="ms-mines">0</b></span>
          <span class="small">⏱ <b id="ms-time">0</b></span>
        </div>
        <div id="ms-grid" style="display:grid;gap:2px;user-select:none"></div>
        <div class="muted small" id="ms-status">Left-click reveals · right-click flags. First click is safe.</div>
      </div>`;

    const gridEl = root.querySelector('#ms-grid');
    const minesEl = root.querySelector('#ms-mines');
    const timeEl = root.querySelector('#ms-time');
    const statusEl = root.querySelector('#ms-status');
    const levelSel = root.querySelector('#ms-level');

    const idx = (c, r) => r * cols + c;
    const inBounds = (c, r) => c >= 0 && r >= 0 && c < cols && r < rows;

    function neighbors(c, r) {
      const out = [];
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          if (inBounds(c + dx, r + dy)) out.push([c + dx, r + dy]);
        }
      return out;
    }

    function newGame() {
      ({ cols, rows, mines } = LEVELS[level]);
      board = Array.from({ length: cols * rows }, () =>
        ({ mine: false, revealed: false, flagged: false, adj: 0 }));
      started = false; over = false; won = false;
      flagsUsed = 0; revealedCount = 0; seconds = 0;
      if (timerId) { clearInterval(timerId); timerId = null; }
      timeEl.textContent = '0';
      minesEl.textContent = mines;
      statusEl.textContent = 'Left-click reveals · right-click flags. First click is safe.';
      buildGrid();
      draw();
    }

    function placeMines(safeC, safeR) {
      const excluded = new Set([idx(safeC, safeR),
        ...neighbors(safeC, safeR).map(([c, r]) => idx(c, r))]);
      let placed = 0;
      while (placed < mines) {
        const i = Math.floor(Math.random() * board.length);
        if (board[i].mine || excluded.has(i)) continue;
        board[i].mine = true;
        placed++;
      }
      for (let r = 0; r < rows; r++)
        for (let c = 0; c < cols; c++) {
          let n = 0;
          for (const [nc, nr] of neighbors(c, r)) if (board[idx(nc, nr)].mine) n++;
          board[idx(c, r)].adj = n;
        }
      started = true;
      timerId = setInterval(() => { seconds++; timeEl.textContent = seconds; }, 1000);
    }

    function buildGrid() {
      gridEl.innerHTML = '';
      gridEl.style.gridTemplateColumns = `repeat(${cols}, 28px)`;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const cell = document.createElement('div');
          cell.style.cssText = 'width:28px;height:28px;display:flex;align-items:center;' +
            'justify-content:center;font-weight:700;font-size:14px;border-radius:4px;cursor:pointer';
          cell.addEventListener('click', () => reveal(c, r));
          cell.addEventListener('contextmenu', (e) => { e.preventDefault(); flag(c, r); });
          gridEl.appendChild(cell);
        }
      }
    }

    const NUM_COLORS = ['', '#2563eb', '#16a34a', '#dc2626', '#7c3aed',
      '#b45309', '#0891b2', '#000', '#666'];

    function draw() {
      const cells = gridEl.children;
      for (let i = 0; i < board.length; i++) {
        const b = board[i];
        const el = cells[i];
        el.textContent = '';
        el.style.background = '';
        el.style.color = '';
        if (b.revealed) {
          el.style.background = 'var(--panel2)';
          if (b.mine) {
            el.textContent = '💣';
            el.style.background = over && !b.flagged ? '#e5484d' : 'var(--panel2)';
          } else if (b.adj > 0) {
            el.textContent = b.adj;
            el.style.color = NUM_COLORS[b.adj];
          }
        } else {
          el.style.background = 'var(--hover)';
          el.style.border = '1px solid var(--border)';
          if (b.flagged) el.textContent = '🚩';
          else if (over && b.mine) el.textContent = '💣';
        }
      }
    }

    function reveal(c, r) {
      if (over) return;
      const b = board[idx(c, r)];
      if (b.flagged || b.revealed) return;
      if (!started) placeMines(c, r);
      // flood fill
      const stack = [[c, r]];
      while (stack.length) {
        const [cc, rr] = stack.pop();
        const cell = board[idx(cc, rr)];
        if (cell.revealed || cell.flagged) continue;
        cell.revealed = true;
        revealedCount++;
        if (cell.mine) return hitMine();
        if (cell.adj === 0)
          for (const [nc, nr] of neighbors(cc, rr)) {
            const n = board[idx(nc, nr)];
            if (!n.revealed && !n.mine) stack.push([nc, nr]);
          }
      }
      draw();
      checkWin();
    }

    function flag(c, r) {
      if (over) return;
      const b = board[idx(c, r)];
      if (b.revealed) return;
      b.flagged = !b.flagged;
      flagsUsed += b.flagged ? 1 : -1;
      minesEl.textContent = mines - flagsUsed;
      draw();
    }

    function hitMine() {
      over = true;
      clearInterval(timerId);
      for (const b of board) if (b.mine) b.revealed = true;
      statusEl.textContent = '💥 Boom! Game over — press New game.';
      draw();
    }

    function checkWin() {
      if (revealedCount === board.length - mines) {
        over = true; won = true;
        clearInterval(timerId);
        statusEl.textContent = `🎉 You win! ${seconds}s, ${mines - flagsUsed} mines left unflagged.`;
        // auto-flag remaining mines
        for (const b of board) if (b.mine) b.flagged = true;
        draw();
      }
    }

    root.querySelector('#ms-new').addEventListener('click', newGame);
    levelSel.addEventListener('change', () => { level = levelSel.value; newGame(); });

    newGame();
    os.addCleanup(() => { if (timerId) clearInterval(timerId); });
  },
};