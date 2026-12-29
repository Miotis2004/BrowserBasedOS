# REPORT — Browser OS

**Date:** 2026-12-29 · **Scope:** 20 apps + core window manager / VFS / shell, plain HTML/CSS/JS ES modules, no frameworks, no CDNs, no external assets.

## Verdict

All 20 apps are marked **works**. Every app was opened, exercised, and closed under automated
harnesses with **169 assertions, all passing**, and **zero console errors** across every run.
No app is broken; no app has a known missing feature. The caveats below are about *verification
coverage* (which secondary controls a headless harness did not exercise) and *environment limits*
(audio cannot be heard headlessly) — not about known defects.

## How to run

```
python serve.py          # no-cache dev server on http://localhost:8123
```
Open `http://localhost:8123/` for the OS. Harnesses (run them in a browser tab):
- `http://localhost:8123/test/test-core.html` — 29 assertions
- `http://localhost:8123/test/test-apps.html` — 89 assertions
- `http://localhost:8123/test/test-stage4.html` — 15 assertions
- `http://localhost:8123/test/test-apps2.html` — 36 assertions

> Serve via `serve.py`, **not** a plain static server: the browser caches ES modules from
> `http.server`, which makes harness reruns test stale code. `serve.py` sends no-cache headers.

## Verification method

Each harness boots the real OS inside an `<iframe>`, waits for `window.bos`, then drives the UI
with synthetic DOM events (pointer/key/input/click) dispatched into the iframe document, and reads
back real state (DOM text, canvas pixels via `getImageData`, IndexedDB VFS via the live `bos.vfs`,
`localStorage`). Assertions are recorded as PASS/FAIL with the observed value; a FAILURES summary
is prepended to the log so it survives snapshot truncation. Error hooks wrap `console.error`,
`onerror`, and `unhandledrejection` so any thrown/rejected error anywhere fails the run.

| Harness | Covers | Result |
|---|---|---|
| `test-core.html` | window drag/clamp/resize/min/max/restore/focus/close+cleanup, taskbar, start menu+search, desktop icons, context menu, VFS CRUD, VFS survives iframe reload | 29/29 |
| `test-apps.html` | smoke (open/render/close/no-errors) for all 20 apps + primary feature tests for each | 89/89 |
| `test-stage4.html` | cross-app: Editor Save As → appears in File Manager + `cat` in Terminal → survives reload; 10 windows dragged/resized/minimized/restored/closed | 15/15 |
| `test-apps2.html` | gap coverage: keyboard calc, terminal touch/cp/mv/help/clear, FM rename/move, Paint rect+fill, synth waveform, clock timer+alarms, calendar edit, 2048 merges, markdown rendering, snake gameplay, Settings reset-all-data | 36/36 |

## App status

Status legend: **works** = opens cleanly and its primary behaviour is verified by at least one
passing assertion. "Verified by" names the concrete harness checks. "Notes / not exercised" lists
implemented-but-untested controls or environment limits, stated so nothing is over-claimed.

