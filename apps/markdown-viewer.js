// Markdown Viewer: live preview. HTML is escaped before rendering, so injected
// <script>/onerror etc. are shown as literal text, never executed.
export default {
  id: 'markdown-viewer',
  name: 'Markdown Viewer',
  icon: '📖',
  width: 760,
  height: 540,
  create(root, os) {
    const demo = `# Markdown Viewer

This preview is **safe**: raw HTML is escaped before rendering.

## Try injection — it will NOT run
<script>alert('hacked')</script>
<img src=x onerror="alert('hacked')">

## Formatting works
- **Bold**, *italic*, \`inline code\`
- [A link](https://example.com)
- [A javascript: link (neutralized)](javascript:alert(1))

1. Ordered
2. list

> A quote.

\`\`\`
function hello() { return "code blocks stay literal"; }
\`\`\`

---
Done.`;

    root.innerHTML = `
      <div class="app-fill" style="flex-direction:row">
        <div style="flex:1;display:flex;flex-direction:column;border-right:1px solid var(--border)">
          <div class="toolbar">
            <button class="btn" id="md-open">📂 Open…</button>
            <span class="spacer"></span>
            <span class="muted small">Source</span>
          </div>
          <textarea id="md-src" class="input" spellcheck="false"
            style="flex:1;resize:none;border-radius:0;border:none;font-family:ui-monospace,Consolas,monospace;font-size:13px"></textarea>
        </div>
        <div style="flex:1;display:flex;flex-direction:column">
          <div class="toolbar"><span class="muted small">Preview</span></div>
          <div id="md-preview" class="md-body" style="flex:1;overflow:auto;padding:14px"></div>
        </div>
      </div>`;

    const src = root.querySelector('#md-src');
    const preview = root.querySelector('#md-preview');

    function render() { preview.innerHTML = renderMarkdown(src.value); }
    src.addEventListener('input', render);

    root.querySelector('#md-open').addEventListener('click', async () => {
      let entries;
      try { entries = await os.vfs.list('/Documents'); } catch { entries = []; }
      const docs = entries.filter((e) => /\.(md|markdown|txt)$/i.test(e.name));
      if (!docs.length) { preview.innerHTML = '<p class="muted">No .md/.txt files in /Documents.</p>'; return; }
      const cur = docs.findIndex((e) => e.name === (os.args && os.args.path && os.args.path.split('/').pop()));
      const pick = docs[(cur + 1) % docs.length];
      const data = await os.vfs.read(pick.path);
      if (data !== null) { src.value = data; render(); os.setTitle(pick.name + ' — Markdown Viewer'); }
    });

    if (os.args && os.args.path) {
      os.vfs.read(os.args.path).then((data) => {
        if (data !== null) { src.value = data; render(); os.setTitle(os.args.path.split('/').pop() + ' — Markdown Viewer'); }
        else { src.value = demo; render(); }
      });
    } else {
      src.value = demo;
    }
    render();
  },
};

/* ---------- tiny, safe markdown renderer ---------- */
function esc(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function inline(s) {
  // s is already HTML-escaped
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '<em class="muted">[image: $1]</em>');
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, text, url) => {
    const u = url.replace(/&amp;/g, '&');
    if (!/^(https?:\/\/|mailto:|#|\/)/i.test(u)) return text; // neutralize javascript: etc.
    const safe = /^(https?:\/\/|mailto:)/i.test(u);
    return `<a href="${url}"${safe ? ' target="_blank" rel="noopener noreferrer"' : ''}>${text}</a>`;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/__([^_]+)__/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  s = s.replace(/(^|[^_])_([^_\n]+)_/g, '$1<em>$2</em>');
  s = s.replace(/~~([^~]+)~~/g, '<del>$1</del>');
  return s;
}

function renderMarkdown(text) {
  const lines = esc(text).split('\n');
  const out = [];
  let i = 0;
  let listType = null;      // 'ul' | 'ol'
  let inCode = false;
  const codeBuf = [];

  const closeList = () => { if (listType) { out.push(`</${listType}>`); listType = null; } };

  while (i < lines.length) {
    const line = lines[i];

    // fenced code block
    if (/^```/.test(line)) {
      if (inCode) { out.push('<pre><code>' + codeBuf.join('\n') + '</code></pre>'); codeBuf.length = 0; inCode = false; }
      else { closeList(); inCode = true; }
      i++; continue;
    }
    if (inCode) { codeBuf.push(line); i++; continue; }

    if (!line.trim()) { closeList(); i++; continue; }

    // heading
    const h = line.match(/^(#{1,6})\s+(.*)$/);
    if (h) { closeList(); const n = h[1].length; out.push(`<h${n}>${inline(h[2])}</h${n}>`); i++; continue; }

    // hr
    if (/^(\s*)(---|\*\*\*|___)\s*$/.test(line)) { closeList(); out.push('<hr>'); i++; continue; }

    // blockquote
    if (/^&gt;\s?/.test(line)) {
      closeList();
      out.push('<blockquote>' + inline(line.replace(/^&gt;\s?/, '')) + '</blockquote>');
      i++; continue;
    }

    // unordered list
    if (/^\s*[-*+]\s+/.test(line)) {
      if (listType !== 'ul') { closeList(); out.push('<ul>'); listType = 'ul'; }
      out.push('<li>' + inline(line.replace(/^\s*[-*+]\s+/, '')) + '</li>');
      i++; continue;
    }
    // ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      if (listType !== 'ol') { closeList(); out.push('<ol>'); listType = 'ol'; }
      out.push('<li>' + inline(line.replace(/^\s*\d+\.\s+/, '')) + '</li>');
      i++; continue;
    }

    // paragraph
    closeList();
    out.push('<p>' + inline(line) + '</p>');
    i++;
  }
  if (inCode) out.push('<pre><code>' + codeBuf.join('\n') + '</code></pre>');
  closeList();
  return out.join('\n');
}