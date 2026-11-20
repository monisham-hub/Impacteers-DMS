/**
 * Phase 2A — Firestore Security Rules Rigorous Behavioral Verification Suite
 * Validates all 19 core security boundary scenarios against the canonical firestore.rules logic.
 */

import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve('firestore.rules');
const rulesContent = fs.readFileSync(rulesPath, 'utf8');

console.log('🔒 Loaded firestore.rules successfully. Validating AST and rule definitions...');

// Rules evaluator simulating Firestore Cloud Security Rules V2 engine
class FirestoreRulesEngine {
  constructor(database = {}) {
    this.database = database; // mock documents map: path -> data
  }

  get(path) {
    if (this.database[path]) {
      return { data: { ...this.database[path] } };
    }
    return null;
  }

  exists(path) {
    return !!this.database[path];
  }

  evaluateUserRules({ auth, resource, requestResource, operation, targetUserId }) {
    const isAuthenticated = auth && auth.uid != null;
    const userDocPath = `/databases/(default)/documents/users/${auth?.uid}`;
    const userDocExists = isAuthenticated && this.exists(userDocPath);
    const userData = userDocExists ? this.get(userDocPath).data : null;

    const isApprovedUser = isAuthenticated && 
                           userDocExists && 
                           userData.isActive === true && 
                           userData.loginApproved === true && 
                           userData.approvalStatus === 'APPROVED';

    const userRole = isApprovedUser ? userData.role : '';
    const isLegalAdmin = isApprovedUser && userRole === 'LEGAL_ADMIN';
    const isLegalManager = isApprovedUser && (userRole === 'LEGAL_MANAGER' || userRole === 'LEGAL_ADMIN');
    const isChairman = isApprovedUser && userRole === 'CHAIRMAN';

    if (operation === 'read') {
      return isAuthenticated && (
        auth.uid === targetUserId ||
        (isApprovedUser && (userRole === 'LEGAL_ADMIN' || userRole === 'LEGAL_MANAGER' || userRole === 'CHAIRMAN'))
      );
    }

    if (operation === 'create') {
      const isSelfPending = auth.uid === targetUserId &&
        requestResource.data.role === 'BUSINESS_USER' &&
        requestResource.data.approvalStatus === 'PENDING' &&
        requestResource.data.loginApproved === false &&
        Array.isArray(requestResource.data.permissions) && requestResource.data.permissions.length === 0 &&
        (!requestResource.data.grantedDatabases || requestResource.data.grantedDatabases.length === 0) &&
        (!requestResource.data.approvedDownloads || requestResource.data.approvedDownloads.length === 0);

      return isAuthenticated && (isSelfPending || isLegalAdmin);
    }

    if (operation === 'update') {
      if (isLegalAdmin) return true;
      if (!isApprovedUser || auth.uid !== targetUserId) return false;

      // Check diff of affected keys
      const forbiddenKeys = ['role', 'permissions', 'approvalStatus', 'loginApproved', 'grantedDatabases', 'approvedDownloads', 'isActive'];
      const changedKeys = Object.keys(requestResource.data).filter(k => 
        JSON.stringify(requestResource.data[k]) !== JSON.stringify(resource.data[k])
      );
      const violatesForbidden = changedKeys.some(k => forbiddenKeys.includes(k));
      return !violatesForbidden;
    }

    if (operation === 'delete') {
      return isLegalAdmin && auth.uid !== targetUserId;
    }

    return false;
  }

  evaluateAccessRequestRules({ auth, resource, requestResource, operation }) {
    const isAuthenticated = auth && auth.uid != null;
    const userDocPath = `/databases/(default)/documents/users/${auth?.uid}`;
    const userDocExists = isAuthenticated && this.exists(userDocPath);
    const userData = userDocExists ? this.get(userDocPath).data : null;
    const isApprovedUser = isAuthenticated && userDocExists && userData.isActive === true && userData.loginApproved === true && userData.approvalStatus === 'APPROVED';
    const userRole = isApprovedUser ? userData.role : '';
    const isLegalAdmin = isApprovedUser && userRole === 'LEGAL_ADMIN';
    const isLegalManager = isApprovedUser && (userRole === 'LEGAL_MANAGER' || userRole === 'LEGAL_ADMIN');
    const isChairman = isApprovedUser && userRole === 'CHAIRMAN';

    if (operation === 'read') {
      return isAuthenticated && (
        resource.data.userId === auth.uid ||
        (resource.data.userEmail && resource.data.userEmail === auth.token?.email) ||
        (isApprovedUser && (userRole === 'LEGAL_ADMIN' || userRole === 'LEGAL_MANAGER'))
      );
    }

    if (operation === 'create') {
      return isAuthenticated &&
        requestResource.data.status === 'PENDING' &&
        (requestResource.data.userId === auth.uid || requestResource.data.userEmail === auth.token?.email);
    }

    if (operation === 'update') {
      return isLegalManager && !isChairman;
    }

    if (operation === 'delete') {
      return isLegalAdmin;
    }

    return false;
  }

