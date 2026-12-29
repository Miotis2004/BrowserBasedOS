// Calculator: keyboard input, operator precedence, divide-by-zero handling.
export default {
  id: 'calculator',
  name: 'Calculator',
  icon: '🧮',
  width: 320,
  height: 460,
  create(root, os) {
    let expr = '';

    root.innerHTML = `
      <div class="app-fill" style="padding:10px;gap:10px">
        <div id="calc-display" style="background:var(--panel2);border:1px solid var(--border);
          border-radius:10px;padding:14px;text-align:right;font-size:30px;min-height:56px;
          overflow:hidden;white-space:nowrap;font-variant-numeric:tabular-nums">0</div>
        <div id="calc-expr" class="muted small" style="text-align:right;min-height:16px;
          overflow:hidden;white-space:nowrap"></div>
        <div style="flex:1;display:grid;grid-template-columns:repeat(4,1fr);gap:8px"></div>
      </div>`;

    const display = root.querySelector('#calc-display');
    const exprEl = root.querySelector('#calc-expr');
    const grid = root.querySelector('#calc-expr').nextElementSibling;

    const keys = [
      ['C', 'clear'], ['(', 'lparen'], [')', 'rparen'], ['⌫', 'back'],
      ['7', '7'], ['8', '8'], ['9', '9'], ['÷', '/'],
      ['4', '4'], ['5', '5'], ['6', '6'], ['×', '*'],
      ['1', '1'], ['2', '2'], ['3', '3'], ['−', '-'],
      ['0', '0'], ['.', '.'], ['%', '%'], ['+', '+'],
      ['±', 'negate'], ['√', 'sqrt'], ['^', '^'], ['=', 'equals'],
    ];

    for (const [label, val] of keys) {
      const b = document.createElement('button');
      b.className = 'btn';
      b.textContent = label;
      b.style.cssText = 'font-size:18px;padding:0;min-height:44px';
      if (val === 'equals') b.classList.add('primary');
      if (['clear', 'back'].includes(val)) b.classList.add('danger');
      b.addEventListener('click', () => press(val));
      grid.appendChild(b);
    }

    function press(val) {
      if (val === 'clear') { expr = ''; }
      else if (val === 'back') { expr = expr.slice(0, -1); }
      else if (val === 'equals') { return evaluate(); }
      else if (val === 'negate') { expr = negateLast(expr); }
      else if (val === 'sqrt') { expr += '√'; }
      else { expr += val; }
      render();
    }

    function render() {
      exprEl.textContent = expr;
      // live preview
      try {
        if (expr && /[+\-*/^%√(]/.test(expr)) {
          const v = evalExpr(expr);
          display.textContent = fmt(v);
          display.style.color = '';
          return;
        }
      } catch { /* incomplete — just show raw */ }
      display.textContent = expr || '0';
      display.style.color = '';
    }

    function evaluate() {
      if (!expr) return;
      try {
        const v = evalExpr(expr);
        display.textContent = fmt(v);
        exprEl.textContent = expr + ' =';
        expr = fmt(v);
      } catch (e) {
        display.textContent = e.message === 'divide by zero' ? 'Cannot divide by zero' : 'Error';
        display.style.color = '#e5484d';
        exprEl.textContent = expr;
        expr = '';
      }
    }

    // keyboard
    const keyMap = {
      '/': '/', '*': '*', '+': '+', '-': '-', '(': '(', ')': ')',
      '.': '.', '%': '%', '^': '^',
      Enter: 'equals', '=': 'equals', Backspace: 'back', Escape: 'clear',
      Delete: 'clear',
    };
    const onKey = (e) => {
      let val = null;
      if (/^[0-9]$/.test(e.key)) val = e.key;
      else if (keyMap[e.key]) val = keyMap[e.key];
      if (val) { e.preventDefault(); press(val); }
    };
    window.addEventListener('keydown', onKey);
    os.addCleanup(() => window.removeEventListener('keydown', onKey));

    render();
    // focus so keyboard works immediately
    root.tabIndex = 0;
    root.focus();
  },
};

function negateLast(expr) {
  // wrap the trailing number in (-…)
  const m = expr.match(/(\d*\.?\d+)$/);
  if (!m) return expr;
  const start = expr.length - m[1].length;
  const before = expr.slice(0, start);
  // if the char before the number is an operator or lparen, toggle a minus
  if (/[+\-*/^(√%^-]$/.test(before)) {
    if (before.endsWith('-') && /[+\-*/(√%^]$/.test(before.slice(0, -1))) {
      return before.slice(0, -1) + m[1]; // remove the minus
    }
    return before + '(-' + m[1] + ')';
  }
  return before + '(-' + m[1] + ')';
}

function fmt(v) {
  if (!isFinite(v)) return 'Error';
  const r = Math.round(v * 1e10) / 1e10;
  return String(r);
}

// --- safe expression evaluator (shunting-yard), no eval() ---
function evalExpr(src) {
  const tokens = tokenize(src);
  const output = [];
  const ops = [];
  const prec = { '+': 1, '-': 1, '*': 2, '/': 2, '%': 2, '^': 3, '√': 4 };
  const rightAssoc = { '^': true, '√': true };

  for (const t of tokens) {
    if (typeof t === 'number') { output.push(t); continue; }
    if (t === '(') { ops.push(t); continue; }
    if (t === ')') {
      while (ops.length && ops[ops.length - 1] !== '(') output.push(ops.pop());
      if (!ops.length) throw new Error('mismatched parentheses');
      ops.pop();
      continue;
    }
    // operator
    if (t === '√') { // unary, prefix
      ops.push(t);
      continue;
    }
    while (ops.length) {
      const top = ops[ops.length - 1];
      if (top === '(') break;
      if (rightAssoc[t] ? prec[top] > prec[t] : prec[top] >= prec[t]) output.push(ops.pop());
      else break;
    }
    ops.push(t);
  }
  while (ops.length) {
    const op = ops.pop();
    if (op === '(') throw new Error('mismatched parentheses');
    output.push(op);
  }
  return evalRPN(output);
}

function evalRPN(rpn) {
  const st = [];
  for (const t of rpn) {
    if (typeof t === 'number') { st.push(t); continue; }
    if (t === '√') {
      const a = st.pop();
      if (a === undefined) throw new Error('bad expression');
      if (a < 0) throw new Error('invalid input');
      st.push(Math.sqrt(a));
      continue;
    }
    const b = st.pop(), a = st.pop();
    if (a === undefined || b === undefined) throw new Error('bad expression');
    switch (t) {
      case '+': st.push(a + b); break;
      case '-': st.push(a - b); break;
      case '*': st.push(a * b); break;
      case '/': if (b === 0) throw new Error('divide by zero'); st.push(a / b); break;
      case '%': if (b === 0) throw new Error('divide by zero'); st.push(a % b); break;
      case '^': st.push(Math.pow(a, b)); break;
      default: throw new Error('bad expression');
    }
  }
  if (st.length !== 1) throw new Error('bad expression');
  return st[0];
}

function tokenize(src) {
  const out = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === ' ') { i++; continue; }
    if (/[0-9.]/.test(c)) {
      let j = i;
      while (j < src.length && /[0-9.]/.test(src[j])) j++;
      out.push(parseFloat(src.slice(i, j)));
      i = j;
      continue;
    }
    if ('+-*/%^()√'.includes(c)) { out.push(c); i++; continue; }
    throw new Error('bad character: ' + c);
  }
  return out;
}