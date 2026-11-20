/**
 * Automated Verification Suite for Enterprise Document Management & Legal Review Workflow Redesign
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

const { db } = await import('../src/js/db.js');
const { authService } = await import('../src/js/services/authService.js');
const { requestService } = await import('../src/js/services/requestService.js');
const { documentService } = await import('../src/js/services/documentService.js');
const { auditService } = await import('../src/js/services/auditService.js');
const { renderRequestDetailPage } = await import('../src/js/pages/RequestDetailPage.js');
const { WORKFLOW_STAGES, REQUEST_STATUSES } = await import('../src/js/constants.js');

console.log('====================================================');
console.log('🚀 RUNNING ENTERPRISE WORKFLOW & REDESIGN VERIFICATION');
console.log('====================================================\n');

let passedTests = 0;
let totalTests = 0;

function assert(condition, message) {
  totalTests++;
  if (!condition) {
    console.error(`❌ FAILED: ${message}`);
    process.exit(1);
  } else {
    passedTests++;
    console.log(`✅ PASSED: ${message}`);
  }
}

// Ensure database has clean state and demo users
db.ensureSchema();

// Login as Legal Manager Monisha
const monishaUser = db.data.users.find(u => u.email === 'monisha.m@impacteers.com') || db.data.users.find(u => u.email === 'monisha@impacteers.club');
authService.currentUser = monishaUser;

// Find or create test request
let testReq = db.data.requests.find(r => r.requestId === 'LEG-2026-0004');
if (!testReq) {
  testReq = {
    id: 'req-test-004',
    requestId: 'LEG-2026-0004',
    title: 'ABC Company Master Services Agreement (MSA)',
    requestType: 'Review a Document',
    priority: 'HIGH',
    departmentId: 'dept-hr',
    departmentName: 'HR',
    requestorId: 'akPI1kOdWyQXfs8DBmxsY6fLb9h2',
    requestorName: 'Edwin',
    requestorRole: 'HR Team Stakeholder',
    assignedLegalId: monishaUser.id,
    assignedLegalName: monishaUser.name,
    status: 'PENDING_ACCEPTANCE',
    requiredByDate: '2026-11-20',
    currentDueDate: '2026-11-20',
    description: 'Please review MSA with ABC Company regarding vendor staffing terms and indemnification caps.',
    attachedDocument: {
      name: 'ABC_Company_Staffing_MSA.docx',
      size: '1.8 MB',
      uploadedBy: 'Edwin',
      uploadedAt: '2026-11-18T10:00:00.000Z'
    },
    rescheduleProposal: null,
    rescheduleHistory: [],
    legalRemarks: [],
    reviewedDocument: null,
    finalDocument: null,
    createdAt: '2026-11-18T10:00:00.000Z',
    updatedAt: '2026-11-18T10:00:00.000Z'
  };
  db.data.requests.unshift(testReq);
}

console.log('--- TEST GROUP 1: Request Enrichment & 9-Stage Tracker ---');
const enrichedReq = requestService.getRequestById(testReq.id);
assert(enrichedReq !== null, 'Request successfully fetched by ID');
assert(Array.isArray(enrichedReq.workflowStages), 'Workflow stages synthesized on request');
assert(enrichedReq.workflowStages.length === 9, `Workflow has exactly 9 canonical stages (found ${enrichedReq.workflowStages.length})`);
assert(enrichedReq.workflowStages[0].id === 'SUBMITTED', 'Stage 1 is SUBMITTED');
assert(enrichedReq.workflowStages[1].id === 'DOC_UPLOADED', 'Stage 2 is DOC_UPLOADED');
assert(enrichedReq.workflowStages[2].id === 'LEGAL_REVIEW', 'Stage 3 is LEGAL_REVIEW');
assert(enrichedReq.workflowStages[3].id === 'CLARIFICATION_REVISION', 'Stage 4 is CLARIFICATION_REVISION');
assert(enrichedReq.workflowStages[4].id === 'LEGAL_APPROVAL', 'Stage 5 is LEGAL_APPROVAL');
assert(enrichedReq.workflowStages[5].id === 'MANAGEMENT_APPROVAL', 'Stage 6 is MANAGEMENT_APPROVAL');
assert(enrichedReq.workflowStages[6].id === 'SIGNATURE_PROCESS', 'Stage 7 is SIGNATURE_PROCESS');
assert(enrichedReq.workflowStages[7].id === 'FINAL_DOC_UPLOADED', 'Stage 8 is FINAL_DOC_UPLOADED');
assert(enrichedReq.workflowStages[8].id === 'COMPLETED', 'Stage 9 is COMPLETED');

console.log('\n--- TEST GROUP 2: Document Management & Version Control ---');
assert(Array.isArray(enrichedReq.documentVersions), 'Document versions array exists');
assert(enrichedReq.documentVersions.length >= 1, 'Initial document version v1.0 synthesized from intake document');
const v1 = enrichedReq.documentVersions[0];
assert(v1.version === 'v1.0', 'Initial document version is v1.0');
assert(v1.category === 'ORIGINAL', 'Initial document category is ORIGINAL');
assert(v1.isLatest === true, 'v1.0 is initially marked latest');

console.log('\n--- TEST GROUP 3: Legal Review Actions & Clause Observations ---');
// Monisha starts review
requestService.startLegalReview(testReq.id);
let reqAfterStart = requestService.getRequestById(testReq.id);
assert(reqAfterStart.status === 'UNDER_LEGAL_REVIEW', 'Status transitioned to UNDER_LEGAL_REVIEW');

// Monisha adds structured clause observation
const obs = requestService.addClauseObservation(testReq.id, {
  clauseReference: 'Clause 4.2 - Indemnification Cap',
  issueIdentified: 'Unlimited Consequential Liability',
  legalObservation: 'Standard Impacteers contracting requires 1x annual contract value cap.',
  requiredModification: 'Insert mutual indemnity cap and exclude consequential damages.',
  severity: 'HIGH'
});
assert(obs && obs.id, 'Clause observation created with unique ID');
assert(obs.severity === 'HIGH', 'Severity set to HIGH');
assert(obs.status === 'OPEN', 'Initial observation status is OPEN');

// Monisha requests changes
requestService.requestChanges(testReq.id, {
  remarks: 'Please revise Clause 4.2 and Net 30 payment terms.',
  comment: 'Follow up with counterparty legal counsel.'
});
let reqAfterChanges = requestService.getRequestById(testReq.id);
assert(reqAfterChanges.status === 'CHANGES_REQUESTED', 'Status transitioned to CHANGES_REQUESTED');
assert(reqAfterChanges.nextAction.ownerRole === 'Business Stakeholder', 'Next action assigned to Business Stakeholder');

console.log('\n--- TEST GROUP 4: Business Stakeholder Resubmission & Version Increment ---');
// Switch to Edwin (Business User)
const edwinUser = db.data.users.find(u => u.email === 'edwin@impacteers.club');
authService.currentUser = edwinUser;

// Edwin responds to clause observation
requestService.respondToClauseObservation(testReq.id, obs.id, 'Counterparty accepted 1x cap and mutual indemnity.');
let reqAfterResp = requestService.getRequestById(testReq.id);
const updatedObs = reqAfterResp.clauseObservations.find(o => o.id === obs.id);
assert(updatedObs.status === 'ADDRESSED', 'Clause observation status updated to ADDRESSED');
assert(updatedObs.businessResponse.respondedBy === edwinUser.name, 'Response recorded under authentic business user name');

// Edwin resubmits with revised document v2.0
requestService.resubmitRequest(testReq.id, {
  name: 'ABC_Company_Staffing_MSA_Revised_v2.0.docx',
  size: '1.9 MB',
  responseNotes: 'Revised draft incorporating 1x aggregate cap.'
});
let reqAfterResubmit = requestService.getRequestById(testReq.id);
assert(reqAfterResubmit.status === 'RESUBMITTED', 'Status transitioned to RESUBMITTED');
const latestVer = reqAfterResubmit.documentVersions[reqAfterResubmit.documentVersions.length - 1];
assert(latestVer.version === 'v2.0', `Version correctly incremented to v2.0 (found ${latestVer.version})`);
assert(latestVer.category === 'REVISED', 'Version category is REVISED');
assert(latestVer.isLatest === true, 'v2.0 marked as latest');
assert(reqAfterResubmit.documentVersions[0].isLatest === false, 'v1.0 is no longer latest');

console.log('\n--- TEST GROUP 5: Legal Approval & Final Execution ---');
// Switch back to Monisha
authService.currentUser = monishaUser;

// Monisha resolves observation and approves document
requestService.resolveClauseObservation(testReq.id, obs.id, 'Verified 1x liability cap wording in v2.0.');
let reqAfterResolve = requestService.getRequestById(testReq.id);
const resolvedObs = reqAfterResolve.clauseObservations.find(o => o.id === obs.id);
assert(resolvedObs.status === 'RESOLVED', 'Clause observation status is RESOLVED');

// Grant Legal Approval
requestService.approveDocument(testReq.id, {
  approvalNotes: 'All redlines confirmed. Approved for bilateral execution.'
});
let reqAfterApprove = requestService.getRequestById(testReq.id);
assert(reqAfterApprove.status === 'APPROVED', 'Status transitioned to APPROVED');
const approvedDraft = reqAfterApprove.documentVersions.find(v => v.category === 'FINAL_APPROVED');
assert(approvedDraft !== undefined, 'Final Approved Draft recorded in documentVersions');

// Upload Final Signed Document (Automatic completion and publishing to Central Vault)
requestService.uploadFinalSignedDocument(testReq.id, {
  name: 'ABC_Company_Staffing_MSA_Executed_Signed.pdf',
  size: '2.5 MB',
  commentText: 'Executed bilateral agreement signed by authorized officers.'
});
let reqAfterSigned = requestService.getRequestById(testReq.id);
assert(reqAfterSigned.status === 'COMPLETED', 'Status transitioned to COMPLETED');
assert(reqAfterSigned.finalDocument !== null, 'Final signed document saved on request');
const finalVer = reqAfterSigned.documentVersions.find(v => v.category === 'FINAL_SIGNED');
assert(finalVer !== undefined, 'Final Signed document recorded in version history');
assert(finalVer.isLatest === true, 'Final Signed document is marked latest');

// Verify document automatically published to Central Vault
const vaultDoc = db.data.documents.find(d => d.linkedRequestId === testReq.id);
assert(vaultDoc !== undefined, 'Executed agreement automatically published to Central Department Documents Vault');
assert(vaultDoc.status === 'Executed', 'Vault document status is Executed');

console.log('\n--- TEST GROUP 6: Strict RBAC & Fail-Closed Guardrails ---');
// Chairman strict view-only
const chairmanUser = db.data.users.find(u => u.email === 'chairman@impacteers.club');
authService.currentUser = chairmanUser;

let chairmanBlocked = false;
try {
  requestService.startLegalReview(testReq.id);
} catch (e) {
  chairmanBlocked = true;
}
assert(chairmanBlocked, 'Chairman cannot start review (fails closed)');

chairmanBlocked = false;
try {
  requestService.approveDocument(testReq.id, {});
} catch (e) {
  chairmanBlocked = true;
}
assert(chairmanBlocked, 'Chairman cannot approve document (fails closed)');

// Business User cannot approve
authService.currentUser = edwinUser;
let businessBlocked = false;
try {
  requestService.approveDocument(testReq.id, {});
} catch (e) {
  businessBlocked = true;
}
assert(businessBlocked, 'Business user cannot grant legal approval (fails closed)');

console.log('\n--- TEST GROUP 7: UI Rendering Verification ---');
authService.currentUser = monishaUser;
const html = renderRequestDetailPage(testReq.id);
assert(typeof html === 'string' && html.length > 500, 'renderRequestDetailPage returns valid HTML string');
assert(html.includes('LEG-2026-0004'), 'HTML contains Request ID');
assert(html.includes('jira-workflow-tracker'), 'HTML contains Jira-style workflow tracker');
assert(html.includes('Request Submitted'), 'HTML contains Stage 1: Request Submitted');
assert(html.includes('Final Signed Doc Uploaded'), 'HTML contains Stage 8: Final Signed Doc Uploaded');
assert(html.includes('tab-overview'), 'HTML contains Tab 1: Overview & Documents');
assert(html.includes('tab-legal-review'), 'HTML contains Tab 2: Legal Review & Clauses');
assert(html.includes('tab-activity-audit'), 'HTML contains Tab 3: Activity & Audit');
assert(html.includes('tab-conversation'), 'HTML contains Tab 4: Conversation');
assert(html.includes('btn-compare-versions'), 'HTML contains Compare Versions / Redline Diff button');
assert(html.includes('next-action-card'), 'HTML contains Dynamic Next Action card');

console.log('\n====================================================');
console.log(`🎉 ALL ${passedTests}/${totalTests} ENTERPRISE WORKFLOW & REDESIGN TESTS PASSED!`);
console.log('====================================================\n');
