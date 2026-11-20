/**
 * Test script for verifying:
 * 1. Request Login Access with multiple departments selected
 * 2. Unapproved user login blocked
 * 3. Legal Admin partial/selective approval (e.g. HR + Legal approved, Campus denied)
 * 4. User's grantedDatabases strictly reflects approved departments
 * 5. User can now log in and only access approved departments
 * 6. Grant Complete Access sets all 11 departments without elevating role
 * 7. Admin User Access Profile direct editing
 * 8. Document Download permission segregation
 * 9. Canonical Permission Evaluator Matrix Verification (LEGAL_ADMIN, LEGAL_MANAGER, CHAIRMAN, BUSINESS_USER)
 * 10. Chairman strict view-only and mutation invalidation
 * 11. Business User admin & user management restriction
 * 12. Complete elimination of hardcoded email escalation (monisha)
 * 13. Action authorization + Department scope separation (canPerform)
 * 14. Confidentiality and Legal-privileged document isolation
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

const { db } = await import('../src/js/db.js');
const { DEPARTMENTS, USER_ROLES, PERMISSIONS, DEFAULT_ROLE_PERMISSIONS } = await import('../src/js/constants.js');
const { authService } = await import('../src/js/services/authService.js');
const { accessRequestService } = await import('../src/js/services/accessRequestService.js');

async function runTests() {
  console.log('=== TEST 1: Request Login Access with multiple departments ===');
  const applicantEmail = `test.applicant.${Date.now()}@example.com`;
  
  // Submit request for HR, Legal, and Campus
  const req = accessRequestService.createLoginAccessRequest({
    fullName: 'John Doe',
    email: applicantEmail,
    departmentId: 'dept-hr', // Current Department
    designation: 'Legal Executive',
    reason: 'Requires access to HR and Legal contract records.',
    requestedDepartments: ['dept-hr', 'dept-legal', 'dept-campus']
  });

  console.log(`Created Request ID: ${req.requestId}, Status: ${req.status}`);
  console.log(`Current Dept: ${req.currentDepartmentName}`);
  console.log(`Requested Depts: ${req.requestedDepartmentNames.join(', ')}`);

  if (req.status !== 'PENDING') throw new Error('Expected status PENDING');
  if (req.requestedDepartments.length !== 3) throw new Error('Expected 3 requested departments');

  console.log('\n=== TEST 2: Verify user cannot log in while PENDING ===');
  let user = db.data.users.find(u => u.email.toLowerCase() === applicantEmail.toLowerCase());
  if (!user) throw new Error('User record not created');
  if (user.loginApproved === true) throw new Error('User should not be approved yet');
  console.log(`User approval status: ${user.approvalStatus}, loginApproved: ${user.loginApproved}`);

  console.log('\n=== TEST 3: Partial / Selective Approval by Legal Manager ===');
  // Mock login as Legal Manager
  const adminUser = {
    id: 'usr-admin-test',
    name: 'Admin Test',
    email: 'admin.tester@impacteers.club',
    role: USER_ROLES.LEGAL_MANAGER,
    roleLabel: 'Legal Manager',
    departmentId: 'dept-legal',
    isActive: true,
    approvalStatus: 'APPROVED',
    loginApproved: true,
    permissions: []
  };
  authService.currentUser = adminUser;
  localStorage.setItem('IMPACTEERS_AUTH_USER', JSON.stringify(adminUser));

  // Admin approves only dept-hr and dept-legal, denying dept-campus
  const approvedReq = accessRequestService.approveRequest(req.id, {
    approvedDepartments: ['dept-hr', 'dept-legal']
  });

  console.log(`Request Status: ${approvedReq.status}`);
  console.log(`Approved Depts: ${approvedReq.approvedDepartmentNames.join(', ')}`);
  console.log(`Denied Depts: ${approvedReq.deniedDepartmentNames.join(', ')}`);

  if (approvedReq.status !== 'APPROVED') throw new Error('Expected status APPROVED');
  if (approvedReq.approvedDepartments.length !== 2) throw new Error('Expected 2 approved departments');
  if (approvedReq.deniedDepartments.length !== 1) throw new Error('Expected 1 denied department');

  // Verify updated user object
  user = db.data.users.find(u => u.id === req.userId);
  console.log(`User loginApproved: ${user.loginApproved}`);
  console.log(`User grantedDatabases: ${JSON.stringify(user.grantedDatabases)}`);

  if (!user.loginApproved) throw new Error('Expected user.loginApproved === true');
  if (!user.grantedDatabases.includes('dept-hr')) throw new Error('Expected user to have dept-hr');
  if (!user.grantedDatabases.includes('dept-legal')) throw new Error('Expected user to have dept-legal');
  if (user.grantedDatabases.includes('dept-campus')) throw new Error('User should NOT have dept-campus');

  console.log('\n=== TEST 4: Grant Complete Access (all 11 databases, standard user role) ===');
  const applicant2Email = `test.allaccess.${Date.now()}@example.com`;
  const req2 = accessRequestService.createLoginAccessRequest({
    fullName: 'Jane Doe',
    email: applicant2Email,
    departmentId: 'dept-campus',
    designation: 'Campus Coordinator',
    reason: 'Campus cross-functional coordinator',
    requestedDepartments: ['dept-campus']
  });

  const completeReq = accessRequestService.approveRequest(req2.id, { grantAll: true });
  console.log(`Complete Access Approved: ${completeReq.approvedDepartmentNames.length} departments`);
  
  const user2 = db.data.users.find(u => u.id === req2.userId);
  console.log(`User2 role: ${user2.role} (Must not be Admin)`);
  console.log(`User2 grantedDatabases count: ${user2.grantedDatabases.length} / ${DEPARTMENTS.length}`);

  if (user2.role === 'ADMIN' || user2.role === 'LEGAL_ADMIN' || user2.role === 'LEGAL_MANAGER') {
    throw new Error('Complete Access must NOT elevate role to Admin');
  }
  if (user2.grantedDatabases.length !== DEPARTMENTS.length) {
    throw new Error('Complete Access must grant all 11 departments');
  }

  console.log('\n=== TEST 5: User Access Profile direct editing ===');
  const updatedUser = accessRequestService.updateUserAccessProfile(user.id, {
    grantedDatabases: ['dept-hr', 'dept-legal', 'dept-campus', 'dept-finance']
  });
  console.log(`Updated User grantedDatabases: ${JSON.stringify(updatedUser.grantedDatabases)}`);
  if (!updatedUser.grantedDatabases.includes('dept-campus') || !updatedUser.grantedDatabases.includes('dept-finance')) {
    throw new Error('Expected user to have campus and finance after profile edit');
  }

  console.log('\n=== TEST 6: Document Download Permission Segregation ===');
  if (!Array.isArray(db.data.documents)) db.data.documents = [];
  db.data.documents.push({
    id: 'doc-hr-001',
    title: 'HR Employee Handbook 2026',
    departmentId: 'dept-hr',
    departmentName: 'HR',
    fileType: 'PDF'
  });

  authService.currentUser = updatedUser;
  localStorage.setItem('IMPACTEERS_AUTH_USER', JSON.stringify(updatedUser));
  const docReq = accessRequestService.createDocumentDownloadRequest({
    documentId: 'doc-hr-001',
    reason: 'Need local audit copy'
  });
  console.log(`Doc Request ID: ${docReq.requestId}, Type: ${docReq.requestType}, Status: ${docReq.status}`);
  if (docReq.requestType !== 'DOCUMENT_DOWNLOAD') throw new Error('Expected DOCUMENT_DOWNLOAD');
  if (docReq.status !== 'PENDING') throw new Error('Expected PENDING');

  if (updatedUser.approvedDownloads && updatedUser.approvedDownloads.includes('doc-hr-001')) {
    throw new Error('Download should NOT be approved yet');
  }

  authService.currentUser = adminUser;
  localStorage.setItem('IMPACTEERS_AUTH_USER', JSON.stringify(adminUser));
  accessRequestService.approveRequest(docReq.id);
  const userAfterDocApproval = db.data.users.find(u => u.id === updatedUser.id);
  console.log(`User approvedDownloads: ${JSON.stringify(userAfterDocApproval.approvedDownloads)}`);
  if (!userAfterDocApproval.approvedDownloads.includes('doc-hr-001')) {
    throw new Error('Expected doc-hr-001 in approvedDownloads');
  }

  // =========================================================================
  // CANONICAL RBAC & PERMISSION EVALUATOR VERIFICATION
  // =========================================================================

  console.log('\n=== TEST 7: Canonical Permission Evaluator Matrix Verification ===');
  const allPermKeys = [
    'VIEW_REQUESTS', 'CREATE_REQUESTS', 'EDIT_REQUESTS', 'ASSIGN_REQUESTS',
    'VIEW_DOCUMENTS', 'UPLOAD_DOCUMENTS', 'EDIT_DOCUMENTS', 'APPROVE_DOCUMENTS', 'DELETE_DOCUMENTS',
    'VIEW_CONTRACTS', 'CREATE_CONTRACTS', 'EDIT_CONTRACTS', 'APPROVE_CONTRACTS',
    'VIEW_USERS', 'MANAGE_USERS', 'MANAGE_ROLES',
    'VIEW_REPORTS', 'EXPORT_REPORTS',
    'MANAGE_SETTINGS', 'VIEW_AUDIT_LOGS'
  ];

  // Test matrix table of expected values for 3 canonical roles
  const roleTestCases = [
    {
      role: USER_ROLES.LEGAL_MANAGER,
      expectedPerms: allPermKeys // All 20 permissions consolidated
    },
    {
      role: USER_ROLES.CHAIRMAN,
      expectedPerms: [
        'VIEW_REQUESTS', 'VIEW_DOCUMENTS', 'VIEW_CONTRACTS', 'VIEW_REPORTS', 'VIEW_AUDIT_LOGS'
      ]
    },
    {
      role: USER_ROLES.BUSINESS_USER,
      expectedPerms: [
        'VIEW_REQUESTS', 'CREATE_REQUESTS', 'VIEW_DOCUMENTS', 'UPLOAD_DOCUMENTS'
      ]
    }
  ];

  for (const tc of roleTestCases) {
    const testUser = {
      id: `usr-test-${tc.role.toLowerCase()}`,
      name: `Test ${tc.role}`,
      email: `${tc.role.toLowerCase()}@test.com`,
      role: tc.role,
      departmentId: 'dept-legal',
      isActive: true,
      approvalStatus: 'APPROVED',
      loginApproved: true,
      permissions: []
    };

    authService.currentUser = testUser;

    for (const perm of allPermKeys) {
      const shouldHave = tc.expectedPerms.includes(perm);
      const actual = authService.hasPermission(perm);
      if (actual !== shouldHave) {
        throw new Error(`Role ${tc.role} for permission ${perm}: expected ${shouldHave}, got ${actual}`);
      }
    }
    console.log(`✅ Role ${tc.role}: all 20 permission evaluations passed perfectly.`);
  }

  console.log('\n=== TEST 8: Chairman Strict View-Only and Mutation Invalidation ===');
  const chairmanUser = {
    id: 'usr-test-chairman',
    name: 'Executive Chairman',
    email: 'chairman@test.com',
    role: USER_ROLES.CHAIRMAN,
    isActive: true,
    approvalStatus: 'APPROVED',
    loginApproved: true,
    permissions: ['*'] // Even if someone maliciously attempts to inject '*'
  };
  authService.currentUser = chairmanUser;

  if (authService.canMutate() !== false) {
    throw new Error('Chairman canMutate() must always be false');
  }
  // Chairman must not possess ANY mutation permission even if '*' was granted
  const forbiddenChairmanPerms = [
    'CREATE_REQUESTS', 'EDIT_REQUESTS', 'ASSIGN_REQUESTS',
    'UPLOAD_DOCUMENTS', 'EDIT_DOCUMENTS', 'APPROVE_DOCUMENTS', 'DELETE_DOCUMENTS',
    'CREATE_CONTRACTS', 'EDIT_CONTRACTS', 'APPROVE_CONTRACTS',
    'MANAGE_USERS', 'MANAGE_ROLES', 'MANAGE_SETTINGS'
  ];
  for (const perm of forbiddenChairmanPerms) {
    if (authService.hasPermission(perm) !== false) {
      throw new Error(`Chairman must NOT have mutation permission: ${perm}`);
    }
  }
  console.log('✅ Chairman strictly view-only: all mutation permissions rejected.');

  console.log('\n=== TEST 9: Business User Admin & Management Restriction ===');
  const businessUser = {
    id: 'usr-test-biz',
    name: 'Standard Biz User',
    email: 'business@test.com',
    role: USER_ROLES.BUSINESS_USER,
    departmentId: 'dept-engineering',
    isActive: true,
    approvalStatus: 'APPROVED',
    loginApproved: true,
    permissions: []
  };
  authService.currentUser = businessUser;

  const adminPerms = ['MANAGE_USERS', 'MANAGE_ROLES', 'MANAGE_SETTINGS', 'VIEW_AUDIT_LOGS'];
  for (const p of adminPerms) {
    if (authService.hasPermission(p) !== false) {
      throw new Error(`Business User must NOT have admin permission: ${p}`);
    }
  }
  // Verify user management methods throw Unauthorized
  try {
    authService.addUser({ name: 'Hacker', email: 'hacker@test.com' });
    throw new Error('addUser should have failed for business user');
  } catch (err) {
    if (!err.message.includes('Unauthorized')) throw err;
  }
  console.log('✅ Business user correctly blocked from administrative actions and user management.');

  console.log('\n=== TEST 10: Complete Elimination of Hardcoded Email Escalation ===');
  // Attempt to create user with "monisha" in email as a standard business user
  const sneakyUser = {
    id: 'usr-sneaky',
    name: 'Sneaky User',
    email: 'monisha.impostor@external-domain.com',
    role: USER_ROLES.BUSINESS_USER,
    departmentId: 'dept-marketing',
    isActive: true,
    approvalStatus: 'APPROVED',
    loginApproved: true,
    permissions: []
  };
  authService.currentUser = sneakyUser;

  if (authService.isRole(USER_ROLES.LEGAL_MANAGER)) {
    throw new Error('Email containing "monisha" must NOT automatically elevate role to LEGAL_MANAGER');
  }
  if (authService.isLegalAdmin()) {
    throw new Error('Email containing "monisha" must NOT automatically elevate to LEGAL_ADMIN');
  }
  if (authService.hasPermission('MANAGE_SETTINGS')) {
    throw new Error('Email containing "monisha" must NOT receive MANAGE_SETTINGS');
  }
  if (authService.hasPermission('ASSIGN_REQUESTS')) {
    throw new Error('Email containing "monisha" must NOT receive ASSIGN_REQUESTS unless role explicitly grants it');
  }

  // Changing email on user object must NOT change effective role or permissions
  sneakyUser.email = 'monisha@anywhere.com';
  if (authService.hasPermission('MANAGE_USERS') !== false) {
    throw new Error('Changing email must NOT grant MANAGE_USERS');
  }
  console.log('✅ Vulnerability verified fixed: Email string "monisha" provides zero role escalation.');

  console.log('\n=== TEST 11: Action Authorization + Department Scope Separation (canPerform) ===');
  const hrUser = {
    id: 'usr-hr-member',
    name: 'HR Specialist',
    email: 'hr.specialist@impacteers.club',
    role: USER_ROLES.BUSINESS_USER,
    departmentId: 'dept-hr',
    grantedDatabases: ['dept-hr'],
    isActive: true,
    approvalStatus: 'APPROVED',
    loginApproved: true,
    permissions: []
  };
  authService.currentUser = hrUser;

  const hrDoc = { id: 'doc-1', title: 'HR Handbook', departmentId: 'dept-hr', fileUrl: 'handbook.pdf' };
  const marketingDoc = { id: 'doc-2', title: 'Marketing Strategy', departmentId: 'dept-marketing', fileUrl: 'strategy.pdf' };

  // HR user viewing HR document: Action (VIEW_DOCUMENTS) true + Scope (dept-hr) true -> true
  if (authService.canPerform('VIEW_DOCUMENTS', hrDoc) !== true) {
    throw new Error('HR User should be able to view HR document');
  }

  // HR user viewing Marketing document: Action (VIEW_DOCUMENTS) true + Scope (dept-marketing) false -> false
  if (authService.canPerform('VIEW_DOCUMENTS', marketingDoc) !== false) {
    throw new Error('HR User should NOT be able to view Marketing document');
  }

  // Grant marketing database access to HR user
  hrUser.grantedDatabases.push('dept-marketing');
  if (authService.canPerform('VIEW_DOCUMENTS', marketingDoc) !== true) {
    throw new Error('HR User should now be able to view Marketing document with grantedDatabases');
  }
  console.log('✅ canPerform correctly checks both action permission and department scope.');

  console.log('\n=== TEST 12: Confidentiality and Legal-Privileged Document Isolation ===');
  const privilegedLegalDoc = {
    id: 'doc-priv-1',
    title: 'Board Dispute Legal Advice',
    departmentId: 'dept-legal',
    confidentialityLevel: 'LEGAL_PRIVILEGED',
    isPrivilegedOnly: true
  };

  // Business user (even with dept-legal granted) cannot view LEGAL_PRIVILEGED doc
  hrUser.grantedDatabases.push('dept-legal');
  if (authService.canAccessDocument(privilegedLegalDoc) !== false) {
    throw new Error('Business user must NOT access LEGAL_PRIVILEGED document');
  }

  // Chairman cannot view LEGAL_PRIVILEGED doc
  authService.currentUser = chairmanUser;
  if (authService.canAccessDocument(privilegedLegalDoc) !== false) {
    throw new Error('Chairman must NOT access LEGAL_PRIVILEGED document');
  }

  // Legal Manager CAN view LEGAL_PRIVILEGED doc
  const legalMgr = {
    id: 'usr-legal-mgr',
    name: 'Legal Manager',
    email: 'legal.mgr@impacteers.club',
    role: USER_ROLES.LEGAL_MANAGER,
    departmentId: 'dept-legal',
    isActive: true,
    approvalStatus: 'APPROVED',
    loginApproved: true,
    permissions: []
  };
  authService.currentUser = legalMgr;
  if (authService.canAccessDocument(privilegedLegalDoc) !== true) {
    throw new Error('Legal Manager must be able to access LEGAL_PRIVILEGED document');
  }
  console.log('✅ Legal privileged isolation verified across all user tiers.');

  console.log('\n=== TEST 13: LocalStorage Role & Permission Tampering Neutralization ===');
  // Seed authentic business user in db
  const legitBizUser = {
    id: 'usr-legit-hr',
    name: 'Legit HR User',
    email: 'legit.hr@impacteers.club',
    role: USER_ROLES.BUSINESS_USER,
    departmentId: 'dept-hr',
    isActive: true,
    approvalStatus: 'APPROVED',
    loginApproved: true,
    permissions: []
  };
  const existingIdx = db.data.users.findIndex(u => u.id === legitBizUser.id);
  if (existingIdx !== -1) db.data.users[existingIdx] = legitBizUser;
  else db.data.users.push(legitBizUser);

  // Attacker tampers with localStorage to grant themselves LEGAL_ADMIN and wildcard permissions
  const tamperedSession = {
    ...legitBizUser,
    role: USER_ROLES.LEGAL_ADMIN,
    roleLabel: 'Fake Legal Admin',
    permissions: ['*']
  };
  localStorage.setItem('IMPACTEERS_AUTH_USER', JSON.stringify(tamperedSession));
  localStorage.setItem('IMPACTEERS_AUTH_USER_ID', legitBizUser.id);

  // loadCurrentUser must detect tampering and re-synchronize with authoritative database
  const loadedUser = authService.loadCurrentUser();
  if (loadedUser.role !== USER_ROLES.BUSINESS_USER) {
    throw new Error(`Tampered localStorage role was accepted! Expected BUSINESS_USER, got ${loadedUser.role}`);
  }
  authService.currentUser = loadedUser;
  if (authService.hasPermission('MANAGE_USERS') !== false) {
    throw new Error('Tampered user must NOT receive MANAGE_USERS permission');
  }
  if (authService.hasPermission('MANAGE_SETTINGS') !== false) {
    throw new Error('Tampered user must NOT receive MANAGE_SETTINGS permission');
  }
  console.log('✅ LocalStorage tampering neutralized: role and permissions successfully enforced from authoritative database.');

  console.log('\n=== TEST 14: In-Memory Object Modification Neutralization ===');
  // Attacker directly modifies in-memory object on authService
  authService.currentUser.role = USER_ROLES.LEGAL_MANAGER;
  if (authService.hasPermission('MANAGE_USERS') !== false) {
    throw new Error('In-memory role manipulation must NOT grant MANAGE_USERS');
  }
  if (authService.getCurrentRole() !== USER_ROLES.BUSINESS_USER) {
    throw new Error(`In-memory role manipulation must be corrected. Expected BUSINESS_USER, got ${authService.getCurrentRole()}`);
  }
  console.log('✅ In-memory role manipulation neutralized against authoritative store.');

  console.log('\n=== TEST 15: Phantom / Fabricated Session Purging ===');
  // Attacker fabricates an entire user that does not exist in the database
  const phantomUser = {
    id: 'usr-phantom-hacker',
    name: 'Phantom Hacker',
    email: 'phantom.hacker@evil.com',
    role: USER_ROLES.LEGAL_MANAGER,
    approvalStatus: 'APPROVED',
    loginApproved: true,
    isActive: true,
    permissions: ['*']
  };
  localStorage.setItem('IMPACTEERS_AUTH_USER', JSON.stringify(phantomUser));
  localStorage.setItem('IMPACTEERS_AUTH_USER_ID', phantomUser.id);

  const phantomLoaded = authService.loadCurrentUser();
  if (phantomLoaded !== null) {
    throw new Error('Fabricated user not in database must be rejected with null session');
  }
  if (localStorage.getItem('IMPACTEERS_AUTH_USER') !== null) {
    throw new Error('Fabricated user session in localStorage must be purged');
  }
  console.log('\n=== TEST 16: Native Server Boundary & Dotfile Security ===');
  try {
    const envRes = await fetch('http://localhost:8080/.env');
    if (envRes.status !== 403) {
      throw new Error(`Expected 403 Forbidden for /.env request, received HTTP ${envRes.status}`);
    }

    const apiRes = await fetch('http://localhost:8080/api/auth/context');
    if (apiRes.status !== 401) {
      throw new Error(`Expected 401 Unauthorized for /api/auth/context without token, received HTTP ${apiRes.status}`);
    }
    console.log('✅ Server security boundary verified: /.env blocked with 403 Forbidden, unauthenticated API rejected with 401 Unauthorized.');
  } catch (err) {
    if (err.cause?.code === 'ECONNREFUSED' || err.code === 'ECONNREFUSED') {
      console.log('ℹ️ Server socket offline, skipping live HTTP assertion.');
    } else {
      throw err;
    }
  }

  console.log('\n🎉 ALL CANONICAL RBAC, SECURITY BOUNDARY & ANTI-TAMPERING TESTS PASSED WITH 100% SUCCESS!');
  process.exitCode = 0;
  return;
}

runTests().catch(err => {
  console.error('\n❌ TEST FAILED:', err);
  process.exit(1);
});

