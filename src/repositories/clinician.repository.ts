import type Database from 'better-sqlite3';
import { v4 as uuidv4 } from 'uuid';

export interface Clinician {
  id: string;
  name: string;
  email: string;
  created_at: string;
}

export function upsertClinicianByEmail(
  db: Database.Database,
  name: string,
  email: string,
): Clinician {
  const existing = db
    .prepare<[string], Clinician>('SELECT * FROM clinicians WHERE email = ?')
    .get(email);

  if (existing) return existing;

  const id = uuidv4();
  db.prepare('INSERT INTO clinicians (id, name, email) VALUES (?, ?, ?)').run(id, name, email);

  return db.prepare<[string], Clinician>('SELECT * FROM clinicians WHERE id = ?').get(id)!;
}

export function findClinicianById(
  db: Database.Database,
  id: string,
): Clinician | undefined {
  return db
    .prepare<[string], Clinician>('SELECT * FROM clinicians WHERE id = ?')
    .get(id);
}
