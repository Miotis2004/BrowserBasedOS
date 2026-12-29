// Task Manager: lists running windows and lets you end them.
import { listWindows, attemptClose, onChange, restoreWin } from '../js/os/windows.js';
import { confirmModal } from '../js/os/shell.js';

export default {
  id: 'task-manager',
  name: 'Task Manager',
  icon: '📊',
  width: 560,
  height: 440,
  create(root, os) {
    root.innerHTML = `
      <div class="app-fill">
        <div class="toolbar">
          <strong>Running apps</strong>
          <span class="spacer"></span>
          <span class="muted small" id="tm-count"></span>
          <button class="btn" id="tm-refresh">⟳ Refresh</button>
        </div>
        <div style="flex:1;overflow:auto">
          <table class="grid" style="width:100%">
            <thead><tr><th>App</th><th>Status</th><th style="width:110px"></th></tr></thead>
            <tbody id="tm-body"></tbody>
          </table>
        </div>
      </div>`;

    const bodyEl = root.querySelector('#tm-body');
    const countEl = root.querySelector('#tm-count');

    function draw() {
      const wins = listWindows();
      bodyEl.innerHTML = '';
      countEl.textContent = wins.length + ' window' + (wins.length === 1 ? '' : 's');
      if (!wins.length) {
        bodyEl.innerHTML = '<tr><td colspan="3" class="muted small" style="text-align:center;padding:20px">No running apps.</td></tr>';
        return;
      }
      for (const win of wins) {
        const tr = document.createElement('tr');
        const name = document.createElement('td');
        name.textContent = (win.def.icon || '') + ' ' + win.title;
        const status = document.createElement('td');
        status.className = 'muted small';
        status.textContent = win.minimized ? 'Minimized' : (win.maximized ? 'Maximized' : 'Running');
        const actions = document.createElement('td');
        if (win.minimized) {
          const rb = document.createElement('button');
          rb.className = 'btn small';
          rb.textContent = 'Restore';
          rb.addEventListener('click', () => restoreWin(win));
          actions.appendChild(rb);
        }
        const eb = document.createElement('button');
        eb.className = 'btn danger small';
        eb.textContent = 'End task';
        eb.style.marginLeft = '6px';
        eb.addEventListener('click', async () => {
          const ok = await confirmModal('End "' + win.title + '"? Unsaved changes may be lost.', { okLabel: 'End task', danger: true });
          if (ok) attemptClose(win);
        });
        actions.appendChild(eb);
        tr.append(name, status, actions);
        bodyEl.appendChild(tr);
      }
    }

    root.querySelector('#tm-refresh').addEventListener('click', draw);
    const unsub = onChange(draw);
    os.addCleanup(unsub);
    draw();
  },
};