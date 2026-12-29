// Settings: wallpaper, theme, accent color, and reset-all-data.
import { getSettings, applySettings, confirmModal, toast } from '../js/os/shell.js';

const WALLPAPERS = [
  { id: 'wp-1', name: 'Deep Blue' },
  { id: 'wp-2', name: 'Purple' },
  { id: 'wp-3', name: 'Teal' },
  { id: 'wp-4', name: 'Ember' },
  { id: 'wp-5', name: 'Forest' },
  { id: 'wp-6', name: 'Nebula' },
];
const ACCENTS = ['#4f8cff', '#e5484d', '#30a46c', '#f5a623', '#8e4ec6', '#e93d82', '#12a594', '#6e56cf'];

export default {
  id: 'settings',
  name: 'Settings',
  icon: '⚙️',
  width: 560,
  height: 560,
  create(root, os) {
    const s = getSettings();
    let theme = s.theme === 'light' ? 'light' : 'dark';
    let accent = s.accent || '#4f8cff';
    let wallpaper = s.wallpaper || 'wp-1';

    root.innerHTML = `
      <div class="app-fill" style="overflow:auto;padding:16px;gap:22px">
        <section>
          <h3 style="margin:0 0 10px">Theme</h3>
          <div style="display:flex;gap:10px">
            <button class="btn" data-theme="dark">🌙 Dark</button>
            <button class="btn" data-theme="light">☀️ Light</button>
          </div>
        </section>
        <section>
          <h3 style="margin:0 0 10px">Accent color</h3>
          <div id="st-accents" style="display:flex;gap:10px;flex-wrap:wrap"></div>
        </section>
        <section>
          <h3 style="margin:0 0 10px">Wallpaper</h3>
          <div id="st-walls" style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px"></div>
        </section>
        <section>
          <h3 style="margin:0 0 10px;color:#e5484d">Danger zone</h3>
          <button class="btn danger" id="st-reset">♻️ Reset all data…</button>
          <p class="muted small" style="margin-top:8px">Erases all files, notes, tasks, events and
            settings, then restarts the OS.</p>
        </section>
      </div>`;

    function persist() {
      localStorage.setItem('bos.settings', JSON.stringify({ theme, accent, wallpaper }));
      applySettings();
    }

    // theme buttons
    const themeBtns = [...root.querySelectorAll('[data-theme]')];
    function drawTheme() {
      for (const b of themeBtns) b.classList.toggle('primary', b.dataset.theme === theme);
    }
    for (const b of themeBtns) b.addEventListener('click', () => { theme = b.dataset.theme; drawTheme(); persist(); });

    // accent swatches
    const accWrap = root.querySelector('#st-accents');
    function drawAccents() {
      accWrap.innerHTML = '';
      for (const c of ACCENTS) {
        const sw = document.createElement('button');
        sw.title = c;
        sw.style.cssText = `width:34px;height:34px;border-radius:50%;background:${c};cursor:pointer;
          border:3px solid ${c === accent ? 'var(--text)' : 'transparent'}`;
        sw.addEventListener('click', () => { accent = c; drawAccents(); persist(); });
        accWrap.appendChild(sw);
      }
      const custom = document.createElement('input');
      custom.type = 'color';
      custom.value = accent;
      custom.title = 'Custom color';
      custom.style.cssText = 'width:34px;height:34px;padding:0;border:1px solid var(--border);border-radius:50%;background:none;cursor:pointer';
      custom.addEventListener('input', () => { accent = custom.value; drawAccents(); persist(); });
      accWrap.appendChild(custom);
    }

    // wallpapers
    const wallWrap = root.querySelector('#st-walls');
    function drawWalls() {
      wallWrap.innerHTML = '';
      for (const w of WALLPAPERS) {
        const card = document.createElement('button');
        card.style.cssText = `height:70px;border-radius:8px;cursor:pointer;position:relative;
          border:3px solid ${w.id === wallpaper ? 'var(--accent)' : 'var(--border)'};
          background:var(--panel2);overflow:hidden`;
        const preview = document.createElement('div');
        preview.style.cssText = 'position:absolute;inset:0';
        preview.style.background = GRADS[w.id] || GRADS['wp-1'];
        const label = document.createElement('span');
        label.className = 'small';
        label.style.cssText = 'position:absolute;bottom:4px;left:6px;color:#fff;text-shadow:0 1px 2px #000';
        label.textContent = w.name;
        card.append(preview, label);
        card.addEventListener('click', () => { wallpaper = w.id; drawWalls(); persist(); });
        wallWrap.appendChild(card);
      }
    }
    const GRADS = {
      'wp-1': 'linear-gradient(135deg,#1e3a5f,#16181d)',
      'wp-2': 'linear-gradient(135deg,#5b2a86,#23262e)',
      'wp-3': 'linear-gradient(135deg,#0f4c5c,#06262e)',
      'wp-4': 'linear-gradient(135deg,#7a2e2e,#241a1a)',
      'wp-5': 'linear-gradient(135deg,#2e5d3a,#14231a)',
      'wp-6': 'radial-gradient(circle at 30% 20%,#3b4a6b,#10131a 70%)',
    };

    // reset all data
    root.querySelector('#st-reset').addEventListener('click', async () => {
      const ok = await confirmModal(
        'This will permanently delete ALL files, notes, tasks, events and settings, then restart. Continue?',
        { okLabel: 'Erase everything', danger: true });
      if (!ok) return;
      try {
        await os.vfs.clear();
        for (const k of Object.keys(localStorage)) {
          if (k.startsWith('bos.')) localStorage.removeItem(k);
        }
      } catch (e) {
        toast('Reset error: ' + e.message);
        return;
      }
      location.reload();
    });

    drawTheme();
    drawAccents();
    drawWalls();
  },
};