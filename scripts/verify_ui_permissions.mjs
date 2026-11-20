/**
 * Phase 3 UI Action-Level & Component-Level Authorization Verification
 * 
 * Tests that all UI components and pages adhere strictly to:
 * 1. authService.hasPermission(...) canonical checks
 * 2. Chairman view-only mode (all mutation actions stripped)
 * 3. Business User restriction from Admin and Legal workflows
 * 4. Legal Manager permitted workflow controls
 * 5. Legal Admin full administration and user management controls
 * 6. Zero presence of legacy role checks (SUPER_ADMIN, LEGAL_MEMBER, BUSINESS_HEAD, roleLabel === 'Admin')
 * 7. Fail-closed behavior when unauthenticated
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
  dispatchEvent: () => {},
  addEventListener: () => {},
  location: { hash: '' }
};

const { USER_ROLES, PERMISSIONS, DEFAULT_ROLE_PERMISSIONS } = await import('../src/js/constants.js');
const { authService } = await import('../src/js/services/authService.js');
const { renderSidebar } = await import('../src/js/components/Sidebar.js');
const { renderLegalRequestsPage } = await import('../src/js/pages/LegalRequestsPage.js');
const { renderRequestDetailPage } = await import('../src/js/pages/RequestDetailPage.js');
const { renderDocumentsPage } = await import('../src/js/pages/DocumentsPage.js');
const { renderContractsPage } = await import('../src/js/pages/ContractsPage.js');
const { renderLegalAdminPage } = await import('../src/js/pages/LegalAdminPage.js');
const { renderAdminSettingsPage } = await import('../src/js/pages/AdminSettingsPage.js');
const { renderCreateRequestPage } = await import('../src/js/pages/CreateRequestPage.js');
const { renderAuditLogsPage } = await import('../src/js/pages/AuditLogsPage.js');
const { renderAccessManagementPage } = await import('../src/js/pages/AccessManagementPage.js');
const { db } = await import('../src/js/db.js');

function mockLogin(role, departmentId = 'dept-legal') {
  const permissions = [...(DEFAULT_ROLE_PERMISSIONS[role] || [])];
  const user = {
    id: `usr-test-${role.toLowerCase()}`,
    name: `Test ${role}`,
    email: `test.${role.toLowerCase()}@impacteers.club`,
    role: role,
    roleLabel: role.replace('_', ' '),
    departmentId: departmentId,
    departmentName: departmentId === 'dept-legal' ? 'Legal' : 'Human Resources',
    isActive: true,
    approvalStatus: 'APPROVED',
    loginApproved: true,
    permissions: permissions
  };
  authService.currentUser = user;
  localStorage.setItem('IMPACTEERS_AUTH_USER', JSON.stringify(user));
  return user;
}

function clearAuth() {
  authService.currentUser = null;
  localStorage.clear();
}

console.log('====================================================');
console.log('🧪 RUNNING PHASE 3 UI PERMISSION & COMPONENT VERIFICATION');
console.log('====================================================\n');

let passedTests = 0;
let totalTests = 0;

function assert(condition, message) {
  totalTests++;
  if (!condition) {
    console.error(`❌ FAILED: ${message}`);
    throw new Error(`Test assertion failed: ${message}`);
  } else {
    console.log(`✅ PASSED: ${message}`);
    passedTests++;
  }
}

// ---------------------------------------------------------------------
// TEST SUITE 1: FAIL-CLOSED BEHAVIOR (UNAUTHENTICATED)
// ---------------------------------------------------------------------
console.log('--- TEST GROUP 1: Fail-Closed Behavior (Unauthenticated) ---');
clearAuth();
assert(renderSidebar() === '', 'Unauthenticated Sidebar returns empty string');
assert(renderContractsPage() === '', 'Unauthenticated ContractsPage returns empty string');
assert(renderCreateRequestPage().includes('Access Denied'), 'Unauthenticated CreateRequestPage renders Access Denied');
assert(renderLegalAdminPage().includes('Access Denied'), 'Unauthenticated LegalAdminPage renders Access Denied');
assert(renderAdminSettingsPage().includes('Access Denied'), 'Unauthenticated AdminSettingsPage renders Access Denied');
assert(renderAccessManagementPage({}).includes('Access Request Required') || renderAccessManagementPage({}).includes('Access Denied'), 'Unauthenticated AccessManagementPage gates access');

// ---------------------------------------------------------------------
// TEST SUITE 2: BUSINESS_USER UI ACTION RESTRICTIONS
// ---------------------------------------------------------------------
console.log('\n--- TEST GROUP 2: Business User UI Action Restrictions ---');
mockLogin(USER_ROLES.BUSINESS_USER, 'dept-hr');
const bizSidebar = renderSidebar();
assert(!bizSidebar.includes('#/legal-admin'), 'Business User cannot see Legal Admin navigation in sidebar');
assert(!bizSidebar.includes('#/settings'), 'Business User cannot see Settings navigation in sidebar');
assert(!bizSidebar.includes('#/audit-logs'), 'Business User cannot see Audit Logs navigation in sidebar');
assert(!bizSidebar.includes('Legal Operations'), 'Business User cannot see Legal Operations section in sidebar');
assert(bizSidebar.includes('#/create-request'), 'Business User can see Create Request in sidebar');

const bizContracts = renderContractsPage();
assert(!bizContracts.includes('create-contract-btn'), 'Business User cannot see Create Contract button');
assert(!bizContracts.includes('exportContractsCsv'), 'Business User cannot see Export Contracts CSV button');

const bizDocs = renderDocumentsPage();
assert(!bizDocs.includes('btn-vault-add-doc'), 'Business User cannot see Add Document button');
assert(!bizDocs.includes('btn-purge-all-docs'), 'Business User cannot see Clear All Old Documents button');

const bizAdmin = renderLegalAdminPage();
assert(bizAdmin.includes('Access Denied'), 'Business User accessing Legal Admin page gets Access Denied');

const bizSettings = renderAdminSettingsPage();
assert(bizSettings.includes('Access Denied'), 'Business User accessing Settings page gets Access Denied');

const bizAudit = renderAuditLogsPage();
assert(bizAudit.includes('Access Denied'), 'Business User accessing Audit Logs gets Access Denied');

// ---------------------------------------------------------------------
// TEST SUITE 3: CHAIRMAN STRICT VIEW-ONLY MODE
// ---------------------------------------------------------------------
console.log('\n--- TEST GROUP 3: Chairman Strict View-Only Mode ---');
mockLogin(USER_ROLES.CHAIRMAN, 'dept-exec');
const chairSidebar = renderSidebar();
assert(!chairSidebar.includes('#/create-request'), 'Chairman does not see Create Request link in sidebar');
assert(chairSidebar.includes('All Requests'), 'Chairman sees All Requests in sidebar');
assert(!renderAuditLogsPage().includes('Access Denied'), 'Chairman can access Audit Logs page');
assert(chairSidebar.includes('Executive Dashboard'), 'Chairman sees Executive Dashboard in sidebar');

const chairCreateReq = renderCreateRequestPage();
assert(chairCreateReq.includes('Access Denied'), 'Chairman cannot access Create Request page (view-only)');

const chairContracts = renderContractsPage();
assert(!chairContracts.includes('create-contract-btn'), 'Chairman does not see Create Contract button');
assert(!chairContracts.includes('exportContractsCsv'), 'Chairman does not see Export Contracts CSV button without EXPORT_REPORTS');

const chairDocs = renderDocumentsPage();
assert(!chairDocs.includes('btn-vault-add-doc'), 'Chairman does not see Add Document button');
assert(!chairDocs.includes('btn-purge-all-docs'), 'Chairman does not see Clear Documents button');

// Mock request for RequestDetailPage test
const dummyReq = {
  id: 'req-test-chair',
  requestNumber: 'REQ-1000',
  type: 'CONTRACT_REVIEW',
  title: 'Vendor Contract',
  description: 'Review MSA contract with Acme Corp.',
  status: 'PENDING_ACCEPTANCE',
  priority: 'MEDIUM',
  departmentId: 'dept-finance',
  departmentName: 'Finance',
  createdDate: '2026-10-04T10:00:00Z',
  requestorName: 'Finance Lead',
  requestorRole: 'Finance Lead',
  documents: [],
  history: [],
  comments: []
};
db.data.requests = [dummyReq];

const chairReqDetail = renderRequestDetailPage('req-test-chair');
assert(!chairReqDetail.includes('legalAcceptRequest'), 'Chairman does not see Accept Request button');
assert(!chairReqDetail.includes('legalRejectRequest'), 'Chairman does not see Reject Request button');
assert(!chairReqDetail.includes('btn-upload-reviewed-doc'), 'Chairman does not see Upload Reviewed Doc button');

// ---------------------------------------------------------------------
// TEST SUITE 4: LEGAL_MANAGER WORKFLOW CONTROLS
// ---------------------------------------------------------------------
console.log('\n--- TEST GROUP 4: Legal Manager Workflow Controls ---');
mockLogin(USER_ROLES.LEGAL_MANAGER, 'dept-legal');
const mgrSidebar = renderSidebar();
assert(mgrSidebar.includes('#/requests'), 'Legal Manager sees Requests in sidebar');
assert(mgrSidebar.includes('#/documents'), 'Legal Manager sees Documents in sidebar');
assert(!mgrSidebar.includes('#/legal-admin'), 'Legal Manager does not see Legal Admin in sidebar');
assert(!mgrSidebar.includes('#/settings'), 'Legal Manager does not see Settings in sidebar');

const mgrReqDetail = renderRequestDetailPage('req-test-chair');
assert(mgrReqDetail.includes('legalAcceptRequest'), 'Legal Manager sees Accept Request button');
assert(mgrReqDetail.includes('legalRejectRequest'), 'Legal Manager sees Reject Request button');
assert(mgrReqDetail.includes('btn-upload-reviewed-doc'), 'Legal Manager sees Upload Reviewed Doc button');
assert(mgrReqDetail.includes('btn-add-legal-remark'), 'Legal Manager sees Add Legal Remark button');

const mgrDocs = renderDocumentsPage();
assert(mgrDocs.includes('btn-vault-add-doc'), 'Legal Manager sees Add Document button');
assert(mgrDocs.includes('btn-purge-all-docs'), 'Legal Manager sees Clear Documents button (has DELETE_DOCUMENTS)');

// ---------------------------------------------------------------------
// TEST SUITE 5: LEGAL_MANAGER CONSOLIDATED ADMINISTRATIVE CONTROLS
// ---------------------------------------------------------------------
console.log('\n--- TEST GROUP 5: Legal Manager Consolidated Administrative Controls ---');
mockLogin(USER_ROLES.LEGAL_MANAGER, 'dept-legal');
const adminSidebar = renderSidebar();
assert(adminSidebar.includes('Access Requests'), 'Legal Manager sees Access Requests in sidebar');
assert(adminSidebar.includes('Documents Vault'), 'Legal Manager sees Documents Vault in sidebar');

const adminDocs = renderDocumentsPage();
assert(adminDocs.includes('btn-vault-add-doc'), 'Legal Manager sees Add Document button');
assert(adminDocs.includes('btn-purge-all-docs'), 'Legal Manager sees Clear All Old Documents button (has DELETE_DOCUMENTS)');

const adminPage = renderLegalAdminPage();
assert(!adminPage.includes('Access Denied'), 'Legal Manager accesses Legal Admin / User Management page');
assert(adminPage.includes('Add New User'), 'Legal Manager sees Add New User button');

const adminSettings = renderAdminSettingsPage();
assert(!adminSettings.includes('Access Denied'), 'Legal Manager accesses Admin Settings page');
assert(adminSettings.includes('reset-database-btn'), 'Legal Manager sees Reset Database button');

// ---------------------------------------------------------------------
// TEST SUITE 6: VERIFY ZERO OBSOLETE ROLE STRINGS IN SOURCE CODE
// ---------------------------------------------------------------------
console.log('\n--- TEST GROUP 6: Verify Zero Obsolete Role Authorization Strings ---');
const fs = await import('fs');
const path = await import('path');

function checkDir(dir, pattern, excludeFiles = []) {
  const files = fs.readdirSync(dir);
  let matches = [];
  for (const file of files) {
    const fullPath = path.join(dir, file);
    if (fs.statSync(fullPath).isDirectory()) {
      matches = matches.concat(checkDir(fullPath, pattern, excludeFiles));
    } else if (file.endsWith('.js') && !excludeFiles.includes(file)) {
      const content = fs.readFileSync(fullPath, 'utf8');
      if (pattern.test(content)) {
        matches.push(fullPath);
      }
    }
  }
  return matches;
}

const obsoleteSuperAdmin = checkDir('./src/js', /SUPER_ADMIN/, ['bundle.js.bak']);
assert(obsoleteSuperAdmin.length === 0, `Zero SUPER_ADMIN in active source code (found: ${obsoleteSuperAdmin.length})`);

const obsoleteLegalMember = checkDir('./src/js', /LEGAL_MEMBER/, ['bundle.js.bak']);
assert(obsoleteLegalMember.length === 0, `Zero LEGAL_MEMBER in active source code (found: ${obsoleteLegalMember.length})`);

const obsoleteBusinessHead = checkDir('./src/js', /BUSINESS_HEAD/, ['bundle.js.bak']);
assert(obsoleteBusinessHead.length === 0, `Zero BUSINESS_HEAD in active source code (found: ${obsoleteBusinessHead.length})`);

const legacyRoleLabelChecks = checkDir('./src/js', /roleLabel\s*[!=]=/, ['bundle.js.bak']);
assert(legacyRoleLabelChecks.length === 0, `Zero legacy roleLabel checks in active source code (found: ${legacyRoleLabelChecks.length})`);

// ---------------------------------------------------------------------
// TEST SUITE 7: WORKFLOW DISAGGREGATION & LEAST-PRIVILEGE BEHAVIOR
// ---------------------------------------------------------------------
console.log('\n--- TEST GROUP 7: Workflow Disaggregation & Least-Privilege Verification ---');

// Case A: User with EDIT_REQUESTS but WITHOUT ASSIGN_REQUESTS
const editorUser = {
  id: 'usr-test-editor',
  name: 'Reviewer Test',
  email: 'reviewer@impacteers.club',
  role: 'LEGAL_REVIEWER',
  roleLabel: 'Legal Reviewer',
  departmentId: 'dept-legal',
  departmentName: 'Legal',
  isActive: true,
  approvalStatus: 'APPROVED',
  loginApproved: true,
  permissions: ['VIEW_REQUESTS', 'EDIT_REQUESTS', 'VIEW_DOCUMENTS']
};
authService.currentUser = editorUser;
localStorage.setItem('IMPACTEERS_AUTH_USER', JSON.stringify(editorUser));

dummyReq.status = 'PENDING_ACCEPTANCE';
const editorPendingDetail = renderRequestDetailPage('req-test-chair');
assert(!editorPendingDetail.includes('legalAcceptRequest'), 'User without ASSIGN_REQUESTS cannot see Accept button on intake');
assert(!editorPendingDetail.includes('legalRejectRequest'), 'User without ASSIGN_REQUESTS cannot see Reject button on intake');
assert(!editorPendingDetail.includes('comment-is-internal-checkbox'), 'User without ASSIGN_REQUESTS cannot see internal legal note checkbox');

dummyReq.status = 'UNDER_LEGAL_REVIEW';
const editorReviewDetail = renderRequestDetailPage('req-test-chair');
assert(editorReviewDetail.includes('legalSubmitToBusiness'), 'User with EDIT_REQUESTS can see Submit Review to Business');
assert(editorReviewDetail.includes('btn-add-legal-remark'), 'User with EDIT_REQUESTS can see Add Legal Remark');

// Case B: canViewInternalNotes canonical evaluation
mockLogin(USER_ROLES.BUSINESS_USER, 'dept-hr');
assert(!authService.canViewInternalNotes(), 'Business User cannot view internal legal notes');

mockLogin(USER_ROLES.CHAIRMAN, 'dept-exec');
assert(!authService.canViewInternalNotes(), 'Chairman cannot view internal legal notes (view-only corporate scope)');

mockLogin(USER_ROLES.LEGAL_MANAGER, 'dept-legal');
assert(authService.canViewInternalNotes(), 'Legal Manager can view internal legal notes');

mockLogin('LEGAL_ADMIN', 'dept-legal');
assert(authService.canViewInternalNotes(), 'Legacy Legal Admin alias can view internal legal notes');

console.log(`\n====================================================`);
console.log(`🎉 ALL ${passedTests}/${totalTests} PHASE 3 UI AUTHORIZATION TESTS PASSED!`);
console.log(`====================================================`);

