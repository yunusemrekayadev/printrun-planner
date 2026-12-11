import { choiceIsValid, validateJob, type Choice, type Job } from '../domain/layout.ts';

export type Draft = { id: string; job: Job; choice: Choice; updatedAt: number };
const storeName = 'drafts';

export function parseDraft(value: unknown): Draft | null {
  if (typeof value !== 'object' || value === null) return null;
  const draft = value as Partial<Draft>;
  const normalized = validateJob(draft.job);
  if (!normalized.ok || typeof draft.id !== 'string' || !/^[a-z0-9-]{1,64}$/.test(draft.id) ||
      typeof draft.updatedAt !== 'number' || !Number.isFinite(new Date(draft.updatedAt).getTime()) ||
      !choiceIsValid(draft.choice)) return null;
  return { id: draft.id, job: normalized.job, choice: draft.choice, updatedAt: draft.updatedAt };
}

export function draftStore(factory: IDBFactory = globalThis.indexedDB, name = 'printrun-planner.v1') {
  function open(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      if (!factory) { reject(new Error('IndexedDB is unavailable')); return; }
      let blocked = false;
      const request = factory.open(name, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(storeName, { keyPath: 'id' });
      request.onblocked = () => { blocked = true; reject(new Error('The draft database is blocked')); };
      request.onerror = () => reject(request.error ?? new Error('Could not open draft database'));
      request.onsuccess = () => {
        const db = request.result;
        if (blocked) db.close();
        else {
          db.onversionchange = () => db.close();
          resolve(db);
        }
      };
    });
  }

  async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const db = await open();
    try {
      return await new Promise((resolve, reject) => {
        const transaction = db.transaction(storeName, mode);
        const request = action(transaction.objectStore(storeName));
        transaction.oncomplete = () => resolve(request.result);
        transaction.onabort = () => reject(transaction.error ?? request.error ?? new Error('Draft transaction aborted'));
      });
    } finally {
      db.close();
    }
  }

  return {
    async list(): Promise<Draft[]> {
      const entries = await run<unknown[]>('readonly', (store) => store.getAll());
      return entries.map(parseDraft).filter((value): value is Draft => value !== null)
        .sort((a, b) => b.updatedAt - a.updatedAt || a.id.localeCompare(b.id));
    },
    async save(draft: Draft): Promise<void> {
      await run('readwrite', (store) => store.put(draft));
    },
    async remove(id: string): Promise<void> {
      await run('readwrite', (store) => store.delete(id));
    },
  };
}
