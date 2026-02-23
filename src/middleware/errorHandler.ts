import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { ConflictError } from '../services/appointment.service';

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  // Zod validation failures → 400
  if (err instanceof ZodError) {
    res.status(400).json({
      error:  'Validation Error',
      issues: err.issues.map((issue) => ({
        path:    issue.path.join('.'),
        message: issue.message,
      })),
    });
    return;
  }

  // Clinician schedule conflict → 409
  if (err instanceof ConflictError) {
    res.status(409).json({
      error:   'Conflict',
      message: err.message,
    });
    return;
  }

  // Unhandled errors → 500
  console.error('[Unhandled Error]', err);
  res.status(500).json({
    error:   'Internal Server Error',
    message: 'An unexpected error occurred',
  });
};
