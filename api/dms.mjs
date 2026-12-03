import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { DEPARTMENTS, USER_ROLES } from '../src/js/constants.js';
import { getPool, transaction } from './postgres.mjs';
import { approved, closeSession, getSession, hashPassword, startSession, verifyPassword } from './session.mjs';
import { handleAssistant } from './assistant.mjs';

const collections = new Set(['requests', 'documents', 'contracts', 'users', 'access_requests', 'notifications', 'auditLogs', 'comments']);
const ids = /^[\w.-]{1,160}$/;
const uuids = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const attachments = ['attachedDocument', 'reviewedDocument', 'finalDocument'];
const legal = user => ['LEGAL_MANAGER', 'LEGAL_ADMIN'].includes(user.role);
const executive = user => legal(user) || user.role === 'CHAIRMAN';
const sameDept = (user, row) => Boolean(user.departmentId && user.departmentId === row.departmentId);
const own = (user, row) => row.userId === user.id || row.userEmail?.toLowerCase() === user.email;
const requestAccess = (user, row) => executive(user) || sameDept(user, row) || row.requestorId === user.id;
const documentAccess = (user, row) => executive(user) || (!row.isPrivilegedOnly && row.departmentId !== 'LEGAL_ONLY' &&
  (row.departmentId === 'ALL' || sameDept(user, row) || row.sharedWithDeptIds?.includes(user.departmentId) ||
    user.approvedDownloads?.includes(row.id)));

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const forbidden = () => new HttpError(403, 'You do not have permission to perform this action.');
const conflict = () => new HttpError(409, 'This record changed. The DMS refreshed it so you can try again.');
const reply = (data, status = 200, headers = {}) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'no-store', ...headers } });

async function bodyBytes(request, limit) {
  if (Number(request.headers.get('content-length')) > limit) throw new HttpError(413, 'The submission is too large.');
  const reader = request.body?.getReader();
  if (!reader) throw new HttpError(400, 'Missing request body.');
  let size = 0;
  const chunks = [];
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) throw new HttpError(413, 'The submission is too large.');
      chunks.push(value);
    }
    return Buffer.concat(chunks, size);
  } finally {
    reader.releaseLock();
  }
}

async function readJson(request, limit = 100_000) {
  const data = await bodyBytes(request, limit);
  try {
    const value = JSON.parse(data);
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error();
    return value;
  } catch {
    throw new HttpError(400, 'Invalid request data.');
  }
}

async function findRecord(db, collection, id, lock = false) {
  const { rows } = await db.query(
    'SELECT data, revision FROM impacteers_app.records WHERE collection = $1 AND id = $2' + (lock ? ' FOR UPDATE' : ''),
    [collection, id]
  );
  return rows[0];
}

function visibility(user, collection, record, requests) {
  switch (collection) {
    case 'requests': return requestAccess(user, record);
    case 'documents': return documentAccess(user, record);
    case 'contracts': return legal(user) || sameDept(user, record);
    case 'users': return true;
    case 'access_requests': return legal(user) || own(user, record);
    case 'notifications': return record.userId === user.id;
    case 'auditLogs': return executive(user);
    case 'comments': return requests.has(record.requestId) && (!record.isInternalLegalOnly || legal(user));
    default: return false;
  }
}

function publicRecord(user, collection, data) {
  if (collection === 'users' && user.id !== data.id && !executive(user)) {
    const { id, name, departmentId, role } = data;
    return { id, name, departmentId, role };
  }
  if (collection === 'requests' && !legal(user)) {
    const { internalNotes, internalLegalNotes, ...visible } = data;
    return visible;
  }
  return data;
}

async function state(user) {
  const { rows } = await getPool().query(`SELECT collection, id, data, revision FROM impacteers_app.records
    ORDER BY data->>'createdAt' DESC NULLS LAST, id`);
  const requests = new Set(rows.filter(r => r.collection === 'requests' && requestAccess(user, r.data)).map(r => r.id));
  return {
    user,
    rows: rows.filter(row => visibility(user, row.collection, row.data, requests)).map(row => ({
      ...row, data: publicRecord(user, row.collection, row.data)
    }))
  };
}

