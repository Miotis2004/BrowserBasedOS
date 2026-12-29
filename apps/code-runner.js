// Code Runner: executes user JavaScript in a sandboxed iframe
// (sandbox="allow-scripts", NO allow-same-origin) and shows output + errors.
// The iframe cannot touch the parent page, storage or the VFS.

const SAMPLE = `// Try me — output appears below.
const nums = [1, 2, 3, 4];
console.log("Sum:", nums.reduce((a, b) => a + b, 0));
console.log("Square of 7:", 7 * 7);

setTimeout(() => console.log("(async) this also shows up"), 200);

// Uncomment to see error handling:
// throw new Error("boom");
console.warn("warnings are orange");
`;

function buildDoc(code) {
  const safeCode = code.replace(/<\/script>/gi, '<\\/script>');
  return `<!doctype html><html><head><meta charset="utf-8"></head><body><script>
(function () {
  function fmt(v) {
    try {
      if (v instanceof Error) return v.stack || String(v);
      if (typeof v === 'object' && v !== null) return JSON.stringify(v);
      return String(v);
    } catch (e) { return String(v); }
  }
  function send(type, args) {
    parent.postMessage({ __bos: true, type: type, args: Array.prototype.map.call(args, fmt) }, '*');
  }
  ['log', 'info', 'warn', 'error'].forEach(function (m) {
    var orig = console[m] ? console[m].bind(console) : function () {};
    console[m] = function () { send(m, arguments); orig.apply(null, arguments); };
  });
  window.onerror = function (msg, src, line, col, err) {
    send('error', [err && err.stack ? err.stack : String(msg) + ' (line ' + line + ')']);
  };
  window.addEventListener('unhandledrejection', function (e) {
    var r = e.reason;
    send('error', ['Unhandled rejection: ' + (r && r.stack ? r.stack : String(r))]);
  });
  parent.postMessage({ __bos: true, type: 'ready', args: [] }, '*');
  try {
${safeCode}
  } catch (e) {
    send('error', [e && e.stack ? e.stack : String(e)]);
  }
  parent.postMessage({ __bos: true, type: 'done', args: [] }, '*');
})();
</script></body></html>`;
}

export default {
  id: 'code-runner',
  name: 'Code Runner',
  icon: '⚡',
  width: 720,
  height: 560,
  create(root, os) {
    root.innerHTML = `
      <div class="app-fill">
        <div class="toolbar">
          <button class="btn primary" id="cr-run">▶ Run</button>
          <button class="btn" id="cr-clear">Clear output</button>
          <span class="spacer"></span>
          <span class="muted small">Sandboxed iframe — no page/storage access</span>
        </div>
        <div style="flex:1;display:flex;flex-direction:column;min-height:0">
          <textarea id="cr-code" class="input" spellcheck="false"
            style="height:45%;resize:vertical;border-radius:0;border:none;border-bottom:1px solid var(--border);
            font-family:ui-monospace,Consolas,monospace;font-size:13px">${SAMPLE.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</textarea>
          <div id="cr-out" style="flex:1;overflow:auto;padding:8px;
            font-family:ui-monospace,Consolas,monospace;font-size:13px;background:var(--panel2)"></div>
        </div>
      </div>`;

    const codeEl = root.querySelector('#cr-code');
    const out = root.querySelector('#cr-out');
    let iframe = null;
    let onMsg = null;
    let timer = null;

    function append(type, text) {
      const div = document.createElement('div');
      div.style.whiteSpace = 'pre-wrap';
      div.style.borderBottom = '1px solid var(--border)';
      div.style.padding = '2px 0';
      const colors = { error: '#e5484d', warn: '#f5a623', info: 'var(--muted)', done: 'var(--muted)', timeout: '#e5484d' };
      if (colors[type]) div.style.color = colors[type];
      const prefix = { error: '✗ ', warn: '⚠ ', done: '', log: '' }[type] ?? '';
      div.textContent = prefix + text;
      out.appendChild(div);
      out.scrollTop = out.scrollHeight;
    }

    function stopCurrent() {
      if (timer) { clearTimeout(timer); timer = null; }
      if (onMsg) { window.removeEventListener('message', onMsg); onMsg = null; }
      if (iframe) { iframe.remove(); iframe = null; }
    }

    function run() {
      stopCurrent();
      out.innerHTML = '';
      const frame = document.createElement('iframe');
      frame.style.display = 'none';
      frame.setAttribute('sandbox', 'allow-scripts');   // deliberately NOT allow-same-origin
      frame.srcdoc = buildDoc(codeEl.value);
      iframe = frame;

      let finished = false;
      timer = setTimeout(() => {
        if (finished) return;
        finished = true;
        append('timeout', '⏰ Timed out after 5 s — infinite loop? The sandbox was discarded.');
        stopCurrent();
      }, 5000);

      onMsg = (e) => {
        if (!e.data || e.data.__bos !== true) return;
        if (iframe && e.source !== iframe.contentWindow) return;
        if (e.data.type === 'ready') return;
        if (e.data.type === 'done') {
          finished = true;
          if (timer) { clearTimeout(timer); timer = null; }
          append('done', '— finished —');
          return;
        }
        append(e.data.type, (e.data.args || []).join(' '));
      };
      window.addEventListener('message', onMsg);
      document.body.appendChild(frame);
    }

    root.querySelector('#cr-run').addEventListener('click', run);
    root.querySelector('#cr-clear').addEventListener('click', () => { out.innerHTML = ''; });
    codeEl.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); run(); }
      if (e.key === 'Tab') {   // insert two spaces instead of leaving the textarea
        e.preventDefault();
        const s = codeEl.selectionStart;
        codeEl.value = codeEl.value.slice(0, s) + '  ' + codeEl.value.slice(codeEl.selectionEnd);
        codeEl.selectionStart = codeEl.selectionEnd = s + 2;
      }
    });

    os.addCleanup(stopCurrent);
  },
};