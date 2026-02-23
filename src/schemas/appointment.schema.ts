import { z } from 'zod';
import { isoDatetime } from './common.schema';

export const createAppointmentSchema = z
  .object({
    patientName:    z.string().min(1).max(255),
    patientEmail:   z.string().email(),
    clinicianName:  z.string().min(1).max(255),
    clinicianEmail: z.string().email(),
    start:          isoDatetime,
    end:            isoDatetime,
    notes:          z.string().max(1000).optional(),
  })
  .superRefine((data, ctx) => {
    const startMs = new Date(data.start).getTime();
    const endMs   = new Date(data.end).getTime();

    if (endMs <= startMs) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['end'],
        message: 'end must be strictly after start',
      });
    }

    if (startMs < Date.now()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['start'],
        message: 'Appointments cannot be booked in the past',
      });
    }
  });

export type CreateAppointmentInput = z.infer<typeof createAppointmentSchema>;
