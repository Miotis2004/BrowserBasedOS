# Progress

## Checklist

### Stage 1: Plan
- [x] PLAN.md written

### Stage 2: Core
- [x] index.html + css/style.css
- [x] vfs.js (IndexedDB) — fixed tx() unwrapping bug (exists() always true)
- [x] registry.js
- [x] windows.js (drag/resize/min/max/restore/close/focus, clamped on screen)
- [x] shell.js (taskbar+clock, start menu+search, desktop icons, right-click menu) — fixed undefined-listener bug
- [x] main.js boot
- [x] Test core: test/test-core.html harness → 29/29 PASS
  (drag, clamp, resize, minimize/restore, maximize/restore, focus order,
   close+cleanup stops timers, taskbar buttons, context menu, new folder,
   start search, VFS CRUD, VFS survives iframe reload)
- Dev server: serve.py (no-cache) on :8123, job pwsh-cf2fca08fa0b4161

### Stage 3: Apps — all 20 written, verified by test/test-apps.html
- [x] 1 File Manager      (list/navigate/new file+folder/rename/delete/open; modal-driven)
- [x] 2 Text Editor       (open/save VFS files, dirty marker, unsaved-changes warning w/ cancel+discard)
- [x] 3 Terminal          (pwd/ls/cd/cat/mkdir/touch/rm/mv/cp/echo w/ redirects/open/history)
- [x] 4 Calculator        (expression parser, precedence, div-by-zero message, keyboard)
- [x] 5 Paint             (pointer strokes, colors/size, undo, save PNG to VFS)
- [x] 6 Image Viewer      (opens saved PNGs from VFS, zoom transform)
- [x] 7 Music Synth       (Web Audio keys, mouse+keyboard play, cleanup closes ctx)
- [x] 8 Calendar          (month grid, add/edit/delete events, all-day when time empty)
- [x] 9 Clock             (clock/stopwatch/timer/alarms tabs)
- [x] 10 Notes            (create/edit/delete, localStorage autosave)
- [x] 11 To-Do List       (add/toggle/delete/filter, localStorage)
- [x] 12 Settings         (theme/accent/wallpaper; reset wipes IDB+localStorage)
- [x] 13 Task Manager     (lists windows, End task w/ confirm)
- [x] 14 Markdown Viewer  (safe renderer: script tags inert, javascript: links stripped)
- [x] 15 Spreadsheet      (formula parser: refs, ranges, SUM/AVERAGE/etc, #DIV/0!, #CIRC!)
- [x] 16 Code Runner      (sandboxed iframe srcdoc, console capture, error capture, 5s timeout)
- [x] 17 Snake            (canvas, start overlay, arrow keys; game-over + restart verified in test-apps2)
- [x] 18 Minesweeper      (9×9, first-click safe, right-click flag, mine counter)
- [x] 19 2048             (board, moves/merges, new game)
- [x] 20 System Info      (browser/storage/screen sections, storage usage)

### Bugs found & fixed during app verification (this session)
- [x] main.js + apps: wrong relative import paths (`./apps/`, `../os/` → `../apps/`, `../js/os/`) — boot failed
- [x] spreadsheet.js: function args were AST nodes, never evaluated → SUM/AVERAGE always 0.
      Fixed: `flatten(node.args.map(a => evalNode(a)), [])`. Verified in node + harness (SUM=60, AVG=20).
- [x] code-runner.js: closing tag written `<\\/script>` in template literal → produced literal `<\/script>`
      → sandbox script never terminated, never ran, zero postMessages. Fixed to plain `</script>`.
- [x] shell.js promptModal: `value.trim() || null` conflated empty-with-cancel → calendar
      "edit-to-empty deletes" and "empty time = all-day" unreachable. Fixed: return trimmed string.
- [x] notes.js: relied on old null convention for empty title → now `if (!title) return`.
- [x] music-synth.js: window `pointerup` listener leaked on cleanup (AudioContext errors after close);
      ensureCtx didn't recreate a closed context. Fixed: named listener + removal, recreate-if-closed,
      resume().catch.
- [x] Harness deadlock: `await attemptClose(win)` before answering the unsaved-changes modal
      (beforeClose only resolves when modal answered). Fixed: fire-and-forget then answer.
- [x] Harness: `</script>` inside string escaped; event-constructor precedence (`new frame().X`);
      `a[href^="javascript:"]` selector; todo delete has no confirm; calendar pre-clean of leftover
      events from earlier failed runs.

### Stage 4: Final check
- [x] test/test-apps.html green — 89/89 PASS (all 20 apps: smoke + feature tests)
- [x] test/test-stage4.html green — 15/15 PASS:
      Editor Save As → visible in File Manager + Terminal cat → survives iframe reload;
      10 windows opened, each dragged/resize/minimized/restored-via-taskbar/closed; no console errors
- [x] test/test-apps2.html green — 36/36 PASS (gap coverage not in test-apps.html):
      calc physical keyboard + `^` exponent (2^10=1024); terminal touch/cp/mv/help/clear/rm -r;
      FM rename+move; Paint rectangle + flood fill; Synth waveform choice actually used when
      playing (status "Playing E4 (329.6 Hz, square)"); Clock timer counts 00:02→00:00 + alarm
      add/persist/delete; Calendar edit-to-new-title; 2048 merges occur (max tile > 2);
      Markdown real rendering (h1/strong/li); **Snake real gameplay** (tick loop → wall collision
      → "Game over" overlay → Play-again restarts); Settings "Reset all data" wipes IDB+localStorage,
      reloads, re-seeds Welcome.txt, leaves no bos.* keys
- [x] All JS passes `node --check`
- [x] REPORT.md written (each app marked works/partial/broken + verification method + known bugs)

**Final tally: 169 automated assertions, all green** — core 29 + apps 89 + stage4 15 + gap 36.

### Harness bugs found & fixed this session (test code, not app code)
- test-apps2: synth status read AFTER pointerup (which resets it to "Stopped.") → moved read
  between pointerdown and pointerup; now shows "Playing E4 (329.6 Hz, square)".
- test-apps2: reset test captured `oldDoc` AFTER clicking OK, so a fast reload had already swapped
  the document → polled for a change that never came. Fixed: capture identity BEFORE the click.
- (Earlier, carried over) `contentWindow` identity never changes across iframe reload — must compare
  `document` identity; reload race leaves old `bos` visible; never `await attemptClose` when a
  beforeClose modal will appear; cache event constructors (`new frame().X` parses wrong).

## Notes for next steps
- Always serve via serve.py on :8123 (browser caches ES modules from plain http.server).
- Harness tail is truncated in snapshots; FAILURES summary is prepended at top of #log — read the top.