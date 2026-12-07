const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const { authenticate, JWT_SECRET } = require('../middleware/auth');

const router = express.Router();

router.post('/register', async (req, res, next) => {
  try {
    const { full_name, email, password, role = 'patient', phone, specialty, consultation_fee, blood_type, gender } =
      req.body;

    if (!full_name || !email || !password) {
      return res.status(400).json({ error: 'Full name, email, and password are required.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    }
    if (!['patient', 'doctor'].includes(role)) {
      return res.status(400).json({ error: 'Self-registration is allowed only for patient or doctor roles.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const userRes = await db.query(
      `INSERT INTO users (full_name, email, password_hash, role, phone)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, full_name, email, role, phone`,
      [full_name, email.toLowerCase(), passwordHash, role, phone || null]
    );
    const user = userRes.rows[0];

    let profileId = null;
    if (role === 'doctor') {
      const docRes = await db.query(
        `INSERT INTO doctors (user_id, specialty, consultation_fee)
         VALUES ($1, $2, $3) RETURNING id`,
        [user.id, specialty || 'General Medicine', consultation_fee || 300]
      );
      profileId = docRes.rows[0].id;
    } else {
      const patRes = await db.query(
        `INSERT INTO patients (user_id, blood_type, gender)
         VALUES ($1, $2, $3) RETURNING id`,
        [user.id, blood_type || 'O+', gender || 'Male']
      );
      profileId = patRes.rows[0].id;
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, profileId, full_name: user.full_name },
      JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    return res.status(201).json({ user: { ...user, profileId }, token });
  } catch (err) {
    return next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const userRes = await db.query('SELECT * FROM users WHERE email = $1', [email.toLowerCase()]);
    const user = userRes.rows[0];
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    let profileId = null;
    if (user.role === 'doctor') {
      const d = await db.query('SELECT id FROM doctors WHERE user_id = $1', [user.id]);
      profileId = d.rows[0]?.id || null;
    } else if (user.role === 'patient') {
      const p = await db.query('SELECT id FROM patients WHERE user_id = $1', [user.id]);
      profileId = p.rows[0]?.id || null;
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, profileId, full_name: user.full_name },
      JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    return res.status(200).json({
      user: {
        id: user.id,
        full_name: user.full_name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        profileId,
      },
      token,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', authenticate, async (req, res) => {
  return res.status(200).json({ user: req.user });
});

module.exports = router;
