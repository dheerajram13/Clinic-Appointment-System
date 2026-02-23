# Clinic Appointment System — Implementation Plan

## Context
Build a RESTful API in TypeScript for a clinic appointment booking system. The project is empty (only README.md exists). All code needs to be written from scratch. This plan covers all required endpoints plus all bonus features mentioned in the challenge PDF.

---

## Tech Stack

| Concern | Package |
|---|---|
| Runtime | Node.js 20.x LTS |
| Language | TypeScript 5.x |
| Framework | Express 5.x |
| Database | SQLite via `better-sqlite3` (sync API — critical for concurrency safety) |
| Validation | Zod |
| Swagger | `swagger-jsdoc` + `swagger-ui-express` |
| Testing | Vitest + Supertest |
| Dev server | `tsx --watch` |
| Build | `tsup` |
| HTTP logging | `morgan` |
| Security headers | `helmet` |
| IDs | `uuid` (v4) |

---

## Project File Structure

```
Clinic-Appointment-System/
├── .github/
│   └── workflows/
│       └── ci.yml                   # GitHub Actions: typecheck + test + docker build
├── src/
│   ├── app.ts                       # Express app factory (used by server.ts + tests)
│   ├── server.ts                    # Entry point — calls app.listen()
│   ├── config.ts                    # All env vars in one place (PORT, DB_PATH, NODE_ENV)
│   ├── db/
│   │   ├── client.ts                # DB singleton (getDb / closeDb)
│   │   └── migrations.ts            # CREATE TABLE IF NOT EXISTS — runs on startup
│   ├── middleware/
│   │   ├── auth.ts                  # Reads X-Role header → res.locals.role
│   │   ├── requireRole.ts           # Role gate factory: requireRole('admin')
│   │   └── errorHandler.ts          # Global error handler (Zod → 400, Conflict → 409, else 500)
│   ├── schemas/
│   │   ├── common.schema.ts         # isoDatetime, paginationSchema, dateRangeSchema
│   │   └── appointment.schema.ts    # createAppointmentSchema (with superRefine for start < end)
│   ├── repositories/
│   │   ├── appointment.repository.ts  # SQL queries: overlap check, insert, list by clinician, list all
│   │   ├── clinician.repository.ts    # upsertClinicianByEmail, findClinicianById
│   │   └── patient.repository.ts      # upsertPatientByEmail
│   ├── services/
│   │   └── appointment.service.ts   # Business logic: createAppointment (in transaction), getClinicianAppointments, getAllAppointments
│   ├── controllers/
│   │   ├── appointments.controller.ts  # bookAppointment, listAllAppointments
│   │   └── clinicians.controller.ts    # getClinicianSchedule
│   ├── routes/
│   │   ├── index.ts                 # Mounts /appointments and /clinicians routers
│   │   ├── appointments.ts          # POST /, GET / with requireRole guards
│   │   └── clinicians.ts            # GET /:id/appointments with requireRole guard
│   └── openapi/
│       ├── spec.ts                  # Full OpenAPI 3.0 spec object (paths, schemas, security)
│       └── swagger.ts               # Mounts swagger-ui-express + /api-docs.json raw spec
├── tests/
│   ├── setup.ts                     # Vitest global setup: closeDb between tests
│   ├── appointments.test.ts         # Create, overlap, touching boundary, past date, role, auto-create
│   ├── clinicians.test.ts           # List schedule, date-range filter, 404, role checks
│   └── auth.test.ts                 # Role permission matrix for all endpoints
├── Dockerfile                       # Multi-stage: builder (tsup) → production (alpine)
├── docker-compose.yml               # Mounts named volume for SQLite persistence
├── .dockerignore
├── .gitignore
├── package.json
├── tsconfig.json
├── vitest.config.ts
└── README.md
```

---

## Database Schema

```sql
CREATE TABLE IF NOT EXISTS patients (
  id         TEXT PRIMARY KEY,          -- UUID v4
  name       TEXT NOT NULL,
  email      TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS clinicians (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL,
  email      TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS appointments (
  id           TEXT PRIMARY KEY,
  patient_id   TEXT NOT NULL REFERENCES patients(id),
  clinician_id TEXT NOT NULL REFERENCES clinicians(id),
  start_time   TEXT NOT NULL,           -- ISO 8601 — sorts lexicographically
  end_time     TEXT NOT NULL,
  notes        TEXT,
  created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_appointments_clinician_start ON appointments(clinician_id, start_time);
CREATE INDEX IF NOT EXISTS idx_appointments_start_end ON appointments(start_time, end_time);
```

> ISO 8601 strings sort correctly as TEXT in SQLite, so range queries work without conversion.

---

## API Endpoints & Role Matrix