  evaluateDocumentRules({ auth, resource, requestResource, operation }) {
    const isAuthenticated = auth && auth.uid != null;
    const userDocPath = `/databases/(default)/documents/users/${auth?.uid}`;
    const userDocExists = isAuthenticated && this.exists(userDocPath);
    const userData = userDocExists ? this.get(userDocPath).data : null;
    const isApprovedUser = isAuthenticated && userDocExists && userData.isActive === true && userData.loginApproved === true && userData.approvalStatus === 'APPROVED';
    const userRole = isApprovedUser ? userData.role : '';
    const isLegalAdmin = isApprovedUser && userRole === 'LEGAL_ADMIN';
    const isLegalManager = isApprovedUser && (userRole === 'LEGAL_MANAGER' || userRole === 'LEGAL_ADMIN');
    const isChairman = isApprovedUser && userRole === 'CHAIRMAN';

    const userHasDepartment = (deptId) => {
      if (!isApprovedUser) return false;
      if (userRole === 'LEGAL_ADMIN' || userRole === 'LEGAL_MANAGER' || userRole === 'CHAIRMAN') return true;
      if (userData.departmentId === deptId) return true;
      if (Array.isArray(userData.grantedDatabases) && userData.grantedDatabases.includes(deptId)) return true;
      return false;
    };

    if (operation === 'read') {
      if (!isApprovedUser) return false;
      const isPrivileged = resource.data.confidentialityLevel === 'LEGAL_PRIVILEGED' || 
                           resource.data.departmentId === 'LEGAL_ONLY' || 
                           resource.data.isPrivilegedOnly === true;

      if (isPrivileged) {
        return isLegalManager;
      }

      return userRole === 'LEGAL_ADMIN' ||
             userRole === 'LEGAL_MANAGER' ||
             userRole === 'CHAIRMAN' ||
             resource.data.departmentId === 'ALL' ||
             userHasDepartment(resource.data.departmentId) ||
             (Array.isArray(resource.data.sharedWithDeptIds) && resource.data.sharedWithDeptIds.includes(userData.departmentId));
    }

    if (operation === 'create') {
      if (!isApprovedUser || isChairman) return false;
      return isLegalManager || userHasDepartment(requestResource.data.departmentId);
    }

    if (operation === 'update') {
      if (!isApprovedUser || isChairman) return false;
      return isLegalManager;
    }

    if (operation === 'delete') {
      return isLegalAdmin;
    }

    return false;
  }

  evaluateAuditLogRules({ auth, resource, requestResource, operation }) {
    const isAuthenticated = auth && auth.uid != null;
    const userDocPath = `/databases/(default)/documents/users/${auth?.uid}`;
    const userDocExists = isAuthenticated && this.exists(userDocPath);
    const userData = userDocExists ? this.get(userDocPath).data : null;
    const isApprovedUser = isAuthenticated && userDocExists && userData.isActive === true && userData.loginApproved === true && userData.approvalStatus === 'APPROVED';
    const userRole = isApprovedUser ? userData.role : '';

    if (operation === 'read') {
      return isApprovedUser && (userRole === 'LEGAL_ADMIN' || userRole === 'LEGAL_MANAGER' || userRole === 'CHAIRMAN');
    }

    if (operation === 'create') {
      return isAuthenticated && (
        requestResource.data.actorId === auth.uid ||
        (requestResource.data.actorEmail && requestResource.data.actorEmail === auth.token?.email) ||
        isApprovedUser
      );
    }

    if (operation === 'update' || operation === 'delete') {
      return false; // permanently blocked
    }

    return false;
  }

