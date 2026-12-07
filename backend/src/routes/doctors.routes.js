const express = require('express');
const db = require('../config/db');
const { authenticate, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const { specialty, search, page = 1, limit = 10 } = req.query;
    const offset = (Math.max(1, Number(page)) - 1) * Number(limit);

    const conditions = [];
    const params = [];

    if (specialty && specialty !== 'All') {
      params.push(specialty);
      conditions.push(`d.specialty ILIKE $${params.length}`);
    }
    if (search) {
      params.push(`%${search}%`);
      conditions.push(`(u.full_name ILIKE $${params.length} OR d.specialty ILIKE $${params.length})`);
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const countRes = await db.query(
      `SELECT COUNT(*) FROM doctors d JOIN users u ON d.user_id = u.id ${whereClause}`,
      params
    );
    const total = Number(countRes.rows[0].count);

    params.push(Number(limit), offset);
    const dataRes = await db.query(
      `SELECT d.id, d.user_id, u.full_name, u.email, u.phone,
              d.specialty, d.bio, d.consultation_fee, d.experience_years, d.rating
       FROM doctors d
       JOIN users u ON d.user_id = u.id
       ${whereClause}
       ORDER BY d.rating DESC, d.id ASC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );

    return res.status(200).json({
      data: dataRes.rows,
      pagination: {
        total,
        page: Number(page),
        limit: Number(limit),
        totalPages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id/schedules', async (req, res, next) => {
  try {
    const resSchedules = await db.query(
      `SELECT * FROM doctor_schedules WHERE doctor_id = $1 ORDER BY id ASC`,
      [req.params.id]
    );
    return res.status(200).json({ schedules: resSchedules.rows });
  } catch (err) {
    return next(err);
  }
});

router.post('/schedules', authenticate, authorizeRoles('doctor'), async (req, res, next) => {
  try {
    const { day_of_week, start_time, end_time, slot_duration_mins = 30, is_available = true } = req.body;
    if (!day_of_week || !start_time || !end_time) {
      return res.status(400).json({ error: 'day_of_week, start_time, and end_time are required.' });
    }

    const result = await db.query(
      `INSERT INTO doctor_schedules (doctor_id, day_of_week, start_time, end_time, slot_duration_mins, is_available)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (doctor_id, day_of_week)
       DO UPDATE SET start_time = EXCLUDED.start_time,
                     end_time = EXCLUDED.end_time,
                     slot_duration_mins = EXCLUDED.slot_duration_mins,
                     is_available = EXCLUDED.is_available
       RETURNING *`,
      [req.user.profileId, day_of_week, start_time, end_time, slot_duration_mins, is_available]
    );

    return res.status(200).json({ schedule: result.rows[0] });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
