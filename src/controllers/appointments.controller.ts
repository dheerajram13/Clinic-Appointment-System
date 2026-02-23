import type { Request, Response, NextFunction } from 'express';
import { createAppointmentSchema } from '../schemas/appointment.schema';
import { dateRangeSchema, paginationSchema } from '../schemas/common.schema';
import { createAppointment, getAllAppointments } from '../services/appointment.service';

// POST /api/v1/appointments  (role: patient)
export async function bookAppointment(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const input = createAppointmentSchema.parse(req.body);
    const appointment = createAppointment(input);
    res.status(201).json(appointment);
  } catch (err) {
    next(err);
  }
}

// GET /api/v1/appointments  (role: admin)
export async function listAllAppointmentsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { from, to }     = dateRangeSchema.parse(req.query);
    const { page, limit }  = paginationSchema.parse(req.query);
    const result = getAllAppointments(from, to, page, limit);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}