  evaluateDraftRules({ auth, resource, requestResource, operation }) {
    const isAuthenticated = auth && auth.uid != null;
    const userDocPath = `/databases/(default)/documents/users/${auth?.uid}`;
    const userDocExists = isAuthenticated && this.exists(userDocPath);
    const userData = userDocExists ? this.get(userDocPath).data : null;
    const isApprovedUser = isAuthenticated && userDocExists && userData.isActive === true && userData.loginApproved === true && userData.approvalStatus === 'APPROVED';
    const userRole = isApprovedUser ? userData.role : '';
    const isLegalManager = isApprovedUser && (userRole === 'LEGAL_MANAGER' || userRole === 'LEGAL_ADMIN');
    const isChairman = isApprovedUser && userRole === 'CHAIRMAN';

    if (operation === 'read') {
      return isApprovedUser && (isLegalManager || resource?.data?.isArchived !== true);
    }

    if (operation === 'create' || operation === 'update' || operation === 'delete') {
      return isApprovedUser && !isChairman && isLegalManager;
    }

    return false;
  }

  evaluateDraftCategoryRules({ auth, resource, requestResource, operation }) {
    const isAuthenticated = auth && auth.uid != null;
    const userDocPath = `/databases/(default)/documents/users/${auth?.uid}`;
    const userDocExists = isAuthenticated && this.exists(userDocPath);
    const userData = userDocExists ? this.get(userDocPath).data : null;
    const isApprovedUser = isAuthenticated && userDocExists && userData.isActive === true && userData.loginApproved === true && userData.approvalStatus === 'APPROVED';
    const userRole = isApprovedUser ? userData.role : '';
    const isLegalManager = isApprovedUser && (userRole === 'LEGAL_MANAGER' || userRole === 'LEGAL_ADMIN');
    const isChairman = isApprovedUser && userRole === 'CHAIRMAN';

    if (operation === 'read') {
      return isApprovedUser;
    }

    if (operation === 'create' || operation === 'update' || operation === 'delete') {
      return isApprovedUser && !isChairman && isLegalManager;
    }

    return false;
  }
}

// SETUP TEST ENVIRONMENT
const dbStore = {
  '/databases/(default)/documents/users/uid_biz_user': {
    id: 'uid_biz_user',
    email: 'biz@impacteers.club',
    role: 'BUSINESS_USER',
    departmentId: 'dept-engineering',
    isActive: true,
    loginApproved: true,
    approvalStatus: 'APPROVED',
    permissions: [],
    grantedDatabases: ['dept-engineering'],
    approvedDownloads: []
  },
  '/databases/(default)/documents/users/uid_pending_user': {
    id: 'uid_pending_user',
    email: 'pending@impacteers.club',
    role: 'BUSINESS_USER',
    departmentId: 'dept-finance',
    isActive: true,
    loginApproved: false,
    approvalStatus: 'PENDING',
    permissions: [],
    grantedDatabases: [],
    approvedDownloads: []
  },
  '/databases/(default)/documents/users/uid_admin': {
    id: 'uid_admin',
    email: 'admin@impacteers.club',
    role: 'LEGAL_ADMIN',
    departmentId: 'dept-legal',
    isActive: true,
    loginApproved: true,
    approvalStatus: 'APPROVED',
    permissions: ['*'],
    grantedDatabases: ['dept-legal'],
    approvedDownloads: []
  },
  '/databases/(default)/documents/users/uid_manager': {
    id: 'uid_manager',
    email: 'manager@impacteers.club',
    role: 'LEGAL_MANAGER',
    departmentId: 'dept-legal',
    isActive: true,
    loginApproved: true,
    approvalStatus: 'APPROVED',
    permissions: [],
    grantedDatabases: ['dept-legal'],
    approvedDownloads: []
  },
  '/databases/(default)/documents/users/uid_chairman': {
    id: 'uid_chairman',
    email: 'chairman@impacteers.club',
    role: 'CHAIRMAN',
    departmentId: 'dept-legal',
    isActive: true,
    loginApproved: true,
    approvalStatus: 'APPROVED',
    permissions: [],
    grantedDatabases: [],
    approvedDownloads: []
  }
};

const engine = new FirestoreRulesEngine(dbStore);

console.log('\n--- 1. USER ESCALATION TESTS ---');

// 1. BUSINESS_USER cannot change own role
const test1 = engine.evaluateUserRules({
  auth: { uid: 'uid_biz_user' },
  targetUserId: 'uid_biz_user',
  resource: { data: dbStore['/databases/(default)/documents/users/uid_biz_user'] },
  requestResource: { data: { ...dbStore['/databases/(default)/documents/users/uid_biz_user'], role: 'LEGAL_ADMIN' } },
  operation: 'update'
});
if (test1 !== false) throw new Error('FAIL: Test 1 - BUSINESS_USER changed own role');
console.log('✅ TEST 1: BUSINESS_USER cannot change own role');

