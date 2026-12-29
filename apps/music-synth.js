// Music Synth: Web Audio keyboard with waveform choice.
export default {
  id: 'music-synth',
  name: 'Music Synth',
  icon: '🎹',
  width: 680,
  height: 420,
  create(root, os) {
    let ctx = null;
    const active = new Map();     // freq -> {osc, gain}
    let waveform = 'sine';
    let volume = 0.3;
    let octave = 4;

    const WHITE = [0, 2, 4, 5, 7, 9, 11];           // semitone offsets of white keys
    const isWhite = (s) => WHITE.includes(s % 12);
    const KEYSpan = 17;                              // semitones shown (C4..C5+)

    // computer-keyboard -> semitone offset from base note
    const KEYMAP = {
      a: 0, w: 1, s: 2, e: 3, d: 4, f: 5, t: 6, g: 7, y: 8, h: 9, u: 10, j: 11,
      k: 12, o: 13, l: 14, p: 15, ';': 16,
    };

    root.innerHTML = `
      <div class="app-fill">
        <div class="toolbar" style="flex-wrap:wrap">
          <label class="small">Wave
            <select id="ms-wave" class="input" style="width:auto">
              <option value="sine">Sine</option>
              <option value="square">Square</option>
              <option value="sawtooth">Sawtooth</option>
              <option value="triangle">Triangle</option>
            </select>
          </label>
          <label class="small">Volume <input id="ms-vol" type="range" min="0" max="1" step="0.01" value="0.3" style="width:110px;vertical-align:middle"></label>
          <button class="btn" id="ms-oct-dn">− Octave</button>
          <span class="small" id="ms-oct">C4</span>
          <button class="btn" id="ms-oct-up">+ Octave</button>
          <span class="spacer"></span>
          <span class="muted small">Play: mouse or keys A–; (W–P = sharps)</span>
        </div>
        <div style="flex:1;display:flex;align-items:center;justify-content:center;padding:16px">
          <div id="ms-keys" style="position:relative;height:200px;user-select:none"></div>
        </div>
        <div class="muted small" style="padding:6px 10px;border-top:1px solid var(--border)" id="ms-status">
          Click a key or press a letter to play.
        </div>
      </div>`;

    const keysEl = root.querySelector('#ms-keys');
    const statusEl = root.querySelector('#ms-status');

    root.querySelector('#ms-wave').addEventListener('change', (e) => { waveform = e.target.value; });
    root.querySelector('#ms-vol').addEventListener('input', (e) => { volume = +e.target.value; });
    const octLabel = root.querySelector('#ms-oct');
    const setOctave = (o) => {
      octave = Math.max(1, Math.min(7, o));
      octLabel.textContent = 'C' + octave;
    };
    root.querySelector('#ms-oct-dn').addEventListener('click', () => setOctave(octave - 1));
    root.querySelector('#ms-oct-up').addEventListener('click', () => setOctave(octave + 1));

    function ensureCtx() {
      if (!ctx || ctx.state === 'closed') {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }

    const freqFor = (semitone) => 440 * Math.pow(2, ((octave - 4) * 12 + semitone - 9) / 12);

    function noteOn(semitone) {
      const ac = ensureCtx();
      const freq = freqFor(semitone);
      if (active.has(freq)) noteOff(semitone);
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = waveform;
      osc.frequency.value = freq;
      gain.gain.value = 0;
      osc.connect(gain).connect(ac.destination);
      osc.start();
      gain.gain.linearRampToValueAtTime(volume, ac.currentTime + 0.02);
      active.set(freq, { osc, gain, semitone });
      highlight(semitone, true);
      statusEl.textContent = `Playing ${noteName(semitone)} (${freq.toFixed(1)} Hz, ${waveform})`;
    }

    function noteOff(semitone) {
      const freq = freqFor(semitone);
      const note = active.get(freq);
      if (!note || !ctx) return;
      const t = ctx.currentTime;
      note.gain.gain.cancelScheduledValues(t);
      note.gain.gain.setValueAtTime(note.gain.gain.value, t);
      note.gain.gain.linearRampToValueAtTime(0, t + 0.08);
      note.osc.stop(t + 0.1);
      active.delete(freq);
      highlight(semitone, false);
      statusEl.textContent = 'Stopped.';
    }

    function noteName(semitone) {
      const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
      const oct = octave + Math.floor(semitone / 12);
      return names[((semitone % 12) + 12) % 12] + oct;
    }

    // ---- build the piano keys ----
    const whiteWidth = 40, blackWidth = 26;
    let whiteIndex = 0;
    const whiteEls = {};   // semitone -> element
    for (let s = 0; s < KEYSpan; s++) {
      if (isWhite(s)) {
        const k = document.createElement('div');
        k.className = 'ms-white';
        k.style.cssText = `position:absolute;left:${whiteIndex * whiteWidth}px;top:0;
          width:${whiteWidth - 2}px;height:100%;background:#fff;border:1px solid #333;
          border-radius:0 0 6px 6px;cursor:pointer`;
        k.dataset.semi = s;
        keysEl.appendChild(k);
        whiteEls[s] = k;
        whiteIndex++;
      }
    }
    keysEl.style.width = whiteIndex * whiteWidth + 'px';
    // black keys
    whiteIndex = 0;
    for (let s = 0; s < KEYSpan; s++) {
      if (isWhite(s)) { whiteIndex++; continue; }
      const k = document.createElement('div');
      k.className = 'ms-black';
      k.style.cssText = `position:absolute;left:${whiteIndex * whiteWidth - blackWidth / 2}px;top:0;
        width:${blackWidth}px;height:62%;background:#111;border:1px solid #000;
        border-radius:0 0 5px 5px;cursor:pointer;z-index:2`;
      k.dataset.semi = s;
      keysEl.appendChild(k);
    }

    function highlight(semitone, on) {
      const el = keysEl.querySelector(`[data-semi="${semitone}"]`);
      if (!el) return;
      if (on) el.style.filter = 'brightness(0.7)';
      else el.style.filter = '';
    }

    // pointer play (support glissando across keys)
    keysEl.addEventListener('pointerdown', (e) => {
      const k = e.target.closest('[data-semi]');
      if (!k) return;
      e.preventDefault();
      noteOn(+k.dataset.semi);
    });
    keysEl.addEventListener('pointerover', (e) => {
      if (e.buttons !== 1) return;
      const k = e.target.closest('[data-semi]');
      if (k) noteOn(+k.dataset.semi);
    });
    const onPointerUp = () => {
      for (const [, note] of [...active]) noteOff(note.semitone);
    };
    window.addEventListener('pointerup', onPointerUp);

    // computer keyboard
    const held = new Set();
    const onKeyDown = (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const s = KEYMAP[e.key.toLowerCase()];
      if (s === undefined) return;
      e.preventDefault();
      held.add(e.key.toLowerCase());
      noteOn(s);
    };
    const onKeyUp = (e) => {
      const s = KEYMAP[e.key.toLowerCase()];
      if (s === undefined) return;
      held.delete(e.key.toLowerCase());
      noteOff(s);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    // ---- cleanup: stop all audio, close context, remove listeners ----
    os.addCleanup(() => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointerup', onPointerUp);
      for (const [, note] of active) {
        try { note.osc.stop(); } catch { /* already stopped */ }
      }
      active.clear();
      if (ctx && ctx.state !== 'closed') ctx.close();
    });
  },
};