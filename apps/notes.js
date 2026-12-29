// Notes: a scratch list of text notes (localStorage).
import { promptModal, confirmModal } from '../js/os/shell.js';

const STORE = 'bos.notes';
const load = () => { try { return JSON.parse(localStorage.getItem(STORE)) || []; } catch { return []; } };
const save = (n) => localStorage.setItem(STORE, JSON.stringify(n));

export default {
  id: 'notes',
  name: 'Notes',
  icon: '📝',
  width: 620,
  height: 460,
  create(root, os) {
    let notes = load();                 // {id, title, body, modified}
    let selectedId = notes[0]?.id ?? null;

    root.innerHTML = `
      <div class="app-fill" style="flex-direction:row">
        <div style="width:200px;border-right:1px solid var(--border);display:flex;flex-direction:column">
          <div class="toolbar" style="border-bottom:1px solid var(--border)">
            <button class="btn primary" id="nt-new" style="flex:1">＋ New</button>
          </div>
          <div id="nt-list" style="flex:1;overflow:auto"></div>
        </div>
        <div style="flex:1;display:flex;flex-direction:column">
          <div class="toolbar">
            <input class="input" id="nt-title" placeholder="Title" style="flex:1">
            <button class="btn danger" id="nt-del">Delete</button>
          </div>
          <textarea id="nt-body" class="input" placeholder="Write your note…"
            style="flex:1;resize:none;border-radius:0;border:none;font-family:inherit"></textarea>
        </div>
      </div>`;

    const listEl = root.querySelector('#nt-list');
    const titleEl = root.querySelector('#nt-title');
    const bodyEl = root.querySelector('#nt-body');

    function drawList() {
      listEl.innerHTML = '';
      if (!notes.length) {
        listEl.innerHTML = '<div class="muted small" style="padding:12px">No notes yet.</div>';
        return;
      }
      for (const n of notes) {
        const item = document.createElement('div');
        item.style.cssText = 'padding:8px 10px;cursor:pointer;border-bottom:1px solid var(--border)' +
          (n.id === selectedId ? ';background:color-mix(in srgb, var(--accent) 20%, transparent)' : '');
        const t = document.createElement('div');
        t.style.cssText = 'font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
        t.textContent = n.title || 'Untitled';
        const s = document.createElement('div');
        s.className = 'muted small';
        s.style.cssText = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
        s.textContent = (n.body || '').slice(0, 40) || '(empty)';
        item.append(t, s);
        item.addEventListener('click', () => { selectedId = n.id; drawList(); drawEditor(); });
        listEl.appendChild(item);
      }
    }

    function drawEditor() {
      const n = notes.find((x) => x.id === selectedId);
      titleEl.value = n ? n.title : '';
      bodyEl.value = n ? n.body : '';
      titleEl.disabled = bodyEl.disabled = !n;
    }

    function current() { return notes.find((x) => x.id === selectedId); }

    titleEl.addEventListener('input', () => { const n = current(); if (n) { n.title = titleEl.value; n.modified = Date.now(); save(notes); drawList(); } });
    bodyEl.addEventListener('input', () => { const n = current(); if (n) { n.body = bodyEl.value; n.modified = Date.now(); save(notes); } });

    root.querySelector('#nt-new').addEventListener('click', async () => {
      const title = await promptModal('New note title', 'New note');
      if (!title) return;
      const n = { id: 'n' + Date.now() + Math.random().toString(36).slice(2, 6), title, body: '', modified: Date.now() };
      notes.unshift(n);
      selectedId = n.id;
      save(notes);
      drawList();
      drawEditor();
      bodyEl.focus();
    });

    root.querySelector('#nt-del').addEventListener('click', async () => {
      const n = current();
      if (!n) return;
      const ok = await confirmModal('Delete note "' + (n.title || 'Untitled') + '"?', { okLabel: 'Delete', danger: true });
      if (!ok) return;
      notes = notes.filter((x) => x !== n);
      selectedId = notes[0]?.id ?? null;
      save(notes);
      drawList();
      drawEditor();
    });

    drawList();
    drawEditor();
  },
};