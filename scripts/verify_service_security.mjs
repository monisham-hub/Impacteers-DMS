/**
 * Impacteers DMS — Phase 4 Service Layer Security Verification
 * Verifies direct service-level invocation protection across all data access services:
 * - requestService.js
 * - documentService.js
 * - contractService.js
 * - authService.js
 * - accessRequestService.js
 * - auditService.js
 * - notificationService.js
 * - reportService.js
 */

// Setup minimal browser mocks for Node environment
const storage = new Map();
global.localStorage = {
  getItem: (k) => storage.get(k) || null,
  setItem: (k, v) => storage.set(k, String(v)),
  removeItem: (k) => storage.delete(k),
  clear: () => storage.clear()
};
global.window = {
  dispatchEvent: () => true,
  addEventListener: () => {},
  location: { hash: '' }
};
global.CustomEvent = class {
  constructor(type, detail) {
    this.type = type;
    this.detail = detail;
  }
};

const { authService } = await import('../src/js/services/authService.js');
const { requestService } = await import('../src/js/services/requestService.js');
const { documentService } = await import('../src/js/services/documentService.js');
const { contractService } = await import('../src/js/services/contractService.js');
const { accessRequestService } = await import('../src/js/services/accessRequestService.js');
const { auditService } = await import('../src/js/services/auditService.js');
const { notificationService } = await import('../src/js/services/notificationService.js');
const { reportService } = await import('../src/js/services/reportService.js');
const { db } = await import('../src/js/db.js');
const { USER_ROLES, PERMISSIONS } = await import('../src/js/constants.js');

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`✅ PASSED: ${message}`);
    passed++;
  } else {
    console.error(`❌ FAILED: ${message}`);
    failed++;
  }
}

function expectThrow(fn, expectedMsgPart, testName) {
  try {
    fn();
    console.error(`❌ FAILED: ${testName} (Expected exception but operation succeeded)`);
    failed++;
  } catch (err) {
    if (!expectedMsgPart || err.message.toLowerCase().includes(expectedMsgPart.toLowerCase())) {
      console.log(`✅ PASSED: ${testName}`);
      passed++;
    } else {
      console.error(`❌ FAILED: ${testName} (Unexpected error message: "${err.message}")`);
      failed++;
    }
  }
}

console.log('====================================================');
console.log('🛡️ RUNNING PHASE 4 SERVICE LAYER SECURITY VERIFICATION');
console.log('====================================================\n');

// SETUP BASELINE MOCK USERS
const testBusinessUser = {
  id: 'usr-biz-phase4',
  name: 'Biz User',
  email: 'biz.phase4@impacteers.club',
  role: USER_ROLES.BUSINESS_USER,
  roleLabel: 'Business User',
  departmentId: 'dept-engineering',
  departmentName: 'Engineering',
  isActive: true,
  loginApproved: true,
  approvalStatus: 'APPROVED',
  permissions: ['VIEW_REQUESTS', 'CREATE_REQUESTS', 'VIEW_DOCUMENTS', 'UPLOAD_DOCUMENTS'],
  grantedDatabases: ['dept-engineering']
};

const testChairmanUser = {
  id: 'usr-chair-phase4',
  name: 'Chairman User',
  email: 'chair.phase4@impacteers.club',
  role: USER_ROLES.CHAIRMAN,
  roleLabel: 'Chairman',
  departmentId: 'dept-executive',
  departmentName: 'Executive',
  isActive: true,
  loginApproved: true,
  approvalStatus: 'APPROVED',
  permissions: ['VIEW_REQUESTS', 'VIEW_DOCUMENTS', 'VIEW_CONTRACTS', 'VIEW_REPORTS', 'VIEW_AUDIT_LOGS'],
  grantedDatabases: []
};

const testLegalManager = {
  id: 'usr-manager-phase4',
  name: 'Legal Manager',
  email: 'manager.phase4@impacteers.club',
  role: USER_ROLES.LEGAL_MANAGER,
  roleLabel: 'Legal Manager',
  departmentId: 'dept-legal',
  departmentName: 'Legal',
  isActive: true,
  loginApproved: true,
  approvalStatus: 'APPROVED',
  permissions: ['*'],
  grantedDatabases: []
};

