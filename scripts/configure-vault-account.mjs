import { execFileSync } from 'node:child_process';
import { parseArgs } from 'node:util';

async function main() {
  const { values, positionals } = parseArgs({
    options: {
      apply: { type: 'boolean' },
      'enable-chat': { type: 'boolean' }
    },
    allowPositionals: true
  });
  const [projectId, email] = positionals;
  if (positionals.length !== 2 || !/^[a-z][a-z0-9-]+$/.test(projectId || '') ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || '')) {
    throw new Error('Usage: node scripts/configure-vault-account.mjs PROJECT_ID EMAIL [--enable-chat] [--apply]');
  }

  let token;
  try {
    token = execFileSync('gcloud', ['auth', 'print-access-token'], {
      encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 15000
    }).trim();
  } catch {
    throw new Error('Use Google Cloud Shell or sign in to gcloud with a Firebase project administrator account.');
  }
  if (!token) throw new Error('Google Cloud did not return an administrator access token.');

  async function accounts(action, body) {
    const response = await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${projectId}/accounts:${action}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000)
    });
    if (!response.ok) {
      const hint = response.status === 401 || response.status === 403
        ? 'Check that the Google account has Firebase Authentication administrator access to the project.'
        : 'Check that the project and account are correct.';
      throw new Error(`Firebase account ${action} failed (HTTP ${response.status}). ${hint}`);
    }
    return response.json();
  }

  const { users = [] } = await accounts('lookup', { email: [email] });
  const matches = users.filter(user => user.email?.toLowerCase() === email.toLowerCase());
  if (matches.length !== 1 || !matches[0].localId || matches[0].disabled) {
    throw new Error('No single active Firebase Authentication account matches this email.');
  }

  const user = matches[0];
  const current = JSON.parse(user.customAttributes || '{}');
  const dmsRole = current.dmsRole === 'LEGAL_ADMIN' ? 'LEGAL_ADMIN' : 'LEGAL_MANAGER';
  const next = { ...current, dmsRole, ...(values['enable-chat'] ? { dmsChat: true } : {}) };
  console.log(`Project: ${projectId}\nAccount: ${user.email}\nFirebase UID: ${user.localId}`);
  console.log(`Current dmsRole: ${current.dmsRole || '(unset)'}\nCurrent dmsChat: ${current.dmsChat === true}`);
  if (!values.apply) {
    console.log(`Proposed dmsRole: ${next.dmsRole}\nProposed dmsChat: ${next.dmsChat === true}\nAdd --apply to save these changes.`);
    return;
  }
  if (current.dmsRole === next.dmsRole && current.dmsChat === next.dmsChat) {
    console.log('The requested Firebase claims are already set.');
    return;
  }

  await accounts('update', { localId: user.localId, customAttributes: JSON.stringify(next) });
  console.log('Firebase claims saved. Sign out of the DMS and sign back in to use them.');
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
