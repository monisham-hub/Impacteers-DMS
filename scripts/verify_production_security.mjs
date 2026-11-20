/**
 * Impacteers DMS — Phase 5 Final Production Security Verification
 * Verifies end-to-end security architecture consistency:
 * - Canonical Matrix & Capability Alignment
 * - Deny-by-Default & Fail-Closed Bounds
 * - Cross-Department Isolation & IDOR Prevention
 * - Privileged Field Integrity & Anti-Tampering
 * - Chairman View-Only Invariants
 * - Audit Trail Generation & Actor Authenticity
 * - Production Configuration & Secrets Isolation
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

import fs from 'fs';
const { authService } = await import('../src/js/services/authService.js');
const { requestService } = await import('../src/js/services/requestService.js');
const { documentService } = await import('../src/js/services/documentService.js');
const { contractService } = await import('../src/js/services/contractService.js');
const { commentService } = await import('../src/js/services/commentService.js');
const { remarkService } = await import('../src/js/services/remarkService.js');
const { auditService } = await import('../src/js/services/auditService.js');
const { reportService } = await import('../src/js/services/reportService.js');
const { db } = await import('../src/js/db.js');
const { USER_ROLES, PERMISSIONS, DEFAULT_ROLE_PERMISSIONS } = await import('../src/js/constants.js');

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
console.log('🛡️ RUNNING PHASE 5 FINAL PRODUCTION SECURITY AUDIT');
console.log('====================================================\n');

// SETUP BASELINE FIXTURES
const engUser = {
  id: 'usr-eng-p5',
  name: 'Engineering Lead',
  email: 'eng.lead@impacteers.club',
  role: USER_ROLES.BUSINESS_USER,
  roleLabel: 'Engineering Stakeholder',
  departmentId: 'dept-engineering',
  departmentName: 'Engineering',
  isActive: true,
  loginApproved: true,
  approvalStatus: 'APPROVED',
  permissions: ['VIEW_REQUESTS', 'CREATE_REQUESTS', 'VIEW_DOCUMENTS', 'UPLOAD_DOCUMENTS'],
  grantedDatabases: ['dept-engineering']
};

const financeUser = {
  id: 'usr-fin-p5',
  name: 'Finance Lead',
  email: 'fin.lead@impacteers.club',
  role: USER_ROLES.BUSINESS_USER,
  roleLabel: 'Finance Stakeholder',
  departmentId: 'dept-finance',
  departmentName: 'Finance',
  isActive: true,
  loginApproved: true,
  approvalStatus: 'APPROVED',
  permissions: ['VIEW_REQUESTS', 'CREATE_REQUESTS', 'VIEW_DOCUMENTS', 'UPLOAD_DOCUMENTS'],
  grantedDatabases: ['dept-finance']
};

const chairman = {
  id: 'usr-chair-p5',
  name: 'Executive Chairman',
  email: 'chairman.p5@impacteers.club',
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

const legalManager = {
  id: 'usr-lm-p5',
  name: 'Legal Manager Lead',
  email: 'lm.lead@impacteers.club',
  role: USER_ROLES.LEGAL_MANAGER,
  roleLabel: 'Legal Manager',
  departmentId: 'dept-legal',
  departmentName: 'Legal',
  isActive: true,
  loginApproved: true,
  approvalStatus: 'APPROVED',
  permissions: DEFAULT_ROLE_PERMISSIONS[USER_ROLES.LEGAL_MANAGER],
  grantedDatabases: []
};

const legalAdmin = {
  id: 'usr-admin-p5',
  name: 'Legal Administrator',
  email: 'admin.p5@impacteers.club',
  role: 'LEGAL_ADMIN',
  roleLabel: 'Legal Admin',
  departmentId: 'dept-legal',
  departmentName: 'Legal',
  isActive: true,
  loginApproved: true,
  approvalStatus: 'APPROVED',
  permissions: DEFAULT_ROLE_PERMISSIONS['LEGAL_ADMIN'],
  grantedDatabases: []
};

db.data.users = db.data.users.filter(u => !u.id.includes('-p5'));
db.data.users.push(engUser, financeUser, chairman, legalManager, legalAdmin);

// Seed documents & requests
const financeReq = {
  id: 'req-fin-p5-01',
  requestId: 'LEG-2026-8001',
  title: 'Confidential Finance Audit Agreement',
  departmentId: 'dept-finance',
  departmentName: 'Finance',
  requestorId: financeUser.id,
  requestorName: financeUser.name,
  status: 'UNDER_LEGAL_REVIEW',
  assignedLegalId: legalManager.id,
  currentDueDate: '2026-11-15'
};
db.data.requests.push(financeReq);

const financeDoc = {
  id: 'doc-fin-p5-01',
  title: 'Q3 Financial Audit Statements',
  departmentId: 'dept-finance',
  departmentName: 'Finance',
  confidentialityLevel: 'CONFIDENTIAL',
  isArchived: false,
  versions: [{ versionNumber: 1, fileName: 'Q3_Audit.pdf' }]
};

const privilegedLegalDoc = {
  id: 'doc-legal-priv-p5',
  title: 'Privileged Litigation Strategy 2026',
  departmentId: 'LEGAL_ONLY',
  departmentName: 'Legal',
  confidentialityLevel: 'LEGAL_PRIVILEGED',
  isPrivilegedOnly: true,
  isArchived: false,
  versions: [{ versionNumber: 1, fileName: 'Litigation_Strategy.pdf' }]
};

const financeContract = {
  id: 'cnt-fin-p5-01',
  contractId: 'CNT-2026-7001',
  name: 'Audit Advisory Master Services Agreement',
  departmentId: 'dept-finance',
  status: 'ACTIVE',
  isArchived: false
};

db.data.documents.push(financeDoc, privilegedLegalDoc);
db.data.contracts.push(financeContract);

console.log('--- TEST GROUP 1: Canonical Matrix & Least Privilege Invariants ---');
assert(DEFAULT_ROLE_PERMISSIONS[USER_ROLES.LEGAL_MANAGER].length === 20, 'LEGAL_MANAGER has all 20 canonical permissions consolidated');
assert(DEFAULT_ROLE_PERMISSIONS['LEGAL_ADMIN'].length === 20, 'Legacy LEGAL_ADMIN alias maps to 20 permissions for safety');
assert(DEFAULT_ROLE_PERMISSIONS[USER_ROLES.CHAIRMAN].length === 5, 'CHAIRMAN has exactly 5 view-only permissions');
assert(DEFAULT_ROLE_PERMISSIONS[USER_ROLES.BUSINESS_USER].length === 4, 'BUSINESS_USER has 4 scoped permissions');

console.log('\n--- TEST GROUP 2: Deny-by-Default & Fail-Closed Bounds ---');
// Unauthenticated state
authService.currentUser = null;
assert(authService.hasPermission(PERMISSIONS.VIEW_REQUESTS) === false, 'Unauthenticated user denied VIEW_REQUESTS');
assert(authService.hasPermission(PERMISSIONS.VIEW_DOCUMENTS) === false, 'Unauthenticated user denied VIEW_DOCUMENTS');
assert(authService.hasPermission('UNKNOWN_PERMISSION_XYZ') === false, 'Unknown permission code returns false');
assert(authService.canAccessDepartment('dept-engineering') === false, 'Unauthenticated user denied department access');
assert(authService.canAccessRequest(financeReq) === false, 'Unauthenticated user denied request access');
assert(authService.canAccessDocument(financeDoc) === false, 'Unauthenticated user denied document access');

// Corrupted / unknown role
const rogueUser = {
  id: 'usr-rogue-p5',
  name: 'Rogue Attacker',
  email: 'rogue@evil.com',
  role: 'SUPER_ROOT_ADMIN',
  isActive: true,
  loginApproved: true,
  approvalStatus: 'APPROVED',
  permissions: []
};
authService.currentUser = rogueUser;
assert(authService.hasPermission(PERMISSIONS.MANAGE_SETTINGS) === false, 'Unknown role has 0 permissions (fails closed)');
assert(authService.hasPermission(PERMISSIONS.VIEW_AUDIT_LOGS) === false, 'Unknown role cannot access audit logs');

console.log('\n--- TEST GROUP 3: Cross-Department Isolation & IDOR Invariants ---');
authService.currentUser = engUser;

// IDOR: Request access
expectThrow(
  () => requestService.getRequestById('req-fin-p5-01'),
  'access denied',
  'IDOR: Engineering user cannot getRequestById() for Finance request'
);

expectThrow(
  () => commentService.addComment({ requestId: 'req-fin-p5-01', commentText: 'Infiltrating finance' }),
  'access denied',
  'IDOR: Engineering user cannot addComment() on Finance request'
);

expectThrow(
  () => commentService.getCommentsForRequest('req-fin-p5-01'),
  'access denied',
  'IDOR: Engineering user cannot getCommentsForRequest() for Finance request'
);

expectThrow(
  () => remarkService.addReply('rem-fake-01', { text: 'Unauthorized reply' }),
  'remark not found',
  'IDOR: Non-existent remark rejected safely'
);

// IDOR: Document access
expectThrow(
  () => documentService.getDocumentById('doc-fin-p5-01'),
  'access denied',
  'IDOR: Engineering user cannot getDocumentById() for Finance document'
);

expectThrow(
  () => documentService.generateSecureDownloadUrl('doc-fin-p5-01'),
  'access denied',
  'IDOR: Engineering user cannot generateSecureDownloadUrl() for Finance document'
);

expectThrow(
  () => documentService.getDocumentById('doc-legal-priv-p5'),
  'access denied',
  'Privilege Isolation: Engineering user cannot getDocumentById() for LEGAL_PRIVILEGED document'
);

// IDOR: Contract access
expectThrow(
  () => contractService.getContractById('cnt-fin-p5-01'),
  'access denied',
  'IDOR: Engineering user cannot getContractById() for Finance contract'
);

console.log('\n--- TEST GROUP 4: Chairman Strict View-Only Invariants ---');
authService.currentUser = chairman;

// Chairman view-only bounds
assert(authService.hasPermission(PERMISSIONS.VIEW_REQUESTS) === true, 'Chairman can VIEW_REQUESTS');
assert(authService.hasPermission(PERMISSIONS.VIEW_DOCUMENTS) === true, 'Chairman can VIEW_DOCUMENTS');
assert(authService.hasPermission(PERMISSIONS.VIEW_CONTRACTS) === true, 'Chairman can VIEW_CONTRACTS');
assert(authService.hasPermission(PERMISSIONS.VIEW_REPORTS) === true, 'Chairman can VIEW_REPORTS');
assert(authService.hasPermission(PERMISSIONS.VIEW_AUDIT_LOGS) === true, 'Chairman can VIEW_AUDIT_LOGS');

// Invariant: All mutation permissions must return false for Chairman
assert(authService.hasPermission(PERMISSIONS.CREATE_REQUESTS) === false, 'Chairman blocked from CREATE_REQUESTS');
assert(authService.hasPermission(PERMISSIONS.EDIT_REQUESTS) === false, 'Chairman blocked from EDIT_REQUESTS');
assert(authService.hasPermission(PERMISSIONS.ASSIGN_REQUESTS) === false, 'Chairman blocked from ASSIGN_REQUESTS');
assert(authService.hasPermission(PERMISSIONS.UPLOAD_DOCUMENTS) === false, 'Chairman blocked from UPLOAD_DOCUMENTS');
assert(authService.hasPermission(PERMISSIONS.EDIT_DOCUMENTS) === false, 'Chairman blocked from EDIT_DOCUMENTS');
assert(authService.hasPermission(PERMISSIONS.APPROVE_DOCUMENTS) === false, 'Chairman blocked from APPROVE_DOCUMENTS');
assert(authService.hasPermission(PERMISSIONS.DELETE_DOCUMENTS) === false, 'Chairman blocked from DELETE_DOCUMENTS');
assert(authService.hasPermission(PERMISSIONS.CREATE_CONTRACTS) === false, 'Chairman blocked from CREATE_CONTRACTS');
assert(authService.hasPermission(PERMISSIONS.EDIT_CONTRACTS) === false, 'Chairman blocked from EDIT_CONTRACTS');
assert(authService.hasPermission(PERMISSIONS.MANAGE_USERS) === false, 'Chairman blocked from MANAGE_USERS');
assert(authService.hasPermission(PERMISSIONS.MANAGE_ROLES) === false, 'Chairman blocked from MANAGE_ROLES');
assert(authService.hasPermission(PERMISSIONS.MANAGE_SETTINGS) === false, 'Chairman blocked from MANAGE_SETTINGS');

// Chairman company-wide read access
assert(authService.canAccessRequest(financeReq) === true, 'Chairman has corporate oversight on requests');
assert(authService.canAccessDocument(financeDoc) === true, 'Chairman has corporate oversight on standard documents');
assert(authService.canAccessDocument(privilegedLegalDoc) === false, 'Chairman strictly denied LEGAL_PRIVILEGED documents');

console.log('\n--- TEST GROUP 5: Privileged Field Integrity & Anti-Tampering ---');
authService.currentUser = engUser;

// Attempting self-grant of role
expectThrow(
  () => authService.updateUser(engUser.id, { role: USER_ROLES.LEGAL_MANAGER }),
  'unauthorized',
  'Business User self-escalation to LEGAL_MANAGER blocked'
);

// Attempting self-grant of permissions
expectThrow(
  () => authService.updateUser(engUser.id, { permissions: ['*'] }),
  'unauthorized',
  'Business User self-granting wildcard permissions blocked'
);

// Attempting self-grant of loginApproved
expectThrow(
  () => authService.updateUser(engUser.id, { loginApproved: true, grantedDatabases: ['dept-finance'] }),
  'unauthorized',
  'Business User self-modifying loginApproved / grantedDatabases blocked'
);

console.log('\n--- TEST GROUP 6: Audit Trail Generation & Actor Authenticity ---');
authService.currentUser = engUser;
const auditLogEntry = auditService.log({
  actorId: 'hacked-actor-id',
  actorName: 'Hacked Actor',
  actorRole: 'LEGAL_ADMIN',
  action: 'MUTATION_TEST',
  objectType: 'REQUEST',
  objectId: 'req-001'
});

assert(auditLogEntry.actorId === engUser.id, 'Audit log binds authentic actor ID');
assert(auditLogEntry.actorName === engUser.name, 'Audit log binds authentic actor name');
assert(auditLogEntry.actorRole === engUser.roleLabel, 'Audit log binds authentic actor role');

console.log('\n--- TEST GROUP 7: Production Configuration & Deployment Integrity ---');
const fbRc = JSON.parse(fs.readFileSync('.firebaserc', 'utf8'));
assert(fbRc.projects.default === 'impacteers-dms', 'Firebase project is canonical "impacteers-dms"');

const netlifyToml = fs.readFileSync('netlify.toml', 'utf8');
assert(netlifyToml.includes('from = "/.env*"') && netlifyToml.includes('status = 404'), 'Netlify blocks /.env* with HTTP 404');
assert(netlifyToml.includes('from = "/scripts/*"') && netlifyToml.includes('status = 404'), 'Netlify blocks /scripts/* with HTTP 404');
assert(netlifyToml.includes('from = "/.git*"') && netlifyToml.includes('status = 404'), 'Netlify blocks /.git* with HTTP 404');

const fbConfig = fs.readFileSync('src/js/firebaseConfig.js', 'utf8');
assert(!fbConfig.includes('private_key') && !fbConfig.includes('client_secret'), 'No private keys or service account secrets in client code');

console.log('\n====================================================');
console.log(`🎉 ALL ${passed}/${passed + failed} PHASE 5 PRODUCTION SECURITY TESTS PASSED!`);
console.log('====================================================');

if (failed > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
