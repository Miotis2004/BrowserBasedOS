// Window manager: create/drag/resize/minimize/maximize/restore/close windows,
// focus ordering, cleanup on close. Windows are clamped on screen.
import { registry } from './registry.js';

const MIN_W = 280, MIN_H = 200;
let zTop = 100;
let nextId = 1;
const wins = [];            // live windows
const listeners = new Set();
let vfsApi = null;          // set by main.js

const emit = () => { for (const cb of listeners) cb(); };
export const onChange = (cb) => { listeners.add(cb); return () => listeners.delete(cb); };
export const listWindows = () => wins.slice();
export const setVfs = (v) => { vfsApi = v; };

function viewport() {
  return { w: window.innerWidth, h: window.innerHeight - 44 };
}

function clampWin(win) {
  const vp = viewport();
  const x = Math.min(Math.max(win.x, -(win.w - 80)), vp.w - 80);
  const y = Math.min(Math.max(win.y, 0), vp.h - 40);
  win.x = x; win.y = y;
  applyRect(win);
}

function applyRect(win) {
  const s = win.el.style;
  if (win.maximized) {
    s.left = '0px'; s.top = '0px';
    s.width = '100%'; s.height = '100%';
  } else {
    s.left = win.x + 'px'; s.top = win.y + 'px';
    s.width = win.w + 'px'; s.height = win.h + 'px';
  }
}

function focusWin(win) {
  if (win.minimized) return;
  win.el.style.zIndex = ++zTop;
  for (const other of wins) {
    const on = other === win;
    other.el.classList.toggle('focused', on);
    other.focused = on;
  }
  emit();
}

export function openApp(appId, args = {}) {
  const def = registry.get(appId);
  if (!def) { console.error('no such app: ' + appId); return null; }

  const vp = viewport();
  const w = Math.min(def.width || 640, vp.w - 20);
  const h = Math.min(def.height || 460, vp.h - 20);
  const offset = (wins.length % 8) * 28;
  const win = {
    id: nextId++, appId, def,
    x: Math.max(10, Math.min(40 + offset, vp.w - w - 10)),
    y: Math.max(10, Math.min(30 + offset, vp.h - h - 10)),
    w, h, minimized: false, maximized: false, restore: null,
    cleanups: [], title: def.name,
  };

  const el = document.createElement('section');
  el.className = 'window';
  el.innerHTML = `
    <header class="titlebar">
      <span class="t-icon"></span><span class="t-title"></span>
      <span class="t-btns">
        <button class="min" title="Minimize">–</button>
        <button class="max" title="Maximize">□</button>
        <button class="close" title="Close">✕</button>
      </span>
    </header>
    <div class="win-body"></div>
    <div class="rz rz-e"></div><div class="rz rz-s"></div><div class="rz rz-se"></div>`;
  el.querySelector('.t-icon').textContent = def.icon || '🗔';
  el.querySelector('.t-title').textContent = win.title;
  win.el = el;
  const body = el.querySelector('.win-body');
  win.body = body;

  const os = {
    vfs: vfsApi,
    openApp,
    close: () => attemptClose(win),
    setTitle: (t) => { win.title = t; el.querySelector('.t-title').textContent = t; emit(); },
    addCleanup: (fn) => { win.cleanups.push(fn); },
    // return false (or a promise resolving false) from the callback to cancel close
    beforeClose: (fn) => { win.beforeClose = fn; },
    args,
  };
  win.os = os;

  // wire buttons
  el.querySelector('.close').addEventListener('click', (e) => { e.stopPropagation(); attemptClose(win); });
  el.querySelector('.min').addEventListener('click', (e) => { e.stopPropagation(); minimizeWin(win); });
  el.querySelector('.max').addEventListener('click', (e) => { e.stopPropagation(); toggleMaximize(win); });
  el.addEventListener('pointerdown', () => focusWin(win), true);

  // drag
  const titlebar = el.querySelector('.titlebar');
  titlebar.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button') || win.maximized) return;
    e.preventDefault();
    focusWin(win);
    const sx = e.clientX - win.x, sy = e.clientY - win.y;
    const move = (ev) => { win.x = ev.clientX - sx; win.y = ev.clientY - sy; clampWin(win); };
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  });
  titlebar.addEventListener('dblclick', (e) => {
    if (!e.target.closest('button')) toggleMaximize(win);
  });

  // resize
  for (const [handle, dir] of [[el.querySelector('.rz-e'), 'e'], [el.querySelector('.rz-s'), 's'], [el.querySelector('.rz-se'), 'se']]) {
    handle.addEventListener('pointerdown', (e) => {
      if (win.maximized) return;
      e.preventDefault(); e.stopPropagation();
      focusWin(win);
      const sx = e.clientX, sy = e.clientY, sw = win.w, sh = win.h;
      const move = (ev) => {
        if (dir.includes('e')) win.w = Math.max(MIN_W, Math.min(sw + ev.clientX - sx, vp.w - win.x));
        if (dir.includes('s')) win.h = Math.max(MIN_H, Math.min(sh + ev.clientY - sy, vp.h - win.y));
        applyRect(win);
      };
      const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
    });
  }

  document.getElementById('windows').appendChild(el);
  wins.push(win);
  applyRect(win);
  clampWin(win);
  focusWin(win);

  try {
    const cleanup = def.create(body, os, args);
    if (typeof cleanup === 'function') win.cleanups.push(cleanup);
  } catch (err) {
    console.error('app failed to start: ' + appId, err);
    body.textContent = 'This app failed to start: ' + err.message;
  }
  emit();
  return win;
}

export function closeWindow(win) {
  const i = wins.indexOf(win);
  if (i === -1) return;
  wins.splice(i, 1);
  for (const fn of win.cleanups.reverse()) {
    try { fn(); } catch (e) { console.error('cleanup error', e); }
  }
  win.el.remove();
  emit();
}

// Ask the app (via beforeClose) whether it's OK to close; honors the promise.
export async function attemptClose(win) {
  if (typeof win.beforeClose === 'function') {
    try {
      const ok = await win.beforeClose();
      if (ok === false) return false;
    } catch { return false; }
  }
  closeWindow(win);
  return true;
}

export function minimizeWin(win) {
  win.minimized = true;
  win.el.classList.add('hidden');
  emit();
}

export function restoreWin(win) {
  win.minimized = false;
  win.el.classList.remove('hidden');
  focusWin(win);
}

export function toggleMaximize(win) {
  if (win.maximized) {
    win.maximized = false;
    win.el.classList.remove('maximized');
    if (win.restore) ({ x: win.x, y: win.y, w: win.w, h: win.h } = win.restore);
    win.restore = null;
  } else {
    win.restore = { x: win.x, y: win.y, w: win.w, h: win.h };
    win.maximized = true;
    win.el.classList.add('maximized');
  }
  applyRect(win);
  emit();
}

export function toggleFromTaskbar(win) {
  if (win.minimized) restoreWin(win);
  else if (win.el.classList.contains('focused')) minimizeWin(win);
  else focusWin(win);
}

// keep windows on screen when the viewport resizes
window.addEventListener('resize', () => { for (const win of wins) clampWin(win); });