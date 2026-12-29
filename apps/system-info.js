// System Info: browser, screen, hardware and storage usage.
function fmtBytes(n) {
  if (n == null || isNaN(n)) return 'n/a';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0;
  while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
  return n.toFixed(i === 0 ? 0 : 1) + ' ' + units[i];
}

function detectBrowser(ua) {
  const m =
    [/(Edg)\/([\d.]+)/, /(OPR)\/([\d.]+)/, /(Firefox)\/([\d.]+)/,
     /(Chrome)\/([\d.]+)/, /(Version)\/([\d.]+).*Safari/, /(Safari)\/([\d.]+)/];
  for (const re of m) {
    const r = ua.match(re);
    if (r) {
      const name = { Edg: 'Edge', OPR: 'Opera', Firefox: 'Firefox', Chrome: 'Chrome',
        Version: 'Safari', Safari: 'Safari' }[r[1]] || r[1];
      return name + ' ' + r[2].split('.')[0];
    }
  }
  return 'Unknown';
}

export default {
  id: 'system-info',
  name: 'System Info',
  icon: '💻',
  width: 560,
  height: 560,
  create(root, os) {
    root.innerHTML = `
      <div class="app-fill" style="overflow:auto">
        <div class="toolbar">
          <strong>System Information</strong>
          <span class="spacer"></span>
          <button class="btn" id="si-refresh">⟳ Refresh</button>
        </div>
        <div id="si-body" style="padding:12px"></div>
      </div>`;

    const body = root.querySelector('#si-body');

    function section(title, rows) {
      const wrap = document.createElement('div');
      wrap.style.marginBottom = '16px';
      const h = document.createElement('h3');
      h.style.margin = '0 0 6px';
      h.textContent = title;
      wrap.appendChild(h);
      const table = document.createElement('table');
      table.className = 'grid';
      table.style.width = '100%';
      for (const [k, v] of rows) {
        const tr = document.createElement('tr');
        const td1 = document.createElement('td');
        td1.className = 'muted';
        td1.style.width = '40%';
        td1.textContent = k;
        const td2 = document.createElement('td');
        td2.textContent = v;
        td2.style.wordBreak = 'break-word';
        tr.append(td1, td2);
        table.appendChild(tr);
      }
      wrap.appendChild(table);
      body.appendChild(wrap);
    }

    async function render() {
      body.innerHTML = '';
      const nav = navigator;
      const scr = window.screen;

      section('Browser', [
        ['Browser', detectBrowser(nav.userAgent)],
        ['User agent', nav.userAgent],
        ['Platform', nav.platform || 'n/a'],
        ['Language', nav.language || 'n/a'],
        ['Cookies enabled', nav.cookieEnabled ? 'yes' : 'no'],
        ['Online', nav.onLine ? 'yes' : 'no'],
      ]);

      section('Screen', [
        ['Resolution', scr.width + ' × ' + scr.height],
        ['Available', scr.availWidth + ' × ' + scr.availHeight],
        ['Color depth', scr.colorDepth + '-bit'],
        ['Pixel ratio', window.devicePixelRatio],
        ['Window (inner)', window.innerWidth + ' × ' + window.innerHeight],
        ['Orientation', (scr.orientation && scr.orientation.type) || 'n/a'],
      ]);

      section('Hardware', [
        ['CPU cores', nav.hardwareConcurrency != null ? nav.hardwareConcurrency : 'n/a'],
        ['Device memory', nav.deviceMemory ? nav.deviceMemory + ' GB' : 'n/a'],
        ['Touch points', nav.maxTouchPoints != null ? nav.maxTouchPoints : 'n/a'],
      ]);

      // storage: browser estimate + our own usage
      let estimate = null;
      try { estimate = await nav.storage.estimate(); } catch { /* not supported */ }
      let vfsRecords = 0, vfsBytes = 0, lsBytes = 0;
      try {
        const recs = await os.vfs.all();
        vfsRecords = recs.length;
        vfsBytes = recs.reduce((s, r) => s + (r.data ? r.data.length : 0), 0);
      } catch { /* ignore */ }
      for (const k of Object.keys(localStorage)) {
        if (k.startsWith('bos.')) lsBytes += (localStorage.getItem(k) || '').length + k.length;
      }

      section('Storage', [
        ['Browser estimate (used)', estimate ? fmtBytes(estimate.usage) : 'n/a'],
        ['Browser quota', estimate ? fmtBytes(estimate.quota) : 'n/a'],
        ['OS files (VFS)', vfsRecords + ' records · ' + fmtBytes(vfsBytes)],
        ['OS settings (localStorage)', fmtBytes(lsBytes)],
      ]);

      section('Session', [
        ['Loaded at', new Date().toLocaleString()],
        ['Uptime', Math.round(performance.now() / 1000) + ' s'],
      ]);
    }

    root.querySelector('#si-refresh').addEventListener('click', render);
    render();
  },
};