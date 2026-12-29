// Virtual file system: flat path records in IndexedDB, shared by all apps.
const DB_NAME = 'browseros';
const STORE = 'fs';
let db = null;
const listeners = new Set();

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const d = req.result;
      if (!d.objectStoreNames.contains(STORE)) {
        d.createObjectStore(STORE, { keyPath: 'path' });
      }
    };
    req.onsuccess = () => { db = req.result; resolve(db); };
    req.onerror = () => reject(req.error);
  });
}

function tx(mode, fn) {
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const store = t.objectStore(STORE);
    let result;
    try { result = fn(store); } catch (e) { reject(e); return; }
    t.oncomplete = () => {
      // fn may return an IDBRequest (get/getAll) — unwrap it — or undefined
      const val = (result && typeof result === 'object' && 'result' in result)
        ? result.result : result;
      resolve(val);
    };
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error('aborted'));
  });
}

const norm = (p) => {
  if (!p.startsWith('/')) p = '/' + p;
  const parts = [];
  for (const seg of p.split('/')) {
    if (!seg || seg === '.') continue;
    if (seg === '..') parts.pop();
    else parts.push(seg);
  }
  return '/' + parts.join('/');
};
const parentOf = (p) => p.slice(0, p.lastIndexOf('/')) || '/';
const nameOf = (p) => p.slice(p.lastIndexOf('/') + 1);

function getAll() {
  return tx('readonly', (s) => s.getAll());
}

async function putAll(records) {
  return tx('readwrite', (s) => {
    for (const r of records) s.put(r);
  });
}

async function seedIfEmpty() {
  const all = await getAll();
  if (all.length) return;
  const now = Date.now();
  await putAll([
    { path: '/', type: 'folder', modified: now },
    { path: '/Documents', type: 'folder', modified: now },
    { path: '/Pictures', type: 'folder', modified: now },
    { path: '/Documents/Welcome.txt', type: 'file', modified: now,
      data: 'Welcome to Browser OS!\n\nThis file lives in a virtual file system\nstored in your browser (IndexedDB).\nIt survives page reloads.\n\n- Open Text Editor to create files\n- Open Terminal and try: ls /\n' },
    { path: '/Pictures/README.txt', type: 'file', modified: now,
      data: 'Paint saves images here as .png\n' },
  ]);
}

function notify() {
  for (const cb of listeners) { try { cb(); } catch (e) { console.error(e); } }
}

export const vfs = {
  async init() {
    await openDb();
    await seedIfEmpty();
  },

  onChange(cb) { listeners.add(cb); return () => listeners.delete(cb); },

  normalize: norm,

  async exists(path) {
    const rec = await tx('readonly', (s) => s.get(norm(path)));
    return !!rec;
  },

  async stat(path) {
    const rec = await tx('readonly', (s) => s.get(norm(path)));
    return rec || null;
  },

  async all() {
    return getAll();
  },

  async list(dir = '/') {
    dir = norm(dir);
    const all = await getAll();
    const prefix = dir === '/' ? '/' : dir + '/';
    const out = [];
    for (const r of all) {
      if (r.path === dir || !r.path.startsWith(prefix)) continue;
      const rest = r.path.slice(prefix.length);
      if (rest.includes('/')) continue; // direct children only
      out.push({ name: nameOf(r.path), path: r.path, type: r.type,
        size: r.type === 'file' ? (r.data ? r.data.length : 0) : 0,
        modified: r.modified });
    }
    out.sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name)
      : a.type === 'folder' ? -1 : 1));
    return out;
  },

  async read(path) {
    const rec = await tx('readonly', (s) => s.get(norm(path)));
    return rec && rec.type === 'file' ? rec.data : null;
  },

  async write(path, data) {
    path = norm(path);
    const parent = parentOf(path);
    if (parent !== '/' && !(await vfs.exists(parent))) {
      throw new Error('parent folder does not exist: ' + parent);
    }
    await putAll([{ path, type: 'file', data: String(data), modified: Date.now() }]);
    notify();
  },

  async mkdir(path) {
    path = norm(path);
    if (path === '/' || path === '') throw new Error('invalid folder path');
    if (await vfs.exists(path)) throw new Error('already exists: ' + path);
    const parent = parentOf(path);
    if (parent !== '/' && !(await vfs.exists(parent))) {
      throw new Error('parent folder does not exist: ' + parent);
    }
    await putAll([{ path, type: 'folder', modified: Date.now() }]);
    notify();
  },

  async remove(path) {
    path = norm(path);
    if (path === '/') throw new Error('cannot delete root');
    const all = await getAll();
    const targets = all.filter((r) => r.path === path || r.path.startsWith(path + '/'));
    if (!targets.length) throw new Error('not found: ' + path);
    return tx('readwrite', (s) => {
      for (const r of targets) s.delete(r.path);
    }).then(() => { notify(); });
  },

  async rename(from, to) {
    from = norm(from); to = norm(to);
    const rec = await tx('readonly', (s) => s.get(from));
    if (!rec) throw new Error('not found: ' + from);
    if (await vfs.exists(to)) throw new Error('target exists: ' + to);
    const parent = parentOf(to);
    if (parent !== '/' && !(await vfs.exists(parent))) {
      throw new Error('parent folder does not exist: ' + parent);
    }
    const all = await getAll();
    const moving = all.filter((r) => r.path === from || r.path.startsWith(from + '/'));
    return tx('readwrite', (s) => {
      for (const r of moving) {
        s.delete(r.path);
        s.put({ ...r, path: to + r.path.slice(from.length), modified: Date.now() });
      }
    }).then(() => { notify(); });
  },

  async clear() {
    return tx('readwrite', (s) => s.clear()).then(() => { notify(); });
  },
};