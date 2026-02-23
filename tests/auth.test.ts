/**
 * @author Dheeraj
 */
import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { closeDb } from '../src/db/client';
import { createApp } from '../src/app';

describe('Role-based access control', () => {
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    closeDb();
    app = createApp();
  });

  // ── GET /appointments ────────────────────────────────────────────────────────
  describe('GET /api/v1/appointments', () => {
    it('returns 200 for admin', async () => {
      const res = await request(app).get('/api/v1/appointments').set('X-Role', 'admin');
      expect(res.status).toBe(200);
    });

    it('returns 403 for patient', async () => {
      const res = await request(app).get('/api/v1/appointments').set('X-Role', 'patient');
      expect(res.status).toBe(403);
    });

    it('returns 403 for clinician', async () => {
      const res = await request(app).get('/api/v1/appointments').set('X-Role', 'clinician');
      expect(res.status).toBe(403);
    });

    it('returns 403 with no X-Role header', async () => {
      const res = await request(app).get('/api/v1/appointments');
      expect(res.status).toBe(403);
    });

    it('returns 403 with an unrecognised role value', async () => {
      const res = await request(app).get('/api/v1/appointments').set('X-Role', 'superuser');
      expect(res.status).toBe(403);
    });
  });

  // ── POST /appointments ───────────────────────────────────────────────────────
  describe('POST /api/v1/appointments', () => {
    const future = (m: number) => new Date(Date.now() + m * 60_000).toISOString();
    const payload = () => ({
      patientName:    'Dheeraj',
      patientEmail:   'dheeraj@example.com',
      clinicianName:  'Dr. Bob',
      clinicianEmail: 'bob@clinic.com',
      start: future(60),
      end:   future(90),
    });

    it('returns 201 for patient', async () => {
      const res = await request(app)
        .post('/api/v1/appointments')
        .set('X-Role', 'patient')
        .send(payload());
      expect(res.status).toBe(201);
    });

    it('returns 403 for admin', async () => {
      const res = await request(app)
        .post('/api/v1/appointments')
        .set('X-Role', 'admin')
        .send(payload());
      expect(res.status).toBe(403);
    });

    it('returns 403 for clinician', async () => {
      const res = await request(app)
        .post('/api/v1/appointments')
        .set('X-Role', 'clinician')
        .send(payload());
      expect(res.status).toBe(403);
    });

    it('returns 403 with no X-Role header', async () => {
      const res = await request(app)
        .post('/api/v1/appointments')
        .send(payload());
      expect(res.status).toBe(403);
    });
  });

  // ── GET /clinicians/:id/appointments ─────────────────────────────────────────
  describe('GET /api/v1/clinicians/:id/appointments', () => {
    const fakeId = '00000000-0000-4000-8000-000000000000';

    it('returns 404 (not 403) for clinician role — role is valid', async () => {
      const res = await request(app)
        .get(`/api/v1/clinicians/${fakeId}/appointments`)
        .set('X-Role', 'clinician');
      expect(res.status).toBe(404);
    });

    it('returns 404 (not 403) for admin role — role is valid', async () => {
      const res = await request(app)
        .get(`/api/v1/clinicians/${fakeId}/appointments`)
        .set('X-Role', 'admin');
      expect(res.status).toBe(404);
    });

    it('returns 403 for patient', async () => {
      const res = await request(app)
        .get(`/api/v1/clinicians/${fakeId}/appointments`)
        .set('X-Role', 'patient');
      expect(res.status).toBe(403);
    });

    it('returns 403 with no X-Role header', async () => {
      const res = await request(app)
        .get(`/api/v1/clinicians/${fakeId}/appointments`);
      expect(res.status).toBe(403);
    });
  });
});
