import { DEPARTMENTS } from './constants.js';
import { dmsApi } from './dmsApi.js';

const collections = ['requests', 'documents', 'contracts', 'users', 'access_requests', 'notifications', 'auditLogs', 'comments'];
const keyFor = (collection, id) => collection + ':' + id;
const serialized = value => JSON.stringify(value, (_, item) =>
  item && typeof item === 'object' && !Array.isArray(item)
    ? Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]]))
    : item);
const same = (left, right) => serialized(left) === serialized(right);

class LegalDatabase {
  constructor() {
    this.baseline = new Map();
    this.queue = Promise.resolve();
    this.data = this.emptyData();
  }

  emptyData() {
    return {
      ...Object.fromEntries(collections.map(name => [name, []])),
      departments: [...DEPARTMENTS],
      requestTypes: [
        { id: 'rt-1', name: 'Draft a Document', slaDays: 3 },
        { id: 'rt-2', name: 'Review a Document', slaDays: 3 },
        { id: 'rt-3', name: 'Verify a Document', slaDays: 2 },
        { id: 'rt-4', name: 'Legal Opinion', slaDays: 4 },
        { id: 'rt-5', name: 'Other', slaDays: 5 }
      ],
      expiryAlertDays: [90, 60, 30, 15, 7]
    };
  }

  load(rows) {
    this.data = this.emptyData();
    this.baseline.clear();
    for (const row of rows) {
      this.baseline.set(keyFor(row.collection, row.id), row);
      this.data[row.collection].push(structuredClone(row.data));
    }
  }

  clear() {
    this.load([]);
  }

  enqueue(work) {
    const job = this.queue.then(work);
    this.queue = job.catch(() => {});
    return job;
  }

  saveToStorage() {
    if (this.scheduled) return;
    this.scheduled = true;
    queueMicrotask(() => {
      this.scheduled = false;
      this.enqueue(() => this.flush()).catch(async error => {
        try {
          await this.refresh();
        } catch {
          // Retain the unsaved changes when PostgreSQL is temporarily unreachable.
        }
        window.dispatchEvent(new CustomEvent('dms:save-error', { detail: error.message }));
      });
    });
  }

  async refresh() {
    return this.enqueue(async () => {
      const snapshot = await (await dmsApi('state')).json();
      const changed = snapshot.rows.length !== this.baseline.size || snapshot.rows.some(row => {
        const saved = this.baseline.get(keyFor(row.collection, row.id));
        return row.revision !== saved?.revision || !same(row.data, saved.data);
      });
      this.load(snapshot.rows);
      return { user: snapshot.user, changed };
    });
  }

  async flush() {
    const visible = new Map();
    for (const collection of collections) {
      for (const data of this.data[collection]) {
        if (collection === 'notifications' && !data.userId) continue;
        visible.set(keyFor(collection, data.id), { collection, id: data.id, data });
      }
    }
    const pending = [...visible.entries()].flatMap(([key, row]) => {
      const saved = this.baseline.get(key);
      return saved && same(row.data, saved.data) ? [] : [{ ...row, revision: saved?.revision || 0 }];
    });
    for (const [key, row] of this.baseline) if (!visible.has(key)) pending.push({ ...row, data: null });
    await this.write(structuredClone(pending), true);
  }

  async write(changes, apply = false) {
    if (!changes.length) return [];
    const response = await dmsApi('records', { method: 'POST', json: { changes } });
    const { rows } = await response.json();
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const key = keyFor(row.collection, row.id);
      if (row.data) this.baseline.set(key, row);
      else this.baseline.delete(key);
      if (!apply || !row.data) continue;
      const current = this.data[row.collection].find(record => record.id === row.id);
      if (current && same(current, changes[i].data)) Object.assign(current, structuredClone(row.data));
    }
    return rows;
  }

  async commitFileRecords(records) {
    return this.enqueue(async () => {
      await this.flush();
      return this.write(records.map(({ collectionName: collection, data, update }) => {
        const existing = this.baseline.get(keyFor(collection, data.id));
        return { collection, id: data.id, data: update ? { ...existing?.data, ...data } : data, revision: existing?.revision || 0 };
      }));
    });
  }
}

export const db = new LegalDatabase();
