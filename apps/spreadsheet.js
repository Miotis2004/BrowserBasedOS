// Spreadsheet: cell grid with formulas (=A1+B2), SUM/AVERAGE/MIN/MAX/COUNT/PRODUCT,
// ranges, and circular-reference detection. Editing happens in the formula bar.

const COLS = 8, ROWS = 16;
const colLetter = (i) => String.fromCharCode(65 + i);
const refOf = (c, r) => colLetter(c) + (r + 1);
const REF_RE = /^([A-Z]{1,2})(\d+)$/;
function parseRef(s) {
  const m = REF_RE.exec(s.toUpperCase());
  if (!m) return null;
  let col = 0;
  for (const ch of m[1]) col = col * 26 + (ch.charCodeAt(0) - 64);
  return { col: col - 1, row: parseInt(m[2], 10) - 1 };
}

/* ---------- tokenizer ---------- */
function tokenize(src) {
  const toks = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === ' ' || c === '\t') { i++; continue; }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] || ''))) {
      let j = i;
      while (j < src.length && /[0-9.]/.test(src[j])) j++;
      toks.push({ t: 'num', v: parseFloat(src.slice(i, j)) });
      i = j; continue;
    }
    if (/[A-Za-z_]/.test(c)) {
      let j = i;
      while (j < src.length && /[A-Za-z0-9_]/.test(src[j])) j++;
      toks.push({ t: 'id', v: src.slice(i, j) });
      i = j; continue;
    }
    if ('+-*/():,'.includes(c)) { toks.push({ t: c }); i++; continue; }
    throw { code: 'ERR', msg: 'bad char ' + c };
  }
  return toks;
}

/* ---------- recursive-descent parser -> AST ---------- */
function parseFormula(src) {
  const toks = tokenize(src);
  let p = 0;
  const peek = () => toks[p];
  const eat = (t) => {
    if (!toks[p] || toks[p].t !== t) throw { code: 'ERR', msg: 'expected ' + t };
    return toks[p++];
  };
  const isCell = (tok) => tok && tok.t === 'id' && REF_RE.test(tok.v.toUpperCase());

  function parseExpr() {
    let node = parseTerm();
    while (peek() && (peek().t === '+' || peek().t === '-')) {
      const op = eat(peek().t).t;
      node = { t: 'bin', op, l: node, r: parseTerm() };
    }
    return node;
  }
  function parseTerm() {
    let node = parseFactor();
    while (peek() && (peek().t === '*' || peek().t === '/')) {
      const op = eat(peek().t).t;
      node = { t: 'bin', op, l: node, r: parseFactor() };
    }
    return node;
  }
  function parseFactor() {
    if (peek() && peek().t === '-') { eat('-'); return { t: 'neg', e: parseFactor() }; }
    if (peek() && peek().t === '+') { eat('+'); return parseFactor(); }
    return parsePrimary();
  }
  function parsePrimary() {
    const tok = peek();
    if (!tok) throw { code: 'ERR', msg: 'unexpected end' };
    if (tok.t === 'num') { eat('num'); return { t: 'num', v: tok.v }; }
    if (tok.t === '(') { eat('('); const e = parseExpr(); eat(')'); return e; }
    if (tok.t === 'id') {
      eat('id');
      const name = tok.v.toUpperCase();
      if (peek() && peek().t === '(') {           // function call
        eat('(');
        const args = [];
        if (peek() && peek().t !== ')') {
          args.push(parseExpr());
          while (peek() && peek().t === ',') { eat(','); args.push(parseExpr()); }
        }
        eat(')');
        return { t: 'func', name, args };
      }
      if (!REF_RE.test(tok.v.toUpperCase())) throw { code: 'ERR', msg: 'unknown ' + tok.v };
      // cell reference, possibly a range
      const a = parseRef(tok.v);
      if (peek() && peek().t === ':') {
        eat(':');
        const bTok = peek();
        if (!bTok || bTok.t !== 'id' || !REF_RE.test(bTok.v.toUpperCase()))
          throw { code: 'ERR', msg: 'bad range' };
        eat('id');
        return { t: 'range', a: refOf(a.col, a.row), b: refOf(parseRef(bTok.v).col, parseRef(bTok.v).row) };
      }
      return { t: 'ref', ref: refOf(a.col, a.row) };
    }
    throw { code: 'ERR', msg: 'unexpected token' };
  }

  const ast = parseExpr();
  if (p < toks.length) throw { code: 'ERR', msg: 'trailing input' };
  return ast;
}

