// Device storage (IndexedDB). This is the only module that knows where data lives:
// a cloud registry can replace it by implementing the same functions.

const DB_NAME = 'arborium';
const DB_VERSION = 1;
let dbp;

function open() {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('trees')) db.createObjectStore('trees', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('photos')) db.createObjectStore('photos');
      if (!db.objectStoreNames.contains('ledger')) db.createObjectStore('ledger', { keyPath: 'id', autoIncrement: true });
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbp;
}

async function tx(names, mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(names, mode);
    let out;
    t.oncomplete = () => resolve(out);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error('Storage transaction aborted'));
    out = fn(...[].concat(names).map((n) => t.objectStore(n)));
  });
}

const req = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

export const store = {
  mode: 'device',

  async getProfile() {
    const db = await open();
    return req(db.transaction('meta').objectStore('meta').get('profile'));
  },
  saveProfile(p) { return tx('meta', 'readwrite', (s) => { s.put(p, 'profile'); }); },

  // A new steward name goes on the profile and on every Tree Card in one step, so they never disagree.
  saveNamed(profile, trees) {
    return tx(['trees', 'meta'], 'readwrite', (t, m) => { trees.forEach((x) => t.put(x)); m.put(profile, 'profile'); });
  },

  async listTrees() {
    const db = await open();
    return req(db.transaction('trees').objectStore('trees').getAll());
  },
  // Tree record and its photo are written together so a card never exists without its image.
  putTree(tree, photoBlob) {
    return tx(['trees', 'photos'], 'readwrite', (t, p) => {
      t.put(tree);
      if (photoBlob) p.put(photoBlob, tree.id);
    });
  },
  deleteTree(id) {
    return tx(['trees', 'photos'], 'readwrite', (t, p) => { t.delete(id); p.delete(id); });
  },
  async getPhoto(id) {
    const db = await open();
    return req(db.transaction('photos').objectStore('photos').get(id));
  },

  addLedger(entry) { return tx('ledger', 'readwrite', (s) => { s.add(entry); }); },
  async listLedger(limit = 60) {
    const db = await open();
    const all = await req(db.transaction('ledger').objectStore('ledger').getAll());
    return all.reverse().slice(0, limit);
  },

  async exportAll() {
    return { profile: await this.getProfile(), trees: await this.listTrees(), ledger: await this.listLedger(1e6) };
  },
  async wipe() {
    await tx(['trees', 'photos', 'ledger', 'meta'], 'readwrite', (...s) => s.forEach((x) => x.clear()));
  },
};
