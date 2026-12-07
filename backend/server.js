require('dotenv').config();
const http = require('http');
const fs = require('fs');
const path = require('path');
const app = require('./src/app');
const { initDatabase } = require('./src/config/db');
const { initSocket } = require('./src/socket/socketManager');
const { startReminderJob } = require('./src/jobs/reminderJob');

const PORT = process.env.PORT || 5000;

// Ensure local upload fallback directory exists
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const server = http.createServer(app);
initSocket(server);

async function bootstrap() {
  try {
    await initDatabase();
    startReminderJob();
    server.listen(PORT, () => {
      console.log(`Smart Clinic API running on port ${PORT}`);
      console.log(`Swagger Docs available at http://localhost:${PORT}/api-docs`);
    });
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
}

bootstrap();
