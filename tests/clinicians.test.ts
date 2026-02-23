/**
 * @author Dheeraj
 */
import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { closeDb } from '../src/db/client';
import { createApp } from '../src/app';

const future = (minutesFromNow: number) =>
  new Date(Date.now() + minutesFromNow * 60_000).toISOString();

describe('GET /api/v1/clinicians/:id/appointments', () => {
  let app: ReturnType<typeof createApp>;
  let clinicianId: string;

  beforeEach(async () => {
    closeDb();
    app = createApp();

    // Seed one appointment to get a real clinicianId
    const res = await request(app)
      .post('/api/v1/appointments')
      .set('X-Role', 'patient')
      .send({
        patientName:    'Dheeraj',
        patientEmail:   'dheeraj@example.com',
        clinicianName:  'Dr. Bob',
        clinicianEmail: 'bob@clinic.com',
        start: future(60),
        end:   future(90),
      });

    clinicianId = res.body.clinicianId;
  });

  it('returns 200 with appointments for clinician role', async () => {
    const res = await request(app)
      .get(`/api/v1/clinicians/${clinicianId}/appointments`)
      .set('X-Role', 'clinician');

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(1);
    expect(res.body[0].clinicianId).toBe(clinicianId);
  });

  it('returns 200 with appointments for admin role', async () => {
    const res = await request(app)
      .get(`/api/v1/clinicians/${clinicianId}/appointments`)
      .set('X-Role', 'admin');

    expect(res.status).toBe(200);
    expect(res.body.length).toBe(1);
  });

  it('returns 403 for patient role', async () => {
    const res = await request(app)
      .get(`/api/v1/clinicians/${clinicianId}/appointments`)
      .set('X-Role', 'patient');

    expect(res.status).toBe(403);
  });

  it('returns 403 with no X-Role header', async () => {
    const res = await request(app)
      .get(`/api/v1/clinicians/${clinicianId}/appointments`);

    expect(res.status).toBe(403);
  });

  it('returns 404 for a non-existent clinician id', async () => {
    const res = await request(app)
      .get('/api/v1/clinicians/00000000-0000-4000-8000-000000000000/appointments')
      .set('X-Role', 'admin');

    expect(res.status).toBe(404);
    expect(res.body.error).toBe('Not Found');
  });

  it('returns 400 for an invalid (non-UUID) clinician id', async () => {
    const res = await request(app)
      .get('/api/v1/clinicians/not-a-uuid/appointments')
      .set('X-Role', 'admin');

    expect(res.status).toBe(400);
  });

  it('filters by from query param — excludes appointments before the range', async () => {
    const fromWayAhead = future(200); // well after the seeded appointment

    const res = await request(app)
      .get(`/api/v1/clinicians/${clinicianId}/appointments`)
      .set('X-Role', 'clinician')
      .query({ from: fromWayAhead });

    expect(res.status).toBe(200);
    expect(res.body.length).toBe(0);
  });

  it('filters by to query param — excludes appointments after the range', async () => {
    const toBeforeAppointment = future(30); // before the 60-min seeded appointment

    const res = await request(app)
      .get(`/api/v1/clinicians/${clinicianId}/appointments`)
      .set('X-Role', 'clinician')
      .query({ from: future(0), to: toBeforeAppointment });

    expect(res.status).toBe(200);
    expect(res.body.length).toBe(0);
  });

  it('returns the appointment when it falls within from/to range', async () => {
    const res = await request(app)
      .get(`/api/v1/clinicians/${clinicianId}/appointments`)
      .set('X-Role', 'clinician')
      .query({ from: future(50), to: future(100) });

    expect(res.status).toBe(200);
    expect(res.body.length).toBe(1);
  });
});
