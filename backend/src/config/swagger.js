const swaggerDocument = {
  openapi: '3.0.0',
  info: {
    title: 'Smart Clinic Management System API',
    version: '1.0.0',
    description:
      'RESTful API for managing doctors, patients, schedules, appointments, medical records, lab uploads, and real-time notifications.',
  },
  servers: [{ url: '/api/v1', description: 'API v1' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  security: [{ bearerAuth: [] }],
  paths: {
    '/auth/register': {
      post: {
        summary: 'Register a new Patient or Doctor account',
        tags: ['Auth'],
        responses: { 201: { description: 'User registered' }, 400: { description: 'Validation error' } },
      },
    },
    '/auth/login': {
      post: {
        summary: 'Authenticate user and return JWT',
        tags: ['Auth'],
        responses: { 200: { description: 'Authenticated' }, 401: { description: 'Invalid credentials' } },
      },
    },
    '/doctors': {
      get: {
        summary: 'List doctors with specialty filtering & pagination',
        tags: ['Doctors'],
        responses: { 200: { description: 'Paginated list of doctors' } },
      },
    },
    '/appointments': {
      get: {
        summary: 'List appointments (filtered by role, status, and pagination)',
        tags: ['Appointments'],
        responses: { 200: { description: 'Paginated appointments' } },
      },
      post: {
        summary: 'Book a new appointment (Patient)',
        tags: ['Appointments'],
        responses: { 201: { description: 'Appointment booked & real-time notification emitted' } },
      },
    },
    '/appointments/{id}/status': {
      patch: {
        summary: 'Update appointment status (confirm, complete, cancel)',
        tags: ['Appointments'],
        responses: { 200: { description: 'Status updated' } },
      },
    },
    '/records': {
      post: {
        summary: 'Create medical record & prescription for an appointment (Doctor)',
        tags: ['Medical Records'],
        responses: { 201: { description: 'Medical record saved' } },
      },
    },
    '/records/upload-lab': {
      post: {
        summary: 'Upload lab test or scan attachment to cloud storage',
        tags: ['Medical Records'],
        responses: { 201: { description: 'File uploaded' } },
      },
    },
    '/admin/analytics': {
      get: {
        summary: 'Get aggregated clinic KPIs & chart data (Admin only)',
        tags: ['Admin'],
        responses: { 200: { description: 'Dashboard metrics' }, 403: { description: 'Forbidden' } },
      },
    },
  },
};

module.exports = swaggerDocument;
