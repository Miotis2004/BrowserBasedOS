// Shell: desktop icons, taskbar + clock, start menu with search,
// desktop right-click menu, and modal helpers used by apps.
import { registry } from './registry.js';
import * as wm from './windows.js';
import { vfs } from './vfs.js';

const $ = (sel) => document.querySelector(sel);

/* ---------- settings (localStorage) ---------- */

export function getSettings() {
  try { return JSON.parse(localStorage.getItem('bos.settings')) || {}; }
  catch { return {}; }
}

export function applySettings() {
  const s = getSettings();
  document.body.dataset.theme = s.theme === 'light' ? 'light' : 'dark';
  document.body.style.setProperty('--accent', s.accent || '#4f8cff');
  const desktop = $('#desktop');
  desktop.className = '';
  if (s.wallpaper) desktop.classList.add(s.wallpaper);
}

/* ---------- modal helpers (used by apps) ---------- */

export function modal(contentEl, { title } = {}) {
  const backdrop = $('#modal-backdrop');
  const box = $('#modal');
  box.innerHTML = '';
  if (title) {
    const h = document.createElement('h3');
    h.textContent = title;
    box.appendChild(h);
  }
  box.appendChild(contentEl);
  backdrop.classList.remove('hidden');
  return new Promise((resolve) => {
    const done = (val) => {
      backdrop.classList.add('hidden');
      document.removeEventListener('keydown', onKey);
      resolve(val);
    };
    const onKey = (e) => { if (e.key === 'Escape') done(null); };
    backdrop.onmousedown = (e) => { if (e.target === backdrop) done(null); };
    document.addEventListener('keydown', onKey);
    box._done = done;
  });
}

export function promptModal(title, defaultValue = '') {
  const div = document.createElement('div');
  const input = document.createElement('input');
  input.className = 'input';
  input.value = defaultValue;
  const row = document.createElement('div');
  row.className = 'row';
  const cancel = Object.assign(document.createElement('button'), { className: 'btn', textContent: 'Cancel' });
  const ok = Object.assign(document.createElement('button'), { className: 'btn primary', textContent: 'OK' });
  row.append(cancel, ok);
  div.append(input, row);
  const p = modal(div, { title });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok.click(); });
  cancel.onclick = () => $('#modal')._done(null);
  ok.onclick = () => $('#modal')._done(input.value.trim());
  p.then(() => {});
  setTimeout(() => { input.focus(); input.select(); }, 0);
  return p;
}

export function confirmModal(message, { okLabel = 'OK', danger = false } = {}) {
  const div = document.createElement('div');
  const msg = document.createElement('p');
  msg.textContent = message;
  msg.style.margin = '0';
  const row = document.createElement('div');
  row.className = 'row';
  const cancel = Object.assign(document.createElement('button'), { className: 'btn', textContent: 'Cancel' });
  const ok = Object.assign(document.createElement('button'), {
    className: 'btn ' + (danger ? 'danger' : 'primary'), textContent: okLabel });
  row.append(cancel, ok);
  div.append(msg, row);
  const p = modal(div, { title: 'Confirm' });
  cancel.onclick = () => $('#modal')._done(false);
  ok.onclick = () => $('#modal')._done(true);
  setTimeout(() => ok.focus(), 0);
  return p;
}

export function toast(message) {
  const t = document.createElement('div');
  t.textContent = message;
  t.style.cssText = 'position:fixed;bottom:60px;left:50%;transform:translateX(-50%);' +
    'background:var(--panel);border:1px solid var(--accent);color:var(--text);' +
    'padding:10px 18px;border-radius:10px;z-index:10004;box-shadow:0 8px 24px var(--shadow)';
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2500);
}

/* ---------- desktop icons ---------- */

function buildDesktop() {
  const desktop = $('#desktop');
  const icons = document.createElement('div');
  icons.id = 'icons';
  for (const app of registry.all()) {
    const icon = document.createElement('div');
    icon.className = 'icon';
    icon.tabIndex = 0;
    icon.dataset.app = app.id;
    icon.innerHTML = `<span class="glyph"></span><span class="label"></span>`;
    icon.querySelector('.glyph').textContent = app.icon || '🗔';
    icon.querySelector('.label').textContent = app.name;
    icon.addEventListener('click', (e) => {
      e.stopPropagation();
      for (const i of icons.children) i.classList.toggle('selected', i === icon);
    });
    icon.addEventListener('dblclick', () => wm.openApp(app.id));
    icon.addEventListener('keydown', (e) => { if (e.key === 'Enter') wm.openApp(app.id); });
    icons.appendChild(icon);
  }
  desktop.appendChild(icons);
  desktop.addEventListener('click', () => {
    for (const i of icons.children) i.classList.remove('selected');
  });
  desktop.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    showContextMenu(e.clientX, e.clientY, [
      { label: 'New Folder', action: newFolder },
      { label: 'Open File Manager', action: () => wm.openApp('file-manager') },
      { sep: true },
      { label: 'Change Wallpaper', action: () => wm.openApp('settings') },
      { label: 'Settings', action: () => wm.openApp('settings') },
    ]);
  });
}

