# Notes — decisions on unspecified points

- Desktop icons open on double-click (and Enter when focused); single-click selects. Touch users can also use the start menu.
- VFS is a flat list of path records in IndexedDB rather than nested objects — simpler to query and less error-prone; folders are records with `type: 'folder'`.
- First run seeds: `/Documents` (with `Welcome.txt`), `/Pictures`, and a `clock` folder is NOT seeded (apps keep their own files).
- Settings (wallpaper, theme, accent) stored in localStorage under `bos.settings`; "Reset all data" clears both IndexedDB and that key, then reloads.
- Windows: resizing via bottom, right and bottom-right handles; minimum window size 280×200. Position clamped so at least the titlebar stays on screen.
- Paint saves PNG data URLs to `/Pictures/*.png` in the VFS; Image Viewer reads them.
- Code Runner uses a sandboxed iframe (`sandbox="allow-scripts"`) with a postMessage bridge; no `allow-same-origin`, so user code cannot touch the OS.
- Spreadsheet formulas support cell refs (A1), ranges (A1:B9) and SUM/AVERAGE/MIN/MAX; circular references are detected via DFS and shown as `#CIRC!`.
- Terminal is a real shell over the shared VFS with the required command set plus a few extras (`head`, `wc`, `clear`).
- All apps are ES modules registered in `js/main.js`; no external assets — icons are emoji.