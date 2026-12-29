// Calendar: month view with add / edit / delete events (localStorage).
import { promptModal, confirmModal } from '../js/os/shell.js';

const STORE = 'bos.calendar';
const load = () => { try { return JSON.parse(localStorage.getItem(STORE)) || []; } catch { return []; } };
const save = (evts) => localStorage.setItem(STORE, JSON.stringify(evts));

export default {
  id: 'calendar',
  name: 'Calendar',
  icon: '📅',
  width: 720,
  height: 540,
  create(root, os) {
    let events = load();               // {date:'YYYY-MM-DD', time:'HH:MM', title}
    let view = new Date();             // any day in the displayed month
    view.setDate(1);

    root.innerHTML = `
      <div class="app-fill">
        <div class="toolbar">
          <button class="btn" id="cal-prev">‹</button>
          <strong id="cal-title" style="min-width:160px;text-align:center"></strong>
          <button class="btn" id="cal-next">›</button>
          <button class="btn" id="cal-today">Today</button>
          <span class="spacer"></span>
          <button class="btn primary" id="cal-add">＋ Add event…</button>
        </div>
        <div id="cal-grid" style="flex:1;display:grid;grid-template-columns:repeat(7,1fr);
          grid-auto-rows:1fr;gap:2px;padding:6px;overflow:auto"></div>
      </div>`;

    const grid = root.querySelector('#cal-grid');
    const title = root.querySelector('#cal-title');

    const ymd = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') +
      '-' + String(d.getDate()).padStart(2, '0');

    function render() {
      grid.innerHTML = '';
      const y = view.getFullYear(), m = view.getMonth();
      title.textContent = view.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
      for (const name of ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']) {
        const h = document.createElement('div');
        h.className = 'muted small';
        h.style.cssText = 'text-align:center;padding:4px';
        h.textContent = name;
        grid.appendChild(h);
      }
      const firstDow = new Date(y, m, 1).getDay();
      const days = new Date(y, m + 1, 0).getDate();
      const todayStr = ymd(new Date());
      for (let i = 0; i < firstDow; i++) grid.appendChild(document.createElement('div'));
      for (let day = 1; day <= days; day++) {
        const dateStr = `${y}-${String(m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const cell = document.createElement('div');
        cell.style.cssText = 'border:1px solid var(--border);border-radius:6px;padding:4px;' +
          'min-height:64px;overflow:auto;background:var(--panel)';
        if (dateStr === todayStr) cell.style.borderColor = 'var(--accent)';
        const num = document.createElement('div');
        num.className = 'small' + (dateStr === todayStr ? '' : ' muted');
        num.textContent = day;
        cell.appendChild(num);
        for (const ev of events.filter((e) => e.date === dateStr)
            .sort((a, b) => a.time.localeCompare(b.time))) {
          const chip = document.createElement('div');
          chip.style.cssText = 'margin-top:3px;padding:2px 5px;border-radius:5px;font-size:11px;' +
            'background:color-mix(in srgb, var(--accent) 25%, transparent);cursor:pointer;' +
            'overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
          chip.textContent = (ev.time ? ev.time + ' ' : '') + ev.title;
          chip.title = 'Click to edit';
          chip.addEventListener('click', (e2) => { e2.stopPropagation(); editEvent(ev); });
          cell.appendChild(chip);
        }
        cell.addEventListener('dblclick', () => addEvent(dateStr));
        cell.addEventListener('click', () => addEvent(dateStr));
        grid.appendChild(cell);
      }
    }

    async function addEvent(dateStr) {
      const titleIn = await promptModal('Event title (' + dateStr + ')', '');
      if (!titleIn) return;
      const time = await promptModal('Time (HH:MM, empty for all-day)', '09:00');
      if (time === null) return;
      events.push({ date: dateStr, time: time.trim(), title: titleIn });
      save(events);
      render();
    }

    async function editEvent(ev) {
      const titleIn = await promptModal('Edit event', ev.title);
      if (titleIn === null) return;
      if (!titleIn.trim()) {
        const ok = await confirmModal('Delete this event?', { okLabel: 'Delete', danger: true });
        if (ok) {
          events = events.filter((e) => e !== ev);
          save(events);
          render();
        }
        return;
      }
      ev.title = titleIn;
      const time = await promptModal('Time (HH:MM)', ev.time);
      if (time !== null) ev.time = time.trim();
      save(events);
      render();
    }

    root.querySelector('#cal-prev').addEventListener('click', () => {
      view = new Date(view.getFullYear(), view.getMonth() - 1, 1); render();
    });
    root.querySelector('#cal-next').addEventListener('click', () => {
      view = new Date(view.getFullYear(), view.getMonth() + 1, 1); render();
    });
    root.querySelector('#cal-today').addEventListener('click', () => {
      view = new Date(); view.setDate(1); render();
    });
    root.querySelector('#cal-add').addEventListener('click', () => addEvent(ymd(new Date())));

    render();
  },
};