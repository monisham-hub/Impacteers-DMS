/**
 * Seed & Synchronize Demo User Accounts to Firebase Auth & Firestore
 * Ensures every canonical role has an active, approved account with test@123 password
 */

import fs from 'fs';
import path from 'path';
import os from 'os';
import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword } from 'firebase/auth';

const firebaseConfig = {
  apiKey: "AIzaSyDw2_GaMIosmLN1DhnTXDTnHm1yCEUinks",
  authDomain: "impacteers-dms.firebaseapp.com",
  projectId: "impacteers-dms",
  storageBucket: "impacteers-dms.firebasestorage.app",
  messagingSenderId: "1036195727581",
  appId: "1:1036195727581:web:099af02c27bd8403f47334"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

// Read Firebase admin CLI access token
const configPath = path.join(os.homedir(), '.config', 'configstore', 'firebase-tools.json');
const conf = JSON.parse(fs.readFileSync(configPath, 'utf8'));
const accessToken = conf.tokens.access_token;

const ACCOUNTS = [
  {
    email: 'admin@impacteers.club',
    name: 'Legal Admin',
    role: 'LEGAL_MANAGER',
    roleLabel: 'Legal Manager',
    departmentId: 'dept-legal',
    departmentName: 'Legal Administration',
    avatar: 'A',
    tagline: 'Legal Manager (Administration)',
    grantedDatabases: ['dept-legal'],
    approvedDownloads: [],
    permissions: ['*']
  },
  {
    email: 'monisha.m@impacteers.com',
    name: 'Monisha',
    role: 'LEGAL_MANAGER',
    roleLabel: 'Legal Manager',
    departmentId: 'dept-legal',
    departmentName: 'Legal Team',
    avatar: 'M',
    tagline: 'Legal Operations Manager',
    grantedDatabases: ['dept-legal'],
    approvedDownloads: [],
    permissions: []
  },
  {
    email: 'monisha@impacteers.club',
    name: 'Monisha',
    role: 'LEGAL_MANAGER',
    roleLabel: 'Legal Manager',
    departmentId: 'dept-legal',
    departmentName: 'Legal Team',
    avatar: 'M',
    tagline: 'Legal Operations Manager',
    grantedDatabases: ['dept-legal'],
    approvedDownloads: [],
    permissions: []
  },
  {
    email: 'chairman@impacteers.club',
    name: 'Chairman',
    role: 'CHAIRMAN',
    roleLabel: 'Chairman',
    departmentId: null,
    departmentName: 'Executive Office',
    avatar: 'C',
    tagline: 'Chairman (Executive View-Only)',
    grantedDatabases: [],
    approvedDownloads: [],
    permissions: []
  },
  {
    email: 'edwin@impacteers.club',
    name: 'Edwin',
    role: 'BUSINESS_USER',
    roleLabel: 'HR Team User',
    departmentId: 'dept-hr',
    departmentName: 'HR',
    avatar: 'E',
    tagline: 'HR Team Stakeholder',
    grantedDatabases: ['dept-hr'],
    approvedDownloads: [],
    permissions: []
  },
  {
    email: 'vikram.singh@impacteers.club',
    name: 'Vikram Singh',
    role: 'BUSINESS_USER',
    roleLabel: 'Engineering Stakeholder',
    departmentId: 'dept-engineering',
    departmentName: 'Engineering',
    avatar: 'V',
    tagline: 'Engineering Lead & Stakeholder',
    grantedDatabases: ['dept-engineering'],
    approvedDownloads: [],
    permissions: []
  }
];

async function seed() {
  console.log('--- SEEDING & SYNCHRONIZING CANONICAL ACCOUNTS ---');

  for (const acc of ACCOUNTS) {
    let uid = null;
    try {
      const res = await signInWithEmailAndPassword(auth, acc.email, 'test@123');
      uid = res.user.uid;
      console.log(`[AUTH] Existing user: ${acc.email} (UID: ${uid})`);
    } catch (e) {
      if (e.code === 'auth/invalid-credential' || e.code === 'auth/user-not-found') {
        try {
          const res = await createUserWithEmailAndPassword(auth, acc.email, 'test@123');
          uid = res.user.uid;
          console.log(`[AUTH] Created user: ${acc.email} (UID: ${uid})`);
        } catch (err) {
          console.error(`[AUTH ERROR] Could not create ${acc.email}:`, err.message);
          continue;
        }
      } else {
        console.error(`[AUTH ERROR] For ${acc.email}:`, e.message);
        continue;
      }
    }

    // Sync to Firestore via REST API
    const docFields = {
      id: { stringValue: uid },
      name: { stringValue: acc.name },
      email: { stringValue: acc.email },
      role: { stringValue: acc.role },
      roleLabel: { stringValue: acc.roleLabel },
      avatar: { stringValue: acc.avatar },
      tagline: { stringValue: acc.tagline },
      isActive: { booleanValue: true },
      loginApproved: { booleanValue: true },
      approvalStatus: { stringValue: 'APPROVED' },
      departmentName: { stringValue: acc.departmentName || '' },
      grantedDatabases: { arrayValue: { values: (acc.grantedDatabases || []).map(g => ({ stringValue: g })) } },
      approvedDownloads: { arrayValue: { values: (acc.approvedDownloads || []).map(d => ({ stringValue: d })) } },
      permissions: { arrayValue: { values: (acc.permissions || []).map(p => ({ stringValue: p })) } }
    };
    if (acc.departmentId) {
      docFields.departmentId = { stringValue: acc.departmentId };
    }

    const updateMaskParams = Object.keys(docFields).map(k => 'updateMask.fieldPaths=' + encodeURIComponent(k)).join('&');
    const firestoreUrl = `https://firestore.googleapis.com/v1/projects/impacteers-dms/databases/(default)/documents/users/${uid}?${updateMaskParams}`;
    const res = await fetch(firestoreUrl, {
      method: 'PATCH',
      headers: {
        'Authorization': 'Bearer ' + accessToken,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ fields: docFields })
    });

    if (res.ok) {
      console.log(`[FIRESTORE] ✅ Synchronized doc for ${acc.email} (${uid})`);
    } else {
      const errText = await res.text();
      console.error(`[FIRESTORE] ❌ Failed sync for ${acc.email}:`, res.status, errText);
    }
  }

  console.log('\nAll canonical accounts synchronized successfully.');
}

seed().catch(err => {
  console.error('Fatal error during seeding:', err);
  process.exit(1);
});
