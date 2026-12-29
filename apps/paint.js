// Paint: brush, shapes, flood fill, undo, save to the VFS as PNG.
import { promptModal, toast } from '../js/os/shell.js';

export default {
  id: 'paint',
  name: 'Paint',
  icon: '🎨',
  width: 900,
  height: 620,
  create(root, os) {
    const W = 800, H = 520;
    let tool = 'brush';
    let color = '#4f8cff';
    let size = 4;
    let drawing = false;
    let startX = 0, startY = 0;
    let snapshot = null;      // ImageData before current shape
    const undoStack = [];

    root.innerHTML = `
      <div class="app-fill">
        <div class="toolbar" style="flex-wrap:wrap">
          <select id="pt-tool" class="input" style="width:auto">
            <option value="brush">🖌️ Brush</option>
            <option value="eraser">🧽 Eraser</option>
            <option value="line">📏 Line</option>
            <option value="rect">▭ Rectangle</option>
            <option value="ellipse">◯ Ellipse</option>
            <option value="fill">🪣 Fill</option>
          </select>
          <input id="pt-color" type="color" value="#4f8cff" title="Color" style="width:36px;height:30px;padding:0;border:1px solid var(--border);border-radius:6px;background:var(--panel2)">
          <label class="small">Size <input id="pt-size" type="range" min="1" max="40" value="4" style="width:90px;vertical-align:middle"></label>
          <span class="spacer"></span>
          <button class="btn" id="pt-undo">↩️ Undo</button>
          <button class="btn danger" id="pt-clear">🗑️ Clear</button>
          <button class="btn primary" id="pt-save">💾 Save…</button>
        </div>
        <div style="flex:1;overflow:auto;display:flex;align-items:flex-start;justify-content:center;padding:10px;background:var(--panel2)">
          <canvas id="pt-canvas" width="${W}" height="${H}" style="background:#fff;border-radius:6px;cursor:crosshair;touch-action:none"></canvas>
        </div>
      </div>`;

    const canvas = root.querySelector('#pt-canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, W, H);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    root.querySelector('#pt-tool').addEventListener('change', (e) => { tool = e.target.value; });
    root.querySelector('#pt-color').addEventListener('input', (e) => { color = e.target.value; });
    root.querySelector('#pt-size').addEventListener('input', (e) => { size = +e.target.value; });

    function pushUndo() {
      undoStack.push(ctx.getImageData(0, 0, W, H));
      if (undoStack.length > 25) undoStack.shift();
    }

    function pos(e) {
      const r = canvas.getBoundingClientRect();
      return {
        x: (e.clientX - r.left) * (W / r.width),
        y: (e.clientY - r.top) * (H / r.height),
      };
    }

    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const p = pos(e);
      try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic pointers */ }
      if (tool === 'fill') {
        pushUndo();
        floodFill(Math.round(p.x), Math.round(p.y), color);
        return;
      }
      drawing = true;
      startX = p.x; startY = p.y;
      snapshot = ctx.getImageData(0, 0, W, H);
      pushUndo();
      if (tool === 'brush' || tool === 'eraser') {
        ctx.strokeStyle = tool === 'eraser' ? '#fff' : color;
        ctx.lineWidth = tool === 'eraser' ? size * 2 : size;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + 0.01, p.y); // dot
        ctx.stroke();
      }
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!drawing) return;
      const p = pos(e);
      if (tool === 'brush' || tool === 'eraser') {
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      } else {
        ctx.putImageData(snapshot, 0, 0);
        ctx.strokeStyle = color;
        ctx.lineWidth = size;
        ctx.beginPath();
        if (tool === 'line') {
          ctx.moveTo(startX, startY);
          ctx.lineTo(p.x, p.y);
        } else if (tool === 'rect') {
          ctx.rect(startX, startY, p.x - startX, p.y - startY);
        } else if (tool === 'ellipse') {
          ctx.ellipse((startX + p.x) / 2, (startY + p.y) / 2,
            Math.abs(p.x - startX) / 2, Math.abs(p.y - startY) / 2, 0, 0, Math.PI * 2);
        }
        ctx.stroke();
      }
    });

    const stopDraw = () => { drawing = false; snapshot = null; };
    canvas.addEventListener('pointerup', stopDraw);
    canvas.addEventListener('pointercancel', stopDraw);

    root.querySelector('#pt-undo').addEventListener('click', () => {
      const img = undoStack.pop();
      if (img) ctx.putImageData(img, 0, 0);
    });

    root.querySelector('#pt-clear').addEventListener('click', () => {
      pushUndo();
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, W, H);
    });

    root.querySelector('#pt-save').addEventListener('click', async () => {
      const name = await promptModal('Save image as (path in /Pictures)', '/Pictures/painting.png');
      if (!name) return;
      let path = name.startsWith('/') ? name : '/Pictures/' + name;
      try {
        await os.vfs.write(path, canvas.toDataURL('image/png'));
        toast('Saved ' + path);
      } catch (e) { toast('Save failed: ' + e.message); }
    });

    // keyboard shortcuts
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        const img = undoStack.pop();
        if (img) ctx.putImageData(img, 0, 0);
      }
    };
    window.addEventListener('keydown', onKey);
    os.addCleanup(() => window.removeEventListener('keydown', onKey));

    // ---- flood fill (BFS with visited set) ----
    function floodFill(x, y, fillHex) {
      if (x < 0 || y < 0 || x >= W || y >= H) return;
      const img = ctx.getImageData(0, 0, W, H);
      const d = img.data;
      const si = (y * W + x) * 4;
      const target = [d[si], d[si + 1], d[si + 2], d[si + 3]];
      const fill = hexToRgb(fillHex);
      if (target[0] === fill[0] && target[1] === fill[1] && target[2] === fill[2] &&
          target[3] === 255) return;
      const match = (i) => d[i] === target[0] && d[i + 1] === target[1] &&
        d[i + 2] === target[2] && d[i + 3] === target[3];
      const visited = new Uint8Array(W * H);
      const queue = [y * W + x];
      visited[y * W + x] = 1;
      while (queue.length) {
        const p = queue.pop();
        const i = p * 4;
        d[i] = fill[0]; d[i + 1] = fill[1]; d[i + 2] = fill[2]; d[i + 3] = 255;
        const px = p % W, py = (p - px) / W;
        const neighbors = [[px + 1, py], [px - 1, py], [px, py + 1], [px, py - 1]];
        for (const [nx, ny] of neighbors) {
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const np = ny * W + nx;
          if (visited[np]) continue;
          visited[np] = 1;
          if (match(np * 4)) queue.push(np);
        }
      }
      ctx.putImageData(img, 0, 0);
    }
  },
};

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}