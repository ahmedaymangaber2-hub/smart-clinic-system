const cron = require('node-cron');
const nodemailer = require('nodemailer');
const db = require('../config/db');
const { sendNotification } = require('../socket/socketManager');

function createTransporter() {
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    return nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: false,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }
  return null;
}

async function processUpcomingReminders() {
  const result = await db.query(
    `SELECT a.id, a.appointment_date, a.time_slot,
            pu.id AS patient_user_id, pu.full_name AS patient_name, pu.email AS patient_email,
            du.full_name AS doctor_name, d.specialty
     FROM appointments a
     JOIN patients p ON a.patient_id = p.id
     JOIN users pu ON p.user_id = pu.id
     JOIN doctors d ON a.doctor_id = d.id
     JOIN users du ON d.user_id = du.id
     WHERE a.status IN ('pending', 'confirmed')
       AND a.reminder_sent = FALSE
       AND a.appointment_date BETWEEN CURRENT_DATE AND (CURRENT_DATE + INTERVAL '1 day')`
  );

  const transporter = createTransporter();
  let sentCount = 0;

  for (const appt of result.rows) {
    const message = `Reminder: You have an appointment with ${appt.doctor_name} (${appt.specialty}) on ${
      new Date(appt.appointment_date).toISOString().split('T')[0]
    } at ${appt.time_slot}.`;

    if (transporter) {
      await transporter.sendMail({
        from: '"Smart Clinic" <noreply@smartclinic.com>',
        to: appt.patient_email,
        subject: 'Upcoming Clinic Appointment Reminder',
        text: message,
      });
    } else {
      console.log(`[Background Worker - Simulated Email to ${appt.patient_email}]: ${message}`);
    }

    await sendNotification({
      userId: appt.patient_user_id,
      title: 'Appointment Reminder (24h)',
      message,
      type: 'reminder',
    });

    await db.query('UPDATE appointments SET reminder_sent = TRUE WHERE id = $1', [appt.id]);
    sentCount += 1;
  }

  return sentCount;
}

function startReminderJob() {
  if (process.env.NODE_ENV === 'test') return;
  cron.schedule('0 * * * *', async () => {
    try {
      const count = await processUpcomingReminders();
      if (count > 0) {
        console.log(`[Cron Worker] Dispatched ${count} appointment reminder(s).`);
      }
    } catch (err) {
      console.error('[Cron Worker Error]:', err.message);
    }
  });
}

module.exports = { startReminderJob, processUpcomingReminders };
