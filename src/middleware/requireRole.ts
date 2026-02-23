import type { RequestHandler } from 'express';
import type { Role } from './auth';

/**
 * Factory that returns a middleware enforcing one of the allowed roles.
 * Returns 403 if the request's role (set by extractRole) is not in the list.
 *
 * Usage: router.get('/appointments', requireRole('admin'), controller)
 */
export function requireRole(...roles: Role[]): RequestHandler {
  return (req, res, next) => {
    const userRole: Role | null = res.locals.role;

    if (!userRole || !roles.includes(userRole)) {
      res.status(403).json({
        error:   'Forbidden',
        message: `This endpoint requires one of these roles: ${roles.join(', ')}`,
      });
      return;
    }

    next();
  };
}
