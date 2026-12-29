import { mkdtempSync, rmSync } from 'node:fs';
import Module from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

/** Set to make the next save fail, as on a phone without free space. */
export const disk = { full: false };
const folder = mkdtempSync(join(tmpdir(), 'engaveedu-'));
process.on('exit', () => rmSync(folder, { recursive: true, force: true }));

/** The part of expo-sqlite that src/data/store.ts uses, on real SQLite files. */
class FakeDatabase {
  private db: DatabaseSync;
  constructor(file: string) {
    this.db = new DatabaseSync(join(folder, file));
  }
  async execAsync(sql: string) {
    this.db.exec(sql);
  }
  async runAsync(sql: string, ...values: SQLInputValue[]) {
    if (disk.full) throw new Error('database or disk is full');
    this.db.prepare(sql).run(...values);
  }
  async getAllAsync(sql: string, ...values: SQLInputValue[]) {
    return this.db.prepare(sql).all(...values);
  }
  async getFirstAsync(sql: string, ...values: SQLInputValue[]) {
    return this.db.prepare(sql).get(...values) ?? null;
  }
  async withTransactionAsync(work: () => Promise<void>) {
    this.db.exec('BEGIN');
    try {
      await work();
      this.db.exec('COMMIT');
    } catch (e) {
      this.db.exec('ROLLBACK');
      throw e;
    }
  }
  async closeAsync() {
    this.db.close();
  }
}

/** Call before loading the store: from then on it saves to files on this computer. */
export function installFakeSqlite() {
  const loader = Module as unknown as { _load: (name: string, ...rest: unknown[]) => unknown };
  const real = loader._load;
  loader._load = (name, ...rest) =>
    name === 'expo-sqlite'
      ? {
          openDatabaseAsync: async (file: string) => new FakeDatabase(file),
          deleteDatabaseAsync: async (file: string) => rmSync(join(folder, file)),
        }
      : real(name, ...rest);
}
