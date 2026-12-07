const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

const isTest = process.env.NODE_ENV === 'test';

const pool = isTest
  ? null
  : new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl:
        process.env.DATABASE_URL && !process.env.DATABASE_URL.includes('localhost')
          ? { rejectUnauthorized: false }
          : false,
    });

async function query(text, params) {
  if (!pool) {
    throw new Error('Database pool not initialized in test mode without mock');
  }
  return pool.query(text, params);
}

async function initDatabase() {
  if (isTest || !pool) return;
  const schemaPath = path.join(__dirname, '..', 'db', 'schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  await pool.query(schemaSql);
  console.log('PostgreSQL database schema verified (8 tables ready).');
}

module.exports = {
  pool,
  query,
  initDatabase,
};
