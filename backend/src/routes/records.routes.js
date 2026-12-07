const express = require('express');
const multer = require('multer');
const path = require('path');
const db = require('../config/db');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { uploadMedicalFile } = require('../config/cloudinary');
const { sendNotification } = require('../socket/socketManager');

const router = express.Router();

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, path.join(__dirname, '..', '..', 'uploads')),
  filename: (_req, file, cb) => cb(null, `${Date.now()}-${file.originalname.replace(/\s+/g, '_')}`),
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

router.get('/', authenticate, async (req, res, next) => {
  try {
    let queryText = `
      SELECT mr.*, a.appointment_date, a.time_slot,
             du.full_name AS doctor_name, d.specialty,
             pu.full_name AS patient_name
      FROM medical_records mr
      JOIN appointments a ON mr.appointment_id = a.id
      JOIN doctors d ON mr.doctor_id = d.id
      JOIN users du ON d.user_id = du.id
      JOIN patients p ON mr.patient_id = p.id
      JOIN users pu ON p.user_id = pu.id
    `;
    const params = [];

    if (req.user.role === 'patient') {
      params.push(req.user.profileId);
      queryText += ` WHERE mr.patient_id = $1`;
    } else if (req.user.role === 'doctor') {
      params.push(req.user.profileId);
      queryText += ` WHERE mr.doctor_id = $1`;
    }

    queryText += ` ORDER BY mr.created_at DESC`;
    const result = await db.query(queryText, params);
    return res.status(200).json({ records: result.rows });
  } catch (err) {
    return next(err);
  }
});

router.post('/', authenticate, authorizeRoles('doctor'), async (req, res, next) => {
  try {
    const { appointment_id, diagnosis, prescription, notes, follow_up_date } = req.body;
    if (!appointment_id || !diagnosis || !prescription) {
      return res.status(400).json({ error: 'appointment_id, diagnosis, and prescription are required.' });
    }

    const apptRes = await db.query('SELECT * FROM appointments WHERE id = $1', [appointment_id]);
    const appt = apptRes.rows[0];
    if (!appt) {
      return res.status(404).json({ error: 'Appointment not found.' });
    }

    const recordRes = await db.query(
      `INSERT INTO medical_records (appointment_id, doctor_id, patient_id, diagnosis, prescription, notes, follow_up_date)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (appointment_id)
       DO UPDATE SET diagnosis = EXCLUDED.diagnosis,
                     prescription = EXCLUDED.prescription,
                     notes = EXCLUDED.notes,
                     follow_up_date = EXCLUDED.follow_up_date
       RETURNING *`,
      [appointment_id, req.user.profileId, appt.patient_id, diagnosis, prescription, notes || '', follow_up_date || null]
    );

    await db.query(`UPDATE appointments SET status = 'completed' WHERE id = $1`, [appointment_id]);

    const patUser = await db.query('SELECT user_id FROM patients WHERE id = $1', [appt.patient_id]);
    if (patUser.rows[0]) {
      await sendNotification({
        userId: patUser.rows[0].user_id,
        title: 'New Prescription Issued',
        message: `${req.user.full_name} added your medical diagnosis and prescription.`,
        type: 'prescription',
      });
    }

    return res.status(201).json({ record: recordRes.rows[0] });
  } catch (err) {
    return next(err);
  }
});

router.get('/labs', authenticate, async (req, res, next) => {
  try {
    const params = [];
    let sql = `SELECT la.*, pu.full_name AS patient_name
               FROM lab_attachments la
               JOIN patients p ON la.patient_id = p.id
               JOIN users pu ON p.user_id = pu.id`;
    if (req.user.role === 'patient') {
      params.push(req.user.profileId);
      sql += ` WHERE la.patient_id = $1`;
    }
    sql += ` ORDER BY la.uploaded_at DESC`;
    const labs = await db.query(sql, params);
    return res.status(200).json({ labs: labs.rows });
  } catch (err) {
    return next(err);
  }
});

router.post('/upload-lab', authenticate, upload.single('labFile'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Please select a lab report file (PDF, JPG, PNG).' });
    }
    const patientId = req.user.role === 'patient' ? req.user.profileId : req.body.patient_id;
    if (!patientId) {
      return res.status(400).json({ error: 'patient_id is required.' });
    }

    const fileUrl = await uploadMedicalFile(req.file);
    const saved = await db.query(
      `INSERT INTO lab_attachments (patient_id, appointment_id, file_name, file_url, file_type)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [patientId, req.body.appointment_id || null, req.file.originalname, fileUrl, req.file.mimetype]
    );

    return res.status(201).json({ attachment: saved.rows[0] });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
