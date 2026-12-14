// Storage interface so a server backend can replace localStorage later.
export interface SaveMeta {
  slot: string;
  name: string;
  day: number;
  netWorth: number;
  difficulty: string;
  updated: number;
  generation: number;
  title: string;
  /** Online match code, when this save plays in one. */
  match?: string;
}

export interface StorageBackend {
  list(): Promise<SaveMeta[]>;
  load(slot: string): Promise<string | null>;
  save(slot: string, data: string, meta: SaveMeta): Promise<void>;
  remove(slot: string): Promise<void>;
  getPref(key: string): string | null;
  setPref(key: string, value: string): void;
}

const PREFIX = 'ladderbound:';

/** The browser's storage, or null where it is blocked (private modes, sandboxed frames). */
function openStore(): Storage | null {
  try {
    const st = window.localStorage;
    st.setItem(PREFIX + 'probe', '1');
    st.removeItem(PREFIX + 'probe');
    return st;
  } catch {
    return null;
  }
}
const store = typeof window !== 'undefined' ? openStore() : null;
const memory = new Map<string, string>();
/** False when saves only live until the tab closes: Settings says so and offers export. */
export const storagePersistent = store !== null;

const read = (k: string): string | null => {
  try {
    return store ? store.getItem(k) : memory.get(k) ?? null;
  } catch {
    return memory.get(k) ?? null;
  }
};
/** Throws when the browser's storage is full. */
const write = (k: string, v: string) => {
  if (store) store.setItem(k, v);
  else memory.set(k, v);
};
const drop = (k: string) => {
  try {
    if (store) store.removeItem(k);
  } catch {
    /* ignore */
  }
  memory.delete(k);
};
export const rawStorage = { read, write, drop };

export class LocalStorageBackend implements StorageBackend {
  private get index(): SaveMeta[] {
    try {
      return JSON.parse(read(PREFIX + 'index') || '[]');
    } catch {
      return [];
    }
  }
  private set index(v: SaveMeta[]) {
    try {
      write(PREFIX + 'index', JSON.stringify(v));
    } catch {
      /* the save itself went through; the list on the login screen catches up next time */
    }
  }
  async list() {
    return this.index.sort((a, b) => b.updated - a.updated);
  }
  async load(slot: string) {
    return read(PREFIX + 'save:' + slot);
  }
  async save(slot: string, data: string, meta: SaveMeta) {
    try {
      write(PREFIX + 'save:' + slot, data);
    } catch {
      // quota: drop backups of other slots? surface to caller
      throw new Error('Storage is full. Export your save and delete old slots.');
    }
    const idx = this.index.filter((m) => m.slot !== slot);
    idx.push(meta);
    this.index = idx;
  }
  async remove(slot: string) {
    drop(PREFIX + 'save:' + slot);
    drop(PREFIX + 'pref:os:' + slot);
    drop(PREFIX + 'os:' + slot);
    this.index = this.index.filter((m) => m.slot !== slot);
  }
  getPref(key: string) {
    return read(PREFIX + 'pref:' + key);
  }
  setPref(key: string, value: string) {
    try {
      write(PREFIX + 'pref:' + key, value);
    } catch {
      /* ignore */
    }
  }
}

export const storage: StorageBackend = new LocalStorageBackend();
