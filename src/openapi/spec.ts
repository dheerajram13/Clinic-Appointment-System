import type { Options } from 'swagger-jsdoc';

export const swaggerOptions: Options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Clinic Appointment System API',
      version: '1.0.0',
      description:
        'RESTful API for booking and managing clinic appointments. ' +
        'Role-based access is simulated via the X-Role header (patient | clinician | admin).',
    },
    servers: [{ url: '/api/v1', description: 'v1' }],
    components: {
      securitySchemes: {
        RoleHeader: {
          type: 'apiKey',
          in: 'header',
          name: 'X-Role',
          description: 'Simulated role. Values: patient | clinician | admin',
        },
      },
      schemas: {
        CreateAppointmentRequest: {
          type: 'object',
          required: ['patientName', 'patientEmail', 'clinicianName', 'clinicianEmail', 'start', 'end'],
          properties: {
            patientName:    { type: 'string', example: 'Alice Smith' },
            patientEmail:   { type: 'string', format: 'email', example: 'alice@example.com' },
            clinicianName:  { type: 'string', example: 'Dr. Bob Jones' },
            clinicianEmail: { type: 'string', format: 'email', example: 'bob@clinic.com' },
            start:          { type: 'string', format: 'date-time', example: '2026-03-01T09:00:00Z' },
            end:            { type: 'string', format: 'date-time', example: '2026-03-01T09:30:00Z' },
            notes:          { type: 'string', example: 'Annual checkup', nullable: true },
          },
        },
        AppointmentResponse: {
          type: 'object',
          properties: {
            id:          { type: 'string', format: 'uuid' },
            patientId:   { type: 'string', format: 'uuid' },
            clinicianId: { type: 'string', format: 'uuid' },
            start:       { type: 'string', format: 'date-time' },
            end:         { type: 'string', format: 'date-time' },
            notes:       { type: 'string', nullable: true },
            createdAt:   { type: 'string', format: 'date-time' },
          },
        },
        PaginatedAppointments: {
          type: 'object',
          properties: {
            data: {
              type: 'array',
              items: { $ref: '#/components/schemas/AppointmentResponse' },
            },
            pagination: {
              type: 'object',
              properties: {
                page:  { type: 'integer' },
                limit: { type: 'integer' },
                total: { type: 'integer' },
                pages: { type: 'integer' },
              },
            },
          },
        },
        ValidationError: {
          type: 'object',
          properties: {
            error:  { type: 'string', example: 'Validation Error' },
            issues: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  path:    { type: 'string' },
                  message: { type: 'string' },
                },
              },
            },
          },
        },
        ConflictError: {
          type: 'object',
          properties: {
            error:   { type: 'string', example: 'Conflict' },
            message: { type: 'string', example: 'Clinician already has an appointment from ... to ...' },
          },
        },
        ForbiddenError: {
          type: 'object',
          properties: {
            error:   { type: 'string', example: 'Forbidden' },
            message: { type: 'string', example: 'This endpoint requires one of these roles: admin' },
          },
        },
        NotFoundError: {
          type: 'object',
          properties: {
            error:   { type: 'string', example: 'Not Found' },
            message: { type: 'string', example: 'Clinician with id ... not found' },
          },
        },
      },
    },
    paths: {
      '/appointments': {
        post: {
          summary: 'Book an appointment',
          description: 'Creates a new appointment. Patient and clinician are auto-created by email if they do not exist.',
          tags: ['Appointments'],
          security: [{ RoleHeader: [] }],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/CreateAppointmentRequest' },
              },
            },
          },
          responses: {
            201: {
              description: 'Appointment created successfully',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/AppointmentResponse' },
                },
              },
            },
            400: {
              description: 'Invalid input',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ValidationError' },
                },
              },
            },
            403: {
              description: 'Forbidden — requires patient role',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ForbiddenError' },
                },
              },
            },
            409: {
              description: 'Overlapping appointment for the same clinician',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ConflictError' },
                },
              },
            },
          },
        },
        get: {
          summary: 'List all upcoming appointments',
          description: 'Admin only. Returns all upcoming appointments with optional date-range filtering and pagination.',
          tags: ['Appointments'],
          security: [{ RoleHeader: [] }],
          parameters: [
            { name: 'from',  in: 'query', description: 'ISO 8601 start of range', schema: { type: 'string', format: 'date-time' } },
            { name: 'to',    in: 'query', description: 'ISO 8601 end of range',   schema: { type: 'string', format: 'date-time' } },
            { name: 'page',  in: 'query', description: 'Page number (default 1)', schema: { type: 'integer', default: 1 } },
            { name: 'limit', in: 'query', description: 'Items per page (max 100, default 20)', schema: { type: 'integer', default: 20, maximum: 100 } },
          ],
          responses: {
            200: {
              description: 'Paginated list of appointments',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/PaginatedAppointments' },
                },
              },
            },
            403: {
              description: 'Forbidden — requires admin role',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ForbiddenError' },
                },
              },
            },
          },
        },
      },
      '/clinicians/{id}/appointments': {
        get: {
          summary: "Get a clinician's upcoming schedule",
          description: 'Returns upcoming appointments for a specific clinician. Accessible by clinician or admin.',
          tags: ['Clinicians'],
          security: [{ RoleHeader: [] }],
          parameters: [
            { name: 'id',   in: 'path',  required: true, description: 'Clinician UUID', schema: { type: 'string', format: 'uuid' } },
            { name: 'from', in: 'query', description: 'ISO 8601 start of range', schema: { type: 'string', format: 'date-time' } },
            { name: 'to',   in: 'query', description: 'ISO 8601 end of range',   schema: { type: 'string', format: 'date-time' } },
          ],
          responses: {
            200: {
              description: 'List of appointments',
              content: {
                'application/json': {
                  schema: {
                    type: 'array',
                    items: { $ref: '#/components/schemas/AppointmentResponse' },
                  },
                },
              },
            },
            403: {
              description: 'Forbidden — requires clinician or admin role',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ForbiddenError' },
                },
              },
            },
            404: {
              description: 'Clinician not found',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/NotFoundError' },
                },
              },
            },
          },
        },
      },
    },
  },
  apis: [],
};
