import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { getPool } from './postgres.mjs';

const deriveKey = promisify(scrypt);
const COOKIE = 'impacteers_session';
const TOKEN = /^[a-f0-9]{64}$/;
const TTL = 8 * 60 * 60;
const hash = token => createHash('sha256').update(token).digest('hex');

export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${(await deriveKey(password, salt, 64)).toString('hex')}`;
}

export async function verifyPassword(password, stored) {
  const [salt, value] = (stored || '00000000000000000000000000000000:' + '0'.repeat(128)).split(':');
  const actual = await deriveKey(password, salt, 64);
  return timingSafeEqual(actual, Buffer.from(value, 'hex')) && Boolean(stored);
}

export function persistentCookie(request, value, maxAge) {
  const secure = new URL(request.url).protocol === 'https:';
  return `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
}

function sessionToken(request) {
  return request.headers.get('cookie')?.split(';').map(chunk => chunk.trim()).find(chunk => chunk.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1);
}

export function approved(user) {
  return user?.isActive !== false && user?.approvalStatus === 'APPROVED';
}

export async function getSession(request) {
  const token = sessionToken(request);
  if (!TOKEN.test(token || '')) return null;
  const { rows } = await getPool().query(
    `SELECT r.data FROM impacteers_app.sessions s JOIN impacteers_app.records r
      ON r.collection = 'users' AND r.id = s.user_id
      WHERE s.token_hash = $1 AND s.expires_at > now()`, [hash(token)]);
  return approved(rows[0]?.data) ? rows[0].data : null;
}

export async function closeSession(request) {
  const token = sessionToken(request);
  if (TOKEN.test(token || '')) await getPool().query('DELETE FROM impacteers_app.sessions WHERE token_hash = $1', [hash(token)]);
  return persistentCookie(request, '', 0);
}

export async function startSession(request, user) {
  const token = randomBytes(32).toString('hex');
  const prior = sessionToken(request);
  if (TOKEN.test(prior || '')) await closeSession(request);
  await getPool().query(
    "INSERT INTO impacteers_app.sessions(token_hash, user_id, expires_at) VALUES ($1, $2, now() + $3 * interval '1 second')",
    [hash(token), user.id, TTL]);
  return persistentCookie(request, token, TTL);
}