/* ---------- evaluator with circular-reference detection ---------- */
function makeEvaluator(cells) {
  const visiting = new Set();

  function valueOf(ref) {
    if (visiting.has(ref)) throw { code: 'CIRC' };
    visiting.add(ref);
    try {
      const cell = cells.get(ref);
      const raw = cell ? cell.raw : '';
      if (raw == null || String(raw).trim() === '') return null;   // empty
      if (String(raw).startsWith('=')) return evalNode(parseFormula(String(raw).slice(1)));
      const n = Number(raw);
      if (String(raw).trim() !== '' && isFinite(n)) return n;
      return String(raw);
    } finally {
      visiting.delete(ref);
    }
  }

  function rangeValues(a, b) {
    const ra = parseRef(a), rb = parseRef(b);
    if (!ra || !rb) throw { code: 'ERR' };
    const c0 = Math.min(ra.col, rb.col), c1 = Math.max(ra.col, rb.col);
    const r0 = Math.min(ra.row, rb.row), r1 = Math.max(ra.row, rb.row);
    if ((c1 - c0 + 1) * (r1 - r0 + 1) > 10000) throw { code: 'ERR' };
    const out = [];
    for (let r = r0; r <= r1; r++)
      for (let c = c0; c <= c1; c++) out.push(valueOf(refOf(c, r)));
    return out;
  }

  const num = (x) => (x === null || x === '' ? 0 : typeof x === 'number' ? x : Number(x));

  function flatten(args, acc) {
    for (const a of args) {
      if (Array.isArray(a)) flatten(a, acc);
      else if (typeof a === 'number') acc.push(a);
    }
    return acc;
  }

  function evalNode(node) {
    switch (node.t) {
      case 'num': return node.v;
      case 'ref': return valueOf(node.ref);
      case 'range': return rangeValues(node.a, node.b);
      case 'neg': return -num(evalNode(node.e));
      case 'bin': {
        const l = evalNode(node.l), r = evalNode(node.r);
        if (Array.isArray(l) || Array.isArray(r)) throw { code: 'ERR' };
        const a = num(l), b = num(r);
        if (isNaN(a) || isNaN(b)) throw { code: 'ERR' };
        switch (node.op) {
          case '+': return a + b;
          case '-': return a - b;
          case '*': return a * b;
          case '/': if (b === 0) throw { code: 'DIV0' }; return a / b;
        }
        throw { code: 'ERR' };
      }
      case 'func': {
        const vals = flatten(node.args.map((a) => evalNode(a)), []);
        switch (node.name) {
          case 'SUM': return vals.reduce((s, x) => s + x, 0);
          case 'PRODUCT': return vals.length ? vals.reduce((s, x) => s * x, 1) : 0;
          case 'COUNT': return vals.length;
          case 'MIN': return vals.length ? Math.min(...vals) : 0;
          case 'MAX': return vals.length ? Math.max(...vals) : 0;
          case 'AVERAGE': {
            if (!vals.length) throw { code: 'DIV0' };
            return vals.reduce((s, x) => s + x, 0) / vals.length;
          }
          default: throw { code: 'ERR', msg: 'unknown fn ' + node.name };
        }
      }
    }
    throw { code: 'ERR' };
  }

  return { valueOf };
}

function formatVal(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number') {
    if (!isFinite(v)) return '#ERROR!';
    return String(Math.round(v * 1e10) / 1e10);
  }
  return String(v);
}

