// Boot: init VFS, register apps, mount the shell.
import { vfs } from './os/vfs.js';
import { registry } from './os/registry.js';
import * as wm from './os/windows.js';
import { initShell } from './os/shell.js';

// --- apps ---
import fileManager from '../apps/file-manager.js';
import textEditor from '../apps/text-editor.js';
import terminal from '../apps/terminal.js';
import calculator from '../apps/calculator.js';
import paint from '../apps/paint.js';
import imageViewer from '../apps/image-viewer.js';
import musicSynth from '../apps/music-synth.js';
import calendarApp from '../apps/calendar.js';
import clockApp from '../apps/clock.js';
import notes from '../apps/notes.js';
import todo from '../apps/todo.js';
import settings from '../apps/settings.js';
import taskManager from '../apps/task-manager.js';
import markdownViewer from '../apps/markdown-viewer.js';
import spreadsheet from '../apps/spreadsheet.js';
import codeRunner from '../apps/code-runner.js';
import snake from '../apps/snake.js';
import minesweeper from '../apps/minesweeper.js';
import game2048 from '../apps/game-2048.js';
import systemInfo from '../apps/system-info.js';

for (const app of [fileManager, textEditor, terminal, calculator, paint,
  imageViewer, musicSynth, calendarApp, clockApp, notes, todo, settings,
  taskManager, markdownViewer, spreadsheet, codeRunner, snake, minesweeper,
  game2048, systemInfo]) {
  registry.register(app);
}

await vfs.init();
wm.setVfs(vfs);

// expose for debugging / console checks
window.bos = { vfs, registry, wm };

initShell();