// Seed into db.data.users
db.data.users = db.data.users.filter(u => !u.id.includes('phase4'));
db.data.users.push(testBusinessUser, testChairmanUser, testLegalManager);

// Seed a test contract
const testContract = {
  id: 'cnt-phase4-test',
  contractId: 'CNT-2026-0001',
  name: 'Vendor Services Agreement',
  departmentId: 'dept-engineering',
  status: 'ACTIVE',
  isArchived: false
};
db.data.contracts = db.data.contracts || [];
db.data.contracts.push(testContract);

console.log('--- TEST GROUP 1: Contract Service Direct Invocation Risks ---');
authService.currentUser = testBusinessUser;
expectThrow(
  () => contractService.createContract({ name: 'Test Contract', departmentId: 'dept-engineering', counterparty: 'Acme Corp' }),
  'unauthorized',
  'Business User direct call to contractService.createContract() rejected'
);

authService.currentUser = testChairmanUser;
expectThrow(
  () => contractService.createContract({ name: 'Test Contract', departmentId: 'dept-engineering', counterparty: 'Acme Corp' }),
  'unauthorized',
  'Chairman direct call to contractService.createContract() rejected (Strict View-Only)'
);

authService.currentUser = testBusinessUser;
expectThrow(
  () => contractService.updateContractStatus('cnt-phase4-test', 'TERMINATED'),
  'unauthorized',
  'Business User direct call to contractService.updateContractStatus() rejected'
);

console.log('\n--- TEST GROUP 2: Document Service Direct Invocation Risks ---');
authService.currentUser = testBusinessUser;
expectThrow(
  () => documentService.deleteDocument('doc-001'),
  'unauthorized',
  'Business User direct call to documentService.deleteDocument() rejected'
);

expectThrow(
  () => documentService.deleteAllDocuments(),
  'unauthorized',
  'Business User direct call to documentService.deleteAllDocuments() rejected'
);

expectThrow(
  () => documentService.archiveDocument('doc-001'),
  'unauthorized',
  'Business User direct call to documentService.archiveDocument() rejected'
);

expectThrow(
  () => documentService.uploadDocument({ title: 'Rogue Doc', departmentId: 'dept-finance', fileName: 'rogue.pdf' }),
  'own department',
  'Business User uploadDocument() for foreign department rejected'
);

expectThrow(
  () => documentService.addVaultDocument({ title: 'Rogue Vault Doc', documentType: 'Agreement', fileName: 'vault.pdf' }),
  'unauthorized',
  'Business User direct call to documentService.addVaultDocument() rejected'
);

console.log('\n--- TEST GROUP 3: Request Service Direct Invocation Risks ---');
authService.currentUser = testChairmanUser;
expectThrow(
  () => requestService.createRequest({ title: 'Chairman Request', requestType: 'Draft a Document', requiredByDate: '2026-10-10', description: 'Test' }),
  'unauthorized',
  'Chairman direct call to requestService.createRequest() rejected (Strict View-Only)'
);

authService.currentUser = testBusinessUser;
expectThrow(
  () => requestService.acceptRequest('req-001'),
  'unauthorized',
  'Business User direct call to requestService.acceptRequest() rejected'
);

expectThrow(
  () => requestService.rejectRequest('req-001', 'Invalid'),
  'unauthorized',
  'Business User direct call to requestService.rejectRequest() rejected'
);

expectThrow(
  () => requestService.rescheduleRequest('req-001', { proposedDate: '2026-11-01', reason: 'Later' }),
  'unauthorized',
  'Business User direct call to requestService.rescheduleRequest() rejected'
);

expectThrow(
  () => requestService.uploadReviewedDocument('req-001', { name: 'reviewed.pdf' }),
  'unauthorized',
  'Business User direct call to requestService.uploadReviewedDocument() rejected'
);

expectThrow(
  () => requestService.markCompleted('req-001'),
  'unauthorized',
  'Business User direct call to requestService.markCompleted() rejected'
);

// Setup a private request in another department
const foreignReq = {
  id: 'req-finance-private',
  requestId: 'LEG-2026-9999',
  title: 'Secret Finance Acquisition',
  departmentId: 'dept-finance',
  requestorId: 'usr-finance-specialist',
  status: 'RESCHEDULED',
  rescheduleProposal: { proposedDate: '2026-12-01', reason: 'Year end' }
};
db.data.requests.push(foreignReq);