| # | App (id) | Status | Verified by | Notes / not exercised |
|---|---|---|---|---|
| 1 | File Manager (`file-manager`) | **works** | lists Welcome.txt; double-click opens Text Editor; new file/folder via modal; delete via modal; **rename** and **move** (test-apps2) | — |
| 2 | Text Editor (`text-editor`) | **works** | loads VFS file; dirty `•` marker; save writes VFS; clean close; unsaved-warning + cancel-keeps-open + discard-closes; Save As visible in FM & Terminal (stage4) | — |
| 3 | Terminal (`terminal`) | **works** | pwd/ls/cd/mkdir/touch/rm(-r)/mv/cp/echo-with-`>`-redirect/cat/help/clear; `cd` into file errors (apps + apps2) | `open`/`head`/`wc`/history commands implemented but not asserted |
| 4 | Calculator (`calculator`) | **works** | precedence `2+3×4=14`; divide-by-zero message; physical keyboard `7+8=15`; Escape clears; `2^10=1024` | `√`/`±`/`%`/parenthesis buttons implemented, not individually asserted |
| 5 | Paint (`paint`) | **works** | brush stroke paints pixels; undo removes; save writes PNG to VFS; rectangle tool; flood fill repaints (apps + apps2) | eraser/line/ellipse tools implemented, not asserted |
| 6 | Image Viewer (`image-viewer`) | **works** | opens a Paint-saved PNG from VFS; zoom applies CSS transform | — |
| 7 | Music Synth (`music-synth`) | **works** | keys render; key press error-free; chosen waveform actually routed (status `Playing E4 (329.6 Hz, square)`); cleanup closes AudioContext | **Audio output cannot be heard headlessly** — the Web Audio graph + waveform routing are verified, the acoustic result is not capturable by a harness |
| 8 | Calendar (`calendar`) | **works** | add event chip; persists to localStorage; edit-to-empty deletes; edit-to-new-title+time; all-day when time empty | — |
| 9 | Clock (`clock`) | **works** | 4 tabs render; live time; stopwatch runs; timer loads inputs & counts 00:02→00:00; alarm add/persist/delete | — |
| 10 | Notes (`notes`) | **works** | create + autosave to localStorage; delete removes | — |
| 11 | To-Do List (`todo`) | **works** | add; toggle persists done-state; delete removes | filter control implemented, not asserted |
| 12 | Settings (`settings`) | **works** | light theme / accent / wallpaper apply; **Reset all data** wipes IndexedDB+localStorage, reloads, re-seeds Welcome.txt, leaves no `bos.*` keys | — |
| 13 | Task Manager (`task-manager`) | **works** | lists running windows; End task closes the window | — |
| 14 | Markdown Viewer (`markdown-viewer`) | **works** | `<script>` rendered inert (no execution, `__pwned` unset); `javascript:` link neutralised; `#`→`<h1>`, `**`→`<strong>`, `-`→`<li>` | — |
| 15 | Spreadsheet (`spreadsheet`) | **works** | SUM=60, AVERAGE=20; circular ref → `#CIRC!`; clear empties grid | `#DIV/0!` path implemented, not asserted (demo sheet uses `#CIRC!`) |
| 16 | Code Runner (`code-runner`) | **works** | sandboxed iframe `srcdoc`; `console.log` captured; runtime error captured; infinite loop → "Timed out" (5s) | — |
| 17 | Snake (`snake`) | **works** | window focused; Start hides overlay (loop runs); arrow keys error-free; **wall collision → "Game over" overlay → Play-again restarts** (apps2) | food-eaten/growth/score-increment not asserted (random food placement) |
| 18 | Minesweeper (`minesweeper`) | **works** | 9×9 grid (81 cells); first click never a mine; right-click flag 🚩; mine counter decrements | — |
| 19 | 2048 (`game-2048`) | **works** | starts with 2 tiles; moves spawn/merge error-free; new game resets; **merges occur** (max tile > 2 after 48 moves) | full merge/adjacency rules not exhaustively asserted |
| 20 | System Info (`system-info`) | **works** | browser/storage/screen sections render; storage usage computed | — |

## Core platform (not an "app", but load-bearing)

- **Window manager** — drag (clamped to viewport), resize (8 handles), minimize/maximize/restore,
  focus ordering, taskbar buttons, close runs cleanups in reverse. Verified in `test-core.html`.
- **VFS** — IndexedDB-backed, CRUD + persistence **across iframe reload**. Verified in core + stage4.
- **Shell** — taskbar + live clock, start menu with search, desktop icons, right-click context menu.
- **Cleanup contract** — every app's returned cleanup / `os.addCleanup` runs on close; verified to
  stop timers and remove listeners (core "close+cleanup stops timers").

## Bugs found & fixed during development

These were real defects caught by the harnesses and fixed (recorded here for transparency):

1. **Wrong relative import paths** (`./apps/`, `../os/`) → boot failed. Fixed to `../apps/`, `../js/os/`.
2. **Spreadsheet formula args never evaluated** (AST nodes passed instead of values) → SUM/AVERAGE
   always 0. Fixed by evaluating args before flattening. Verified SUM=60, AVG=20.
3. **Code Runner closing tag** written as `<\/script>` in a template literal → sandbox script never
   terminated, never ran. Fixed to a plain `</script>`. Verified log/error/timeout.
4. **`promptModal` conflated empty-with-cancel** (`value.trim() || null`) → calendar "edit-to-empty
   deletes" and "empty time = all-day" were unreachable. Fixed to return the trimmed string.
5. **Music Synth listener leak** — window `pointerup` not removed on cleanup (AudioContext errors
   after close); `ensureCtx` didn't recreate a closed context. Fixed; verified error-free.
6. **VFS `exists()` always true** — a `tx()` unwrapping bug. Fixed in core stage.

Harness-only bugs (test code, not app code) are documented in `PROGRESS.md`.

## Honest limitations

- **Headless verification.** All checks are DOM/state-level inside an iframe. I have not visually
  eyeballed each app's rendered pixels; correctness is asserted from DOM text, canvas pixel counts,
  and stored data, not from looking at the screen.
- **Audio.** The Music Synth's Web Audio graph and waveform routing are verified, but actual sound
  output cannot be captured or heard by an automated harness.
- **Randomized games.** Snake growth-on-food and the full 2048 merge matrix depend on randomness;
  I verified the deterministic parts (game loop, collision, game-over, restart; merges-occur) and
  did not assert the random-dependent specifics.
- **Secondary controls.** A handful of implemented controls (todo filter, calculator √/±/%, paint
  eraser/line/ellipse, terminal `open`/`head`/`wc`, spreadsheet `#DIV/0!`) are present in source but
  were not individually exercised by a harness. They are listed per-app above so nothing is
  implicitly claimed as tested.