import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../db/client';
import type { CreateAppointmentInput } from '../schemas/appointment.schema';
import {
  findOverlappingAppointments,
  insertAppointment,
  listAppointmentsByClinician,
  listAllAppointments,
  type AppointmentRow,
} from '../repositories/appointment.repository';
import { upsertPatientByEmail } from '../repositories/patient.repository';
import { upsertClinicianByEmail, findClinicianById } from '../repositories/clinician.repository';

export class ConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConflictError';
  }
}

export function mapRowToResponse(row: AppointmentRow) {
  return {
    id:          row.id,
    patientId:   row.patient_id,
    clinicianId: row.clinician_id,
    start:       row.start_time,
    end:         row.end_time,
    notes:       row.notes,
    createdAt:   row.created_at,
  };
}

export function createAppointment(input: CreateAppointmentInput) {
  const db = getDb();

  const createTx = db.transaction(() => {
    const patient   = upsertPatientByEmail(db, input.patientName, input.patientEmail);
    const clinician = upsertClinicianByEmail(db, input.clinicianName, input.clinicianEmail);

    const conflicts = findOverlappingAppointments(db, clinician.id, input.start, input.end);

    if (conflicts.length > 0) {
      const conflict = conflicts[0];
      throw new ConflictError(
        `Clinician already has an appointment from ${conflict.start_time} to ${conflict.end_time}`,
      );
    }

    return insertAppointment(db, {
      id:          uuidv4(),
      patientId:   patient.id,
      clinicianId: clinician.id,
      startTime:   input.start,
      endTime:     input.end,
      notes:       input.notes,
    });
  });

  return mapRowToResponse(createTx());
}

export function getClinicianById(id: string) {
  return findClinicianById(getDb(), id);
}

export function getClinicianAppointments(
  clinicianId: string,
  from?: string,
  to?: string,
) {
  const db = getDb();
  const effectiveFrom = from ?? new Date().toISOString();
  return listAppointmentsByClinician(db, clinicianId, effectiveFrom, to).map(mapRowToResponse);
}

export function getAllAppointments(
  from?: string,
  to?: string,
  page = 1,
  limit = 20,
) {
  const db = getDb();
  const effectiveFrom = from ?? new Date().toISOString();
  const { rows, total } = listAllAppointments(db, effectiveFrom, to, page, limit);
  return {
    data: rows.map(mapRowToResponse),
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
    },
  };
}
