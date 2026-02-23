/**
 * @author Dheeraj
 */
import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { closeDb } from '../src/db/client';
import { createApp } from '../src/app';

const future = (minutesFromNow: number) =>
  new Date(Date.now() + minutesFromNow * 60_000).toISOString();

function basePayload() {
  return {
    patientName:    'Dheeraj',
    patientEmail:   'dheeraj@example.com',
    clinicianName:  'Dr. Bob Jones',
    clinicianEmail: 'bob@clinic.com',
    start: future(60),
    end:   future(90),
  };
}

describe('POST /api/v1/appointments', () => {
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    closeDb();
    app = createApp();
  });

  it('returns 201 with created appointment on valid input', async () => {
    const res = await request(app)
      .post('/api/v1/appointments')
      .set('X-Role', 'patient')
      .send(basePayload());

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      id:          expect.stringMatching(/^[0-9a-f-]{36}$/),
      patientId:   expect.any(String),
      clinicianId: expect.any(String),
      start:       expect.any(String),
      end:         expect.any(String),
    });
  });

  it('returns 409 when a new appointment overlaps an existing one', async () => {
    const payload = basePayload();

    // First booking succeeds
    await request(app)
      .post('/api/v1/appointments')
      .set('X-Role', 'patient')
      .send(payload);

    // Same clinician, overlapping time → 409
    const res = await request(app)
      .post('/api/v1/appointments')
      .set('X-Role', 'patient')
      .send({ ...payload, patientEmail: 'other@patient.com', patientName: 'Other Patient' });

    expect(res.status).toBe(409);
    expect(res.body.error).toBe('Conflict');
  });

  it('allows touching appointments (end == other.start)', async () => {
    const start1 = future(60);
    const end1   = future(90);

    await request(app)
      .post('/api/v1/appointments')
      .set('X-Role', 'patient')
      .send({ ...basePayload(), start: start1, end: end1 });

    // Second appointment starts exactly when the first ends → allowed
    const res = await request(app)
      .post('/api/v1/appointments')
      .set('X-Role', 'patient')
      .send({ ...basePayload(), patientEmail: 'p2@example.com', start: end1, end: future(120) });

    expect(res.status).toBe(201);
  });

  it('returns 400 when start is in the past', async () => {
    const res = await request(app)
      .post('/api/v1/appointments')
      .set('X-Role', 'patient')
      .send({ ...basePayload(), start: '2020-01-01T09:00:00Z', end: '2020-01-01T09:30:00Z' });

    expect(res.status).toBe(400);
  });

  it('returns 400 when end is before start', async () => {
    const res = await request(app)
      .post('/api/v1/appointments')
      .set('X-Role', 'patient')
      .send({ ...basePayload(), start: future(90), end: future(60) });

    expect(res.status).toBe(400);
  });

  it('returns 400 when start equals end (zero-length)', async () => {
    const t = future(60);
    const res = await request(app)
      .post('/api/v1/appointments')
      .set('X-Role', 'patient')
      .send({ ...basePayload(), start: t, end: t });

    expect(res.status).toBe(400);
  });

  it('returns 400 for missing required fields', async () => {
    const res = await request(app)
      .post('/api/v1/appointments')
      .set('X-Role', 'patient')
      .send({ patientName: 'Dheeraj' });

    expect(res.status).toBe(400);
    expect(res.body.issues).toBeDefined();
  });

  it('returns 403 when X-Role is not patient', async () => {
    const res = await request(app)
      .post('/api/v1/appointments')
      .set('X-Role', 'admin')
      .send(basePayload());

    expect(res.status).toBe(403);
  });

  it('returns 403 when X-Role header is absent', async () => {
    const res = await request(app)
      .post('/api/v1/appointments')
      .send(basePayload());

    expect(res.status).toBe(403);
  });

  it('auto-creates patient and clinician and reuses them on subsequent bookings', async () => {
    const payload = basePayload();

    const res1 = await request(app)
      .post('/api/v1/appointments')
      .set('X-Role', 'patient')
      .send(payload);

    const res2 = await request(app)
      .post('/api/v1/appointments')
      .set('X-Role', 'patient')
      .send({ ...payload, start: future(120), end: future(150) });

    expect(res1.status).toBe(201);
    expect(res2.status).toBe(201);
    // Same clinician email → same clinicianId
    expect(res1.body.clinicianId).toBe(res2.body.clinicianId);
    // Same patient email → same patientId
    expect(res1.body.patientId).toBe(res2.body.patientId);
  });
});

describe('GET /api/v1/appointments', () => {
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    closeDb();
    app = createApp();
  });

  it('returns 200 with paginated list for admin', async () => {
    // Seed one appointment
    await request(app)
      .post('/api/v1/appointments')
      .set('X-Role', 'patient')
      .send(basePayload());

    const res = await request(app)
      .get('/api/v1/appointments')
      .set('X-Role', 'admin');

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.pagination).toMatchObject({ page: 1, limit: 20 });
  });

  it('returns 403 for non-admin roles', async () => {
    for (const role of ['patient', 'clinician']) {
      const res = await request(app)
        .get('/api/v1/appointments')
        .set('X-Role', role);
      expect(res.status).toBe(403);
    }
  });

  it('filters by date range using from/to query params', async () => {
    await request(app)
      .post('/api/v1/appointments')
      .set('X-Role', 'patient')
      .send(basePayload()); // 60-90 min from now

    const from = future(50);
    const to   = future(100);

    const res = await request(app)
      .get('/api/v1/appointments')
      .set('X-Role', 'admin')
      .query({ from, to });

    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(1);
  });
});
