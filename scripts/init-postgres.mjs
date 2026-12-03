import { readFile } from 'node:fs/promises';
import { loadEnvFile } from 'node:process';
import { getPool, transaction } from '../api/postgres.mjs';
import { hashPassword } from '../api/session.mjs';

try {
  loadEnvFile(new URL('../.env', import.meta.url));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

const email = process.env.DMS_ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.DMS_ADMIN_PASSWORD;
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password || password.length < 12 || password.length > 256) {
  console.error('Set DMS_ADMIN_EMAIL and a new DMS_ADMIN_PASSWORD of 12–256 characters before running db:init.');
  process.exitCode = 1;
} else {
  let pool;
  try {
    pool = getPool();
    const schema = await readFile(new URL('../database/schema.sql', import.meta.url), 'utf8');
    const passwordHash = await hashPassword(password);
    const created = await transaction(async client => {
      await client.query('SELECT pg_advisory_xact_lock($1)', [150543186]);
      await client.query(schema);
      const { rows } = await client.query(
        "SELECT id, data FROM impacteers_app.records WHERE collection = 'users' AND (id = 'usr-monisha' OR lower(data->>'email') = $1)",
        [email]
      );
      if (rows.length) {
        if (rows.length !== 1 || rows[0].id !== 'usr-monisha' || rows[0].data.email !== email) {
          throw new Error('A different bootstrap account or email already exists.');
        }
        const existing = await client.query('SELECT 1 FROM impacteers_app.passwords WHERE user_id = $1', ['usr-monisha']);
        if (existing.rowCount) return false;
      } else {
        const user = {
          id: 'usr-monisha', email, name: 'Monisha', role: 'LEGAL_MANAGER', roleLabel: 'Legal Manager',
          departmentId: 'dept-legal', departmentName: 'Legal Team', avatar: 'M', tagline: 'Legal Manager',
          isActive: true, approvalStatus: 'APPROVED', loginApproved: true, dmsChat: true, permissions: ['*']
        };
        await client.query("INSERT INTO impacteers_app.records(collection, id, data) VALUES ('users', $1, $2)", [user.id, user]);
      }
      await client.query('INSERT INTO impacteers_app.passwords (user_id, password_hash) VALUES ($1, $2)', ['usr-monisha', passwordHash]);
      return true;
    });
    console.log(created ? 'PostgreSQL schema and Legal Manager sign-in initialized.' : 'PostgreSQL schema is ready. The existing password was preserved.');
  } catch (error) {
    console.error('PostgreSQL initialization failed:', error.code || error.message);
    process.exitCode = 1;
  } finally {
    await pool?.end();
  }
}
