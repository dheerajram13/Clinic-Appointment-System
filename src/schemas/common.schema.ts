import { z } from 'zod';

export const isoDatetime = z.string().datetime({ offset: true, message: 'Must be a valid ISO 8601 datetime' });

export const dateRangeSchema = z.object({
  from: isoDatetime.optional(),
  to:   isoDatetime.optional(),
});

export const paginationSchema = z.object({
  page:  z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});
