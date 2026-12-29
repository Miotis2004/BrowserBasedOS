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
        const vals = flatten(node.args, []);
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


const cells = new Map();
cells.set('A1', { raw: '10' });
cells.set('A2', { raw: '20' });
cells.set('A3', { raw: '30' });
cells.set('A4', { raw: '=SUM(A1:A3)' });
cells.set('B1', { raw: '=AVERAGE(A1:A3)' });
cells.set('C1', { raw: '=C1+1' });
const { valueOf } = makeEvaluator(cells);
console.log('A4 =', valueOf('A4'));
console.log('B1 =', valueOf('B1'));
try { console.log('C1 =', valueOf('C1')); } catch (e) { console.log('C1 threw', JSON.stringify(e)); }
console.log('valueOf A1 =', JSON.stringify(valueOf('A1')));
console.log('range A1:A3 =', JSON.stringify(rangeValues ? 'n/a' : 'n/a'));
