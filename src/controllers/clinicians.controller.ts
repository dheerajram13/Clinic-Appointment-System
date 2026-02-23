import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { dateRangeSchema } from '../schemas/common.schema';
import { getClinicianAppointments } from '../services/appointment.service';
import { findClinicianById } from '../repositories/clinician.repository';
import { getDb } from '../db/client';

// GET /api/v1/clinicians/:id/appointments  (role: clinician | admin)
export async function getClinicianSchedule(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = z.object({ id: z.string().uuid() }).parse(req.params);

    const clinician = findClinicianById(getDb(), id);
    if (!clinician) {
      res.status(404).json({
        error:   'Not Found',
        message: `Clinician with id ${id} not found`,
      });
      return;
    }

    const { from, to } = dateRangeSchema.parse(req.query);
    const appointments = getClinicianAppointments(id, from, to);
    res.status(200).json(appointments);
  } catch (err) {
    next(err);
  }
}
