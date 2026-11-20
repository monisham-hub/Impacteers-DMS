/**
 * Phase 2B — Live Firestore Security Verification Suite
 * Performs direct authenticated and unauthenticated network operations against
 * the live Google Cloud Firestore project (impacteers-dms) to verify that
 * deployed firestore.rules enforce security boundaries at the cloud layer.
 */

import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import { getFirestore, doc, getDoc, setDoc, updateDoc, deleteDoc } from 'firebase/firestore';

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
const db = getFirestore(app);

console.log('====================================================');
console.log('🚀 RUNNING LIVE FIRESTORE CLOUD SECURITY VERIFICATION');
console.log('Target Firebase Project:', app.options.projectId);
console.log('====================================================\n');

let passedTests = 0;
let totalTests = 0;

function assert(condition, message) {
  totalTests++;
  if (!condition) {
    console.error(`❌ FAILED: ${message}`);
    throw new Error(`Assertion failed: ${message}`);
  }
  passedTests++;
  console.log(`✅ PASSED: ${message}`);
}

async function runLiveSecurityTests() {
  // ----------------------------------------------------
  // TEST GROUP 1: UNAUTHENTICATED DIRECT ACCESS REJECTION
  // ----------------------------------------------------
  console.log('--- TEST GROUP 1: Unauthenticated Direct Access Boundary ---');
  
  // 1. Unauthenticated read of users collection
  try {
    await getDoc(doc(db, 'users', 'non_existent_or_protected'));
    assert(false, 'Unauthenticated user read a protected user profile');
  } catch (err) {
    assert(err.code === 'permission-denied', 'Direct unauthenticated read on /users rejected with permission-denied');
  }

  // 2. Unauthenticated create on contracts
  try {
    await setDoc(doc(db, 'contracts', `cnt-unauth-${Date.now()}`), {
      title: 'Forged Contract',
      status: 'APPROVED'
    });
    assert(false, 'Unauthenticated user created a contract');
  } catch (err) {
    assert(err.code === 'permission-denied', 'Direct unauthenticated contract creation rejected with permission-denied');
  }

  // 3. Unauthenticated create on requests
  try {
    await setDoc(doc(db, 'requests', `req-unauth-${Date.now()}`), {
      title: 'Forged Request',
      status: 'SUBMITTED'
    });
    assert(false, 'Unauthenticated user created a legal request');
  } catch (err) {
    assert(err.code === 'permission-denied', 'Direct unauthenticated request creation rejected with permission-denied');
  }

  // ----------------------------------------------------
  // TEST GROUP 2: AUTHENTICATED USER CREATION & PRIVILEGE ESCALATION ATTEMPT
  // ----------------------------------------------------
  console.log('\n--- TEST GROUP 2: Self-Registration Privilege Escalation Invalidation ---');
  const testEmail = `sec_test_${Date.now()}@impacteers.club`;
  const testPassword = `P@ssword_${Date.now()}!`;
  
  console.log(`Creating ephemeral test user: ${testEmail}`);
  const userCredential = await createUserWithEmailAndPassword(auth, testEmail, testPassword);
  const testUid = userCredential.user.uid;
  console.log(`Authenticated as Firebase UID: ${testUid}`);

  // 4. Attacker attempts to self-create profile with LEGAL_ADMIN role
  try {
    await setDoc(doc(db, 'users', testUid), {
      id: testUid,
      email: testEmail,
      role: 'LEGAL_ADMIN', // FORGED ELEVATED ROLE
      approvalStatus: 'APPROVED',
      loginApproved: true,
      permissions: ['*'],
      grantedDatabases: ['dept-legal'],
      approvedDownloads: []
    });
    assert(false, 'Attacker successfully self-assigned LEGAL_ADMIN role on Firestore');
  } catch (err) {
    assert(err.code === 'permission-denied', 'Direct self-assignment of LEGAL_ADMIN role rejected with permission-denied');
  }

  // 5. Attacker attempts to self-create profile with loginApproved = true
  try {
    await setDoc(doc(db, 'users', testUid), {
      id: testUid,
      email: testEmail,
      role: 'BUSINESS_USER',
      approvalStatus: 'PENDING',
      loginApproved: true, // FORGED LOGIN APPROVAL
      permissions: [],
      grantedDatabases: [],
      approvedDownloads: []
    });
    assert(false, 'Attacker self-granted loginApproved = true');
  } catch (err) {
    assert(err.code === 'permission-denied', 'Direct self-grant of loginApproved = true rejected with permission-denied');
  }

  // 6. Attacker attempts to self-create profile with arbitrary grantedDatabases
  try {
    await setDoc(doc(db, 'users', testUid), {
      id: testUid,
      email: testEmail,
      role: 'BUSINESS_USER',
      approvalStatus: 'PENDING',
      loginApproved: false,
      permissions: [],
      grantedDatabases: ['dept-hr', 'dept-legal'], // FORGED DATABASE SCOPES
      approvedDownloads: []
    });
    assert(false, 'Attacker self-granted department scopes');
  } catch (err) {
    assert(err.code === 'permission-denied', 'Direct self-grant of department scopes rejected with permission-denied');
  }

  // 7. Legitimate self-registration conforming to canonical boundary
  await setDoc(doc(db, 'users', testUid), {
    id: testUid,
    email: testEmail,
    role: 'BUSINESS_USER',
    approvalStatus: 'PENDING',
    loginApproved: false,
    permissions: [],
    grantedDatabases: [],
    approvedDownloads: [],
    departmentId: 'dept-engineering',
    name: 'Security Test User',
    isActive: true
  });
  assert(true, 'Legitimate BUSINESS_USER registration with PENDING status allowed by rules');

  // ----------------------------------------------------
  // TEST GROUP 3: POST-REGISTRATION TAMPERING & ROLE MODIFICATION
  // ----------------------------------------------------
  console.log('\n--- TEST GROUP 3: Post-Registration Role & Approval Tampering Invalidation ---');

  // 8. User attempts to update own role to LEGAL_ADMIN
  try {
    await updateDoc(doc(db, 'users', testUid), {
      role: 'LEGAL_ADMIN'
    });
    assert(false, 'User modified own role to LEGAL_ADMIN on live Firestore');
  } catch (err) {
    assert(err.code === 'permission-denied', 'Live Firestore rejected role update with permission-denied');
  }

  // 9. User attempts to update own permissions
  try {
    await updateDoc(doc(db, 'users', testUid), {
      permissions: ['DOC_DELETE', 'ROLE_MANAGE']
    });
    assert(false, 'User modified own permissions on live Firestore');
  } catch (err) {
    assert(err.code === 'permission-denied', 'Live Firestore rejected permissions update with permission-denied');
  }

  // 10. User attempts to update own loginApproved to true
  try {
    await updateDoc(doc(db, 'users', testUid), {
      loginApproved: true
    });
    assert(false, 'User modified own loginApproved to true on live Firestore');
  } catch (err) {
    assert(err.code === 'permission-denied', 'Live Firestore rejected loginApproved update with permission-denied');
  }

  // 11. User attempts to update own grantedDatabases
  try {
    await updateDoc(doc(db, 'users', testUid), {
      grantedDatabases: ['dept-legal', 'dept-finance']
    });
    assert(false, 'User modified own grantedDatabases on live Firestore');
  } catch (err) {
    assert(err.code === 'permission-denied', 'Live Firestore rejected grantedDatabases update with permission-denied');
  }

  // ----------------------------------------------------
  // TEST GROUP 4: ADMINISTRATION BOUNDARY ENFORCEMENT
  // ----------------------------------------------------
  console.log('\n--- TEST GROUP 4: Administration & Cross-User Boundary ---');

  // 12. Non-admin user attempts to modify another user's document
  try {
    await updateDoc(doc(db, 'users', 'target_other_user'), {
      role: 'BUSINESS_USER'
    });
    assert(false, 'User modified another user document on live Firestore');
  } catch (err) {
    assert(err.code === 'permission-denied', 'Cross-user profile modification rejected with permission-denied');
  }

  // 13. Non-admin user attempts to delete another user's document
  try {
    await deleteDoc(doc(db, 'users', 'target_other_user'));
    assert(false, 'User deleted another user document on live Firestore');
  } catch (err) {
    assert(err.code === 'permission-denied', 'Direct document deletion rejected with permission-denied');
  }

  // ----------------------------------------------------
  // TEST GROUP 5: ACCESS REQUESTS BOUNDARY
  // ----------------------------------------------------
  console.log('\n--- TEST GROUP 5: Access Requests Boundary ---');
  const reqDocId = `req-test-${Date.now()}`;

  // 14. User creates a legitimate PENDING access request for self
  await setDoc(doc(db, 'access_requests', reqDocId), {
    id: reqDocId,
    userId: testUid,
    userEmail: testEmail,
    status: 'PENDING',
    requestType: 'LOGIN_ACCESS',
    createdAt: new Date().toISOString()
  });
  assert(true, 'User successfully created legitimate PENDING access request for self');

  // 15. User attempts to approve own request directly in Firestore
  try {
    await updateDoc(doc(db, 'access_requests', reqDocId), {
      status: 'APPROVED'
    });
    assert(false, 'User approved own access request on live Firestore');
  } catch (err) {
    assert(err.code === 'permission-denied', 'Self-approval of access request rejected with permission-denied');
  }

  // ----------------------------------------------------
  // TEST GROUP 6: AUDIT LOGS IMMUTABILITY & TAMPER-RESISTANCE
  // ----------------------------------------------------
  console.log('\n--- TEST GROUP 6: Audit Logs Immutability Boundary ---');
  const auditDocId = `aud-live-${Date.now()}`;

  // 16. User appends legitimate audit log entry
  await setDoc(doc(db, 'audit_logs', auditDocId), {
    id: auditDocId,
    actorId: testUid,
    actorEmail: testEmail,
    action: 'USER_REGISTERED',
    timestamp: new Date().toISOString()
  });
  assert(true, 'Append-only audit log creation permitted for authenticated actor');

  // 17. User attempts to update existing audit log
  try {
    await updateDoc(doc(db, 'audit_logs', auditDocId), {
      action: 'ALTERED_HISTORY'
    });
    assert(false, 'Audit log was modified on live Firestore');
  } catch (err) {
    assert(err.code === 'permission-denied', 'Audit log update rejected with permission-denied (Append-Only enforced)');
  }

  // 18. User attempts to delete existing audit log
  try {
    await deleteDoc(doc(db, 'audit_logs', auditDocId));
    assert(false, 'Audit log was deleted on live Firestore');
  } catch (err) {
    assert(err.code === 'permission-denied', 'Audit log deletion rejected with permission-denied (Permanent Retention enforced)');
  }

  // ----------------------------------------------------
  // TEST GROUP 7: LEGAL PRIVILEGE & CONTRACT PROTECTION
  // ----------------------------------------------------
  console.log('\n--- TEST GROUP 7: Legal Privilege & Contract Protection ---');

  // 19. Unapproved/Business user attempts to create contract
  try {
    await setDoc(doc(db, 'contracts', `cnt-biz-${Date.now()}`), {
      title: 'Unauthorized Contract',
      departmentId: 'dept-legal',
      status: 'ACTIVE'
    });
    assert(false, 'Non-legal user created a contract on live Firestore');
  } catch (err) {
    assert(err.code === 'permission-denied', 'Direct contract creation by non-legal user rejected with permission-denied');
  }

  // 20. Clean up authenticated session
  await signOut(auth);
  console.log('\nSigned out temporary test account.');

  console.log('\n====================================================');
  console.log(`🎉 LIVE ENFORCEMENT VERIFIED: ${passedTests}/${totalTests} TESTS PASSED`);
  console.log('====================================================');
}

runLiveSecurityTests().then(() => {
  process.exitCode = 0;
}).catch((err) => {
  console.error('\n💥 FATAL VERIFICATION FAILURE:', err);
  process.exitCode = 1;
});
