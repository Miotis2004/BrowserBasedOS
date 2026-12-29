# Task: Build a browser-based desktop OS with 20 apps

You are building a desktop-style "operating system" that runs in a web browser. Work in the current folder. Keep going until everything below is done, without stopping to ask questions. Where something is unspecified, make a sensible choice and record it in `NOTES.md`.

## Rules

- Plain HTML, CSS and JavaScript (ES modules). No frameworks, libraries, CDNs or external assets.
- Must run from a local static server, e.g. `python -m http.server`.
- No placeholders, stubs or "coming soon". Every visible control must work.
- Keep files small and focused, ideally under 400 lines each.
- Never claim something works unless you have checked it. Say how you checked.

## Keeping your place

Your context is limited. Keep `PROGRESS.md` with a checklist of every item below, what is done, what is broken and what comes next. Update it after each step. If you lose track, read it first, then continue.

## Stage 1: Plan

Write `PLAN.md`: folder layout, the app interface (register, open, close, clean up), the window manager and the file system API. Then start building.

## Stage 2: Core

- Windows: drag, resize, minimize, maximize, restore, close, correct focus order. Windows cannot be lost off screen.
- Taskbar with running apps and a clock, start menu with search, desktop icons, right-click menu.
- Virtual file system (folders and files) saved in IndexedDB, shared by all apps, survives reload.
- Closing an app stops its timers, audio and event listeners.

Test the core before building any apps.

## Stage 3: The 20 apps

Build a few at a time and test each batch.

1. File Manager: create, rename, move, delete, open
2. Text Editor: open, save, save as, unsaved-changes warning
3. Terminal: `ls cd pwd cat mkdir touch rm mv cp echo help clear`
4. Calculator: keyboard input, handles divide by zero
5. Paint: brush, shapes, fill, undo, save to file system
6. Image Viewer: opens images saved by Paint, zoom
7. Music Synth: Web Audio keyboard, waveform choice
8. Calendar: add, edit, delete events
9. Clock: stopwatch, timer, alarm
10. Notes
11. To-Do List
12. Settings: wallpaper, theme, accent color, reset all data
13. Task Manager: list and close running apps
14. Markdown Viewer: live preview, safe against script injection
15. Spreadsheet: formulas, SUM, AVERAGE, circular reference detection
16. Code Runner: run JavaScript in a sandboxed iframe, show output and errors
17. Snake
18. Minesweeper: first click is always safe
19. 2048
20. System Info: browser, screen, storage used

## Stage 4: Final check

Run through these and fix what fails:

- Save a file in Text Editor, see it in File Manager, `cat` it in Terminal, reload, confirm it is still there.
- Open 10 windows, then drag, resize, minimize and close them.
- Open and close every app with no console errors.

Then write `REPORT.md`: each of the 20 apps marked **works**, **partial** or **broken**, how you verified it, and known bugs. An honest "partial" is better than a false "works".
