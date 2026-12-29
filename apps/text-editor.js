// Text Editor: open, save, save as, unsaved-changes warning.
import { promptModal, confirmModal, toast } from '../js/os/shell.js';

export default {
  id: 'text-editor',
  name: 'Text Editor',
  icon: '📝',
  width: 620,
  height: 480,
  create(root, os) {
    let path = (os.args && os.args.path) || null;
    let dirty = false;

    root.innerHTML = `
      <div class="app-fill">
        <div class="toolbar">
          <button class="btn" data-a="new">🗋 New</button>
          <button class="btn" data-a="open">📂 Open…</button>
          <button class="btn" data-a="save">💾 Save</button>
          <button class="btn" data-a="saveas">💾 Save As…</button>
          <span class="spacer"></span>
          <span class="muted small" id="te-status"></span>
        </div>
        <textarea id="te-area" spellcheck="false" style="flex:1;width:100%;resize:none;border:0;
          outline:none;padding:10px;font:13px/1.5 ui-monospace,Consolas,monospace;
          background:var(--panel);color:var(--text)"></textarea>
      </div>`;

    const area = root.querySelector('#te-area');
    const status = root.querySelector('#te-status');

    function updateTitle() {
      const name = path ? path.split('/').pop() : 'Untitled';
      os.setTitle(name + (dirty ? ' •' : '') + ' — Text Editor');
      status.textContent = (path || 'not saved') +
        (dirty ? ' — unsaved changes' : '') +
        ` — ${area.value.length} chars`;
    }

    async function loadFile(p) {
      const content = await os.vfs.read(p);
      if (content === null) throw new Error('file not found: ' + p);
      path = p;
      area.value = content;
      dirty = false;
      updateTitle();
    }

    area.addEventListener('input', () => {
      if (!dirty) { dirty = true; updateTitle(); }
    });
    area.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
      save();
      }
    });

    async function save() {
      if (!path) return saveAs();
      try {
        await os.vfs.write(path, area.value);
        dirty = false;
        updateTitle();
      } catch (e) { toast('Save failed: ' + e.message); }
    }

    async function saveAs() {
      const def = path || '/Documents/untitled.txt';
      const p = await promptModal('Save as (full path)', def);
      if (!p) return;
      try {
        await os.vfs.write(p, area.value);
        path = p;
        dirty = false;
        updateTitle();
        toast('Saved to ' + p);
      } catch (e) { toast('Save failed: ' + e.message); }
    }

    async function openFile() {
      if (dirty) {
        const ok = await confirmModal('Discard unsaved changes and open another file?');
        if (!ok) return;
      }
      const p = await promptModal('Open file (full path)', path || '/Documents/Welcome.txt');
      if (!p) return;
      try { await loadFile(p); }
      catch (e) { toast(e.message); }
    }

    root.addEventListener('click', async (ev) => {
      const btn = ev.target.closest('button[data-a]');
      if (!btn) return;
      const a = btn.dataset.a;
      if (a === 'save') return save();
      if (a === 'saveas') return saveAs();
      if (a === 'open') return openFile();
      if (a === 'new') {
        if (dirty) {
          const ok = await confirmModal('Discard unsaved changes and start a new file?');
          if (!ok) return;
        }
        path = null;
        area.value = '';
        dirty = false;
        updateTitle();
        area.focus();
      }
    });

    // unsaved-changes warning on close
    os.beforeClose(async () => {
      if (!dirty) return true;
      return await confirmModal('You have unsaved changes. Close anyway?',
        { okLabel: 'Discard', danger: true });
    });

    // load initial file
    (async () => {
      if (path) {
        try { await loadFile(path); }
        catch (e) { toast(e.message); area.value = ''; updateTitle(); }
      } else {
        updateTitle();
      }
      area.focus();
    })();
  },
};