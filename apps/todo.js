// To-Do list: add, complete, delete, filter (localStorage).
import { promptModal } from '../js/os/shell.js';

const STORE = 'bos.todo';
const load = () => { try { return JSON.parse(localStorage.getItem(STORE)) || []; } catch { return []; } };
const save = (t) => localStorage.setItem(STORE, JSON.stringify(t));

export default {
  id: 'todo',
  name: 'To-Do List',
  icon: '✅',
  width: 480,
  height: 500,
  create(root, os) {
    let todos = load();                 // {id, text, done}
    let filter = 'all';                 // all | active | done

    root.innerHTML = `
      <div class="app-fill">
        <div class="toolbar">
          <input class="input" id="td-input" placeholder="Add a task and press Enter" style="flex:1">
          <button class="btn primary" id="td-add">Add</button>
        </div>
        <div class="toolbar">
          <button class="btn" data-f="all">All</button>
          <button class="btn" data-f="active">Active</button>
          <button class="btn" data-f="done">Done</button>
          <span class="spacer"></span>
          <span class="muted small" id="td-count"></span>
        </div>
        <div id="td-list" style="flex:1;overflow:auto;padding:6px"></div>
      </div>`;

    const listEl = root.querySelector('#td-list');
    const input = root.querySelector('#td-input');
    const countEl = root.querySelector('#td-count');
    const filterBtns = [...root.querySelectorAll('[data-f]')];

    function draw() {
      for (const b of filterBtns) b.classList.toggle('primary', b.dataset.f === filter);
      listEl.innerHTML = '';
      const shown = todos.filter((t) =>
        filter === 'all' ? true : filter === 'active' ? !t.done : t.done);
      if (!shown.length) {
        listEl.innerHTML = '<div class="muted small" style="text-align:center;padding:24px">Nothing here. 🎉</div>';
      }
      for (const t of shown) {
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;align-items:center;gap:10px;padding:8px;border-bottom:1px solid var(--border)';
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = t.done;
        cb.addEventListener('change', () => { t.done = cb.checked; save(todos); draw(); });
        const span = document.createElement('span');
        span.textContent = t.text;
        span.style.cssText = 'flex:1;' + (t.done ? 'text-decoration:line-through;opacity:.55' : '');
        const edit = document.createElement('button');
        edit.className = 'btn small';
        edit.textContent = '✏️';
        edit.title = 'Edit';
        edit.addEventListener('click', async () => {
          const v = await promptModal('Edit task', t.text);
          if (v !== null && v.trim()) { t.text = v.trim(); save(todos); draw(); }
        });
        const del = document.createElement('button');
        del.className = 'btn danger small';
        del.textContent = '🗑️';
        del.title = 'Delete';
        del.addEventListener('click', () => { todos = todos.filter((x) => x !== t); save(todos); draw(); });
        row.append(cb, span, edit, del);
        listEl.appendChild(row);
      }
      const active = todos.filter((t) => !t.done).length;
      countEl.textContent = `${active} active / ${todos.length} total`;
    }

    function add() {
      const text = input.value.trim();
      if (!text) return;
      todos.push({ id: 't' + Date.now() + Math.random().toString(36).slice(2, 6), text, done: false });
      input.value = '';
      save(todos);
      draw();
    }

    root.querySelector('#td-add').addEventListener('click', add);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });
    for (const b of filterBtns) b.addEventListener('click', () => { filter = b.dataset.f; draw(); });

    draw();
  },
};