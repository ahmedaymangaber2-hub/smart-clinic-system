const express = require('express');
const db = require('../config/db');
const { authenticate, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

router.get('/me', authenticate, authorizeRoles('patient'), async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT p.*, u.full_name, u.email, u.phone
       FROM patients p
       JOIN users u ON p.user_id = u.id
       WHERE p.user_id = $1`,
      [req.user.id]
    );
    return res.status(200).json({ patient: result.rows[0] });
  } catch (err) {
    return next(err);
  }
});

router.put('/me', authenticate, authorizeRoles('patient'), async (req, res, next) => {
  try {
    const { date_of_birth, gender, blood_type, allergies, emergency_contact } = req.body;
    const result = await db.query(
      `UPDATE patients
       SET date_of_birth = COALESCE($1, date_of_birth),
           gender = COALESCE($2, gender),
           blood_type = COALESCE($3, blood_type),
           allergies = COALESCE($4, allergies),
           emergency_contact = COALESCE($5, emergency_contact)
       WHERE user_id = $6
       RETURNING *`,
      [date_of_birth || null, gender, blood_type, allergies, emergency_contact, req.user.id]
    );
    return res.status(200).json({ patient: result.rows[0] });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