const loginAttempts = new Map();
function throttle(remoteAddress, category) {
  const now = Date.now();
  if (loginAttempts.size > 1000) {
    for (const [key, entry] of loginAttempts) if (entry.until <= now) loginAttempts.delete(key);
    if (loginAttempts.size > 5000) throw new HttpError(429, 'Too many requests. Try again shortly.');
  }
  const key = category + ':' + remoteAddress;
  const entry = loginAttempts.get(key);
  if (entry?.until > now && entry.count >= 12) throw new HttpError(429, 'Too many attempts. Try again in a minute.');
  if (entry?.until > now) entry.count++;
  else loginAttempts.set(key, { until: now + 60000, count: 1 });
}

async function login(request, remoteAddress) {
  throttle(remoteAddress, 'login');
  const { email, password } = await readJson(request);
  if (typeof email !== 'string' || typeof password !== 'string' || email.length > 320 || password.length > 256) {
    throw new HttpError(400, 'Enter your email and password.');
  }
  const { rows } = await getPool().query(
    `SELECT r.data, p.password_hash FROM impacteers_app.records r
      JOIN impacteers_app.passwords p ON p.user_id = r.id
      WHERE r.collection = 'users' AND lower(r.data->>'email') = $1`, [email.trim().toLowerCase()]);
  const row = rows[0];
  if (!await verifyPassword(password, row?.password_hash)) throw new HttpError(401, 'Invalid email or password.');
  if (!approved(row.data)) {
    const message = row.data.approvalStatus === 'DENIED' ? 'Your access request was denied.' : 'Your account is awaiting approval or has been deactivated.';
    throw new HttpError(403, message);
  }
  const cookie = await startSession(request, row.data);
  return reply(await state(row.data), 200, { 'Set-Cookie': cookie });
}

async function signup(request, remoteAddress) {
  throttle(remoteAddress, 'signup');
  const input = await readJson(request);
  const text = (field, max) => typeof input[field] === 'string' ? input[field].trim().slice(0, max) : '';
  const email = text('email', 320).toLowerCase();
  const name = text('name', 150);
  const department = DEPARTMENTS.find(item => item.id === input.departmentId);
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !department ||
      typeof input.password !== 'string' || input.password.length < 12 || input.password.length > 256) {
    throw new HttpError(400, 'Enter your name, work email, department, and a password of at least 12 characters.');
  }
  const passwordHash = await hashPassword(input.password);
  const result = await transaction(async db => {
    const { rows } = await db.query(
      "SELECT id, data FROM impacteers_app.records WHERE collection = 'users' AND lower(data->>'email') = $1 FOR UPDATE", [email]);
    const existing = rows[0];
    if (existing) throw new HttpError(409, 'An account already exists for this email. Contact your DMS administrator if you cannot sign in.');
    const user = {
      id: 'usr-' + randomUUID(), email, name, departmentId: department.id, departmentName: department.name,
      role: USER_ROLES.BUSINESS_USER, roleLabel: department.name + ' Team User', avatar: name.charAt(0).toUpperCase(),
      tagline: text('designation', 150) || 'Team Member', isActive: true, approvalStatus: 'PENDING', loginApproved: false, permissions: []
    };
    const id = 'access-' + randomUUID();
    const req = {
      id, requestId: id, userId: user.id, userName: name, userEmail: email, departmentId: department.id,
      departmentName: department.name, designation: user.tagline, requestType: 'LOGIN_ACCESS', requestTypeLabel: 'Login Access',
      itemLabel: 'Software Workspace Login', targetItem: { application: 'Impacteers DMS', scope: 'Software Workspace Login' },
      reason: text('reason', 2000) || 'Initial software workspace login request', status: 'PENDING', createdAt: new Date().toISOString()
    };
    await db.query("INSERT INTO impacteers_app.records(collection, id, data) VALUES ('users',$1,$2), ('access_requests',$3,$4)", [user.id, user, id, req]);
    await db.query('INSERT INTO impacteers_app.passwords (user_id, password_hash) VALUES ($1, $2)', [user.id, passwordHash]);
    return { isPendingApproval: true, message: 'Your login access request was submitted for Legal approval.' };
  });
  return reply(result, 201);
}

