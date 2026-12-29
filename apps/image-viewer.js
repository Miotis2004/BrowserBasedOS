// Image Viewer: displays images saved by Paint (data URLs in the VFS), with zoom.
export default {
  id: 'image-viewer',
  name: 'Image Viewer',
  icon: '🖼️',
  width: 640,
  height: 500,
  create(root, os) {
    let zoom = 1;
    let panX = 0, panY = 0;
    let currentPath = (os.args && os.args.path) || null;

    root.innerHTML = `
      <div class="app-fill">
        <div class="toolbar">
          <button class="btn" id="iv-open">📂 Open…</button>
          <button class="btn" id="iv-zin">🔍+ Zoom in</button>
          <button class="btn" id="iv-zout">🔍− Zoom out</button>
          <button class="btn" id="iv-reset">1:1 Reset</button>
          <span class="spacer"></span>
          <span class="muted small" id="iv-info"></span>
        </div>
        <div id="iv-stage" style="flex:1;overflow:hidden;display:flex;align-items:center;
          justify-content:center;background:var(--panel2);cursor:grab;touch-action:none">
          <span class="muted" id="iv-empty">No image loaded — use Open…</span>
          <img id="iv-img" alt="" style="display:none;transform-origin:center;user-select:none;
            -webkit-user-drag:none;max-width:none">
        </div>
      </div>`;

    const img = root.querySelector('#iv-img');
    const empty = root.querySelector('#iv-empty');
    const info = root.querySelector('#iv-info');
    const stage = root.querySelector('#iv-stage');

    function applyTransform() {
      img.style.transform = `translate(${panX}px, ${panY}px) scale(${zoom})`;
      info.textContent = currentPath ? `${currentPath} — ${Math.round(zoom * 100)}%` : '';
    }

    async function load(path) {
      const data = await os.vfs.read(path);
      if (data === null) { info.textContent = 'Not found: ' + path; return; }
      if (!/^data:image\//.test(data)) {
        info.textContent = 'Not an image: ' + path;
        return;
      }
      currentPath = path;
      img.src = data;
      img.style.display = '';
      empty.style.display = 'none';
      zoom = 1; panX = 0; panY = 0;
      applyTransform();
      os.setTitle(path.split('/').pop() + ' — Image Viewer');
    }

    root.querySelector('#iv-open').addEventListener('click', async () => {
      let entries;
      try { entries = await os.vfs.list('/Pictures'); }
      catch { entries = []; }
      const imgs = entries.filter((e) => /\.(png|jpe?g|gif|webp|bmp)$/i.test(e.name));
      if (!imgs.length) { info.textContent = 'No images in /Pictures — paint one first!'; return; }
      // simple cycle through available images
      const names = imgs.map((e) => e.name).join(', ');
      const cur = imgs.findIndex((e) => e.path === currentPath);
      const next = imgs[(cur + 1) % imgs.length];
      info.textContent = 'Available: ' + names;
      await load(next.path);
    });

    root.querySelector('#iv-zin').addEventListener('click', () => { zoom = Math.min(zoom * 1.25, 10); applyTransform(); });
    root.querySelector('#iv-zout').addEventListener('click', () => { zoom = Math.max(zoom / 1.25, 0.1); applyTransform(); });
    root.querySelector('#iv-reset').addEventListener('click', () => { zoom = 1; panX = 0; panY = 0; applyTransform(); });

    stage.addEventListener('wheel', (e) => {
      if (!currentPath) return;
      e.preventDefault();
      zoom = e.deltaY < 0 ? Math.min(zoom * 1.15, 10) : Math.max(zoom / 1.15, 0.1);
      applyTransform();
    }, { passive: false });

    // pan by dragging when zoomed
    let panning = false, sx = 0, sy = 0, ox = 0, oy = 0;
    stage.addEventListener('pointerdown', (e) => {
      if (!currentPath) return;
      panning = true;
      sx = e.clientX; sy = e.clientY; ox = panX; oy = panY;
      stage.style.cursor = 'grabbing';
      stage.setPointerCapture(e.pointerId);
    });
    stage.addEventListener('pointermove', (e) => {
      if (!panning) return;
      panX = ox + (e.clientX - sx);
      panY = oy + (e.clientY - sy);
      applyTransform();
    });
    const stopPan = () => { panning = false; stage.style.cursor = 'grab'; };
    stage.addEventListener('pointerup', stopPan);
    stage.addEventListener('pointercancel', stopPan);

    if (currentPath) load(currentPath);
  },
};