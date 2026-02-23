import type { RequestHandler } from 'express';

export type Role = 'patient' | 'clinician' | 'admin';

const VALID_ROLES = new Set<string>(['patient', 'clinician', 'admin']);

/**
 * Reads the X-Role header on every request and attaches the validated role
 * to res.locals.role. Invalid or missing headers result in null.
 */
export const extractRole: RequestHandler = (req, res, next) => {
  const rawRole = req.headers['x-role'];
  const role = Array.isArray(rawRole) ? rawRole[0] : rawRole;

  res.locals.role = role && VALID_ROLES.has(role) ? (role as Role) : null;

  next();
};