async function newFolder() {
  const name = await promptModal('New folder name', 'New Folder');
  if (!name) return;
  let path = '/Documents/' + name, n = 2;
  while (await vfs.exists(path)) path = '/Documents/' + name + ' ' + (n++);
  try {
    await vfs.mkdir(path);
    toast('Created ' + path);
  } catch (e) { toast('Error: ' + e.message); }
}

/* ---------- context menu ---------- */

function showContextMenu(x, y, items) {
  const menu = $('#context-menu');
  menu.innerHTML = '';
  for (const item of items) {
    const li = document.createElement('li');
    if (item.sep) { li.className = 'sep'; menu.appendChild(li); continue; }
    li.textContent = item.label;
    li.addEventListener('click', () => { hideContextMenu(); item.action(); });
    menu.appendChild(li);
  }
  menu.classList.remove('hidden');
  const r = menu.getBoundingClientRect();
  menu.style.left = Math.min(x, window.innerWidth - r.width - 8) + 'px';
  menu.style.top = Math.min(y, window.innerHeight - r.height - 8) + 'px';
}

function hideContextMenu() { $('#context-menu').classList.add('hidden'); }
document.addEventListener('pointerdown', (e) => {
  if (!e.target.closest('#context-menu')) hideContextMenu();
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hideContextMenu(); });

/* ---------- taskbar ---------- */

function buildTaskbar() {
  const appsEl = $('#taskbar-apps');
  const clock = $('#taskbar-clock');

  const tick = () => {
    const d = new Date();
    clock.textContent = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) +
      '  ' + d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  };
  tick();
  setInterval(tick, 1000);

  const redraw = () => {
    appsEl.innerHTML = '';
    for (const win of wm.listWindows()) {
      const btn = document.createElement('button');
      btn.className = 'tb-app' + (win.minimized ? '' : ' running') +
        (win.el.classList.contains('focused') ? ' focused' : '');
      const g = document.createElement('span'); g.textContent = win.def.icon || '🗔';
      const t = document.createElement('span'); t.textContent = win.title;
      btn.append(g, t);
      btn.title = win.title;
      btn.addEventListener('click', () => wm.toggleFromTaskbar(win));
      appsEl.appendChild(btn);
    }
  };
  wm.onChange(redraw);
  redraw();
}

/* ---------- start menu ---------- */

function buildStartMenu() {
  const btn = $('#start-btn');
  const menu = $('#start-menu');
  const search = $('#start-search');
  const list = $('#start-list');

  function render(filter = '') {
    list.innerHTML = '';
    const f = filter.trim().toLowerCase();
    const matches = registry.all().filter((a) => !f || a.name.toLowerCase().includes(f));
    for (const app of matches) {
      const item = document.createElement('button');
      item.className = 'start-item';
      const g = document.createElement('span'); g.className = 'glyph'; g.textContent = app.icon || '🗔';
      const n = document.createElement('span'); n.textContent = app.name;
      item.append(g, n);
      item.addEventListener('click', () => { close(); wm.openApp(app.id); });
      list.appendChild(item);
    }
    if (!matches.length) {
      const empty = document.createElement('div');
      empty.className = 'muted small';
      empty.style.padding = '10px';
      empty.textContent = 'No apps match "' + filter + '"';
      list.appendChild(empty);
    }
  }

  function open() {
    menu.classList.remove('hidden');
    btn.classList.add('open');
    search.value = '';
    render();
    search.focus();
  }
  function close() {
    menu.classList.add('hidden');
    btn.classList.remove('open');
  }

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    menu.classList.contains('hidden') ? open() : close();
  });
  search.addEventListener('input', () => render(search.value));
  search.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const first = list.querySelector('.start-item');
      if (first) first.click();
    }
    if (e.key === 'Escape') close();
  });
  document.addEventListener('pointerdown', (e) => {
    if (!menu.classList.contains('hidden') && !e.target.closest('#start-menu') && !e.target.closest('#start-btn')) close();
  });
}

/* ---------- boot ---------- */

export function initShell() {
  applySettings();
  buildDesktop();
  buildTaskbar();
  buildStartMenu();
}