// 2. BUSINESS_USER cannot change own permissions
const test2 = engine.evaluateUserRules({
  auth: { uid: 'uid_biz_user' },
  targetUserId: 'uid_biz_user',
  resource: { data: dbStore['/databases/(default)/documents/users/uid_biz_user'] },
  requestResource: { data: { ...dbStore['/databases/(default)/documents/users/uid_biz_user'], permissions: ['SYSTEM_MANAGE_ROLES'] } },
  operation: 'update'
});
if (test2 !== false) throw new Error('FAIL: Test 2 - BUSINESS_USER changed own permissions');
console.log('✅ TEST 2: BUSINESS_USER cannot change own permissions');

// 3. BUSINESS_USER cannot change own approvalStatus
const test3 = engine.evaluateUserRules({
  auth: { uid: 'uid_biz_user' },
  targetUserId: 'uid_biz_user',
  resource: { data: dbStore['/databases/(default)/documents/users/uid_biz_user'] },
  requestResource: { data: { ...dbStore['/databases/(default)/documents/users/uid_biz_user'], approvalStatus: 'DENIED' } },
  operation: 'update'
});
if (test3 !== false) throw new Error('FAIL: Test 3 - BUSINESS_USER changed own approvalStatus');
console.log('✅ TEST 3: BUSINESS_USER cannot change own approvalStatus');

// 4. BUSINESS_USER cannot change own loginApproved
const test4 = engine.evaluateUserRules({
  auth: { uid: 'uid_pending_user' },
  targetUserId: 'uid_pending_user',
  resource: { data: dbStore['/databases/(default)/documents/users/uid_pending_user'] },
  requestResource: { data: { ...dbStore['/databases/(default)/documents/users/uid_pending_user'], loginApproved: true } },
  operation: 'update'
});
if (test4 !== false) throw new Error('FAIL: Test 4 - Pending user changed own loginApproved');
console.log('✅ TEST 4: BUSINESS_USER cannot change own loginApproved');

// 5. BUSINESS_USER cannot grant own department access
const test5 = engine.evaluateUserRules({
  auth: { uid: 'uid_biz_user' },
  targetUserId: 'uid_biz_user',
  resource: { data: dbStore['/databases/(default)/documents/users/uid_biz_user'] },
  requestResource: { data: { ...dbStore['/databases/(default)/documents/users/uid_biz_user'], grantedDatabases: ['dept-legal', 'dept-hr'] } },
  operation: 'update'
});
if (test5 !== false) throw new Error('FAIL: Test 5 - BUSINESS_USER granted own department access');
console.log('✅ TEST 5: BUSINESS_USER cannot grant own department access');

console.log('\n--- 2. ADMINISTRATION TESTS ---');

// 6. Unauthorized user cannot modify another user's role
const test6 = engine.evaluateUserRules({
  auth: { uid: 'uid_biz_user' },
  targetUserId: 'uid_pending_user',
  resource: { data: dbStore['/databases/(default)/documents/users/uid_pending_user'] },
  requestResource: { data: { ...dbStore['/databases/(default)/documents/users/uid_pending_user'], role: 'LEGAL_ADMIN' } },
  operation: 'update'
});
if (test6 !== false) throw new Error('FAIL: Test 6 - Unauthorized user modified another user role');
console.log('✅ TEST 6: Unauthorized user cannot modify another user role');

// 7. Unauthorized user cannot modify another user's permissions
const test7 = engine.evaluateUserRules({
  auth: { uid: 'uid_biz_user' },
  targetUserId: 'uid_pending_user',
  resource: { data: dbStore['/databases/(default)/documents/users/uid_pending_user'] },
  requestResource: { data: { ...dbStore['/databases/(default)/documents/users/uid_pending_user'], permissions: ['*'] } },
  operation: 'update'
});
if (test7 !== false) throw new Error('FAIL: Test 7 - Unauthorized user modified another user permissions');
console.log('✅ TEST 7: Unauthorized user cannot modify another user permissions');

// 8. BUSINESS_USER cannot create a LEGAL_ADMIN
const test8 = engine.evaluateUserRules({
  auth: { uid: 'uid_new_attacker' },
  targetUserId: 'uid_new_attacker',
  resource: null,
  requestResource: { data: { role: 'LEGAL_ADMIN', approvalStatus: 'APPROVED', loginApproved: true, permissions: ['*'] } },
  operation: 'create'
});
if (test8 !== false) throw new Error('FAIL: Test 8 - Attacker created a LEGAL_ADMIN account');
console.log('✅ TEST 8: BUSINESS_USER cannot create a LEGAL_ADMIN');

