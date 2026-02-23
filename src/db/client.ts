import Database from 'better-sqlite3';
import { config } from '../config';

let _db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (!_db) {
    _db = new Database(config.dbPath);
    // WAL mode: multiple concurrent readers, one writer at a time, no reader/writer blocking
    _db.pragma('journal_mode = WAL');
    // Enforce foreign key constraints (disabled by default in SQLite)
    _db.pragma('foreign_keys = ON');
    // Reduce fsync overhead while maintaining crash safety
    _db.pragma('synchronous = NORMAL');
  }
  return _db;
}

// Used in tests to reset the singleton between test runs
export function closeDb(): void {
  if (_db) {
    _db.close();
    _db = null;
  }
}