function mergeChanges(old, next, keys) {
  if (!old || !next) return false;
  const allowed = new Set(keys);
  return [...new Set([...Object.keys(old), ...Object.keys(next)])].every(key =>
    allowed.has(key) || isDeepStrictEqual(old[key], next[key]));
}

async function canWrite(db, user, kind, old, next) {
  const row = next || old;
  if (kind === 'notifications') {
    if (old) return old.userId === user.id && mergeChanges(old, next, ['isRead']);
    if (user.role === 'CHAIRMAN' || row.isRead !== false || !row.userId) return false;
    if (row.userId === user.id || legal(user) || row.userId === 'usr-monisha') return true;
    const requestId = row.linkUrl?.match(/^#\/requests\/([\w.-]+)$/)?.[1];
    const request = requestId && await findRecord(db, 'requests', requestId);
    return request && requestAccess(user, request.data) && request.data.requestorId === row.userId;
  }
  if (kind === 'auditLogs') return !old && Boolean(next) && user.role !== 'CHAIRMAN';
  if (user.role === 'CHAIRMAN') return false;
  if (kind === 'users') {
    return legal(user) && row.id !== 'usr-monisha' && row.id !== user.id &&
      (!old || user.role === 'LEGAL_ADMIN' || !executive(old)) &&
      (!next || (Object.hasOwn(USER_ROLES, next.role) && (user.role === 'LEGAL_ADMIN' || next.role === 'BUSINESS_USER')));
  }
  if (kind === 'contracts') return legal(user);
  if (kind === 'access_requests') {
    return legal(user) || (!old && Boolean(next) && next.userEmail === user.email &&
      (next.userId === user.id || next.userId == null) && next.status === 'PENDING' &&
      ['DATABASE_ACCESS', 'DOCUMENT_DOWNLOAD'].includes(next.requestType));
  }
  if (kind === 'comments') {
    if (old || !next || (next.authorId || next.userId) !== user.id && !legal(user) || (next.isInternalLegalOnly && !legal(user))) return false;
    const parent = await findRecord(db, 'requests', next.requestId);
    return parent && requestAccess(user, parent.data);
  }
  if (kind === 'requests') {
    if (legal(user)) return true;
    if (!old) return Boolean(next && next.requestorId === user.id && sameDept(user, next) &&
      next.status === 'PENDING_ACCEPTANCE' && !next.reviewedDocument && !next.finalDocument &&
      (!next.legalRemarks || next.legalRemarks.length === 0));
    if (!next || !requestAccess(user, old)) return false;
    if (mergeChanges(old, next, ['updatedAt'])) return true;
    if (old.rescheduleProposal && ['RESCHEDULED', 'PENDING_ACCEPTANCE', 'ACCEPTED', 'UNDER_LEGAL_REVIEW'].includes(old.status) && mergeChanges(old, next, [
      'status', 'currentDueDate', 'rescheduleProposal', 'rescheduleHistory', 'updatedAt', 'businessResponse', 'statusLabel'
    ])) return ['RESCHEDULED','ACCEPTED','UNDER_LEGAL_REVIEW','PENDING_ACCEPTANCE'].includes(next.status);
    return ['BUSINESS_ACTION_REQUIRED', 'FINAL_DOCUMENT_REQUIRED', 'COMPLETED'].includes(old.status) &&
      next.status === 'COMPLETED' && next.finalDocument?.storagePath &&
      mergeChanges(old, next, ['status', 'finalDocument', 'updatedAt']);
  }
  if (kind === 'documents') {
    if (legal(user)) return true;
    if (!next || old || !next.linkedRequestId || !sameDept(user, next) || !next.isFinal ||
        next.departmentId === 'ALL' || next.isPrivilegedOnly || next.sharedWithDeptIds?.length) return false;
    const parent = await findRecord(db, 'requests', next.linkedRequestId);
    return parent && requestAccess(user, parent.data) && parent.data.finalDocument?.name === next.fileName &&
      parent.data.departmentId === next.departmentId;
  }
  return false;
}

function recordFiles(kind, row) {
  if (kind === 'documents') return row?.storagePath ? [row.storagePath] : [];
  if (kind === 'requests') return attachments.map(field => row?.[field]?.storagePath).filter(Boolean);
  return [];
}

async function mutate(request, user) {
  const { changes } = await readJson(request, 4_500_000);
  if (!Array.isArray(changes) || changes.length > 1000) throw new HttpError(400, 'Invalid set of record changes.');
  const applied = await transaction(async db => {
    // Serializes short writes while a batch validates record ownership and linked files.
    await db.query('SELECT pg_advisory_xact_lock($1)', [150543187]);
    const account = await findRecord(db, 'users', user.id);
    if (!approved(account?.data)) throw forbidden();
    const actor = account.data;
    const results = [];
    for (const item of changes) {
      const { collection, id, data, revision } = item || {};
      if (!collections.has(collection) || !ids.test(id || '') || !Number.isInteger(revision) || revision < 0 ||
          (data !== null && (!data || typeof data !== 'object' || Array.isArray(data) || data.id !== id))) {
        throw new HttpError(400, 'Invalid record change.');
      }
      const existing = await findRecord(db, collection, id, true);
      if ((existing?.revision || 0) !== revision) throw conflict();
      const previous = existing?.data;
      let found = data;
      if (collection === 'requests' && previous && !legal(actor) && found) {
        found = { ...found };
        for (const field of ['internalNotes', 'internalLegalNotes']) if (Object.hasOwn(previous, field)) found[field] = previous[field];
      }
      if ((!previous && !found) || !await canWrite(db, actor, collection, previous, found)) throw forbidden();
      if (collection === 'users' && found) {
        delete found.password;
        delete found.passwordHash;
      }
      if (collection === 'auditLogs' && found) Object.assign(found, { actorId: actor.id, actorName: actor.name, actorRole: actor.role, createdAt: new Date().toISOString() });
      if (collection === 'comments' && found) Object.assign(found, { authorId: actor.id, authorName: actor.name, authorRole: actor.role });
      if (collection === 'requests' && !previous) {
        const { rows } = await db.query("SELECT nextval('impacteers_app.request_number') AS n");
        found.requestId = `LEG-${new Date().getFullYear()}-${String(rows[0].n).padStart(4, '0')}`;
      }
      for (const key of recordFiles(collection, found).filter(key => !recordFiles(collection, previous).includes(key))) {
        if (!uuids.test(key)) throw forbidden();
        const { rowCount } = await db.query(
          'SELECT 1 FROM impacteers_app.files WHERE id = $1 AND collection = $2 AND record_id = $3 AND uploaded_by = $4',
          [key, collection, id, actor.id]);
        if (!rowCount) throw forbidden();
      }
      if (found === null) {
        await db.query('DELETE FROM impacteers_app.records WHERE collection = $1 AND id = $2', [collection, id]);
        if (collection === 'users') {
          await db.query('DELETE FROM impacteers_app.sessions WHERE user_id = $1', [id]);
          await db.query('DELETE FROM impacteers_app.passwords WHERE user_id = $1', [id]);
        }
        results.push({ collection, id, data: null, revision: 0 });
      } else {
        const nextRev = revision + 1;
        await db.query(`INSERT INTO impacteers_app.records(collection,id,data,revision) VALUES ($1,$2,$3,$4)
          ON CONFLICT (collection,id) DO UPDATE SET data = excluded.data, revision = excluded.revision`, [collection, id, found, nextRev]);
        results.push({ collection, id, data: publicRecord(actor, collection, found), revision: nextRev });
      }
    }
    return results;
  });
  return reply({ rows: applied });
}

async function upload(request, user, url) {
  const collection = url.searchParams.get('collection');
  const recordId = url.searchParams.get('recordId');
  if (!['documents','requests'].includes(collection) || !ids.test(recordId || '')) throw new HttpError(400, 'Invalid file record.');
  if (user.role === 'CHAIRMAN' || (collection === 'documents' && !legal(user))) throw forbidden();
  const current = await findRecord(getPool(), collection, recordId);
  if (current && collection === 'requests' && !requestAccess(user, current.data)) throw forbidden();
  const bytes = await bodyBytes(request, 25_000_000);
  if (!bytes.length) throw new HttpError(400, 'Choose a nonempty file.');
  const mime = request.headers.get('content-type')?.split(';')[0];
  const mimeType = /^[\w.+-]+\/[\w.+-]+$/.test(mime || '') ? mime : 'application/octet-stream';
  const id = randomUUID();
  await getPool().query(
    'INSERT INTO impacteers_app.files (id, collection, record_id, uploaded_by, mime_type, bytes) VALUES ($1,$2,$3,$4,$5,$6)',
    [id, collection, recordId, user.id, mimeType, bytes]);
  return reply({ storagePath: id, mimeType, byteLength: bytes.length }, 201);
}

async function download(user, id, url) {
  if (!uuids.test(id)) throw new HttpError(404, 'The file was not found.');
  const limit = Math.min(25_000_000, Number(url.searchParams.get('limit')) || 25_000_000);
  const { rows } = await getPool().query(
    `SELECT f.collection, f.record_id, f.mime_type, octet_length(f.bytes) AS size, r.data
      FROM impacteers_app.files f JOIN impacteers_app.records r ON r.collection = f.collection AND r.id = f.record_id
      WHERE f.id = $1`, [id]);
  const row = rows[0];
  if (!row || row.data.isArchived || !recordFiles(row.collection, row.data).includes(id) ||
      !(row.collection === 'documents' ? documentAccess(user, row.data) : requestAccess(user, row.data))) {
    throw new HttpError(404, 'The file does not exist or you do not have access.');
  }
  if (row.size > limit) throw new HttpError(413, 'The stored file exceeds the size limit for this action.');
  const data = await getPool().query('SELECT bytes FROM impacteers_app.files WHERE id = $1', [id]);
  return new Response(data.rows[0].bytes, { headers: {
    'Content-Type': row.mime_type, 'Content-Disposition': 'attachment', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store'
  } });
}

export async function handleDms(request, { remoteAddress = 'local' } = {}) {
  const url = new URL(request.url);
  const { pathname } = url;
  const method = request.method;
  try {
    const origin = request.headers.get('origin');
    if (method !== 'GET' && origin && origin !== url.origin) throw forbidden();
    if (pathname === '/api/login' && method === 'POST') return await login(request, remoteAddress);
    if (pathname === '/api/signup' && method === 'POST') return await signup(request, remoteAddress);
    if (pathname === '/api/logout' && method === 'POST') return reply({}, 200, { 'Set-Cookie': await closeSession(request) });
    const user = await getSession(request);
    if (!user) throw new HttpError(401, 'Sign in to use the DMS.');
    if (pathname === '/api/state' && method === 'GET') return reply(await state(user));
    if (pathname === '/api/records' && method === 'POST') return await mutate(request, user);
    if (pathname === '/api/files' && method === 'POST') return await upload(request, user, url);
    if (pathname.startsWith('/api/files/') && method === 'GET') return await download(user, pathname.slice(11), url);
    if (pathname === '/api/assistant' && method === 'POST') return await handleAssistant(request, { user });
    return reply({ error: 'Unknown API route.' }, 404);
  } catch (error) {
    if (error instanceof HttpError) return reply({ error: error.message }, error.status);
    if (error.code === '23505') return reply({ error: 'This record or email already exists.' }, 409);
    console.error('DMS API error:', error.code || error.name);
    return reply({ error: 'The DMS database is unavailable or not initialized. Check the server connection and database setup.' }, 503);
  }
}
