const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../config/db');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { processUpcomingReminders } = require('../jobs/reminderJob');

const router = express.Router();

router.get('/analytics', authenticate, authorizeRoles('admin'), async (_req, res, next) => {
  try {
    const [usersCount, docsCount, patsCount, apptsByStatus, apptsBySpecialty, revenueRes] = await Promise.all([
      db.query('SELECT COUNT(*) FROM users'),
      db.query('SELECT COUNT(*) FROM doctors'),
      db.query('SELECT COUNT(*) FROM patients'),
      db.query('SELECT status, COUNT(*)::int AS count FROM appointments GROUP BY status'),
      db.query(`
        SELECT d.specialty, COUNT(a.id)::int AS appointments
        FROM doctors d
        LEFT JOIN appointments a ON a.doctor_id = d.id
        GROUP BY d.specialty
        ORDER BY appointments DESC
      `),
      db.query(`
        SELECT COALESCE(SUM(d.consultation_fee), 0)::numeric AS total_revenue
        FROM appointments a
        JOIN doctors d ON a.doctor_id = d.id
        WHERE a.status IN ('confirmed', 'completed')
      `),
    ]);

    return res.status(200).json({
      kpis: {
        totalUsers: Number(usersCount.rows[0].count),
        totalDoctors: Number(docsCount.rows[0].count),
        totalPatients: Number(patsCount.rows[0].count),
        totalRevenue: Number(revenueRes.rows[0].total_revenue),
      },
      appointmentsByStatus: apptsByStatus.rows,
      appointmentsBySpecialty: apptsBySpecialty.rows,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/doctors', authenticate, authorizeRoles('admin'), async (req, res, next) => {
  try {
    const { full_name, email, password, specialty, consultation_fee = 350, experience_years = 5, bio = '' } = req.body;
    if (!full_name || !email || !password || !specialty) {
      return res.status(400).json({ error: 'full_name, email, password, and specialty are required.' });
    }

    const hash = await bcrypt.hash(password, 10);
    const userRes = await db.query(
      `INSERT INTO users (full_name, email, password_hash, role)
       VALUES ($1, $2, $3, 'doctor') RETURNING id, full_name, email, role`,
      [full_name, email.toLowerCase(), hash]
    );

    const docRes = await db.query(
      `INSERT INTO doctors (user_id, specialty, consultation_fee, experience_years, bio)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [userRes.rows[0].id, specialty, consultation_fee, experience_years, bio]
    );

    return res.status(201).json({ doctor: { ...userRes.rows[0], ...docRes.rows[0] } });
  } catch (err) {
    return next(err);
  }
});

router.post('/run-reminders', authenticate, authorizeRoles('admin'), async (_req, res, next) => {
  try {
    const sentCount = await processUpcomingReminders();
    return res.status(200).json({
      message: `Background reminder job completed. ${sentCount} reminder(s) dispatched.`,
      sentCount,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
