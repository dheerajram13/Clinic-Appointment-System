import type Database from 'better-sqlite3';
import { v4 as uuidv4 } from 'uuid';

export interface Patient {
  id: string;
  name: string;
  email: string;
  created_at: string;
}

export function upsertPatientByEmail(
  db: Database.Database,
  name: string,
  email: string,
): Patient {
  const existing = db
    .prepare<[string], Patient>('SELECT * FROM patients WHERE email = ?')
    .get(email);

  if (existing) return existing;

  const id = uuidv4();
  db.prepare('INSERT INTO patients (id, name, email) VALUES (?, ?, ?)').run(id, name, email);

  return db.prepare<[string], Patient>('SELECT * FROM patients WHERE id = ?').get(id)!;
}
