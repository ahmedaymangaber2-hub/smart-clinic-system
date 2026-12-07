const express = require('express');
const db = require('../config/db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticate, async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20`,
      [req.user.id]
    );
    return res.status(200).json({ notifications: result.rows });
  } catch (err) {
    return next(err);
  }
});

router.patch('/read-all', authenticate, async (req, res, next) => {
  try {
    await db.query(`UPDATE notifications SET is_read = TRUE WHERE user_id = $1`, [req.user.id]);
    return res.status(200).json({ message: 'All notifications marked as read.' });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
