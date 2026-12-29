# Plan — Browser OS

## Folder layout

```
index.html            entry page, loads js/main.js as ES module
css/style.css         all styling (themes via CSS variables)
js/main.js            boot: init VFS, apply settings, mount shell, register apps
js/os/vfs.js          virtual file system on IndexedDB (flat path records)
js/os/registry.js     app registry + open/close bookkeeping
js/os/windows.js      window manager: drag, resize, minimize/maximize, focus
js/os/shell.js        taskbar, start menu, desktop icons, context menu, clock
apps/<id>.js          one file per app (20 apps), default-exported app objects
NOTES.md PROGRESS.md REPORT.md PLAN.md
```

## App interface

Each `apps/<id>.js` default-exports:

```js
export default {
  id: 'calc',
  name: 'Calculator',
  icon: '🧮',
  width: 340, height: 480,          // preferred initial size
  create(root, os) {                 // root = window body element
    // build UI; may call os.openApp(id, args)
    return () => { /* cleanup */ };  // or register via os.addCleanup(fn)
  }
};
```

`os` passed to `create`:

- `os.vfs` — file system API (below)
- `os.openApp(id, args)` — open another app (args forwarded to `create` via `root` dataset / opts)
- `os.addCleanup(fn)` — run when window closes
- `os.close()` — close this window
- `os.setTitle(text)` — change window title

## Window manager

- One `.window` div per open app: titlebar (icon, title, min/max/close), body.
- Drag: pointer events on titlebar; position clamped so the titlebar always
  stays inside the viewport (windows can't be lost off screen).
- Resize: bottom/right/corner handles; min size enforced.
- Minimize hides window, taskbar button toggles; maximize fills workspace and
  restores previous rect; close runs cleanups, removes DOM, updates taskbar.
- Focus: clicking anywhere raises z-index (monotonic counter).

## VFS API (IndexedDB, db `browseros`, store `fs`, keyPath `path`)

Records: `{ path, type: 'file'|'folder', data, modified }`. Paths absolute,
normalized (`/Documents/notes.txt`), root `/`. Flat records; `list(dir)`
filters by parent prefix — simple and reliable.

```
vfs.init() → Promise           open DB, seed defaults on first run
vfs.list(dir) → entries[]      {name, path, type, size, modified}, folders first
vfs.read(path) → string|null   file content
vfs.write(path, content)       create or overwrite
vfs.mkdir(path)                create folder (parents implied)
vfs.remove(path)               recursive delete for folders
vfs.rename(from, to)           move/rename (recursive for folders)
vfs.exists(path) → boolean
vfs.clear()                    wipe all data (used by Settings → reset)
vfs.onChange(cb)               subscribe; fires after every mutation
```

All apps share the same VFS; changes notify listeners so open apps refresh.
Settings (wallpaper/theme/accent) live in localStorage, not the VFS.

## Shell

- Desktop icons = registered apps; double-click (or Enter when focused) opens.
- Taskbar: start button, one button per running app (click toggles minimize),
  live clock.
- Start menu: search box filters apps by name; click opens; Esc/outside closes.
- Desktop right-click: New Folder, Open File Manager, Change Wallpaper, Settings.

## Build order

1. Core (this plan → index/CSS/vfs/registry/windows/shell/main), test core.
2. Apps in batches of ~5, test each batch in the live browser.
3. Final checklist from the task file, then REPORT.md.