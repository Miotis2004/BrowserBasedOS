// App registry: id -> app definition. Apps import this to register themselves.
const apps = new Map();

export const registry = {
  register(appDef) {
    if (!appDef || !appDef.id || typeof appDef.create !== 'function') {
      throw new Error('invalid app definition');
    }
    apps.set(appDef.id, appDef);
  },
  get(id) { return apps.get(id); },
  all() { return [...apps.values()]; },
};