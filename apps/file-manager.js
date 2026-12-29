// File Manager: browse the VFS, create/rename/move/delete, open files.
import { promptModal, confirmModal, toast } from '../js/os/shell.js';

const TEXT_EXT = /\.(txt|md|json|csv|js|css|html|log)$/i;
const IMG_EXT = /\.(png|jpg|jpeg|gif|webp|bmp)$/i;

export default {
  id: 'file-manager',
  name: 'File Manager',
  icon: '🗂️',
  width: 680,
  height: 480,
  create(root, os) {
    const startDir = os.args && os.args.path ? dirname(os.args.path) : '/Documents';
    let cwd = startDir;
    let selected = null;

    root.innerHTML = `
      <div class="app-fill">
        <div class="toolbar">
          <button class="btn" data-a="up" title="Up">↑ Up</button>
          <span class="spacer"></span>
          <button class="btn" data-a="newfolder">📁 New Folder</button>
          <button class="btn" data-a="newfile">📄 New File</button>
          <button class="btn" data-a="rename">✏️ Rename</button>
          <button class="btn" data-a="move">📦 Move</button>
          <button class="btn danger" data-a="delete">🗑️ Delete</button>
        </div>
        <div class="toolbar pathbar" style="font-size:13px"></div>
        <div class="filelist" style="flex:1;overflow:auto"></div>
        <div class="statusbar muted small" style="padding:4px 8px;border-top:1px solid var(--border)"></div>
      </div>`;

    const listEl = root.querySelector('.filelist');
    const pathEl = root.querySelector('.pathbar');
    const statusEl = root.querySelector('.statusbar');

    function renderPath() {
      pathEl.innerHTML = '';
      const parts = cwd.split('/').filter(Boolean);
      const crumb = document.createElement('button');
      crumb.className = 'btn';
      crumb.textContent = '/';
      crumb.onclick = () => go('/');
      pathEl.appendChild(crumb);
      let acc = '';
      for (const p of parts) {
        acc += '/' + p;
        const target = acc;
        const sep = document.createElement('span');
        sep.className = 'muted';
        sep.textContent = ' › ';
        const b = document.createElement('button');
        b.className = 'btn';
        b.textContent = p;
        b.onclick = () => go(target);
        pathEl.append(sep, b);
      }
    }

    async function go(dir) {
      cwd = dir;
      selected = null;
      await refresh();
    }

    async function refresh() {
      renderPath();
      listEl.innerHTML = '';
      let entries;
      try { entries = await os.vfs.list(cwd); }
      catch (e) { listEl.textContent = 'Error: ' + e.message; return; }

      if (cwd !== '/') {
        const up = document.createElement('div');
        up.className = 'frow';
        up.innerHTML = `<span class="fglyph">⬆️</span><span class="fname">..</span>`;
        up.onclick = () => go(dirname(cwd));
        listEl.appendChild(up);
      }

      for (const e of entries) {
        const row = document.createElement('div');
        row.className = 'frow';
        row.tabIndex = 0;
        row.dataset.path = e.path;
        const glyph = e.type === 'folder' ? '📁' : (IMG_EXT.test(e.name) ? '🖼️' : '📄');
        row.innerHTML = `<span class="fglyph">${glyph}</span>` +
          `<span class="fname"></span><span class="fmeta muted small"></span>`;
        row.querySelector('.fname').textContent = e.name;
        row.querySelector('.fmeta').textContent =
          e.type === 'file' ? fmtSize(e.size) : '';
        row.onclick = () => select(row, e);
        row.ondblclick = () => openEntry(e);
        row.onkeydown = (ev) => { if (ev.key === 'Enter') openEntry(e); };
        listEl.appendChild(row);
      }
      statusEl.textContent = `${entries.length} item${entries.length === 1 ? '' : 's'} — ${cwd}` +
        (selected ? ` — selected: ${selected.name}` : '');
    }

    function select(row, entry) {
      for (const r of listEl.children) r.classList.remove('selected');
      row.classList.add('selected');
      selected = entry;
      statusEl.textContent = `selected: ${entry.name}`;
    }

    async function openEntry(e) {
      if (e.type === 'folder') return go(e.path);
      if (IMG_EXT.test(e.name)) return os.openApp('image-viewer', { path: e.path });
      if (TEXT_EXT.test(e.name) || !IMG_EXT.test(e.name)) {
        return os.openApp('text-editor', { path: e.path });
      }
    }

    // --- toolbar actions ---
    root.addEventListener('click', async (ev) => {
      const btn = ev.target.closest('button[data-a]');
      if (!btn) return;
      const a = btn.dataset.a;
      if (a === 'up') return go(dirname(cwd));
      if (a === 'newfolder') return createFolder();
      if (a === 'newfile') return createFile();
      if (a === 'rename') return renameEntry();
      if (a === 'move') return moveEntry();
      if (a === 'delete') return deleteEntry();
    });

    async function createFolder() {
      const name = await promptModal('New folder name', 'New Folder');
      if (!name) return;
      try { await os.vfs.mkdir(join(cwd, name)); await refresh(); }
      catch (e) { toast('Error: ' + e.message); }
    }

    async function createFile() {
      const name = await promptModal('New file name', 'untitled.txt');
      if (!name) return;
      try { await os.vfs.write(join(cwd, name), ''); await refresh(); }
      catch (e) { toast('Error: ' + e.message); }
    }

    async function renameEntry() {
      if (!selected) return toast('Select an item first');
      const name = await promptModal('Rename "' + selected.name + '"', selected.name);
      if (!name || name === selected.name) return;
      try { await os.vfs.rename(selected.path, join(cwd, name)); selected = null; await refresh(); }
      catch (e) { toast('Error: ' + e.message); }
    }

    async function moveEntry() {
      if (!selected) return toast('Select an item first');
      const folders = await os.vfs.list('/');
      const dest = await promptModal('Move "' + selected.name + '" to (folder path)',
        selected.type === 'folder' ? '/' : '/Documents');
      if (!dest) return;
      try {
        await os.vfs.rename(selected.path, join(dest, selected.name));
        selected = null; toast('Moved'); await refresh();
      } catch (e) { toast('Error: ' + e.message); }
    }

    async function deleteEntry() {
      if (!selected) return toast('Select an item first');
      const ok = await confirmModal(`Delete "${selected.name}"?` +
        (selected.type === 'folder' ? ' This deletes everything inside.' : ''),
        { okLabel: 'Delete', danger: true });
      if (!ok) return;
      try { await os.vfs.remove(selected.path); selected = null; await refresh(); }
      catch (e) { toast('Error: ' + e.message); }
    }

    const unsub = os.vfs.onChange(() => refresh());
    os.addCleanup(unsub);
    refresh();
  },
};

function join(dir, name) {
  return (dir === '/' ? '' : dir) + '/' + name;
}
function dirname(p) {
  const i = p.lastIndexOf('/');
  return i <= 0 ? '/' : p.slice(0, i);
}
function fmtSize(n) {
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
  return (n / 1024 / 1024).toFixed(1) + ' MB';
}