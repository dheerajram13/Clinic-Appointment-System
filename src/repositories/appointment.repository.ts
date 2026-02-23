import type Database from 'better-sqlite3';

export interface AppointmentRow {
  id: string;
  patient_id: string;
  clinician_id: string;
  start_time: string;
  end_time: string;
  notes: string | null;
  created_at: string;
}

export interface CreateAppointmentParams {
  id: string;
  patientId: string;
  clinicianId: string;
  startTime: string;
  endTime: string;
  notes?: string;
}

/**
 * Overlap condition: new [start, end) overlaps existing [other.start, other.end) when:
 *   start < other.end  AND  end > other.start
 *
 * Strict inequalities mean touching (end == other.start) is NOT an overlap — per spec.
 */
export function findOverlappingAppointments(
  db: Database.Database,
  clinicianId: string,
  startTime: string,
  endTime: string,
): AppointmentRow[] {
  return db
    .prepare<[string, string, string], AppointmentRow>(
      `SELECT * FROM appointments
       WHERE clinician_id = ?
         AND start_time < ?
         AND end_time   > ?
       LIMIT 1`,
    )
    .all(clinicianId, endTime, startTime);
}

export function insertAppointment(
  db: Database.Database,
  params: CreateAppointmentParams,
): AppointmentRow {
  db.prepare(
    `INSERT INTO appointments (id, patient_id, clinician_id, start_time, end_time, notes)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(
    params.id,
    params.patientId,
    params.clinicianId,
    params.startTime,
    params.endTime,
    params.notes ?? null,
  );

  return db
    .prepare<[string], AppointmentRow>('SELECT * FROM appointments WHERE id = ?')
    .get(params.id)!;
}

export function listAppointmentsByClinician(
  db: Database.Database,
  clinicianId: string,
  from: string,
  to?: string,
): AppointmentRow[] {
  return db
    .prepare<unknown[], AppointmentRow>(
      `SELECT * FROM appointments
       WHERE clinician_id = ?
         AND start_time >= ?
         ${to ? 'AND start_time <= ?' : ''}
       ORDER BY start_time ASC`,
    )
    .all(...([clinicianId, from, ...(to ? [to] : [])]));
}

export function listAllAppointments(
  db: Database.Database,
  from: string,
  to?: string,
  page = 1,
  limit = 20,
): { rows: AppointmentRow[]; total: number } {
  const offset = (page - 1) * limit;
  const toClause = to ? 'AND start_time <= ?' : '';
  const baseParams = [from, ...(to ? [to] : [])];

  const total = (
    db
      .prepare<unknown[], { count: number }>(
        `SELECT COUNT(*) as count FROM appointments WHERE start_time >= ? ${toClause}`,
      )
      .get(...baseParams) as { count: number }
  ).count;

  const rows = db
    .prepare<unknown[], AppointmentRow>(
      `SELECT * FROM appointments
       WHERE start_time >= ? ${toClause}
       ORDER BY start_time ASC
       LIMIT ? OFFSET ?`,
    )
    .all(...baseParams, limit, offset);

  return { rows, total };
}
