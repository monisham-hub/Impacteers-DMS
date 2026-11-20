/**
 * Migration Script: Migrate DMS Roles to 3 Canonical Roles
 * Consolidates LEGAL_ADMIN -> LEGAL_MANAGER
 */

import fs from 'fs';
import path from 'path';
import os from 'os';

// Read Firebase admin CLI access token
const configPath = path.join(os.homedir(), '.config', 'configstore', 'firebase-tools.json');
const conf = JSON.parse(fs.readFileSync(configPath, 'utf8'));
const accessToken = conf.tokens.access_token;

const USERS_URL = 'https://firestore.googleapis.com/v1/projects/impacteers-dms/databases/(default)/documents/users';

async function migrate() {
  console.log('====================================================');
  console.log('🚀 RUNNING FIRESTORE ROLE SIMPLIFICATION MIGRATION');
  console.log('====================================================\n');

  const res = await fetch(USERS_URL, {
    headers: { 'Authorization': 'Bearer ' + accessToken }
  });
  if (!res.ok) {
    throw new Error(`Failed to list users from Firestore: ${res.status} ${await res.text()}`);
  }
  const data = await res.json();
  const docs = data.documents || [];
  console.log(`Found ${docs.length} total user records in Firestore.`);

  let migratedCount = 0;

  for (const doc of docs) {
    const docPath = doc.name;
    const uid = docPath.split('/').pop();
    const fields = doc.fields || {};
    const email = fields.email?.stringValue;
    const currentRole = fields.role?.stringValue;

    if (currentRole === 'LEGAL_ADMIN') {
      console.log(`\nMigrating user: ${email || uid} (Current Role: ${currentRole} -> Target: LEGAL_MANAGER)`);

      const updatedFields = {
        ...fields,
        role: { stringValue: 'LEGAL_MANAGER' },
        roleLabel: { stringValue: 'Legal Manager' }
      };

      const updateMaskParams = 'updateMask.fieldPaths=role&updateMask.fieldPaths=roleLabel';
      const patchUrl = `https://firestore.googleapis.com/v1/${docPath}?${updateMaskParams}`;

      const patchRes = await fetch(patchUrl, {
        method: 'PATCH',
        headers: {
          'Authorization': 'Bearer ' + accessToken,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ fields: updatedFields })
      });

      if (patchRes.ok) {
        console.log(`✅ Successfully migrated ${email || uid} to LEGAL_MANAGER`);
        migratedCount++;
      } else {
        console.error(`❌ Failed to update ${email || uid}:`, patchRes.status, await patchRes.text());
      }
    }
  }

  console.log(`\n====================================================`);
  console.log(`🎉 MIGRATION COMPLETE: ${migratedCount} user(s) migrated to LEGAL_MANAGER.`);
  console.log(`====================================================`);
}

migrate().catch(err => {
  console.error('Migration failed:', err);
  process.exit(1);
});
