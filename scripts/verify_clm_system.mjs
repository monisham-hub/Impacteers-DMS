/**
 * Comprehensive End-to-End CLM (Contract Lifecycle Management) Verification Suite
 * Validates All 9 Canonical CLM Lifecycle Stages, 6-Tab Workspace, and Critical Governance Invariants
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
const { contractService } = await import('../src/js/services/contractService.js');
const { auditService } = await import('../src/js/services/auditService.js');
const { renderRequestDetailPage } = await import('../src/js/pages/RequestDetailPage.js');
const { CLM_WORKFLOW_STAGES, REQUEST_STATUSES } = await import('../src/js/constants.js');

console.log('====================================================');
console.log('🏛️ RUNNING ENTERPRISE CLM 9-STAGE LIFECYCLE AUDIT');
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

// 1. Initialize schema and users
db.ensureSchema();
const monishaLegal = db.data.users.find(u => u.email === 'monisha.m@impacteers.com') || db.data.users.find(u => u.email === 'monisha@impacteers.club');
const edwinBusiness = db.data.users.find(u => u.role === 'BUSINESS_USER');
const chairmanUser = db.data.users.find(u => u.role === 'CHAIRMAN');

assert(!!monishaLegal, 'Legal Manager user (Monisha) located');
assert(!!edwinBusiness, 'Business User (Edwin) located');
assert(!!chairmanUser, 'Executive Chairman user located');

// ====================================================
// STAGE 1: NEW DOCUMENT REQUEST INTAKE
// ====================================================
console.log('\n--- STAGE 1: New Document Request Intake & Synthesis ---');
authService.currentUser = edwinBusiness;

const newReq = requestService.createRequest({
  title: 'Global Master Cloud Software Agreement',
  requestType: 'Review an Existing Agreement',
  departmentId: edwinBusiness.departmentId,
  priority: 'HIGH',
  requiredByDate: '2026-12-15',
  description: 'Enterprise vendor SaaS agreement covering multi-region platform infrastructure.',
  fileName: 'Global_Cloud_Agreement_Master.docx',
  fileSize: '3.1 MB'
});

assert(!!newReq.id, 'New CLM request created with unique ID');
assert(newReq.status === 'PENDING_ACCEPTANCE' || newReq.status === 'SUBMITTED', 'Initial intake status is PENDING_ACCEPTANCE/SUBMITTED');
assert(newReq.contractId && newReq.contractId.startsWith('CNT-2026-'), 'Canonical Contract ID synthesized (CNT-2026-XXXX)');
assert((newReq.documentVersions || []).length >= 1, 'Initial v1.0 document version synthesized');
assert(newReq.documentVersions[0].category === 'ORIGINAL', 'First document category is ORIGINAL');
assert(newReq.documentVersions[0].isLatest === true, 'v1.0 is initially marked isLatest: true');

// ====================================================
// STAGE 2: LEGAL INTAKE & ACCEPTANCE / REJECTION
// ====================================================
console.log('\n--- STAGE 2: Legal Intake & Acceptance / Rejection ---');
authService.currentUser = monishaLegal;

// Test Rejection branch on temporary request
const rejReq = requestService.createRequest({
  title: 'Out of Scope Marketing Survey',
  requestType: 'Other Legal Advisory',
  departmentId: edwinBusiness.departmentId,
  priority: 'LOW',
  requiredByDate: '2026-11-30',
  description: 'Informal survey request.'
});

const rejected = requestService.rejectLegalRequest(rejReq.id, {
  reason: 'Scope outside legal advisory jurisdiction',
  remarks: 'Standard survey templates should be utilized without bespoke legal triage.',
  supportingInfo: 'See HR & Marketing shared policies.'
});
assert(rejected.status === 'REJECTED', 'Stage 2: Rejection sets status REJECTED');
assert(rejected.rejectionDetails && rejected.rejectionDetails.reason.includes('Scope outside'), 'Rejection details and reason recorded');

// Test Acceptance branch on newReq
const accepted = requestService.acceptLegalRequest(newReq.id, {
  committedDate: '2026-12-10',
  reviewPriority: 'HIGH',
  remarks: 'Request accepted for substantive Legal Review. Target SLA locked.',
  messageToRequester: 'Please supply vendor SOC2 compliance exhibit.'
});
assert(accepted.status === 'ACCEPTED_PENDING_REVIEW', 'Stage 2: Acceptance sets status ACCEPTED_PENDING_REVIEW');
assert(accepted.acceptanceDetails && accepted.acceptanceDetails.acceptedBy === monishaLegal.name, 'Accepting counsel recorded');
assert(accepted.currentDueDate === '2026-12-10', 'Committed completion date recorded');

// ====================================================
// STAGE 3: LEGAL REVIEW & 8 CRITICAL CLAUSES CHECKLIST
// ====================================================
console.log('\n--- STAGE 3: Substantive Legal Review & 8 Critical Clauses ---');
const reviewStarted = requestService.startSubstantiveLegalReview(newReq.id);
assert(reviewStarted.status === 'UNDER_LEGAL_REVIEW', 'Stage 3: Substantive review start sets status UNDER_LEGAL_REVIEW');
assert(reviewStarted.substantiveReview?.isReviewStarted === true, 'Substantive review active flag set');
assert(Array.isArray(reviewStarted.criticalClauses) && reviewStarted.criticalClauses.length === 8, 'Standard 8 Critical Clauses Checklist present');

const termClause = reviewStarted.criticalClauses.find(c => c.id === 'clause-term' || c.name.includes('Term & Termination'));
assert(!!termClause, 'Critical Clause "Term & Termination" exists');

const assessedClause = requestService.updateCriticalClause(newReq.id, {
  clauseId: 'clause-liability',
  status: 'NEEDS_MODIFICATION',
  riskLevel: 'HIGH',
  notes: 'Indemnity is uncapped for vendor. Must cap at 12 months fees paid.'
});
assert(assessedClause.status === 'NEEDS_MODIFICATION', 'Critical clause updated to NEEDS_MODIFICATION');
assert(assessedClause.riskLevel === 'HIGH', 'Clause risk level set to HIGH');

// ====================================================
// STAGE 4: COLLABORATORS & OBSERVATIONS
// ====================================================
console.log('\n--- STAGE 4: Discussion Collaborators & Clause Observations ---');
const collab = requestService.addCollaboratorParticipant(newReq.id, {
  name: 'Devon Miles',
  email: 'devon.miles@impacteers.club',
  role: 'Chief Financial Officer',
  departmentName: 'Finance',
  accessScope: 'Commercial Terms Reviewer'
});
assert(collab && collab.name === 'Devon Miles', 'Collaborator participant created');
const reqWithCollab = requestService.getRequestById(newReq.id);
assert(reqWithCollab.participants.some(p => p.name === 'Devon Miles'), 'Collaborator (CFO) added to active participants');

// Add internal legal comment vs shared discussion
const comment = requestService.addComment(newReq.id, 'Internal note: Verify aggregate liability exposure with CFO.', true);
assert(comment.isInternalLegalOnly === true, 'Internal legal note flagged as private to legal');

const clauseObs = requestService.addClauseObservation(newReq.id, {
  clauseReference: 'Clause 6.2 - Indemnification Cap',
  issueIdentified: 'Unilateral uncapped indemnification',
  legalObservation: 'Standard Impacteers policy mandates mutual 1x annual fee aggregate cap.',
  requiredModification: 'Insert mutual liability cap of INR 50,00,000 or 12 months fee aggregate.',
  severity: 'HIGH'
});
assert(clauseObs.severity === 'HIGH', 'Structured clause observation recorded with HIGH severity');

// ====================================================
// STAGE 5: REVISION CYCLES & CONFIRMATION INVALIDATION
// ====================================================
console.log('\n--- STAGE 5: Document Revision Cycles & Invalidation Guardrail ---');

// Request changes from business
requestService.requestChanges(newReq.id, {
  remarks: 'Please coordinate with vendor to incorporate liability redline.',
  clauseObservations: [clauseObs]
});
const reqAfterChanges = requestService.getRequestById(newReq.id);
assert(reqAfterChanges.status === 'CHANGES_REQUESTED', 'Status moved to CHANGES_REQUESTED');

// Business responds and uploads revised document v2.0
authService.currentUser = edwinBusiness;
requestService.respondToClauseObservation(newReq.id, clauseObs.id, 'Vendor agreed to mutual 12-month cap.');
const v2Doc = requestService.uploadRevisionDraft(newReq.id, {
  fileName: 'Global_Cloud_Agreement_Master_v2_Redlined.docx',
  fileSize: '3.2 MB',
  revisionNotes: 'Vendor agreed to liability and dispute clauses.',
  revisedBy: edwinBusiness.name,
  category: 'REVISED'
});
assert(v2Doc.version === 'v2.0', 'Version sequentially incremented to v2.0');
assert(v2Doc.isLatest === true, 'v2.0 is latest document version');

// ====================================================
// STAGE 6: FINAL DRAFT CONFIRMATION & INVALIDATION TEST
// ====================================================
console.log('\n--- STAGE 6: Business Final Draft Confirmation ---');
const confirmedReq = requestService.confirmFinalDraft(newReq.id, {
  confirmedVersion: 'v2.0',
  confirmationRemarks: 'Business confirms all commercial terms and redlines in v2.0.'
});
assert(confirmedReq.status === 'FINAL_DRAFT_CONFIRMED', 'Stage 6: Status moved to FINAL_DRAFT_CONFIRMED');
assert(confirmedReq.businessConfirmation?.isValid === true, 'Business confirmation isValid is true');

// CRITICAL GOVERNANCE INVARIANT:
// Uploading a new revision MUST invalidate prior business confirmation
console.log('\n--- INVARIANT CHECK: Confirmation Invalidation on New Revision ---');
const v3Doc = requestService.uploadRevisionDraft(newReq.id, {
  fileName: 'Global_Cloud_Agreement_Master_v3_LateAdd.docx',
  fileSize: '3.3 MB',
  revisionNotes: 'Late addition of SLA annexure.',
  revisedBy: edwinBusiness.name,
  category: 'REVISED'
});
assert(v3Doc.version === 'v3.0', 'Draft updated to v3.0');
const reqAfterV3 = requestService.getRequestById(newReq.id);
assert(reqAfterV3.businessConfirmation.isValid === false, 'CRITICAL INVARIANT PASSED: Prior confirmation automatically invalidated (isValid: false)!');

// Business re-confirms v3.0
const reconfirmedReq = requestService.confirmFinalDraft(newReq.id, {
  confirmedVersion: 'v3.0',
  confirmationRemarks: 'Business confirms final v3.0 with SLA annexure.'
});
assert(reconfirmedReq.businessConfirmation.isValid === true, 'Business re-confirmation valid for v3.0');

// ====================================================
// STAGE 7: FINAL LEGAL VERIFICATION & APPROVAL
// ====================================================
console.log('\n--- STAGE 7: Final Legal Verification & Pre-Execution Approval ---');
authService.currentUser = monishaLegal;

const verifiedReq = requestService.verifyAndApproveFinalDraft(newReq.id, {
  approvalNotes: 'Legal counsel verified entity names, schedules, liability cap, and dispute resolution.',
  finalDraftName: 'Global_Cloud_Agreement_Master_v3_Approved.pdf'
});
assert(verifiedReq.status === 'FINAL_LEGAL_APPROVED', 'Stage 7: Status moved to FINAL_LEGAL_APPROVED');
assert(verifiedReq.legalVerification?.isApproved === true, 'Legal verification sign-off recorded');
const approvedVer = verifiedReq.documentVersions.find(v => v.category === 'FINAL_APPROVED');
assert(!!approvedVer, 'Final Approved Document version created in documentVersions');
assert(approvedVer.isLatest === true, 'Final Approved version marked isLatest: true');

// ====================================================
// STAGE 8: DUAL SIGNATURE TRACKING
// ====================================================
console.log('\n--- STAGE 8: Dual Signature Tracking (Client & Company) ---');

// Record Counterparty Client Signature
const clientSig = requestService.recordSignatorySignature(newReq.id, {
  partyType: 'client',
  signatoryName: 'Robert Vance (Vance Global Corp)',
  signatoryEmail: 'rvance@vancecorp.com',
  signedDate: '2026-11-20',
  signedFileName: 'Global_Cloud_Client_Signed.pdf'
});
assert(clientSig.signatures.client.status === 'SIGNED', 'Client signature marked SIGNED');
assert(clientSig.signatures.company.status === 'AWAITING', 'Company signature still AWAITING');
assert(clientSig.status === 'AWAITING_COMPANY_SIGNATURE', 'Status moved to AWAITING_COMPANY_SIGNATURE');

// Record Impacteers Corporate Signature -> Triggers Complete and Auto-Vault
const fullySigned = requestService.recordSignatorySignature(newReq.id, {
  partyType: 'company',
  signatoryName: 'Monisha M (Impacteers Legal)',
  signatoryEmail: 'monisha.m@impacteers.com',
  signedDate: '2026-11-21',
  signedFileName: 'Global_Cloud_Company_Signed.pdf'
});
assert(fullySigned.signatures.company.status === 'SIGNED', 'Company signature marked SIGNED');
assert(fullySigned.signatures.isFullyExecuted === true, 'Bilateral execution completed (isFullyExecuted: true)');
assert(fullySigned.status === 'COMPLETED', 'Status transitioned to COMPLETED');

// ====================================================
// STAGE 9: CENTRAL DOCUMENT VAULT & CONTRACT ARCHIVE
// ====================================================
console.log('\n--- STAGE 9: Vault Storage & Central Contracts Registration ---');

// Verify vaulted in db.data.documents
const vaultedDoc = db.data.documents.find(d => d.title.includes('Global Master Cloud Software Agreement'));
assert(!!vaultedDoc, 'Agreement registered in Central Document Vault (db.data.documents)');
assert(vaultedDoc.status === 'Executed', 'Vault document status is "Executed"');
assert(vaultedDoc.isFinal === true, 'Vault document marked isFinal: true');

// Verify registered in db.data.contracts
const vaultedContract = db.data.contracts.find(c => c.linkedRequestId === newReq.id || c.contractId === newReq.contractId);
assert(!!vaultedContract, 'Agreement registered in Central Contracts Registry (db.data.contracts)');
assert(vaultedContract.contractId === newReq.contractId, 'Contract ID matched in central registry');
assert(vaultedContract.status === 'ACTIVE' || vaultedContract.status === 'Active', 'Contract status is ACTIVE');

// ====================================================
// WORKSPACE UI: 6 TABS & JIRA PROGRESS TRACKER
// ====================================================
console.log('\n--- WORKSPACE UI: 6 Enterprise Tabs & Full Rendering ---');
authService.currentUser = monishaLegal;
const html = renderRequestDetailPage(newReq.id);

assert(typeof html === 'string' && html.length > 5000, 'RequestDetailPage renders complete HTML');
assert(html.includes('data-tab="tab-overview"'), 'UI contains Tab 1: Overview & Scope');
assert(html.includes('data-tab="tab-documents"'), 'UI contains Tab 2: Documents & Versions');
assert(html.includes('data-tab="tab-legal-review"'), 'UI contains Tab 3: Legal Review & Clauses');
assert(html.includes('data-tab="tab-communication"'), 'UI contains Tab 4: Communication / Conversation');
assert(html.includes('data-tab="tab-approvals-signatures"'), 'UI contains Tab 5: Approvals & Signatures');
assert(html.includes('data-tab="tab-activity-audit"'), 'UI contains Tab 6: Activity & Audit History');

assert(html.includes('jira-workflow-tracker'), 'UI contains Jira-style workflow tracker');
assert(html.includes('clause-checklist-table'), 'UI contains 8 Critical Clauses Checklist table');
assert(html.includes('signature-grid'), 'UI contains Dual Signature Tracking grid');
assert(html.includes('btn-compare-versions'), 'UI contains Redline Diff / Version Comparison button');
assert(html.includes(newReq.contractId), 'UI displays Contract ID');

console.log('\n====================================================');
console.log(`🎉 ALL ${passedTests}/${totalTests} CLM LIFECYCLE TESTS PASSED!`);
console.log('====================================================\n');
