import pg from 'pg';

let pool;
export function getPool() {
  if (!process.env.DATABASE_URL) throw new Error('Set DATABASE_URL in .env before starting the DMS.');
  if (!pool) {
    pool = new pg.Pool({
      connectionString: process.env.DATABASE_URL,
      connectionTimeoutMillis: 5000,
      statement_timeout: 10000,
      max: 10
    });
    pool.on('error', error => console.error('PostgreSQL connection error:', error.code || error.name));
  }
  return pool;
}

export async function transaction(work) {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
