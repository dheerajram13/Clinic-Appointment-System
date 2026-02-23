import { getDb } from './client';

export function runMigrations(): void {
  const db = getDb();

  db.exec(`
    CREATE TABLE IF NOT EXISTS patients (
      id         TEXT PRIMARY KEY,
      name       TEXT NOT NULL,
      email      TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );

    CREATE TABLE IF NOT EXISTS clinicians (
      id         TEXT PRIMARY KEY,
      name       TEXT NOT NULL,
      email      TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );

    CREATE TABLE IF NOT EXISTS appointments (
      id           TEXT PRIMARY KEY,
      patient_id   TEXT NOT NULL,
      clinician_id TEXT NOT NULL,
      start_time   TEXT NOT NULL,
      end_time     TEXT NOT NULL,
      notes        TEXT,
      created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      FOREIGN KEY (patient_id)   REFERENCES patients(id),
      FOREIGN KEY (clinician_id) REFERENCES clinicians(id)
    );

    CREATE INDEX IF NOT EXISTS idx_appointments_clinician_start
      ON appointments(clinician_id, start_time);

    CREATE INDEX IF NOT EXISTS idx_appointments_start_end
      ON appointments(start_time, end_time);
  `);
}
