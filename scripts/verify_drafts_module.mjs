/**
 * Impacteers DMS - Comprehensive Verification Suite for Legal Drafts Module
 * Tests RBAC, version control, audit logging, isolation invariants, and UI rendering
 */

import { db, DEFAULT_DRAFT_CATEGORIES, DEFAULT_DRAFT_TEMPLATES } from '../src/js/db.js';
import { authService } from '../src/js/services/authService.js';
import { draftService } from '../src/js/services/draftService.js';
import { auditService } from '../src/js/services/auditService.js';
import { renderSidebar } from '../src/js/components/Sidebar.js';
import { renderDraftsPage } from '../src/js/pages/DraftsPage.js';
import { renderCreateRequestPage } from '../src/js/pages/CreateRequestPage.js';

let passed = 0;
let total = 0;

function assert(condition, message) {
  total++;
  if (condition) {
    console.log(`✅ PASSED: ${message}`);
    passed++;
  } else {
    console.error(`❌ FAILED: ${message}`);
    throw new Error(`Assertion failed: ${message}`);
  }
}

async function runDraftsVerification() {
  console.log('====================================================');
  console.log('📝 RUNNING IMPACTEERS DMS DRAFTS MODULE VERIFICATION');
  console.log('====================================================\n');

  // Ensure DB initialized
  db.ensureSchema();
  if (!db.data.draft_categories || db.data.draft_categories.length === 0) {
    db.data.draft_categories = [...DEFAULT_DRAFT_CATEGORIES];
  }
  if (!db.data.drafts || db.data.drafts.length === 0) {
    db.data.drafts = JSON.parse(JSON.stringify(DEFAULT_DRAFT_TEMPLATES));
  }

  const users = db.data.users || [];
  const legalUser = users.find(u => u.role === 'LEGAL_MANAGER' || u.role === 'LEGAL_ADMIN');
  const businessUser = users.find(u => u.role === 'BUSINESS_USER');
  const chairmanUser = users.find(u => u.role === 'CHAIRMAN');

  assert(Boolean(legalUser), 'Legal Manager user found in database');
  assert(Boolean(businessUser), 'Business User found in database');
  assert(Boolean(chairmanUser), 'Chairman user found in database');

  // --- TEST GROUP 1: Repository Initialization & Schema ---
  console.log('\n--- TEST GROUP 1: Repository Initialization & Standard Categories ---');
  const categories = draftService.getCategories();
  assert(categories.length >= 9, `Initial categories initialized (found ${categories.length})`);
  assert(categories.includes('Non-Disclosure Agreements (NDA)'), 'Category "Non-Disclosure Agreements (NDA)" present');
  assert(categories.includes('Service Agreements'), 'Category "Service Agreements" present');
  assert(categories.includes('Employment and HR Documents'), 'Category "Employment and HR Documents" present');
  assert(categories.includes('Vendor Agreements'), 'Category "Vendor Agreements" present');

  authService.currentUser = legalUser;
  const initialDrafts = draftService.getDrafts();
  assert(initialDrafts.length >= 8, `Standard draft templates pre-seeded (found ${initialDrafts.length})`);
  const sampleNda = initialDrafts.find(d => d.category.includes('NDA'));
  assert(Boolean(sampleNda), 'Standard Mutual NDA template found in repository');
  assert(sampleNda.version === 'v2.0', 'Mutual NDA template version is v2.0');
  assert(Array.isArray(sampleNda.versionHistory), 'Template has versionHistory array');

  // --- TEST GROUP 2: Strict RBAC & Legal Manager Management Permissions ---
  console.log('\n--- TEST GROUP 2: Legal Manager Management Operations ---');
  authService.currentUser = legalUser;

  // 1. Upload new template
  const newTemplate = draftService.createDraft({
    title: 'Consultancy Retainer Framework Agreement',
    category: 'Consultancy Agreements',
    description: 'Master retainer agreement for external strategic technology and management consultants.',
    fileFormat: 'DOCX',
    fileName: 'Consultancy_Retainer_2026.docx',
    fileSize: '1.4 MB',
    tags: ['consultancy', 'advisory', 'retainer']
  });

  assert(Boolean(newTemplate.id), `Legal Manager uploaded new draft template (ID: ${newTemplate.id})`);
  assert(newTemplate.version === 'v1.0', 'New template version is v1.0');
  assert(newTemplate.uploadedBy === legalUser.name, `UploadedBy matches legal user (${legalUser.name})`);
  assert(newTemplate.versionHistory.length === 1, 'Initial version history record created');

  // 2. Edit draft metadata
  const updatedTemplate = draftService.updateDraft(newTemplate.id, {
    title: 'Consultancy Retainer & Advisory Framework Agreement',
    description: 'Updated master retainer agreement covering advisory milestones and IP assignment.'
  });
  assert(updatedTemplate.title.includes('Advisory'), 'Legal Manager edited draft title');
  assert(updatedTemplate.description.includes('IP assignment'), 'Legal Manager edited draft description');

  // 3. Replace template file with minor version increment (v1.0 -> v1.1)
  const minorReplaced = draftService.replaceDraft(newTemplate.id, {
    fileName: 'Consultancy_Retainer_2026_v1.1.docx',
    fileSize: '1.5 MB',
    changeNotes: 'Refined standard IP assignment clause 7.',
    isMajorIncrement: false
  });
  assert(minorReplaced.version === 'v1.1', `Version successfully incremented to v1.1 (found ${minorReplaced.version})`);
  assert(minorReplaced.versionHistory.length === 2, 'Version history has 2 immutable snapshots');
  assert(minorReplaced.versionHistory[0].version === 'v1.1', 'Latest version snapshot is v1.1');
  assert(minorReplaced.versionHistory[1].version === 'v1.0', 'Previous version snapshot retained as v1.0');

  // 4. Replace template file with major version increment (v1.1 -> v2.0)
  const majorReplaced = draftService.replaceDraft(newTemplate.id, {
    fileName: 'Consultancy_Retainer_2026_v2.0.docx',
    fileSize: '1.7 MB',
    changeNotes: 'Substantive overhaul of fee structures and tax withholding obligations.',
    isMajorIncrement: true
  });
  assert(majorReplaced.version === 'v2.0', `Version successfully incremented to v2.0 (found ${majorReplaced.version})`);
  assert(majorReplaced.versionHistory.length === 3, 'Version history has 3 immutable snapshots');
  assert(majorReplaced.versionHistory[0].notes.includes('overhaul'), 'Major version changelog notes retained');

  // 5. Manage categories
  const newCatList = draftService.createCategory('Data Privacy & Security Addenda');
  assert(newCatList.includes('Data Privacy & Security Addenda'), 'Legal Manager successfully added new category');

  // 6. Archive draft
  const archived = draftService.archiveDraft(newTemplate.id);
  assert(archived.isArchived === true, 'Draft template marked isArchived: true');
  assert(archived.archivedBy === legalUser.name, 'ArchivedBy recorded authentic legal user name');

  // 7. Verify Legal Manager can see archived drafts when requested
  const legalDraftsWithArchived = draftService.getDrafts({ includeArchived: true });
  assert(legalDraftsWithArchived.some(d => d.id === newTemplate.id), 'Legal Manager can see archived draft when includeArchived: true');

  // 8. Restore draft
  const restored = draftService.restoreDraft(newTemplate.id);
  assert(restored.isArchived === false, 'Draft template restored to active repository');

  // --- TEST GROUP 3: Business User Read-Only & Access Restrictions ---
  console.log('\n--- TEST GROUP 3: Business User Authorization & Access Boundaries ---');
  authService.currentUser = businessUser;

  // 1. Business user can view active drafts
  const businessDrafts = draftService.getDrafts();
  assert(businessDrafts.length > 0, `Business User can view active drafts (${businessDrafts.length} templates)`);

  // 2. Business user download active draft
  const initialDownloadCount = restored.downloadCount || 0;
  const downloaded = draftService.downloadDraft(newTemplate.id);
  assert(downloaded.title === restored.title, 'Business User can download active draft template');
  const afterDownload = draftService.getDraftById(newTemplate.id);
  assert(afterDownload.downloadCount === initialDownloadCount + 1, 'Download count automatically incremented');

  // 3. Business user CANNOT upload drafts
  let uploadBlocked = false;
  try {
    draftService.createDraft({
      title: 'Illegal Business Draft',
      category: 'Vendor Agreements',
      description: 'Test unauthorized draft upload'
    });
  } catch (e) {
    uploadBlocked = true;
  }
  assert(uploadBlocked, 'Business User strictly blocked from uploading draft templates');

  // 4. Business user CANNOT edit drafts
  let editBlocked = false;
  try {
    draftService.updateDraft(newTemplate.id, { title: 'Hacked Title' });
  } catch (e) {
    editBlocked = true;
  }
  assert(editBlocked, 'Business User strictly blocked from editing draft metadata');

  // 5. Business user CANNOT replace drafts
  let replaceBlocked = false;
  try {
    draftService.replaceDraft(newTemplate.id, { fileName: 'hacked.docx' });
  } catch (e) {
    replaceBlocked = true;
  }
  assert(replaceBlocked, 'Business User strictly blocked from replacing draft templates');

  // 6. Business user CANNOT archive or delete drafts
  let archiveBlocked = false;
  try {
    draftService.archiveDraft(newTemplate.id);
  } catch (e) {
    archiveBlocked = true;
  }
  assert(archiveBlocked, 'Business User strictly blocked from archiving drafts');

  let deleteBlocked = false;
  try {
    draftService.deleteDraft(newTemplate.id);
  } catch (e) {
    deleteBlocked = true;
  }
  assert(deleteBlocked, 'Business User strictly blocked from deleting drafts');

  // 7. Business user CANNOT create categories
  let catBlocked = false;
  try {
    draftService.createCategory('Hacked Category');
  } catch (e) {
    catBlocked = true;
  }
  assert(catBlocked, 'Business User strictly blocked from creating draft categories');

  // 8. Re-archive template as legal manager and verify business user CANNOT view or download it
  authService.currentUser = legalUser;
  draftService.archiveDraft(newTemplate.id);

  authService.currentUser = businessUser;
  const businessViewAfterArchive = draftService.getDrafts({ includeArchived: true });
  assert(!businessViewAfterArchive.some(d => d.id === newTemplate.id), 'Business User strictly cannot see archived draft even if requesting it');

  let downloadArchivedBlocked = false;
  try {
    draftService.downloadDraft(newTemplate.id);
  } catch (e) {
    downloadArchivedBlocked = true;
  }
  assert(downloadArchivedBlocked, 'Business User strictly blocked from downloading archived draft');

  // --- TEST GROUP 4: Chairman View-Only Boundaries ---
  console.log('\n--- TEST GROUP 4: Executive Chairman Authorization Boundaries ---');
  authService.currentUser = chairmanUser;

  // 1. Chairman can view active drafts
  const chairmanDrafts = draftService.getDrafts();
  assert(chairmanDrafts.length > 0, `Chairman can view active draft templates (${chairmanDrafts.length} templates)`);
  assert(!chairmanDrafts.some(d => d.id === newTemplate.id), 'Chairman cannot view archived draft');

  // 2. Chairman can download active draft
  const activeDraft = chairmanDrafts[0];
  const chairmanDownload = draftService.downloadDraft(activeDraft.id);
  assert(Boolean(chairmanDownload), 'Chairman can download active draft template for executive review');

  // 3. Chairman strictly blocked from mutations
  let chairmanUploadBlocked = false;
  try {
    draftService.createDraft({ title: 'Chairman Template', category: 'Other', description: 'Test' });
  } catch (e) {
    chairmanUploadBlocked = true;
  }
  assert(chairmanUploadBlocked, 'Chairman strictly blocked from uploading draft templates');

  let chairmanEditBlocked = false;
  try {
    draftService.updateDraft(activeDraft.id, { title: 'Chairman Override' });
  } catch (e) {
    chairmanEditBlocked = true;
  }
  assert(chairmanEditBlocked, 'Chairman strictly blocked from editing draft templates');

  // --- TEST GROUP 5: Repository Isolation & Vault Invariants ---
  console.log('\n--- TEST GROUP 5: Strict Repository Isolation & Invariants ---');
  const vaultDocsBefore = [...(db.data.documents || [])];
  const requestsBefore = [...(db.data.requests || [])];

  // Re-restore template as legal manager
  authService.currentUser = legalUser;
  draftService.restoreDraft(newTemplate.id);

  // Business user downloads template
  authService.currentUser = businessUser;
  draftService.downloadDraft(newTemplate.id);

  const vaultDocsAfter = [...(db.data.documents || [])];
  const requestsAfter = [...(db.data.requests || [])];

  assert(vaultDocsBefore.length === vaultDocsAfter.length, 'INVARIANT: Central Documents Vault unchanged by draft operations');
  assert(!vaultDocsAfter.some(d => d.id === newTemplate.id), 'INVARIANT: Draft template does not automatically exist in Documents Vault');
  assert(requestsBefore.length === requestsAfter.length, 'INVARIANT: Requests queue unaffected by draft downloads');

  // Clean up test template
  authService.currentUser = legalUser;
  draftService.deleteDraft(newTemplate.id);
  assert(!db.data.drafts.some(d => d.id === newTemplate.id), 'Draft successfully deleted by Legal Manager');

  // --- TEST GROUP 6: Audit Trail Generation ---
  console.log('\n--- TEST GROUP 6: Immutable Audit Trail Generation ---');
  const logs = auditService.getLogs();
  assert(logs.some(l => l.action === 'UPLOAD_LEGAL_DRAFT'), 'Audit log contains UPLOAD_LEGAL_DRAFT');
  assert(logs.some(l => l.action === 'EDIT_LEGAL_DRAFT'), 'Audit log contains EDIT_LEGAL_DRAFT');
  assert(logs.some(l => l.action === 'REPLACE_LEGAL_DRAFT'), 'Audit log contains REPLACE_LEGAL_DRAFT');
  assert(logs.some(l => l.action === 'ARCHIVE_LEGAL_DRAFT'), 'Audit log contains ARCHIVE_LEGAL_DRAFT');
  assert(logs.some(l => l.action === 'RESTORE_LEGAL_DRAFT'), 'Audit log contains RESTORE_LEGAL_DRAFT');
  assert(logs.some(l => l.action === 'DELETE_LEGAL_DRAFT'), 'Audit log contains DELETE_LEGAL_DRAFT');
  assert(logs.some(l => l.action === 'DOWNLOAD_LEGAL_DRAFT'), 'Audit log contains DOWNLOAD_LEGAL_DRAFT');
  assert(logs.some(l => l.action === 'CREATE_DRAFT_CATEGORY'), 'Audit log contains CREATE_DRAFT_CATEGORY');

  // --- TEST GROUP 7: UI & Navigation Integration ---
  console.log('\n--- TEST GROUP 7: UI & Navigation Integration ---');
  // 1. Sidebar contains Drafts item for all roles
  authService.currentUser = legalUser;
  const legalSidebar = renderSidebar('drafts');
  assert(legalSidebar.includes('Drafts'), 'Sidebar contains Drafts navigation item for Legal Manager');
  assert(legalSidebar.includes('active'), 'Drafts item receives active highlighting when activeRoute is drafts');

  authService.currentUser = businessUser;
  const businessSidebar = renderSidebar('dashboard');
  assert(businessSidebar.includes('Drafts'), 'Sidebar contains Drafts navigation item for Business User');

  authService.currentUser = chairmanUser;
  const chairmanSidebar = renderSidebar('dashboard');
  assert(chairmanSidebar.includes('Drafts'), 'Sidebar contains Drafts navigation item for Chairman');

  // 2. Drafts Page UI rendering
  authService.currentUser = legalUser;
  const legalDraftsPageHtml = renderDraftsPage();
  assert(legalDraftsPageHtml.includes('Legal Drafts & Templates'), 'Drafts page title rendered');
  assert(legalDraftsPageHtml.includes('btn-upload-new-draft'), 'Legal Manager sees "+ Upload Draft Template" button');
  assert(legalDraftsPageHtml.includes('btn-manage-categories'), 'Legal Manager sees "Manage Categories" button');

  authService.currentUser = businessUser;
  const businessDraftsPageHtml = renderDraftsPage();
  assert(!businessDraftsPageHtml.includes('btn-upload-new-draft'), 'Business User does NOT see upload draft button');
  assert(!businessDraftsPageHtml.includes('btn-manage-categories'), 'Business User does NOT see manage categories button');
  assert(businessDraftsPageHtml.includes('Submit for Review'), 'Business User sees "Submit for Review" button on cards');

  authService.currentUser = chairmanUser;
  const chairmanDraftsPageHtml = renderDraftsPage();
  assert(chairmanDraftsPageHtml.includes('Executive View-Only Mode'), 'Chairman sees Executive View-Only badge');
  assert(!chairmanDraftsPageHtml.includes('Submit for Review'), 'Chairman does NOT see "Submit for Review" button');

  // 3. Create Request Page prefill integration
  authService.currentUser = businessUser;
  const sampleDraft = db.data.drafts[0];
  const createRequestHtml = renderCreateRequestPage(sampleDraft.id);
  assert(createRequestHtml.includes('Prepared from Legal Draft Template'), 'Create Request Page renders legal template origin banner');
  assert(createRequestHtml.includes(sampleDraft.title), 'Create Request Page prefills template title');
  assert(createRequestHtml.includes(sampleDraft.version), 'Create Request Page prefills template version');

  console.log('\n====================================================');
  console.log(`🎉 ALL ${passed}/${total} DRAFTS MODULE VERIFICATION TESTS PASSED!`);
  console.log('====================================================');
}

runDraftsVerification().catch(err => {
  console.error('\n❌ VERIFICATION SUITE FAILED:', err);
  process.exit(1);
});