authService.currentUser = testBusinessUser; // Engineering department
expectThrow(
  () => requestService.addComment('req-finance-private', 'Sneaky Comment'),
  'access denied',
  'Business User cannot addComment() on another department request'
);

expectThrow(
  () => requestService.respondToReschedule('req-finance-private', { action: 'ACCEPT' }),
  'access denied',
  'Business User cannot respondToReschedule() on another department request'
);

expectThrow(
  () => requestService.uploadFinalSignedDocument('req-finance-private', { name: 'signed.pdf' }),
  'access denied',
  'Business User cannot uploadFinalSignedDocument() on another department request'
);

console.log('\n--- TEST GROUP 4: User & Access Management Direct Invocation Risks ---');
authService.currentUser = testBusinessUser;
expectThrow(
  () => authService.updateUser(testBusinessUser.id, { role: USER_ROLES.LEGAL_ADMIN }),
  'unauthorized',
  'Business User self-escalation to LEGAL_ADMIN via updateUser() rejected'
);

expectThrow(
  () => authService.updateUser(testBusinessUser.id, { permissions: ['*'] }),
  'unauthorized',
  'Business User self-granting wildcard permissions via updateUser() rejected'
);

expectThrow(
  () => authService.updateUser(testBusinessUser.id, { grantedDatabases: ['dept-finance', 'dept-legal'] }),
  'unauthorized',
  'Business User self-granting database scopes via updateUser() rejected'
);

expectThrow(
  () => accessRequestService.approveRequest('REQ-000001'),
  'unauthorized',
  'Business User direct call to accessRequestService.approveRequest() rejected'
);

expectThrow(
  () => accessRequestService.updateUserAccessProfile(testBusinessUser.id, { grantedDatabases: ['dept-legal'] }),
  'unauthorized',
  'Business User direct call to accessRequestService.updateUserAccessProfile() rejected'
);

// Self-approval attempt on access request
const selfRequest = {
  id: 'req-self-test',
  requestId: 'REQ-000999',
  userId: testBusinessUser.id,
  userEmail: testBusinessUser.email,
  status: 'PENDING'
};
db.data.access_requests.push(selfRequest);
expectThrow(
  () => accessRequestService.approveRequest('req-self-test'),
  'unauthorized',
  'User self-approval of access request rejected'
);

console.log('\n--- TEST GROUP 5: Report Service & Notification Scoping ---');
authService.currentUser = testBusinessUser;
expectThrow(
  () => reportService.exportToCsv('requests'),
  'unauthorized',
  'Business User exportToCsv() rejected without EXPORT_REPORTS permission'
);

// Audit logging spoofing prevention
authService.currentUser = testBusinessUser;
const auditEntry = auditService.log({
  actorId: 'spoofed-admin-id',
  actorName: 'Spoofed Admin',
  actorRole: 'LEGAL_ADMIN',
  action: 'ROGUE_MUTATION'
});

assert(
  auditEntry.actorId === testBusinessUser.id,
  `auditService.log uses authoritative actorId (${auditEntry.actorId} === ${testBusinessUser.id})`
);
assert(
  auditEntry.actorName === testBusinessUser.name,
  `auditService.log uses authoritative actorName (${auditEntry.actorName} === ${testBusinessUser.name})`
);
assert(
  auditEntry.actorRole === testBusinessUser.roleLabel,
  `auditService.log uses authoritative actorRole (${auditEntry.actorRole} === ${testBusinessUser.roleLabel})`
);

// Notification read scoping
const foreignNotif = {
  id: 'notif-foreign-999',
  userId: 'usr-other-user',
  title: 'Confidential Notice',
  isRead: false
};
db.data.notifications.push(foreignNotif);

authService.currentUser = testBusinessUser;
notificationService.markAsRead('notif-foreign-999');
assert(
  foreignNotif.isRead === false,
  'notificationService.markAsRead() does not mark another user notification as read'
);

console.log('\n====================================================');
console.log(`🎉 ALL ${passed}/${passed + failed} SERVICE SECURITY VERIFICATION TESTS PASSED!`);
console.log('====================================================');

if (failed > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