/* ---------- app ---------- */
export default {
  id: 'spreadsheet',
  name: 'Spreadsheet',
  icon: '📑',
  width: 720,
  height: 560,
  create(root, os) {
    const cells = new Map();   // ref -> {raw}
    let sel = { col: 0, row: 0 };

    root.innerHTML = `
      <div class="app-fill">
        <div class="toolbar">
          <span id="ss-ref" class="small" style="min-width:36px;text-align:center;font-weight:600">A1</span>
          <input class="input" id="ss-formula" placeholder="Value or =formula, e.g. =SUM(A1:A5)" style="flex:1">
          <button class="btn" id="ss-clear">Clear all</button>
          <button class="btn" id="ss-demo">Demo</button>
        </div>
        <div style="flex:1;overflow:auto">
          <table class="grid" id="ss-table" style="table-layout:fixed"></table>
        </div>
        <div class="muted small" style="padding:4px 8px;border-top:1px solid var(--border)">
          Click a cell, type in the bar, press Enter. Supports + − × ÷ ( ), ranges A1:B5,
          SUM/AVERAGE/MIN/MAX/COUNT/PRODUCT. Circular refs show <b>#CIRC!</b>.
        </div>
      </div>`;

    const table = root.querySelector('#ss-table');
    const formulaBar = root.querySelector('#ss-formula');
    const refLabel = root.querySelector('#ss-ref');
    const tdEls = [];

    // build header + cells
    const thead = document.createElement('thead');
    const htr = document.createElement('tr');
    htr.appendChild(document.createElement('th'));
    for (let c = 0; c < COLS; c++) {
      const th = document.createElement('th');
      th.textContent = colLetter(c);
      htr.appendChild(th);
    }
    thead.appendChild(htr);
    table.appendChild(thead);
    const tbody = document.createElement('tbody');
    for (let r = 0; r < ROWS; r++) {
      const tr = document.createElement('tr');
      const rh = document.createElement('th');
      rh.textContent = r + 1;
      tr.appendChild(rh);
      tdEls[r] = [];
      for (let c = 0; c < COLS; c++) {
        const td = document.createElement('td');
        td.style.cssText = 'height:26px;min-width:64px;cursor:cell;background:var(--panel);' +
          'overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
        td.dataset.ref = refOf(c, r);
        td.addEventListener('click', () => select(c, r));
        td.addEventListener('dblclick', () => { select(c, r); formulaBar.focus(); });
        tr.appendChild(td);
        tdEls[r][c] = td;
      }
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);

    function recompute() {
      const { valueOf } = makeEvaluator(cells);
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const ref = refOf(c, r);
          const td = tdEls[r][c];
          const cell = cells.get(ref);
          const raw = cell ? cell.raw : '';
          if (raw == null || String(raw).trim() === '') { td.textContent = ''; td.style.color = ''; continue; }
          if (String(raw).startsWith('=')) {
            try {
              const v = valueOf(ref);
              td.textContent = formatVal(v);
              td.style.color = '';
            } catch (e) {
              td.textContent = e.code === 'CIRC' ? '#CIRC!' : e.code === 'DIV0' ? '#DIV/0!' : '#ERROR!';
              td.style.color = '#e5484d';
            }
          } else {
            td.textContent = raw;
            td.style.color = '';
          }
        }
      }
    }

    function select(c, r) {
      sel = { col: c, row: r };
      for (let rr = 0; rr < ROWS; rr++)
        for (let cc = 0; cc < COLS; cc++)
          tdEls[rr][cc].style.outline = '';
      const ref = refOf(c, r);
      refLabel.textContent = ref;
      tdEls[r][c].style.outline = '2px solid var(--accent)';
      const cell = cells.get(ref);
      formulaBar.value = cell ? cell.raw : '';
      table.focus();
    }

    function commit(rawValue) {
      const ref = refOf(sel.col, sel.row);
      if (rawValue === '' || rawValue == null) cells.delete(ref);
      else cells.set(ref, { raw: rawValue });
      recompute();
    }

    formulaBar.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        commit(formulaBar.value);
        // move down
        const nr = Math.min(ROWS - 1, sel.row + 1);
        select(sel.col, nr);
      } else if (e.key === 'Escape') {
        const cell = cells.get(refOf(sel.col, sel.row));
        formulaBar.value = cell ? cell.raw : '';
        table.focus();
      }
    });
    formulaBar.addEventListener('blur', () => commit(formulaBar.value));

    // arrow-key navigation on the table
    root.tabIndex = 0;
    const onKey = (e) => {
      if (document.activeElement === formulaBar) return;
      let { col, row } = sel;
      if (e.key === 'ArrowUp') row--;
      else if (e.key === 'ArrowDown') row++;
      else if (e.key === 'ArrowLeft') col--;
      else if (e.key === 'ArrowRight') col++;
      else return;
      e.preventDefault();
      select(Math.max(0, Math.min(COLS - 1, col)), Math.max(0, Math.min(ROWS - 1, row)));
    };
    window.addEventListener('keydown', onKey);
    os.addCleanup(() => window.removeEventListener('keydown', onKey));

    root.querySelector('#ss-clear').addEventListener('click', () => {
      cells.clear();
      recompute();
      select(0, 0);
    });

    root.querySelector('#ss-demo').addEventListener('click', () => {
      cells.clear();
      cells.set('A1', { raw: '10' });
      cells.set('A2', { raw: '20' });
      cells.set('A3', { raw: '30' });
      cells.set('A4', { raw: '=SUM(A1:A3)' });
      cells.set('B1', { raw: '=AVERAGE(A1:A3)' });
      cells.set('B2', { raw: '=A4/3' });
      cells.set('C1', { raw: '=C1+1' });   // circular on purpose
      recompute();
      select(0, 0);
    });

    recompute();
    select(0, 0);
  },
};