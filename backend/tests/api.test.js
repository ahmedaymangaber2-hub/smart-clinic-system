process.env.NODE_ENV = 'test';
const request = require('supertest');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const app = require('../src/app');
const db = require('../src/config/db');
const { JWT_SECRET } = require('../src/middleware/auth');

jest.mock('../src/config/db', () => ({
  query: jest.fn(),
  initDatabase: jest.fn(),
}));

const makeToken = (payload) => jwt.sign(payload, JWT_SECRET, { expiresIn: '1h' });

const adminToken = makeToken({ id: 1, email: 'admin@smartclinic.com', role: 'admin', full_name: 'Admin' });
const doctorToken = makeToken({
  id: 2,
  email: 'dr.sarah@smartclinic.com',
  role: 'doctor',
  profileId: 10,
  full_name: 'Dr. Sarah',
});
const patientToken = makeToken({
  id: 3,
  email: 'ahmed@smartclinic.com',
  role: 'patient',
  profileId: 20,
  full_name: 'Ahmed Ayman',
});

beforeEach(() => {
  jest.clearAllMocks();
});

describe('Smart Clinic Management System - Automated API Test Suite (16 Tests)', () => {
  test('1. GET /api/health returns 200 and service status', async () => {
    const res = await request(app).get('/api/health');
    expect(res.statusCode).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  test('2. GET /unknown-route returns 404 JSON error', async () => {
    const res = await request(app).get('/api/v1/non-existent');
    expect(res.statusCode).toBe(404);
  });

  test('3. POST /api/v1/auth/register validates required fields', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({ email: 'a@b.com' });
    expect(res.statusCode).toBe(400);
  });

  test('4. POST /api/v1/auth/register rejects self-registration as admin', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ full_name: 'Hacker', email: 'h@b.com', password: 'Password123', role: 'admin' });
    expect(res.statusCode).toBe(400);
  });

  test('5. POST /api/v1/auth/register creates patient and returns JWT', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [{ id: 5, full_name: 'Ali', email: 'ali@test.com', role: 'patient' }] })
      .mockResolvedValueOnce({ rows: [{ id: 30 }] });

    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ full_name: 'Ali', email: 'ali@test.com', password: 'Password123', role: 'patient' });

    expect(res.statusCode).toBe(201);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.role).toBe('patient');
  });

  test('6. POST /api/v1/auth/login returns 401 on wrong password', async () => {
    const hash = await bcrypt.hash('Correct@123', 10);
    db.query.mockResolvedValueOnce({
      rows: [{ id: 1, email: 'admin@smartclinic.com', password_hash: hash, role: 'admin' }],
    });

    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@smartclinic.com', password: 'WrongPassword' });

    expect(res.statusCode).toBe(401);
  });

  test('7. POST /api/v1/auth/login succeeds with valid credentials', async () => {
    const hash = await bcrypt.hash('Admin@123', 10);
    db.query.mockResolvedValueOnce({
      rows: [{ id: 1, full_name: 'Admin', email: 'admin@smartclinic.com', password_hash: hash, role: 'admin' }],
    });

    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@smartclinic.com', password: 'Admin@123' });

    expect(res.statusCode).toBe(200);
    expect(res.body.token).toBeDefined();
  });

  test('8. GET /api/v1/auth/me blocks unauthenticated access (401)', async () => {
    const res = await request(app).get('/api/v1/auth/me');
    expect(res.statusCode).toBe(401);
  });

  test('9. GET /api/v1/doctors returns paginated doctors list', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [{ count: '1' }] })
      .mockResolvedValueOnce({ rows: [{ id: 10, full_name: 'Dr. Sarah', specialty: 'Cardiology' }] });

    const res = await request(app).get('/api/v1/doctors?specialty=Cardiology&page=1&limit=5');
    expect(res.statusCode).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.pagination.total).toBe(1);
  });

  test('10. RBAC: Patient is forbidden (403) from accessing /api/v1/admin/analytics', async () => {
    const res = await request(app)
      .get('/api/v1/admin/analytics')
      .set('Authorization', `Bearer ${patientToken}`);
    expect(res.statusCode).toBe(403);
  });

  test('11. RBAC: Admin accesses /api/v1/admin/analytics successfully (200)', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [{ count: '6' }] })
      .mockResolvedValueOnce({ rows: [{ count: '3' }] })
      .mockResolvedValueOnce({ rows: [{ count: '2' }] })
      .mockResolvedValueOnce({ rows: [{ status: 'confirmed', count: 2 }] })
      .mockResolvedValueOnce({ rows: [{ specialty: 'Cardiology', appointments: 2 }] })
      .mockResolvedValueOnce({ rows: [{ total_revenue: '900' }] });

    const res = await request(app)
      .get('/api/v1/admin/analytics')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.kpis.totalRevenue).toBe(900);
  });

  test('12. POST /api/v1/appointments allows Patient to book an appointment', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [{ id: 101, doctor_id: 10, patient_id: 20, status: 'pending' }] })
      .mockResolvedValueOnce({ rows: [{ user_id: 2 }] })
      .mockResolvedValueOnce({ rows: [{ id: 1, title: 'New Appointment Request' }] });

    const res = await request(app)
      .post('/api/v1/appointments')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ doctor_id: 10, appointment_date: '2026-12-10', time_slot: '10:00', reason: 'Checkup' });

    expect(res.statusCode).toBe(201);
    expect(res.body.appointment.id).toBe(101);
  });

  test('13. RBAC: Doctor cannot book an appointment as a patient (403)', async () => {
    const res = await request(app)
      .post('/api/v1/appointments')
      .set('Authorization', `Bearer ${doctorToken}`)
      .send({ doctor_id: 10, appointment_date: '2026-12-10', time_slot: '10:00' });
    expect(res.statusCode).toBe(403);
  });

  test('14. PATCH /api/v1/appointments/:id/status blocks Patient from confirming appointment', async () => {
    const res = await request(app)
      .patch('/api/v1/appointments/101/status')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ status: 'confirmed' });
    expect(res.statusCode).toBe(403);
  });

  test('15. POST /api/v1/records allows Doctor to create diagnosis and prescription', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [{ id: 101, patient_id: 20, doctor_id: 10 }] })
      .mockResolvedValueOnce({ rows: [{ id: 55, diagnosis: 'Healthy', prescription: 'Rest' }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ user_id: 3 }] })
      .mockResolvedValueOnce({ rows: [{ id: 2 }] });

    const res = await request(app)
      .post('/api/v1/records')
      .set('Authorization', `Bearer ${doctorToken}`)
      .send({ appointment_id: 101, diagnosis: 'Healthy', prescription: 'Rest' });

    expect(res.statusCode).toBe(201);
    expect(res.body.record.diagnosis).toBe('Healthy');
  });

  test('16. POST /api/v1/doctors/schedules updates doctor working hours', async () => {
    db.query.mockResolvedValueOnce({
      rows: [{ id: 1, doctor_id: 10, day_of_week: 'Monday', start_time: '09:00', end_time: '15:00' }],
    });

    const res = await request(app)
      .post('/api/v1/doctors/schedules')
      .set('Authorization', `Bearer ${doctorToken}`)
      .send({ day_of_week: 'Monday', start_time: '09:00', end_time: '15:00' });

    expect(res.statusCode).toBe(200);
    expect(res.body.schedule.day_of_week).toBe('Monday');
  });
});
