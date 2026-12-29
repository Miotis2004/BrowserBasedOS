// Terminal: a shell over the shared VFS.
import { toast } from '../js/os/shell.js';

export default {
  id: 'terminal',
  name: 'Terminal',
  icon: '⌨️',
  width: 640,
  height: 420,
  create(root, os) {
    let cwd = (os.args && os.args.path) ? dirname(os.args.path) : '/';
    const history = [];
    let histIdx = -1;

    root.innerHTML = `
      <div class="app-fill" style="background:#0d1117;color:#d6e2f0;font:13px/1.5 ui-monospace,Consolas,monospace">
        <pre id="term-out" style="flex:1;margin:0;padding:10px;overflow:auto;white-space:pre-wrap"></pre>
        <div style="display:flex;align-items:center;gap:6px;padding:6px 10px;border-top:1px solid #2a3140">
          <span id="term-prompt" style="color:#7ee787;flex:none"></span>
          <input id="term-in" autocomplete="off" spellcheck="false" style="flex:1;background:transparent;
            border:0;outline:0;color:inherit;font:inherit">
        </div>
      </div>`;

    const out = root.querySelector('#term-out');
    const input = root.querySelector('#term-in');
    const promptEl = root.querySelector('#term-prompt');

    const print = (text = '') => { out.textContent += text + '\n'; out.scrollTop = out.scrollHeight; };
    const setPrompt = () => { promptEl.textContent = cwd + ' $'; };

    const resolve = (p) => p.startsWith('/') ? p : os.vfs.normalize(cwd + '/' + p);

    print('Browser OS terminal — type `help` for commands.');

    const commands = {
      help() {
        print([
          'Available commands:',
          '  ls [dir]          list directory',
          '  cd <dir>          change directory',
          '  pwd               print working directory',
          '  cat <file>        print file contents',
          '  mkdir <path>      create folder',
          '  touch <file>      create empty file',
          '  rm <path>         delete file or folder (recursive)',
          '  mv <from> <to>    move / rename',
          '  cp <src> <dst>    copy file',
          '  echo <text> [> f] print text (optionally redirect to file)',
          '  clear             clear the screen',
          '  open <file>       open in Text Editor',
        ].join('\n'));
      },
      pwd() { print(cwd); },
      clear() { out.textContent = ''; },
      async ls(args) {
        const dir = args[0] ? resolve(args[0]) : cwd;
        const entries = await os.vfs.list(dir);
        if (!entries.length) return print('(empty)');
        for (const e of entries) {
          print((e.type === 'folder' ? 'd ' : '- ') + e.name +
            (e.type === 'file' ? `  (${e.size} B)` : ''));
        }
      },
      async cd(args) {
        const target = args[0] ? resolve(args[0]) : '/';
        const rec = await os.vfs.stat(target);
        if (!rec) throw new Error('cd: no such directory: ' + target);
        if (rec.type !== 'folder') throw new Error('cd: not a directory: ' + target);
        cwd = target;
        setPrompt();
      },
      async cat(args) {
        if (!args[0]) throw new Error('cat: missing file operand');
        const content = await os.vfs.read(resolve(args[0]));
        if (content === null) throw new Error('cat: no such file: ' + args[0]);
        print(content);
      },
      async mkdir(args) {
        if (!args[0]) throw new Error('mkdir: missing operand');
        await os.vfs.mkdir(resolve(args[0]));
      },
      async touch(args) {
        if (!args[0]) throw new Error('touch: missing operand');
        const p = resolve(args[0]);
        if (!(await os.vfs.exists(p))) await os.vfs.write(p, '');
      },
      async rm(args) {
        if (!args[0]) throw new Error('rm: missing operand');
        await os.vfs.remove(resolve(args[0]));
      },
      async mv(args) {
        if (args.length < 2) throw new Error('mv: missing destination');
        await os.vfs.rename(resolve(args[0]), resolve(args[1]));
      },
      async cp(args) {
        if (args.length < 2) throw new Error('cp: missing destination');
        const content = await os.vfs.read(resolve(args[0]));
        if (content === null) throw new Error('cp: no such file: ' + args[0]);
        await os.vfs.write(resolve(args[1]), content);
      },
      echo(args) {
        print(args.join(' '));
      },
      async open(args) {
        if (!args[0]) throw new Error('open: missing file operand');
        const p = resolve(args[0]);
        if (!(await os.vfs.exists(p))) throw new Error('open: no such file: ' + args[0]);
        os.openApp('text-editor', { path: p });
      },
    };

    async function runLine(line) {
      const trimmed = line.trim();
      if (!trimmed) return;
      print(cwd + ' $ ' + trimmed);

      // echo redirection: echo text > file  /  >> append
      let redirect = null;
      let expr = trimmed;
      const m = trimmed.match(/^(.*?)\s*(>>?)\s*(\S+)\s*$/);
      if (m && trimmed.startsWith('echo')) {
        redirect = { op: m[2], file: resolve(m[3]) };
        expr = m[1];
      }
      const parts = tokenize(expr);
      const cmd = parts[0];
      const args = parts.slice(1);

      try {
        if (!commands[cmd]) throw new Error('command not found: ' + cmd + ' (try `help`)');
        await commands[cmd](args);
        if (redirect) {
          const prev = redirect.op === '>>' ? (await os.vfs.read(redirect.file) || '') : '';
          await os.vfs.write(redirect.file, prev + args.join(' ') + '\n');
        }
      } catch (e) {
        print('error: ' + e.message);
      }
    }

    input.addEventListener('keydown', async (e) => {
      if (e.key === 'Enter') {
        const line = input.value;
        input.value = '';
        if (line.trim()) { history.push(line); histIdx = history.length; }
        await runLine(line);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (histIdx > 0) input.value = history[--histIdx];
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (histIdx < history.length - 1) input.value = history[++histIdx];
        else { histIdx = history.length; input.value = ''; }
      }
    });
    root.addEventListener('click', (e) => {
      if (!window.getSelection().toString()) input.focus();
    });

    setPrompt();
    input.focus();
  },
};

function tokenize(str) {
  const out = [];
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let m;
  while ((m = re.exec(str))) out.push(m[1] ?? m[2] ?? m[3]);
  return out;
}
function dirname(p) {
  const i = p.lastIndexOf('/');
  return i <= 0 ? '/' : p.slice(0, i);
}