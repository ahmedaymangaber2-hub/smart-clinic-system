const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../middleware/auth');
const db = require('../config/db');

let io = null;

function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: process.env.FRONTEND_URL || '*',
      methods: ['GET', 'POST'],
    },
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('Authentication error'));
    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      socket.user = decoded;
      next();
    } catch {
      next(new Error('Authentication error'));
    }
  });

  io.on('connection', (socket) => {
    const room = `user_${socket.user.id}`;
    socket.join(room);
    socket.on('disconnect', () => {
      socket.leave(room);
    });
  });

  return io;
}

async function sendNotification({ userId, title, message, type = 'appointment' }) {
  try {
    const res = await db.query(
      `INSERT INTO notifications (user_id, title, message, type)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [userId, title, message, type]
    );
    const saved = res.rows[0];
    if (io) {
      io.to(`user_${userId}`).emit('new_notification', saved);
    }
    return saved;
  } catch (err) {
    console.error('Notification dispatch failed:', err.message);
    return null;
  }
}

module.exports = { initSocket, sendNotification };
