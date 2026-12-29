// Clock: live clock, stopwatch, countdown timer, and alarms (localStorage).
import { confirmModal, toast } from '../js/os/shell.js';

const ALARM_STORE = 'bos.alarms';
const loadAlarms = () => { try { return JSON.parse(localStorage.getItem(ALARM_STORE)) || []; } catch { return []; } };
const saveAlarms = (a) => localStorage.setItem(ALARM_STORE, JSON.stringify(a));

export default {
  id: 'clock',
  name: 'Clock',
  icon: '🕒',
  width: 420,
  height: 520,
  create(root, os) {
    let tab = 'clock';
    const timers = new Set();
    let audioCtx = null;

    root.innerHTML = `
      <div class="app-fill">
        <div class="toolbar">
          <button class="btn" data-tab="clock">🕒 Clock</button>
          <button class="btn" data-tab="stopwatch">⏱️ Stopwatch</button>
          <button class="btn" data-tab="timer">⏳ Timer</button>
          <button class="btn" data-tab="alarms">🔔 Alarms</button>
        </div>
        <div id="clk-body" style="flex:1;display:flex;flex-direction:column;
          align-items:center;justify-content:center;gap:16px;padding:16px;overflow:auto"></div>
      </div>`;

    const body = root.querySelector('#clk-body');
    const tabBtns = [...root.querySelectorAll('[data-tab]')];
    for (const b of tabBtns) b.addEventListener('click', () => { tab = b.dataset.tab; render(); });

    function every(ms, fn) {
      const id = setInterval(fn, ms);
      timers.add(id);
      return id;
    }

    function beep() {
      try {
        audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
        const o = audioCtx.createOscillator(), g = audioCtx.createGain();
        o.frequency.value = 880;
        g.gain.setValueAtTime(0.2, audioCtx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.6);
        o.connect(g).connect(audioCtx.destination);
        o.start();
        o.stop(audioCtx.currentTime + 0.65);
      } catch { /* audio unavailable */ }
    }

    // ---------- Clock tab ----------
    function renderClock() {
      body.innerHTML = `
        <div id="clk-time" style="font-size:52px;font-variant-numeric:tabular-nums"></div>
        <div id="clk-date" class="muted"></div>`;
      const tick = () => {
        const t = body.querySelector('#clk-time');
        if (!t) return; // tab was switched; render() clears the interval anyway
        const now = new Date();
        t.textContent = now.toLocaleTimeString();
        body.querySelector('#clk-date').textContent =
          now.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
      };
      tick();
      every(500, tick);
    }

    // ---------- Stopwatch tab ----------
    function renderStopwatch() {
      body.innerHTML = `
        <div id="sw-display" style="font-size:46px;font-variant-numeric:tabular-nums">00:00.0</div>
        <div style="display:flex;gap:8px">
          <button class="btn primary" id="sw-start">Start</button>
          <button class="btn" id="sw-lap">Lap</button>
          <button class="btn danger" id="sw-reset">Reset</button>
        </div>
        <div id="sw-laps" class="small muted" style="width:100%;max-height:180px;overflow:auto"></div>`;
      let running = false, elapsed = 0, startedAt = 0, lapN = 0;
      const disp = body.querySelector('#sw-display');
      const laps = body.querySelector('#sw-laps');
      const fmt = (ms) => {
        const m = Math.floor(ms / 60000), s = Math.floor((ms % 60000) / 1000),
          t = Math.floor((ms % 1000) / 100);
        return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0') + '.' + t;
      };
      const startBtn = body.querySelector('#sw-start');
      startBtn.addEventListener('click', () => {
        running = !running;
        if (running) { startedAt = performance.now(); startBtn.textContent = 'Stop'; }
        else { elapsed += performance.now() - startedAt; startBtn.textContent = 'Start'; }
      });
      body.querySelector('#sw-lap').addEventListener('click', () => {
        if (!running) return;
        lapN++;
        const li = document.createElement('div');
        li.textContent = `Lap ${lapN}: ${fmt(elapsed + performance.now() - startedAt)}`;
        laps.prepend(li);
      });
      body.querySelector('#sw-reset').addEventListener('click', () => {
        running = false; elapsed = 0; lapN = 0;
        startBtn.textContent = 'Start';
        disp.textContent = '00:00.0';
        laps.innerHTML = '';
      });
      every(100, () => {
        const d = body.querySelector('#sw-display');
        if (!d) return;
        d.textContent = fmt(elapsed + (running ? performance.now() - startedAt : 0));
      });
    }

    // ---------- Timer tab ----------
    function renderTimer() {
      body.innerHTML = `
        <div style="display:flex;gap:8px;align-items:center">
          <input class="input" id="tm-min" type="number" min="0" max="599" value="5" style="width:80px"> <span>min</span>
          <input class="input" id="tm-sec" type="number" min="0" max="59" value="0" style="width:80px"> <span>sec</span>
        </div>
        <div id="tm-display" style="font-size:46px;font-variant-numeric:tabular-nums">05:00</div>
        <div style="display:flex;gap:8px">
          <button class="btn primary" id="tm-start">Start</button>
          <button class="btn danger" id="tm-reset">Reset</button>
        </div>`;
      let remaining = 300000, running = false, endsAt = 0;
      const disp = body.querySelector('#tm-display');
      const startBtn = body.querySelector('#tm-start');
      const show = () => {
        const s = Math.max(0, Math.ceil(remaining / 1000));
        disp.textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' +
          String(s % 60).padStart(2, '0');
      };
      const readInputs = () => {
        const m = Math.max(0, +body.querySelector('#tm-min').value || 0);
        const sec = Math.max(0, Math.min(59, +body.querySelector('#tm-sec').value || 0));
        return (m * 60 + sec) * 1000;
      };
      startBtn.addEventListener('click', () => {
        if (running) { remaining = Math.max(0, endsAt - Date.now()); running = false; startBtn.textContent = 'Start'; return; }
        if (remaining <= 0) remaining = readInputs();
        if (remaining <= 0) return;
        endsAt = Date.now() + remaining;
        running = true;
        startBtn.textContent = 'Pause';
      });
      body.querySelector('#tm-reset').addEventListener('click', () => {
        running = false;
        startBtn.textContent = 'Start';
        remaining = readInputs();
        show();
      });
      every(200, () => {
        if (!body.querySelector('#tm-display')) return;
        if (running) {
          remaining = endsAt - Date.now();
          if (remaining <= 0) {
            remaining = 0; running = false;
            startBtn.textContent = 'Start';
            beep();
            toast('⏳ Timer finished!');
          }
        }
        show();
      });
      show();
    }

    // ---------- Alarms tab ----------
    function renderAlarms() {
      let alarms = loadAlarms();
      body.innerHTML = `
        <div style="width:100%;display:flex;gap:8px;align-items:center">
          <input class="input" id="al-time" type="time" style="width:130px">
          <input class="input" id="al-label" placeholder="Label" style="flex:1">
          <button class="btn primary" id="al-add">Add</button>
        </div>
        <div id="al-list" style="width:100%;flex:1;overflow:auto"></div>`;
      const list = body.querySelector('#al-list');
      const draw = () => {
        list.innerHTML = '';
        if (!alarms.length) {
          list.innerHTML = '<div class="muted small" style="text-align:center;padding:20px">No alarms set.</div>';
          return;
        }
        for (const al of alarms) {
          const row = document.createElement('div');
          row.style.cssText = 'display:flex;align-items:center;gap:10px;padding:8px;border-bottom:1px solid var(--border)';
          row.innerHTML = `<input type="checkbox" ${al.enabled ? 'checked' : ''} title="Enabled">
            <strong style="font-size:20px">${al.time}</strong>
            <span class="muted small" style="flex:1">${al.label || ''}</span>
            <button class="btn danger small">Delete</button>`;
          const [cb, , , del] = row.children;
          cb.addEventListener('change', () => { al.enabled = cb.checked; saveAlarms(alarms); });
          del.addEventListener('click', async () => {
            const ok = await confirmModal('Delete alarm ' + al.time + '?', { okLabel: 'Delete', danger: true });
            if (ok) { alarms = alarms.filter((a) => a !== al); saveAlarms(alarms); draw(); }
          });
          list.appendChild(row);
        }
      };
      body.querySelector('#al-add').addEventListener('click', () => {
        const time = body.querySelector('#al-time').value;
        if (!time) { toast('Pick a time first'); return; }
        alarms.push({ time, label: body.querySelector('#al-label').value.trim(), enabled: true, lastFired: '' });
        saveAlarms(alarms);
        draw();
        toast('Alarm set for ' + time);
      });
      draw();
      // fire check every second
      every(1000, () => {
        if (!body.querySelector('#al-list')) return;
        const now = new Date();
        const hhmm = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
        const today = now.toDateString();
        let changed = false;
        for (const al of alarms) {
          if (al.enabled && al.time === hhmm && al.lastFired !== today) {
            al.lastFired = today;
            changed = true;
            beep();
            toast('🔔 Alarm: ' + (al.label || al.time));
          }
        }
        if (changed) saveAlarms(alarms);
      });
    }

    function render() {
      for (const id of timers) clearInterval(id);
      timers.clear();
      for (const b of tabBtns) b.classList.toggle('primary', b.dataset.tab === tab);
      ({ clock: renderClock, stopwatch: renderStopwatch, timer: renderTimer, alarms: renderAlarms }[tab])();
    }

    render();
    os.addCleanup(() => {
      for (const id of timers) clearInterval(id);
      if (audioCtx && audioCtx.state !== 'closed') audioCtx.close();
    });
  },
};