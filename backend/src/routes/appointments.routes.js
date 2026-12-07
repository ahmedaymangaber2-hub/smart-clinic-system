const express = require('express');
const db = require('../config/db');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { sendNotification } = require('../socket/socketManager');

const router = express.Router();

router.get('/', authenticate, async (req, res, next) => {
  try {
    const { status, date, page = 1, limit = 10 } = req.query;
    const offset = (Math.max(1, Number(page)) - 1) * Number(limit);

    const conditions = [];
    const params = [];

    if (req.user.role === 'patient') {
      params.push(req.user.profileId);
      conditions.push(`a.patient_id = $${params.length}`);
    } else if (req.user.role === 'doctor') {
      params.push(req.user.profileId);
      conditions.push(`a.doctor_id = $${params.length}`);
    }

    if (status && status !== 'all') {
      params.push(status);
      conditions.push(`a.status = $${params.length}`);
    }
    if (date) {
      params.push(date);
      conditions.push(`a.appointment_date = $${params.length}`);
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const countRes = await db.query(`SELECT COUNT(*) FROM appointments a ${whereClause}`, params);
    const total = Number(countRes.rows[0].count);

    params.push(Number(limit), offset);
    const listRes = await db.query(
      `SELECT a.*,
              pu.full_name AS patient_name, pu.email AS patient_email, p.blood_type,
              du.full_name AS doctor_name, d.specialty, d.consultation_fee,
              mr.diagnosis, mr.prescription, mr.notes
       FROM appointments a
       JOIN patients p ON a.patient_id = p.id
       JOIN users pu ON p.user_id = pu.id
       JOIN doctors d ON a.doctor_id = d.id
       JOIN users du ON d.user_id = du.id
       LEFT JOIN medical_records mr ON mr.appointment_id = a.id
       ${whereClause}
       ORDER BY a.appointment_date DESC, a.time_slot ASC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );

    return res.status(200).json({
      data: listRes.rows,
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

router.post('/', authenticate, authorizeRoles('patient'), async (req, res, next) => {
  try {
    const { doctor_id, appointment_date, time_slot, reason } = req.body;
    if (!doctor_id || !appointment_date || !time_slot) {
      return res.status(400).json({ error: 'doctor_id, appointment_date, and time_slot are required.' });
    }

    const created = await db.query(
      `INSERT INTO appointments (patient_id, doctor_id, appointment_date, time_slot, reason, status)
       VALUES ($1, $2, $3, $4, $5, 'pending')
       RETURNING *`,
      [req.user.profileId, doctor_id, appointment_date, time_slot, reason || 'General consultation']
    );

    const appt = created.rows[0];

    const docUser = await db.query('SELECT user_id FROM doctors WHERE id = $1', [doctor_id]);
    if (docUser.rows[0]) {
      await sendNotification({
        userId: docUser.rows[0].user_id,
        title: 'New Appointment Request',
        message: `${req.user.full_name} booked an appointment on ${appointment_date} at ${time_slot}.`,
        type: 'appointment',
      });
    }

    return res.status(201).json({ appointment: appt });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id/status', authenticate, async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!['pending', 'confirmed', 'completed', 'cancelled'].includes(status)) {
      return res.status(400).json({ error: 'Invalid appointment status.' });
    }

    if (req.user.role === 'patient' && status !== 'cancelled') {
      return res.status(403).json({ error: 'Patients can only cancel their own appointments.' });
    }

    const updated = await db.query(
      `UPDATE appointments SET status = $1 WHERE id = $2 RETURNING *`,
      [status, req.params.id]
    );
    const appt = updated.rows[0];
    if (!appt) {
      return res.status(404).json({ error: 'Appointment not found.' });
    }

    const patUser = await db.query('SELECT user_id FROM patients WHERE id = $1', [appt.patient_id]);
    if (patUser.rows[0] && req.user.role !== 'patient') {
      await sendNotification({
        userId: patUser.rows[0].user_id,
        title: `Appointment ${status.toUpperCase()}`,
        message: `Your appointment on ${new Date(appt.appointment_date).toISOString().split('T')[0]} at ${
          appt.time_slot
        } is now ${status}.`,
        type: 'status_update',
      });
    }

    return res.status(200).json({ appointment: appt });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
