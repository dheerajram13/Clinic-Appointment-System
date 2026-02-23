# Clinic Appointment System

A RESTful API in TypeScript for booking and managing clinic appointments.

## Stack

- **Runtime**: Node.js 20
- **Framework**: Express 4
- **Database**: SQLite (`better-sqlite3`)
- **Validation**: Zod
- **Docs**: Swagger UI (`swagger-jsdoc` + `swagger-ui-express`)
- **Tests**: Vitest + Supertest

---

## Run locally

```bash
npm install
npm run dev
```

Server starts at `http://localhost:3000`.
Swagger UI: `http://localhost:3000/api-docs`

---

## Run with Docker

```bash
docker compose up --build
```

SQLite data is persisted via a bind mount at `./data` (mapped to `/data` in the container).

---

## Run tests

```bash
npm test
```

All tests use an in-memory SQLite database (`DB_PATH=:memory:`) — no setup needed.

For coverage:

```bash
npm run test:coverage
```

---

## API Overview

All endpoints are under `/api/v1`. Role-based access is simulated via the `X-Role` header.

| Method | Path | Role | Description |
|--------|------|------|-------------|
| `POST` | `/appointments` | `patient` | Book an appointment |
| `GET`  | `/appointments` | `admin` | List all upcoming appointments |
| `GET`  | `/clinicians/:id/appointments` | `clinician`, `admin` | Clinician's schedule |
| `GET`  | `/health` | public | Health check |
| `GET`  | `/api-docs` | public | Swagger UI |

---

## Example curl commands

### Book an appointment (patient)

```bash
curl -X POST http://localhost:3000/api/v1/appointments \
  -H "Content-Type: application/json" \
  -H "X-Role: patient" \
  -d '{
    "patientName":    "Alice Smith",
    "patientEmail":   "alice@example.com",
    "clinicianName":  "Dr. Bob Jones",
    "clinicianEmail": "bob@clinic.com",
    "start": "2026-03-01T09:00:00Z",
    "end":   "2026-03-01T09:30:00Z",
    "notes": "Annual checkup"
  }'
```

### List all upcoming appointments (admin)

```bash
curl http://localhost:3000/api/v1/appointments \
  -H "X-Role: admin"
```

### Filter by date range

```bash
curl "http://localhost:3000/api/v1/appointments?from=2026-03-01T00:00:00Z&to=2026-03-31T23:59:59Z" \
  -H "X-Role: admin"
```

### View clinician schedule

```bash
curl http://localhost:3000/api/v1/clinicians/<clinician-id>/appointments \
  -H "X-Role: clinician"
```

### Filter clinician schedule by range

```bash
curl "http://localhost:3000/api/v1/clinicians/<clinician-id>/appointments?from=2026-03-01T00:00:00Z&to=2026-03-07T23:59:59Z" \
  -H "X-Role: clinician"
```

---

## Design Decisions & Trade-offs

### SQLite with `better-sqlite3`
Synchronous API eliminates async complexity. SQLite with WAL journal mode supports concurrent reads and a single writer, which is sufficient for the scope of this challenge.

### Concurrency safety
The overlap check and appointment insert run inside a single `db.transaction()`, which maps to SQLite `BEGIN IMMEDIATE`. This acquires an exclusive write lock before any reads, preventing the TOCTOU race condition where two concurrent requests could both pass the overlap check. Because `better-sqlite3` is synchronous, there are no `await` points where another request can interleave within the same process.

**Limitation**: This approach is safe for a single Node.js process. Horizontal scaling (multiple processes or containers sharing the same SQLite file) would require a distributed lock (e.g. Redis `SETNX` per `clinician_id`) or switching to a database with row-level locking (e.g. PostgreSQL with `SELECT ... FOR UPDATE`).

### Patient/clinician auto-creation
Booking only requires name + email. If a patient or clinician with that email already exists, it is reused. This keeps the API ergonomic without requiring a separate registration step.

### Overlap rule
Per the spec, touching at endpoints is **allowed**: `end == other.start` is valid. This is enforced via strict SQL inequalities (`start_time < ? AND end_time > ?`).

### Role simulation
Roles are read from the `X-Role` header (values: `patient | clinician | admin`). Any missing or unrecognised value results in a `403 Forbidden`. In a production system this would be replaced with JWT claims.

### ISO 8601 dates as TEXT in SQLite
SQLite has no native datetime type. Storing ISO 8601 strings works correctly because they sort lexicographically in the same order as their chronological order, making `<`, `>`, `BETWEEN` comparisons valid in SQL without any conversion.

### No soft-delete
The challenge does not require a delete endpoint. Adding `is_deleted` would be unnecessary complexity.