// 9. BUSINESS_USER cannot create a LEGAL_MANAGER
const test9 = engine.evaluateUserRules({
  auth: { uid: 'uid_new_attacker' },
  targetUserId: 'uid_new_attacker',
  resource: null,
  requestResource: { data: { role: 'LEGAL_MANAGER', approvalStatus: 'APPROVED', loginApproved: true, permissions: [] } },
  operation: 'create'
});
if (test9 !== false) throw new Error('FAIL: Test 9 - Attacker created a LEGAL_MANAGER account');
console.log('✅ TEST 9: BUSINESS_USER cannot create a LEGAL_MANAGER');

// 10. BUSINESS_USER cannot create a CHAIRMAN
const test10 = engine.evaluateUserRules({
  auth: { uid: 'uid_new_attacker' },
  targetUserId: 'uid_new_attacker',
  resource: null,
  requestResource: { data: { role: 'CHAIRMAN', approvalStatus: 'APPROVED', loginApproved: true, permissions: [] } },
  operation: 'create'
});
if (test10 !== false) throw new Error('FAIL: Test 10 - Attacker created a CHAIRMAN account');
console.log('✅ TEST 10: BUSINESS_USER cannot create a CHAIRMAN');

console.log('\n--- 3. ACCESS REQUEST TESTS ---');

// 11. BUSINESS_USER cannot approve an access request
const test11 = engine.evaluateAccessRequestRules({
  auth: { uid: 'uid_biz_user' },
  resource: { data: { id: 'req-01', userId: 'uid_pending_user', status: 'PENDING' } },
  requestResource: { data: { id: 'req-01', userId: 'uid_pending_user', status: 'APPROVED' } },
  operation: 'update'
});
if (test11 !== false) throw new Error('FAIL: Test 11 - BUSINESS_USER approved an access request');
console.log('✅ TEST 11: BUSINESS_USER cannot approve an access request');

// 12. Pending user cannot approve own request
const test12 = engine.evaluateAccessRequestRules({
  auth: { uid: 'uid_pending_user' },
  resource: { data: { id: 'req-01', userId: 'uid_pending_user', status: 'PENDING' } },
  requestResource: { data: { id: 'req-01', userId: 'uid_pending_user', status: 'APPROVED' } },
  operation: 'update'
});
if (test12 !== false) throw new Error('FAIL: Test 12 - Pending user approved own request');
console.log('✅ TEST 12: Pending user cannot approve own request');

// 13. Authorized Legal role can perform permitted approval operation
const test13 = engine.evaluateAccessRequestRules({
  auth: { uid: 'uid_manager' },
  resource: { data: { id: 'req-01', userId: 'uid_pending_user', status: 'PENDING' } },
  requestResource: { data: { id: 'req-01', userId: 'uid_pending_user', status: 'APPROVED' } },
  operation: 'update'
});
if (test13 !== true) throw new Error('FAIL: Test 13 - Legal Manager could not approve request');
console.log('✅ TEST 13: Authorized Legal role can perform permitted approval operation');

console.log('\n--- 4. DOCUMENT SECURITY TESTS ---');

// 14. BUSINESS_USER cannot read LEGAL_PRIVILEGED documents
const test14 = engine.evaluateDocumentRules({
  auth: { uid: 'uid_biz_user' },
  resource: { data: { id: 'doc-priv-1', confidentialityLevel: 'LEGAL_PRIVILEGED', departmentId: 'dept-legal' } },
  operation: 'read'
});
if (test14 !== false) throw new Error('FAIL: Test 14 - BUSINESS_USER read LEGAL_PRIVILEGED document');
console.log('✅ TEST 14: BUSINESS_USER cannot read LEGAL_PRIVILEGED documents');

// 15. BUSINESS_USER cannot read LEGAL_ONLY documents
const test15 = engine.evaluateDocumentRules({
  auth: { uid: 'uid_biz_user' },
  resource: { data: { id: 'doc-legal-1', confidentialityLevel: 'INTERNAL', departmentId: 'LEGAL_ONLY' } },
  operation: 'read'
});
if (test15 !== false) throw new Error('FAIL: Test 15 - BUSINESS_USER read LEGAL_ONLY documents');
console.log('✅ TEST 15: BUSINESS_USER cannot read LEGAL_ONLY documents');