| Method | Path | Role Required | Status Codes |
|---|---|---|---|
| POST | `/api/v1/appointments` | `patient` | 201, 400, 403, 409 |
| GET | `/api/v1/appointments` | `admin` | 200, 403 |
| GET | `/api/v1/clinicians/:id/appointments` | `clinician` or `admin` | 200, 403, 404 |
| GET | `/health` | public | 200 |
| GET | `/api-docs` | public | Swagger UI |
| GET | `/api-docs.json` | public | Raw OpenAPI JSON |

---

## Key Business Logic

### Overlap Detection SQL
```sql
SELECT * FROM appointments
WHERE clinician_id = ?
  AND start_time < ?    -- new end  (strict inequality: touching OK)
  AND end_time   > ?    -- new start (strict inequality: touching OK)
LIMIT 1
```
Touching at endpoints (`end == other.start`) is **allowed** per spec. The strict inequalities handle this correctly.

### Concurrency Safety
All steps (upsert patient → upsert clinician → overlap check → insert) run inside a single `db.transaction()` which maps to SQLite `BEGIN IMMEDIATE`. This acquires an exclusive write lock **before** any reads, eliminating the TOCTOU race condition. `better-sqlite3`'s synchronous API means no `await` gap where another request can interleave. A code comment in `appointment.service.ts` documents this and notes the horizontal-scaling limitation (multi-process would need Redis or a serialization queue).

### Validation Rules (Zod schema)
- `start` and `end` must be valid ISO 8601 datetimes
- `start` must be strictly before `end` (via `superRefine`) → 400
- `start >= now`: past appointments rejected → 400
- Patient and clinician auto-created by email if not found (upsert)
- All Zod errors → `errorHandler` returns 400 with field-level `issues` array

---

## Bonus Features

### 1. Swagger / OpenAPI
- Full OpenAPI 3.0 spec defined in `src/openapi/spec.ts`
- Swagger UI served at `/api-docs`
- Raw JSON at `/api-docs.json` for Postman / code-gen import
- `X-Role` documented as `apiKey` security scheme

### 2. Role-Based Auth Simulation (`X-Role` header)
- `extractRole` middleware runs on every request, sets `res.locals.role`
- Valid values: `patient | clinician | admin`; anything else → `null`
- `requireRole(...roles)` factory returns a per-route 403 guard
- Role permission matrix enforced at the route level

### 3. Dockerfile + docker-compose
- Multi-stage Dockerfile: `builder` (tsup compile) → `production` (`node:20-alpine`, ~50MB)
- `docker-compose.yml` mounts a named volume at `/data` for SQLite file persistence
- Tests always use `DB_PATH=:memory:`

### 4. GitHub Actions CI
- Triggers: push to `main`, PRs to `main`
- `test` job: TypeScript typecheck + Vitest + coverage artifact upload
- `build` job (after test): `tsup` build + Docker build + smoke test (`/health` endpoint)

### 5. Concurrency Safety
- Documented above. `db.transaction()` = `BEGIN IMMEDIATE` = atomic check-and-insert.

---

## Test Coverage

| File | Cases |
|---|---|
| `appointments.test.ts` | Create → 201, overlap → 409, touching boundary → 201, past → 400, end≤start → 400, wrong role → 403, patient/clinician auto-create |
| `clinicians.test.ts` | List schedule → 200, date-range filter, empty result, 404 for unknown ID, role guards |
| `auth.test.ts` | Full role permission matrix: all endpoints × all roles × no header × invalid header value |

All tests use `DB_PATH=:memory:`. `closeDb()` resets the DB singleton between tests for full isolation.

---

## Implementation Order

| Step | Files |
|---|---|
| 1 | `package.json`, `tsconfig.json`, `vitest.config.ts` |
| 2 | `src/config.ts` |
| 3 | `src/db/client.ts`, `src/db/migrations.ts` |
| 4 | `src/repositories/*.ts` |
| 5 | `src/schemas/*.ts` |
| 6 | `src/services/appointment.service.ts` |
| 7 | `src/middleware/*.ts` |
| 8 | `src/controllers/*.ts` |
| 9 | `src/routes/*.ts` |
| 10 | `src/openapi/spec.ts`, `src/openapi/swagger.ts` |
| 11 | `src/app.ts`, `src/server.ts` |
| 12 | `tests/*.ts` |
| 13 | `Dockerfile`, `docker-compose.yml`, `.dockerignore`, `.gitignore` |
| 14 | `.github/workflows/ci.yml` |
| 15 | `README.md` |

---

## Verification

```bash
# Install & run dev server
npm install
npm run dev
# → http://localhost:3000
# → http://localhost:3000/api-docs  (Swagger UI)

# Run tests
npm test

# Docker
docker compose up --build

# Health check
curl http://localhost:3000/health
```