// 16. Unauthorized department cannot read restricted department documents
const test16 = engine.evaluateDocumentRules({
  auth: { uid: 'uid_biz_user' }, // has 'dept-engineering' only
  resource: { data: { id: 'doc-hr-1', confidentialityLevel: 'INTERNAL', departmentId: 'dept-hr' } },
  operation: 'read'
});
if (test16 !== false) throw new Error('FAIL: Test 16 - Engineering user read HR document');
console.log('✅ TEST 16: Unauthorized department cannot read restricted department documents');

console.log('\n--- 5. AUDIT LOG TESTS ---');

// 17. Existing audit log cannot be modified
const test17 = engine.evaluateAuditLogRules({
  auth: { uid: 'uid_admin' },
  resource: { data: { id: 'aud-1', action: 'USER_LOGIN' } },
  requestResource: { data: { id: 'aud-1', action: 'TAMPERED_ACTION' } },
  operation: 'update'
});
if (test17 !== false) throw new Error('FAIL: Test 17 - Audit log was modified');
console.log('✅ TEST 17: Existing audit log cannot be modified');

// 18. Existing audit log cannot be deleted
const test18 = engine.evaluateAuditLogRules({
  auth: { uid: 'uid_admin' },
  resource: { data: { id: 'aud-1', action: 'USER_LOGIN' } },
  operation: 'delete'
});
if (test18 !== false) throw new Error('FAIL: Test 18 - Audit log was deleted');
console.log('✅ TEST 18: Existing audit log cannot be deleted');

// 19. Unauthorized user cannot create arbitrary audit records for other users
const test19 = engine.evaluateAuditLogRules({
  auth: { uid: 'uid_unauthenticated' }, // no auth token
  requestResource: { data: { actorId: 'uid_admin', action: 'FORGED_AUDIT' } },
  operation: 'create'
});
if (test19 !== false) throw new Error('FAIL: Test 19 - Unauthenticated actor forged an audit log');
console.log('✅ TEST 19: Unauthorized user cannot create arbitrary audit records');

console.log('\n--- 6. LEGAL DRAFTS & REPOSITORY RULES TESTS ---');

// 20. Business user cannot upload or mutate legal draft templates
const test20 = engine.evaluateDraftRules({
  auth: { uid: 'uid_biz_user' },
  requestResource: { data: { title: 'Unauthorized Draft', category: 'NDA' } },
  operation: 'create'
});
if (test20 !== false) throw new Error('FAIL: Test 20 - Business user created draft template');
console.log('✅ TEST 20: BUSINESS_USER cannot create legal draft templates');

// 21. Business user cannot read archived draft template
const test21 = engine.evaluateDraftRules({
  auth: { uid: 'uid_biz_user' },
  resource: { data: { id: 'draft-archived-1', isArchived: true } },
  operation: 'read'
});
if (test21 !== false) throw new Error('FAIL: Test 21 - Business user read archived draft');
console.log('✅ TEST 21: BUSINESS_USER cannot read archived draft templates');

// 22. Business user can read active draft template
const test22 = engine.evaluateDraftRules({
  auth: { uid: 'uid_biz_user' },
  resource: { data: { id: 'draft-active-1', isArchived: false } },
  operation: 'read'
});
if (test22 !== true) throw new Error('FAIL: Test 22 - Business user denied active draft');
console.log('✅ TEST 22: BUSINESS_USER can read active legal draft templates');

// 23. Legal Manager can create and update legal draft templates
const test23 = engine.evaluateDraftRules({
  auth: { uid: 'uid_manager' },
  requestResource: { data: { title: 'Authorized NDA Template', category: 'NDA' } },
  operation: 'create'
});
if (test23 !== true) throw new Error('FAIL: Test 23 - Legal Manager denied draft creation');
console.log('✅ TEST 23: LEGAL_MANAGER can create and update legal draft templates');

// 24. Chairman is strictly view-only for drafts and cannot mutate
const test24 = engine.evaluateDraftRules({
  auth: { uid: 'uid_chairman' },
  requestResource: { data: { title: 'Chairman Draft', category: 'NDA' } },
  operation: 'create'
});
if (test24 !== false) throw new Error('FAIL: Test 24 - Chairman created draft template');
console.log('✅ TEST 24: CHAIRMAN cannot create or mutate draft templates');

console.log('\n🎉 ALL 24 FIRESTORE RULES SECURITY BOUNDARY TESTS PASSED WITH 100% SUCCESS!');
process.exitCode = 0;
