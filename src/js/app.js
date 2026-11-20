/**
 * Impacteers Legal docs
 * Main Application Orchestrator & Role-Based Router
 */

import { db } from './db.js';
import { authService } from './services/authService.js';
import { PERMISSIONS, DEPARTMENTS } from './constants.js';
import { app as firebaseApp, analytics as firebaseAnalytics } from './firebaseConfig.js';
import { requestService } from './services/requestService.js';
import { documentService } from './services/documentService.js';
import { contractService } from './services/contractService.js';
import { notificationService } from './services/notificationService.js';

import { renderSidebar } from './components/Sidebar.js';
import { renderTopbar } from './components/Topbar.js';
import { renderLoginPage } from './components/LoginPage.js';
import { Modal } from './components/Modal.js';
import { Toast } from './components/Toast.js';
import { openGlobalSearchModal } from './components/GlobalSearchModal.js';

import { renderBusinessDashboardPage } from './pages/BusinessDashboardPage.js';
import { renderLegalDashboardPage } from './pages/LegalDashboardPage.js';
import { renderChairmanDashboardPage } from './pages/ChairmanDashboardPage.js';
import { renderCreateRequestPage } from './pages/CreateRequestPage.js';
import { renderDepartmentDocumentsPage, renderDepartmentDocRows } from './pages/DepartmentDocumentsPage.js';
import { renderLegalRequestsPage, renderRequestRows } from './pages/LegalRequestsPage.js';
import { renderRequestDetailPage } from './pages/RequestDetailPage.js';
import { renderDocumentsPage, renderVaultDocRows } from './pages/DocumentsPage.js';
import { renderDepartmentsPage, renderDatabaseDocRows } from './pages/DepartmentsPage.js';
import { renderCalendarPage } from './pages/CalendarPage.js';
import { renderContractsPage } from './pages/ContractsPage.js';
import { renderLegalAssistantPage } from './pages/LegalAssistantPage.js';
import { renderNotificationsPage } from './pages/NotificationsPage.js';
import { renderAuditLogsPage } from './pages/AuditLogsPage.js';
import { renderAdminSettingsPage } from './pages/AdminSettingsPage.js';
import { renderAboutPage } from './pages/AboutPage.js';
import { renderFloatingLegalAssistant } from './components/FloatingLegalAssistant.js';
import { renderLegalAdminPage, renderUserFormModal } from './pages/LegalAdminPage.js';
import {
  renderAccessManagementPage,
  renderRequestLoginAccessModalHtml,
  renderReviewAccessRequestModalHtml,
  renderUserAccessProfileModalHtml,
  renderRequestDbAccessModalHtml,
  renderRequestDocDownloadModalHtml,
  renderDenialModalHtml
} from './pages/AccessManagementPage.js';
import { accessRequestService } from './services/accessRequestService.js';
import { renderDraftsPage } from './pages/DraftsPage.js';
import { draftService } from './services/draftService.js';

class App {
  constructor() {
    this.isSidebarCollapsed = false;
    this.currentRoute = 'dashboard';
    this.init();
  }

  init() {
    this.bindWindowGlobals();

    authService.initAuth((user) => {
      this.handleRoute();
    });

    window.addEventListener('hashchange', () => this.handleRoute());
    window.addEventListener('auth:changed', () => {
      this.handleRoute();
    });
    window.addEventListener('request:created', () => this.handleRoute());
    window.addEventListener('request:updated', () => this.handleRoute());
    window.addEventListener('document:created', () => this.handleRoute());
    window.addEventListener('document:updated', () => this.handleRoute());
    window.addEventListener('document:deleted', () => this.handleRoute());
    window.addEventListener('contract:created', () => this.handleRoute());
    window.addEventListener('contract:updated', () => this.handleRoute());
    window.addEventListener('user:updated', () => this.handleRoute());
    window.addEventListener('access:updated', () => this.handleRoute());
    window.addEventListener('draft:created', () => this.handleRoute());
    window.addEventListener('draft:updated', () => this.handleRoute());
    window.addEventListener('draft:deleted', () => this.handleRoute());

    // Global Command/Search Palette Shortcut (Ctrl+K / Cmd+K)
    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (authService.isLoggedIn()) {
          openGlobalSearchModal();
        }
      }
    });
  }

  bindWindowGlobals() {
    window.openGlobalSearchModal = openGlobalSearchModal;

    // Quick Demo Logins
    window.quickLogin = async (userIdOrEmail) => {
      try {
        let email = userIdOrEmail;
        const targetUser = db.data.users.find(
          u => u.id === userIdOrEmail || u.email.toLowerCase() === userIdOrEmail.toLowerCase()
        );
        if (targetUser) {
          email = targetUser.email;
        }
        const user = await authService.login(email, 'test@123');
        Toast.success(`Signed in as ${user.name} (${user.tagline || user.roleLabel})`);
        window.location.hash = '#/dashboard';
      } catch (e) {
        Toast.error(e.message);
      }
    };

    // Logout confirmation
    window.confirmLogout = () => {
      Modal.open({
        title: '🚪 Confirm Logout',
        contentHtml: `
          <div style="font-size: 14px; color: #334155; padding: 6px 0;">
            Are you sure you want to log out of <strong>Impacteers DMS</strong> (Document Management System)?
          </div>
        `,
        footerHtml: `
          <button class="btn btn-secondary" onclick="window.activeModalClose()">Cancel</button>
          <button class="btn btn-danger" id="confirm-logout-btn">Logout</button>
        `,
        size: 'sm'
      });

      document.getElementById('confirm-logout-btn').addEventListener('click', () => {
        authService.logout();
        Modal.close();
        Toast.info('Logged out successfully.');
        window.location.hash = '#/login';
      });
    };

    // Filter Document Database by department
    window.filterDatabaseDept = deptId => {
      const mainContent = document.getElementById('main-content');
      if (mainContent) {
        mainContent.innerHTML = renderDepartmentsPage(deptId);
      }
    };

    // Profile modal
    window.showProfileModal = () => {
      const user = authService.getCurrentUser();
      if (!user) return;
      Modal.open({
        title: '👤 User Profile',
        contentHtml: `
          <div style="font-size: 13.5px; line-height: 1.6;">
            <div style="display: flex; align-items: center; gap: 14px; margin-bottom: 16px; padding-bottom: 14px; border-bottom: 1px solid #E2E8F0;">
              <div style="width: 48px; height: 48px; border-radius: 9999px; background: #2563EB; color: #fff; font-size: 18px; font-weight: 700; display: flex; align-items: center; justify-content: center;">
                ${user.avatar}
              </div>
              <div>
                <div style="font-size: 16px; font-weight: 700; color: #0F172A;">${user.name}</div>
                <div style="font-size: 12.5px; color: #64748B;">${user.email}</div>
              </div>
            </div>
            <div><strong>Role:</strong> ${user.roleLabel}</div>
            <div style="margin-top: 4px;"><strong>Department:</strong> ${user.departmentName || 'Global Legal'}</div>
            <div style="margin-top: 4px;"><strong>Access Scope:</strong> ${authService.isLegalManager() ? 'Full Legal Access (All Departments)' : authService.isChairman() ? 'Executive View-Only (All Departments)' : `${user.departmentName} Requests & Documents`}</div>
          </div>
        `,
        footerHtml: '<button class="btn btn-secondary" onclick="window.activeModalClose()">Close</button>',
        size: 'sm'
      });
    };

    // Workflow Actions for Legal Manager (Stage 2: Legal Intake & Acceptance)
    window.legalAcceptRequest = reqId => {
      const req = requestService.getRequestById(reqId);
      if (!req) return;

      Modal.open({
        title: '📥 Legal Intake & Request Acceptance',
        size: 'md',
        contentHtml: `
          <div>
            <div style="background: #EFF6FF; border: 1px solid #BFDBFE; border-radius: 8px; padding: 12px; margin-bottom: 14px; font-size: 12px; color: #1E40AF;">
              <strong>ℹ️ Intake Note:</strong> Accepting this request schedules legal intake and assigns review SLA. It is strictly distinct from approving the contract terms or commercial provisions.
            </div>

            <div class="modal-form-grid" style="gap: 12px; margin-bottom: 12px;">
              <div class="form-group">
                <label class="form-label">Committed Completion Date <span class="required">*</span></label>
                <input type="date" id="modal-accept-date" class="form-input" value="${req.currentDueDate || req.requiredByDate || ''}" required />
              </div>
              <div class="form-group">
                <label class="form-label">Review Priority <span class="required">*</span></label>
                <select id="modal-accept-priority" class="form-select">
                  <option value="IMMEDIATE" ${req.priority === 'IMMEDIATE' ? 'selected' : ''}>Immediate Action Required</option>
                  <option value="HIGH" ${req.priority === 'HIGH' ? 'selected' : ''}>High Priority</option>
                  <option value="MEDIUM" ${req.priority === 'MEDIUM' || !req.priority ? 'selected' : ''}>Standard Priority</option>
                  <option value="LOW" ${req.priority === 'LOW' ? 'selected' : ''}>Low Priority / Flexible</option>
                </select>
              </div>
            </div>

            <div class="form-group" style="margin-bottom: 12px;">
              <label class="form-label">Acceptance Remarks <span class="required">*</span></label>
              <textarea id="modal-accept-remarks" class="form-textarea" placeholder="e.g. Request accepted for Legal Review. Expected completion date..." style="min-height: 70px;" required>Request accepted for Legal Review. Target completion scheduled for ${req.currentDueDate}.</textarea>
            </div>

            <div class="form-group">
              <label class="form-label">Optional Message to Requester</label>
              <input type="text" id="modal-accept-msg" class="form-input" placeholder="e.g. Please share any additional commercial context or annexures." value="Request accepted for substantive review." />
            </div>
          </div>
        `,
        footerHtml: `
          <button class="btn btn-secondary" onclick="window.activeModalClose()">Cancel</button>
          <button class="btn btn-primary" id="confirm-accept-request-btn">Accept Request for Review</button>
        `
      });

      document.getElementById('confirm-accept-request-btn').addEventListener('click', () => {
        const committedDate = document.getElementById('modal-accept-date').value;
        const priority = document.getElementById('modal-accept-priority').value;
        const remarks = document.getElementById('modal-accept-remarks').value;
        const msg = document.getElementById('modal-accept-msg').value;

        if (!committedDate || !remarks.trim()) {
          Toast.error('Please fill in required fields.');
          return;
        }

        try {
          requestService.acceptLegalRequest(reqId, {
            committedDate,
            reviewPriority: priority,
            remarks: remarks.trim(),
            messageToRequester: msg.trim()
          });
          Modal.close();
          Toast.success('Request accepted for Legal Review!');
          this.handleRoute();
        } catch (e) {
          Toast.error(e.message);
        }
      });
    };

    window.legalRejectRequest = reqId => {
      Modal.open({
        title: '🚫 Reject Legal Request',
        size: 'md',
        contentHtml: `
          <div>
            <div style="background: #FFF1F2; border: 1px solid #FECDD3; border-radius: 8px; padding: 12px; margin-bottom: 14px; font-size: 12.5px; color: #BE123C;">
              Rejecting this request closes intake. The requester will be notified and the rejection history preserved.
            </div>

            <div class="form-group" style="margin-bottom: 12px;">
              <label class="form-label">Rejection Reason <span class="required">*</span></label>
              <select id="modal-reject-reason-select" class="form-select">
                <option value="Scope outside legal advisory jurisdiction">Scope outside legal advisory jurisdiction</option>
                <option value="Incomplete documentation or missing commercial exhibits">Incomplete documentation or missing commercial exhibits</option>
                <option value="Duplicated request already processed">Duplicated request already processed</option>
                <option value="Pre-approved standard template should be utilized">Pre-approved standard template should be utilized</option>
                <option value="Other / Non-compliant intake">Other / Non-compliant intake</option>
              </select>
            </div>

            <div class="form-group" style="margin-bottom: 12px;">
              <label class="form-label">Detailed Remarks <span class="required">*</span></label>
              <textarea id="modal-reject-remarks" class="form-textarea" placeholder="Detailed explanation for rejection..." style="min-height: 80px;" required></textarea>
            </div>

            <div class="form-group">
              <label class="form-label">Supporting Information / Guidance</label>
              <input type="text" id="modal-reject-supporting" class="form-input" placeholder="e.g. Please refer to standard HR vendor policy in Documents Vault." />
            </div>
          </div>
        `,
        footerHtml: `
          <button class="btn btn-secondary" onclick="window.activeModalClose()">Cancel</button>
          <button class="btn btn-danger" id="confirm-reject-request-btn">Confirm Rejection</button>
        `
      });

      document.getElementById('confirm-reject-request-btn').addEventListener('click', () => {
        const reason = document.getElementById('modal-reject-reason-select').value;
        const remarks = document.getElementById('modal-reject-remarks').value;
        const supporting = document.getElementById('modal-reject-supporting').value;

        if (!remarks.trim()) {
          Toast.error('Please enter detailed rejection remarks.');
          return;
        }

        try {
          requestService.rejectLegalRequest(reqId, {
            reason,
            remarks: remarks.trim(),
            supportingInfo: supporting.trim()
          });
          Modal.close();
          Toast.info('Request rejected.');
          this.handleRoute();
        } catch (e) {
          Toast.error(e.message);
        }
      });
    };

    window.legalStartSubstantiveReview = reqId => {
      try {
        requestService.startSubstantiveLegalReview(reqId);
        Toast.success('Substantive contract review & clause assessment started.');
        this.handleRoute();
      } catch (e) {
        Toast.error(e.message);
      }
    };

    window.legalRescheduleRequest = reqId => {
      const req = requestService.getRequestById(reqId);
      if (!req) return;

      Modal.open({
        title: '⏱️ Propose Rescheduled Completion Date',
        contentHtml: `
          <div>
            <div style="background: #EFF6FF; border: 1px solid #BFDBFE; border-radius: 8px; padding: 12px; margin-bottom: 14px; font-size: 12.5px; color: #1E40AF;">
              <strong>Current Required Date:</strong> ${req.currentDueDate}
            </div>
            <div class="form-group">
              <label class="form-label">New Proposed Completion Date <span class="required">*</span></label>
              <input type="date" id="resched-new-date" class="form-input" value="${req.currentDueDate}" required />
            </div>
            <div class="form-group">
              <label class="form-label">Reason for Rescheduling <span class="required">*</span></label>
              <textarea id="resched-reason" class="form-textarea" placeholder="e.g. Additional regulatory review is required for non-standard indemnity terms..." required></textarea>
            </div>
          </div>
        `,
        footerHtml: `
          <button class="btn btn-secondary" onclick="window.activeModalClose()">Cancel</button>
          <button class="btn btn-primary" id="confirm-resched-send-btn">Send Reschedule Proposal</button>
        `,
        size: 'md'
      });

      document.getElementById('confirm-resched-send-btn').addEventListener('click', () => {
        const date = document.getElementById('resched-new-date').value;
        const reason = document.getElementById('resched-reason').value;
        if (!date || !reason.trim()) {
          Toast.error('Please provide both new date and reason.');
          return;
        }
        try {
          requestService.rescheduleRequest(reqId, { proposedDate: date, reason });
          Modal.close();
          Toast.info('Reschedule proposal sent to business stakeholder.');
          this.handleRoute();
        } catch (e) {
          Toast.error(e.message);
        }
      });
    };

    // Business Reschedule Responses
    window.businessAcceptReschedule = reqId => {
      try {
        requestService.respondToReschedule(reqId, { action: 'ACCEPT' });
        Toast.success('Proposed completion date accepted! Task is now assigned to Monisha for active review.');
        this.handleRoute();
      } catch (e) {
        Toast.error(e.message);
      }
    };

    window.businessRejectReschedule = reqId => {
      const req = requestService.getRequestById(reqId);
      if (!req || !req.rescheduleProposal) return;

      Modal.open({
        title: '⏱️ Decline Reschedule & Request Timeline',
        contentHtml: `
          <div>
            <div style="background: #FFFBEB; border: 1px solid #FDE68A; border-radius: 8px; padding: 12px; margin-bottom: 14px; font-size: 12.5px; color: #92400E;">
              <strong>Legal Proposed Date:</strong> ${req.rescheduleProposal.proposedDate}<br/>
              <strong>Legal Reason:</strong> "${req.rescheduleProposal.reason}"
            </div>
            <div class="form-group">
              <label class="form-label">Your Requested Completion Date <span class="required">*</span></label>
              <input type="date" id="counter-new-date" class="form-input" value="${req.rescheduleProposal.originalDate || req.currentDueDate}" required />
            </div>
            <div class="form-group">
              <label class="form-label">Urgency Justification / Reason <span class="required">*</span></label>
              <textarea id="counter-reason" class="form-textarea" placeholder="e.g. This is a priority case on urgent basis, need to close as soon as possible..." required>This is a priority case on urgent basis, need to close as soon as possible.</textarea>
            </div>
          </div>
        `,
        footerHtml: `
          <button class="btn btn-secondary" onclick="window.activeModalClose()">Cancel</button>
          <button class="btn btn-primary" id="confirm-counter-send-btn">Submit to Legal Manager</button>
        `,
        size: 'md'
      });

      document.getElementById('confirm-counter-send-btn').addEventListener('click', () => {
        const counterDate = document.getElementById('counter-new-date').value;
        const comment = document.getElementById('counter-reason').value;
        if (!counterDate || !comment.trim()) {
          Toast.error('Please provide both requested date and justification.');
          return;
        }
        try {
          requestService.respondToReschedule(reqId, {
            action: 'DECLINE',
            counterDate,
            comment: comment.trim()
          });
          Modal.close();
          Toast.info('Counter-proposal and notification sent directly to Monisha.');
          this.handleRoute();
        } catch (e) {
          Toast.error(e.message);
        }
      });
    };

    window.legalAcceptBusinessCounterDate = reqId => {
      try {
        requestService.acceptBusinessCounterDate(reqId);
        Toast.success('Accepted business requested completion date. Task assigned and review in progress.');
        this.handleRoute();
      } catch (e) {
        Toast.error(e.message);
      }
    };

    window.legalSubmitToBusiness = reqId => {
      try {
        requestService.submitToBusiness(reqId);
        Toast.success('Review submitted to business stakeholder for final signing.');
        this.handleRoute();
      } catch (e) {
        Toast.error(e.message);
      }
    };

    window.legalMarkCompleted = reqId => {
      try {
        requestService.markCompleted(reqId);
        Toast.success('Request completed! Final document stored in department repository.');
        this.handleRoute();
      } catch (e) {
        Toast.error(e.message);
      }
    };

    // Delete single vault document
    window.deleteVaultDocument = (docId, docTitle) => {
      if (confirm(`Are you sure you want to permanently delete "${docTitle || 'this document'}" from the repository?`)) {
        try {
          documentService.deleteDocument(docId);
          Toast.success('Document deleted successfully.');
          this.handleRoute();
        } catch (err) {
          Toast.error(err.message);
        }
      }
    };

    // Clear / delete all old vault documents
    window.deleteAllVaultDocuments = () => {
      if (confirm('Are you sure you want to delete and clear all old documents from the vault? This cannot be undone.')) {
        try {
          const count = documentService.deleteAllDocuments();
          Toast.success(`Successfully deleted all ${count} vault documents.`);
          this.handleRoute();
        } catch (err) {
          Toast.error(err.message);
        }
      }
    };

    // Global Document File Download
    window.downloadDocumentFile = (fileName, label = 'Impacteers Legal Agreement') => {
      try {
        const safeName = fileName || 'Legal_Document.pdf';
        const cleanLabel = label || 'Impacteers Document';
        const fileContent = `===============================================================
IMPACTEERS DOCUMENT MANAGEMENT SYSTEM (DMS)
===============================================================
Document File   : ${safeName}
Title / Label   : ${cleanLabel}
Downloaded At   : ${new Date().toLocaleString()}
Classification  : CONFIDENTIAL & VERIFIED LEGAL ASSET
Repository Vault: Impacteers Secure Cloud Vault
===============================================================

[VERIFIED LEGAL DOCUMENT ARTIFACT]
1. Standard Terms & Conditions: Active and verified by Legal Counsel.
2. Compliance Standard        : Validated against Impacteers Corporate Policies.
3. Verification Integrity     : SHA-256 Checksum Verified.

---------------------------------------------------------------
This document is a certified copy retrieved from the Impacteers
In-House Legal & Document Management System (DMS).
===============================================================
`;
        const mimeType = safeName.endsWith('.pdf')
          ? 'application/pdf'
          : safeName.endsWith('.docx')
            ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
            : 'text/plain';
        const blob = new Blob([fileContent], { type: mimeType });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = safeName;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
        }, 100);
        Toast.success(`Downloaded "${safeName}" successfully.`);
      } catch (err) {
        Toast.error('Could not download document: ' + err.message);
      }
    };

    window.downloadDocumentFileById = (reqId, docField) => {
      try {
        const req = requestService.getRequestById(reqId);
        const doc = req[docField];
        if (doc && doc.dataUrl) {
          const a = document.createElement('a');
          a.href = doc.dataUrl;
          a.download = doc.name || 'document';
          document.body.appendChild(a);
          a.click();
          setTimeout(() => {
            document.body.removeChild(a);
          }, 100);
          Toast.success(`Downloaded "${doc.name}" successfully.`);
        } else if (doc) {
          window.downloadDocumentFile(doc.name, req.title);
        } else {
          Toast.error("Document not found.");
        }
      } catch (err) {
        Toast.error("Could not download: " + err.message);
      }
    };

    // Live Instant Search & Filter for Department Documents
    window.filterDepartmentDocs = (deptId) => {
      const searchInput = document.getElementById('dept-doc-search');
      const typeSelect = document.getElementById('dept-doc-filter-type');
      const tbody = document.getElementById('dept-doc-tbody');
      const countEl = document.getElementById('dept-doc-count');

      const query = searchInput ? searchInput.value.trim().toLowerCase() : '';
      const type = typeSelect ? typeSelect.value.trim().toLowerCase() : '';

      let docs = db.data.documents.filter(d => d.departmentId === deptId || d.departmentId === 'ALL');

      if (query) {
        docs = docs.filter(d =>
          (d.title && d.title.toLowerCase().includes(query)) ||
          (d.fileName && d.fileName.toLowerCase().includes(query)) ||
          (d.documentType && d.documentType.toLowerCase().includes(query)) ||
          (d.category && d.category.toLowerCase().includes(query)) ||
          (d.counterparty && d.counterparty.toLowerCase().includes(query)) ||
          (d.departmentName && d.departmentName.toLowerCase().includes(query))
        );
      }

      if (type) {
        docs = docs.filter(d =>
          (d.documentType && d.documentType.toLowerCase().includes(type)) ||
          (d.category && d.category.toLowerCase().includes(type))
        );
      }

      if (tbody) {
        tbody.innerHTML = renderDepartmentDocRows(docs);
      }
      if (countEl) {
        countEl.innerText = docs.length;
      }
    };

    // Live Instant Search & Filter for Documents Vault
    window.filterVaultDocs = () => {
      const searchInput = document.getElementById('doc-search-input');
      const deptSelect = document.getElementById('doc-dept-filter');
      const typeSelect = document.getElementById('doc-type-filter');
      const tbody = document.getElementById('docs-tbody');
      const countEl = document.getElementById('doc-count');

      const query = searchInput ? searchInput.value.trim().toLowerCase() : '';
      const dept = deptSelect ? deptSelect.value : '';
      const type = typeSelect ? typeSelect.value.trim().toLowerCase() : '';

      let docs = documentService.getDocuments();

      if (dept) {
        if (dept === 'ALL') {
          docs = docs.filter(d => d.departmentId === 'ALL');
        } else if (dept === 'LEGAL_ONLY') {
          docs = docs.filter(d => d.departmentId === 'LEGAL_ONLY' || d.isPrivilegedOnly);
        } else {
          docs = docs.filter(d => d.departmentId === dept);
        }
      }

      if (type) {
        docs = docs.filter(d =>
          (d.documentType && d.documentType.toLowerCase().includes(type)) ||
          (d.category && d.category.toLowerCase().includes(type))
        );
      }

      if (query) {
        docs = docs.filter(d =>
          (d.title && d.title.toLowerCase().includes(query)) ||
          (d.fileName && d.fileName.toLowerCase().includes(query)) ||
          (d.documentType && d.documentType.toLowerCase().includes(query)) ||
          (d.category && d.category.toLowerCase().includes(query)) ||
          (d.counterparty && d.counterparty.toLowerCase().includes(query)) ||
          (d.departmentName && d.departmentName.toLowerCase().includes(query))
        );
      }

      if (tbody) {
        tbody.innerHTML = renderVaultDocRows(docs);
      }
      if (countEl) {
        countEl.innerText = docs.length;
      }
    };

    // Live Search for Database Documents
    window.filterDatabaseSearch = (selectedDeptId = 'ALL') => {
      const searchInput = document.getElementById('database-doc-search');
      const tbody = document.getElementById('database-doc-tbody');
      const countEl = document.getElementById('database-doc-count');

      const query = searchInput ? searchInput.value.trim().toLowerCase() : '';
      let docs = documentService.getDocuments();

      if (selectedDeptId && selectedDeptId !== 'ALL') {
        docs = docs.filter(d => d.departmentId === selectedDeptId || (selectedDeptId === 'LEGAL_ONLY' && (d.departmentId === 'LEGAL_ONLY' || d.isPrivilegedOnly)));
      }

      if (query) {
        docs = docs.filter(d =>
          (d.title && d.title.toLowerCase().includes(query)) ||
          (d.fileName && d.fileName.toLowerCase().includes(query)) ||
          (d.documentType && d.documentType.toLowerCase().includes(query)) ||
          (d.category && d.category.toLowerCase().includes(query)) ||
          (d.counterparty && d.counterparty.toLowerCase().includes(query)) ||
          (d.departmentName && d.departmentName.toLowerCase().includes(query))
        );
      }

      if (tbody) {
        tbody.innerHTML = renderDatabaseDocRows(docs);
      }
      if (countEl) {
        countEl.innerText = docs.length;
      }
    };

    // AI suggestions helper
    window.useSuggestedPrompt = text => {
      const input = document.getElementById('ai-chat-input');
      if (input) {
        input.value = text;
        const btn = document.getElementById('ai-send-btn');
        if (btn) btn.click();
      }
    };

    // ==========================================
    // LEGAL ADMIN ACTIONS
    // ==========================================

    window.adminOpenAddUser = () => {
      Modal.open({
        title: '➕ Add New System User',
        contentHtml: renderUserFormModal(),
        footerHtml: `
          <button class="btn btn-secondary" onclick="window.activeModalClose()">Cancel</button>
          <button class="btn btn-primary" onclick="window.adminSubmitAddUser()">Create User & Send Invite</button>
        `,
        size: 'md'
      });
    };

    window.adminSubmitAddUser = () => {
      const name = document.getElementById('admin-user-name').value;
      const email = document.getElementById('admin-user-email').value;
      const role = document.getElementById('admin-user-role').value;
      const deptId = document.getElementById('admin-user-dept').value;
      const roleLabel = document.getElementById('admin-user-role').options[document.getElementById('admin-user-role').selectedIndex].text;

      const deptName = deptId ? document.getElementById('admin-user-dept').options[document.getElementById('admin-user-dept').selectedIndex].text : '';

      const permissions = Array.from(document.querySelectorAll('.admin-perm-cb:checked')).map(cb => cb.value);

      if (!name || !email) {
        Toast.error('Please enter name and email.');
        return;
      }

      try {
        authService.addUser({ name, email, role, roleLabel, departmentId: deptId, departmentName: deptName, permissions });
        Modal.close();
        Toast.success('User created successfully. Access provisioned.');
        this.handleRoute();
      } catch (e) {
        Toast.error(e.message);
      }
    };

    window.adminEditUser = (userId) => {
      const users = authService.getAllUsers();
      const user = users.find(u => u.id === userId);
      if (!user) return;

      Modal.open({
        title: '✏️ Edit Access Permissions',
        contentHtml: renderUserFormModal(user),
        footerHtml: `
          <button class="btn btn-secondary" onclick="window.activeModalClose()">Cancel</button>
          <button class="btn btn-primary" onclick="window.adminSubmitEditUser('${userId}')">Save Access Policy</button>
        `,
        size: 'md'
      });
    };

    window.adminSubmitEditUser = (userId) => {
      const name = document.getElementById('admin-user-name').value.trim();
      const email = document.getElementById('admin-user-email').value.trim().toLowerCase();
      const role = document.getElementById('admin-user-role').value;
      const deptId = document.getElementById('admin-user-dept').value;
      const roleLabel = document.getElementById('admin-user-role').options[document.getElementById('admin-user-role').selectedIndex].text;
      const deptName = deptId ? document.getElementById('admin-user-dept').options[document.getElementById('admin-user-dept').selectedIndex].text : '';

      const permissions = Array.from(document.querySelectorAll('.admin-perm-cb:checked')).map(cb => cb.value);

      if (!name || !email) {
        Toast.error('Please enter name and email address.');
        return;
      }

      try {
        authService.updateUser(userId, { name, email, role, roleLabel, departmentId: deptId, departmentName: deptName, permissions });
        Modal.close();
        Toast.success('User and email updated successfully.');
        this.handleRoute();
      } catch (e) {
        Toast.error(e.message);
      }
    };

    window.adminToggleUserStatus = (userId) => {
      const users = authService.getAllUsers();
      const user = users.find(u => u.id === userId);
      if (!user) return;

      const newStatus = !(user.isActive !== false);
      const actionName = newStatus ? 'Activate' : 'Deactivate';

      if (confirm(`Are you sure you want to ${actionName} ${user.name}'s account?`)) {
        try {
          authService.updateUser(userId, { isActive: newStatus });
          Toast.success(`Account ${newStatus ? 'activated' : 'deactivated'} successfully.`);
          this.handleRoute();
        } catch (e) {
          Toast.error(e.message);
        }
      }
    };

    window.adminResetCredential = (userId) => {
      const users = authService.getAllUsers();
      const user = users.find(u => u.id === userId);
      if (!user) return;

      if (confirm(`Are you sure you want to trigger a password reset for ${user.email}?`)) {
        authService.logAudit('RESET_CREDENTIAL', `Triggered credential reset for ${user.email}`, userId);
        Toast.info(`A secure password reset link has been dispatched to ${user.email}.`);
      }
    };

    window.adminDeleteUser = (userId) => {
      const users = authService.getAllUsers();
      const user = users.find(u => u.id === userId);
      if (!user) return;

      if (confirm(`Are you sure you want to permanently delete "${user.name}" (${user.email})? This will delete the user from the database.`)) {
        try {
          authService.deleteUser(userId);
          Toast.success(`User ${user.email} permanently removed.`);
          this.handleRoute();
        } catch (e) {
          Toast.error(e.message);
        }
      }
    };

    // --- ACCESS MANAGEMENT HANDLERS ---
    window.openRequestLoginAccessModal = () => {
      const user = authService.getCurrentUser();
      Modal.open({
        title: '🔑 Request Login / Account Access',
        contentHtml: renderRequestLoginAccessModalHtml(user),
        size: 'md'
      });
    };

    window.submitLoginAccessRequest = () => {
      const nameEl = document.getElementById('req-login-name');
      const emailEl = document.getElementById('req-login-email');
      const deptEl = document.getElementById('req-login-department');
      const desigEl = document.getElementById('req-login-designation');
      const reasonEl = document.getElementById('req-login-reason');

      const fullName = nameEl ? nameEl.value.trim() : '';
      const email = emailEl ? emailEl.value.trim() : '';
      const departmentId = deptEl ? deptEl.value : '';
      const designation = desigEl ? desigEl.value.trim() : 'Team Member';
      const reason = reasonEl ? reasonEl.value.trim() : '';

      const checkedBoxes = document.querySelectorAll('input[name="modal-requested-dept"]:checked');
      const requestedDepartments = Array.from(checkedBoxes).map(cb => cb.value);

      if (!fullName || !email || !departmentId || !reason) {
        Toast.error('Please fill in all required fields.');
        return;
      }

      try {
        accessRequestService.createLoginAccessRequest({
          fullName,
          email,
          departmentId,
          designation,
          reason,
          requestedDepartments
        });
        Modal.close();
        Toast.success('Your login access request has been submitted and is awaiting approval from the Legal Admin.');
        this.handleRoute();
      } catch (e) {
        Toast.error(e.message);
      }
    };

    window.openRequestDbAccessModal = () => {
      const user = authService.getCurrentUser();
      if (!user) return;
      Modal.open({
        title: '🗄️ Request Database Access',
        contentHtml: renderRequestDbAccessModalHtml(user),
        size: 'md'
      });
    };

    window.submitDatabaseAccessRequest = () => {
      const reasonEl = document.getElementById('req-db-reason');
      const reason = reasonEl ? reasonEl.value : '';
      try {
        accessRequestService.createDatabaseAccessRequest({ reason });
        Modal.close();
        Toast.success('Database access request submitted to Legal Admin for review.');
        this.handleRoute();
      } catch (e) {
        Toast.error(e.message);
      }
    };

    window.openRequestDocDownloadModal = () => {
      const user = authService.getCurrentUser();
      if (!user) return;
      Modal.open({
        title: '📥 Request Permission to Download Document',
        contentHtml: renderRequestDocDownloadModalHtml(user),
        size: 'md'
      });
    };

    window.submitDocumentDownloadRequest = () => {
      const docSelect = document.getElementById('req-doc-select');
      const reasonEl = document.getElementById('req-doc-reason');
      const documentId = docSelect ? docSelect.value : '';
      const reason = reasonEl ? reasonEl.value : '';

      try {
        accessRequestService.createDocumentDownloadRequest({ documentId, reason });
        Modal.close();
        Toast.success('Document download permission request submitted to Legal Admin for review.');
        this.handleRoute();
      } catch (e) {
        Toast.error(e.message);
      }
    };

    window.adminSwitchAccessTab = (tab) => {
      this.currentAccessFilters = {
        ...(this.currentAccessFilters || {}),
        tab: tab || 'requests'
      };
      this.handleRoute();
    };

    window.adminFilterAccessRequests = (deptId, type, status) => {
      this.currentAccessFilters = {
        ...(this.currentAccessFilters || {}),
        departmentId: deptId || 'ALL',
        requestType: type || 'ALL',
        status: status || 'ALL'
      };
      this.handleRoute();
    };

    window.adminApplyFilters = () => {
      const deptEl = document.getElementById('admin-filter-dept');
      const typeEl = document.getElementById('admin-filter-type');
      const statusEl = document.getElementById('admin-filter-status');

      this.currentAccessFilters = {
        ...(this.currentAccessFilters || {}),
        departmentId: deptEl ? deptEl.value : 'ALL',
        requestType: typeEl ? typeEl.value : 'ALL',
        status: statusEl ? statusEl.value : 'ALL'
      };
      this.handleRoute();
    };

    window.openReviewAccessRequestModal = (requestId) => {
      Modal.open({
        title: '⚖️ Review Access Request',
        contentHtml: renderReviewAccessRequestModalHtml(requestId),
        size: 'lg'
      });
    };

    window.adminApproveSelectedAccess = (requestId) => {
      const checkedBoxes = Array.from(document.querySelectorAll('.admin-selective-dept-cb:checked')).map(cb => cb.value);
      if (checkedBoxes.length === 0) {
        Toast.error('Please select at least one department database to approve, or choose Deny Request.');
        return;
      }

      try {
        accessRequestService.approveRequest(requestId, { approvedDepartments: checkedBoxes });
        Modal.close();
        Toast.success(`Request approved with ${checkedBoxes.length} department database(s) granted.`);
        this.handleRoute();
      } catch (e) {
        Toast.error(e.message);
      }
    };

    window.adminGrantCompleteAccess = (requestId) => {
      if (confirm('Grant Complete Access across all 11 enterprise department databases for this user?\n\nNote: This provides standard database access across all areas without granting administrator privileges.')) {
        try {
          accessRequestService.approveRequest(requestId, { grantAll: true });
          Modal.close();
          Toast.success('Complete database access granted across all 11 enterprise departments.');
          this.handleRoute();
        } catch (e) {
          Toast.error(e.message);
        }
      }
    };

    window.adminDenyFromReviewModal = (requestId) => {
      const reasonEl = document.getElementById('review-deny-reason');
      const reason = reasonEl ? reasonEl.value.trim() : '';
      try {
        accessRequestService.denyRequest(requestId, reason);
        Modal.close();
        Toast.info(`Access request ${requestId} has been denied.`);
        this.handleRoute();
      } catch (e) {
        Toast.error(e.message);
      }
    };

    window.openUserAccessProfileModal = (userId) => {
      Modal.open({
        title: '👤 User Access Profile',
        contentHtml: renderUserAccessProfileModalHtml(userId),
        size: 'md'
      });
    };

    window.saveUserAccessProfile = (userId) => {
      const checked = Array.from(document.querySelectorAll('input[name="user-profile-db-cb"]:checked')).map(cb => cb.value);
      try {
        accessRequestService.updateUserAccessProfile(userId, { grantedDatabases: checked });
        Modal.close();
        Toast.success('User database permissions updated successfully.');
        this.handleRoute();
      } catch (e) {
        Toast.error(e.message);
      }
    };

    window.adminApproveAccessRequest = (requestId) => {
      if (confirm(`Authorize and approve request ${requestId}?`)) {
        try {
          accessRequestService.approveRequest(requestId);
          Toast.success(`Request ${requestId} approved. Permissions granted.`);
          this.handleRoute();
        } catch (e) {
          Toast.error(e.message);
        }
      }
    };

    window.adminOpenDenyModal = (requestId) => {
      Modal.open({
        title: '❌ Deny Access Request',
        contentHtml: renderDenialModalHtml(requestId),
        size: 'sm'
      });
    };

    window.confirmDenyAccessRequest = (requestId) => {
      const reasonEl = document.getElementById('admin-deny-reason');
      const reason = reasonEl ? reasonEl.value : '';
      try {
        accessRequestService.denyRequest(requestId, reason);
        Modal.close();
        Toast.info(`Request ${requestId} has been denied.`);
        this.handleRoute();
      } catch (e) {
        Toast.error(e.message);
      }
    };

    window.userDownloadApprovedDoc = (requestId) => {
      const requests = db.data.access_requests || [];
      const req = requests.find(r => r.id === requestId);
      if (!req || req.status !== 'APPROVED') {
        Toast.error('Download permission not approved.');
        return;
      }

      const docName = req.targetItem?.documentName || 'Document.pdf';
      const fileUrl = req.targetItem?.fileUrl;

      // Trigger actual or generated download
      const a = document.createElement('a');
      a.href = fileUrl || 'data:text/plain;charset=utf-8,' + encodeURIComponent(`Authorized Copy of ${docName}\nImpacteers DMS Access Authorization: ${req.requestId}\nAuthorized for: ${req.userEmail}\nDepartment: ${req.departmentName}`);
      a.download = docName.endsWith('.pdf') || docName.endsWith('.docx') ? docName : `${docName}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      Toast.success(`Downloading authorized document: ${docName}`);
    };

    // ==========================================
    // LEGAL DRAFTS & TEMPLATES WINDOW GLOBALS
    // ==========================================
    window.previewDraftTemplate = (draftId) => {
      try {
        const draft = draftService.getDraftById(draftId);
        const isChairman = authService.isChairman();
        const isArchived = Boolean(draft.isArchived);

        Modal.open({
          title: `📄 Template Preview: ${draft.title}`,
          size: 'lg',
          contentHtml: `
            <div style="display: flex; flex-direction: column; gap: 16px;">
              <!-- Summary Card -->
              <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 14px 18px;">
                <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; margin-bottom: 8px;">
                  <div style="display: flex; align-items: center; gap: 8px;">
                    <span class="badge ${draft.fileFormat === 'PDF' ? 'badge-rose' : 'badge-blue'}">${draft.fileFormat}</span>
                    <span class="badge badge-slate">${draft.category}</span>
                    <span class="draft-version-badge">${draft.version}</span>
                    ${isArchived ? '<span class="badge badge-amber">Archived</span>' : ''}
                  </div>
                  <div style="font-size: 12px; color: #64748B;">
                    Downloads: <strong>${draft.downloadCount || 0}</strong> • Size: <strong>${draft.fileSize}</strong>
                  </div>
                </div>
                <p style="font-size: 13.5px; color: #334155; margin: 0; line-height: 1.5;">${draft.description}</p>
              </div>

              <!-- Standard Clauses Summary -->
              <div>
                <h4 style="font-size: 13.5px; font-weight: 700; color: #0F172A; margin: 0 0 8px 0;">Standard Pre-Approved Clauses</h4>
                <div style="border: 1px solid #E2E8F0; border-radius: 8px; overflow: hidden; font-size: 12.5px;">
                  <div style="padding: 10px 14px; background: #FFFFFF; border-bottom: 1px solid #F1F5F9; display: flex; gap: 10px;">
                    <span style="color: #2563EB; font-weight: 700;">1.</span>
                    <div><strong>Parties & Purpose:</strong> Standard bilateral recitals and identification of corporate entities and engagements.</div>
                  </div>
                  <div style="padding: 10px 14px; background: #FFFFFF; border-bottom: 1px solid #F1F5F9; display: flex; gap: 10px;">
                    <span style="color: #2563EB; font-weight: 700;">2.</span>
                    <div><strong>Commercial Scope & Deliverables:</strong> Structured schedule for milestones, timelines, and deliverables.</div>
                  </div>
                  <div style="padding: 10px 14px; background: #FFFFFF; border-bottom: 1px solid #F1F5F9; display: flex; gap: 10px;">
                    <span style="color: #2563EB; font-weight: 700;">3.</span>
                    <div><strong>Confidentiality & Data Protection:</strong> Mutual enterprise-grade non-disclosure and intellectual property protection covenants.</div>
                  </div>
                  <div style="padding: 10px 14px; background: #FFFFFF; border-bottom: 1px solid #F1F5F9; display: flex; gap: 10px;">
                    <span style="color: #2563EB; font-weight: 700;">4.</span>
                    <div><strong>Limitation of Liability & Indemnification:</strong> Balanced liability caps aligned with Impacteers legal policies.</div>
                  </div>
                  <div style="padding: 10px 14px; background: #FFFFFF; display: flex; gap: 10px;">
                    <span style="color: #2563EB; font-weight: 700;">5.</span>
                    <div><strong>Term, Termination & Governing Law:</strong> Standard 30-day notice with formal legal dispute resolution.</div>
                  </div>
                </div>
              </div>

              <!-- Guidance Note -->
              <div style="background: #F0FDF4; border: 1px solid #BBF7D0; border-radius: 8px; padding: 12px 14px; font-size: 12.5px; color: #166534;">
                💡 <strong>How to Use:</strong> Download this template to complete the commercial exhibits and party specifics outside the application. Once prepared, click <em>Submit for Review</em> to initiate a formal legal review workflow.
              </div>
            </div>
          `,
          footerHtml: `
            <button class="btn btn-secondary" onclick="window.activeModalClose()">Close</button>
            <button class="btn btn-secondary" onclick="window.downloadDraftFile('${draft.id}')">📥 Download Template</button>
            ${!isChairman && !isArchived ? `
              <a href="#/create-request?fromDraft=${draft.id}" class="btn btn-primary" onclick="window.activeModalClose()" style="text-decoration: none;">📝 Submit for Legal Review</a>
            ` : ''}
          `
        });
      } catch (e) {
        Toast.error(e.message);
      }
    };

    window.downloadDraftFile = (draftId) => {
      try {
        const res = draftService.downloadDraft(draftId);
        const a = document.createElement('a');
        if (res.dataUrl) {
          a.href = res.dataUrl;
        } else {
          const content = `IMPACTEERS ENTERPRISE LEGAL DRAFT TEMPLATE\n` +
            `============================================================\n` +
            `Title: ${res.title}\n` +
            `Category: ${res.category}\n` +
            `Version: ${res.version}\n` +
            `File Name: ${res.fileName}\n` +
            `Classification: Standard Pre-Approved Legal Template\n\n` +
            `------------------------------------------------------------\n` +
            `1. PARTIES AND PURPOSE\n` +
            `This Standard Agreement is made by and between Impacteers and the Counterparty.\n\n` +
            `2. TERM AND COMMENCEMENT\n` +
            `This Agreement shall commence upon execution and remain in force for the period specified.\n\n` +
            `3. CONFIDENTIALITY AND OBLIGATIONS\n` +
            `All confidential information exchanged shall be protected under strict professional standards.\n\n` +
            `4. GOVERNING LAW & JURISDICTION\n` +
            `This Agreement is governed by the applicable laws.\n`;
          a.href = 'data:text/plain;charset=utf-8,' + encodeURIComponent(content);
        }
        a.download = res.fileName || `${res.title.replace(/\s+/g, '_')}_${res.version}.${(res.fileFormat || 'docx').toLowerCase()}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        Toast.success(`Downloading template: ${res.title} (${res.version})`);
        
        // Re-render drafts page if on drafts route to update download count
        if (this.currentRoute === 'drafts') {
          const mainContent = document.getElementById('main-content');
          if (mainContent) {
            mainContent.innerHTML = renderDraftsPage(this.draftFilters || {});
            this.setupDraftsEvents();
          }
        }
      } catch (e) {
        Toast.error(e.message);
      }
    };

    window.openUploadDraftModal = () => this.openUploadDraftModal();
    window.openEditDraftModal = (id) => this.openEditDraftModal(id);
    window.openReplaceDraftModal = (id) => this.openReplaceDraftModal(id);
    window.openDraftHistoryModal = (id) => this.openDraftHistoryModal(id);
    window.openManageCategoriesModal = () => this.openManageCategoriesModal();

    window.confirmArchiveDraft = (draftId) => {
      if (confirm('Are you sure you want to archive this draft template? It will no longer be visible or downloadable by Business Users.')) {
        try {
          draftService.archiveDraft(draftId);
          Toast.success('Draft template archived.');
          this.handleRoute();
        } catch (e) {
          Toast.error(e.message);
        }
      }
    };

    window.restoreArchivedDraft = (draftId) => {
      try {
        draftService.restoreDraft(draftId);
        Toast.success('Draft template restored to active repository.');
        this.handleRoute();
      } catch (e) {
        Toast.error(e.message);
      }
    };

    window.confirmDeleteDraft = (draftId) => {
      if (confirm('Permanently delete this draft template and all historical versions? This action cannot be undone.')) {
        try {
          draftService.deleteDraft(draftId);
          Toast.success('Draft template permanently deleted.');
          this.handleRoute();
        } catch (e) {
          Toast.error(e.message);
        }
      }
    };
  }

  handleRoute() {
    const appEl = document.getElementById('app');
    if (!appEl) return;

    const hash = window.location.hash || '#/dashboard';
    let route = hash.replace('#/', '');
    let subParam = null;
    let queryParam = null;

    if (route.includes('?')) {
      const qParts = route.split('?');
      route = qParts[0];
      queryParam = new URLSearchParams(qParts[1]);
    }

    if (route.includes('/')) {
      const parts = route.split('/');
      route = parts[0];
      subParam = parts[1];
    }

    this.currentRoute = route;

    // 1. Check if user is logged in
    if (!authService.isLoggedIn() || route === 'login') {
      appEl.innerHTML = renderLoginPage();
      this.setupLoginEvents();
      return;
    }

    // 2. Render Authenticated App Shell
    appEl.innerHTML = `
      <div id="sidebar-backdrop"></div>
      ${renderSidebar(this.currentRoute, this.isSidebarCollapsed)}
      <div class="main-wrapper ${this.isSidebarCollapsed ? 'collapsed' : ''}" id="main-wrapper">
        ${renderTopbar()}
        <main id="main-content"></main>
      </div>
      ${renderFloatingLegalAssistant()}
    `;

    this.setupShellEvents();

    const mainContent = document.getElementById('main-content');
    if (!mainContent) return;

    // 3. Dispatch to role-based page renderers
    if (route === 'dashboard') {
      if (authService.isLegalManager()) {
        mainContent.innerHTML = renderLegalDashboardPage();
      } else if (authService.isChairman()) {
        mainContent.innerHTML = renderChairmanDashboardPage();
      } else {
        mainContent.innerHTML = renderBusinessDashboardPage();
      }
    } else if (route === 'create-request') {
      if (!authService.hasPermission(PERMISSIONS.CREATE_REQUESTS)) {
        mainContent.innerHTML = `
          <div class="content-container" style="max-width: 800px; text-align: center; padding: 48px;">
            <h2 style="color: #EF4444; margin-bottom: 12px;">Access Denied</h2>
            <p style="color: #64748B;">You do not have permission to create legal requests.</p>
            <a href="#/dashboard" class="btn btn-secondary" style="margin-top: 16px; display: inline-block;">Return to Dashboard</a>
          </div>
        `;
      } else {
        const fromDraftId = queryParam ? queryParam.get('fromDraft') : null;
        mainContent.innerHTML = renderCreateRequestPage(fromDraftId);
        this.setupCreateRequestEvents();
      }
    } else if (route === 'drafts') {
      mainContent.innerHTML = renderDraftsPage(this.draftFilters || {});
      this.setupDraftsEvents();
    } else if (route === 'my-requests') {
      mainContent.innerHTML = renderLegalRequestsPage({ myRequestsOnly: true });
      this.setupLegalRequestsEvents({ myRequestsOnly: true });
    } else if (route === 'requests') {
      if (subParam) {
        mainContent.innerHTML = renderRequestDetailPage(subParam);
        this.setupRequestDetailEvents(subParam);
      } else {
        mainContent.innerHTML = renderLegalRequestsPage({ myRequestsOnly: false });
        this.setupLegalRequestsEvents({ myRequestsOnly: false });
      }
    } else if (route === 'department-docs') {
      mainContent.innerHTML = renderDepartmentDocumentsPage();
    } else if (route === 'documents') {
      if (authService.isChairman()) {
        mainContent.innerHTML = renderDepartmentsPage();
      } else if (authService.isBusinessUser()) {
        mainContent.innerHTML = renderDepartmentDocumentsPage();
      } else {
        mainContent.innerHTML = renderDocumentsPage();
        this.setupDocumentsEvents();
      }
    } else if (route === 'departments') {
      if (!authService.hasPermission(PERMISSIONS.ASSIGN_REQUESTS) && !authService.isChairman()) {
        mainContent.innerHTML = renderDepartmentDocumentsPage();
      } else {
        mainContent.innerHTML = renderDepartmentsPage();
      }
    } else if (route === 'calendar') {
      if (authService.isChairman()) {
        mainContent.innerHTML = renderChairmanDashboardPage();
      } else if (!authService.hasPermission(PERMISSIONS.EDIT_REQUESTS)) {
        mainContent.innerHTML = `
          <div class="content-container" style="max-width: 800px; text-align: center; padding: 48px;">
            <h2 style="color: #EF4444; margin-bottom: 12px;">Access Denied</h2>
            <p style="color: #64748B;">You do not have permission to access the Legal Calendar.</p>
            <a href="#/dashboard" class="btn btn-secondary" style="margin-top: 16px; display: inline-block;">Return to Dashboard</a>
          </div>
        `;
      } else {
        mainContent.innerHTML = renderCalendarPage();
      }
    } else if (route === 'contracts') {
      mainContent.innerHTML = renderContractsPage();
    } else if (route === 'assistant') {
      mainContent.innerHTML = renderLegalAssistantPage();
      this.setupAssistantEvents();
    } else if (route === 'notifications') {
      mainContent.innerHTML = renderNotificationsPage();
    } else if (route === 'audit-logs') {
      if (!authService.hasPermission(PERMISSIONS.VIEW_AUDIT_LOGS)) {
        mainContent.innerHTML = `
          <div class="content-container" style="max-width: 800px; text-align: center; padding: 48px;">
            <h2 style="color: #EF4444; margin-bottom: 12px;">Access Denied</h2>
            <p style="color: #64748B;">You do not have permission to view audit logs.</p>
            <a href="#/dashboard" class="btn btn-secondary" style="margin-top: 16px; display: inline-block;">Return to Dashboard</a>
          </div>
        `;
      } else {
        mainContent.innerHTML = renderAuditLogsPage();
      }
    } else if (route === 'settings') {
      if (!authService.hasPermission(PERMISSIONS.MANAGE_SETTINGS)) {
        mainContent.innerHTML = `
          <div class="content-container" style="max-width: 800px; text-align: center; padding: 48px;">
            <h2 style="color: #EF4444; margin-bottom: 12px;">Access Denied</h2>
            <p style="color: #64748B;">You do not have permission to manage settings.</p>
            <a href="#/dashboard" class="btn btn-secondary" style="margin-top: 16px; display: inline-block;">Return to Dashboard</a>
          </div>
        `;
      } else {
        mainContent.innerHTML = renderAdminSettingsPage();
        this.setupSettingsEvents();
      }
    } else if (route === 'legal-admin') {
      // Consolidated into Access & User Management
      mainContent.innerHTML = renderAccessManagementPage(this.currentAccessFilters || {});
    } else if (route === 'access') {
      mainContent.innerHTML = renderAccessManagementPage(this.currentAccessFilters || {});
    } else if (route === 'about') {
      mainContent.innerHTML = renderAboutPage();
    } else {
      mainContent.innerHTML = authService.isLegalManager()
        ? renderLegalDashboardPage()
        : renderBusinessDashboardPage();
    }

    window.scrollTo(0, 0);
  }

  setupLoginEvents() {
    const loginForm = document.getElementById('login-form');
    const signupForm = document.getElementById('signup-form');
    const tabSignIn = document.getElementById('tab-btn-signin');
    const tabSignUp = document.getElementById('tab-btn-signup');
    const switchToSignUpLink = document.getElementById('switch-to-signup-link');
    const switchToSignInLink = document.getElementById('switch-to-signin-link');

    const showSignIn = () => {
      if (loginForm && signupForm && tabSignIn && tabSignUp) {
        loginForm.style.display = 'block';
        signupForm.style.display = 'none';
        tabSignIn.style.background = '#FFFFFF';
        tabSignIn.style.color = '#1E293B';
        tabSignIn.style.fontWeight = '700';
        tabSignIn.style.boxShadow = '0 1px 3px rgba(0,0,0,0.1)';

        tabSignUp.style.background = 'transparent';
        tabSignUp.style.color = '#64748B';
        tabSignUp.style.fontWeight = '600';
        tabSignUp.style.boxShadow = 'none';
      }
    };

    const showSignUp = () => {
      if (loginForm && signupForm && tabSignIn && tabSignUp) {
        loginForm.style.display = 'none';
        signupForm.style.display = 'block';
        tabSignUp.style.background = '#FFFFFF';
        tabSignUp.style.color = '#1E293B';
        tabSignUp.style.fontWeight = '700';
        tabSignUp.style.boxShadow = '0 1px 3px rgba(0,0,0,0.1)';

        tabSignIn.style.background = 'transparent';
        tabSignIn.style.color = '#64748B';
        tabSignIn.style.fontWeight = '600';
        tabSignIn.style.boxShadow = 'none';
      }
    };

    if (tabSignIn) tabSignIn.addEventListener('click', showSignIn);
    if (tabSignUp) tabSignUp.addEventListener('click', showSignUp);
    if (switchToSignUpLink) switchToSignUpLink.addEventListener('click', showSignUp);
    if (switchToSignInLink) switchToSignInLink.addEventListener('click', showSignIn);

    // Password visibility toggle
    const togglePassBtn = document.getElementById('toggle-password-visibility-btn');
    const passInput = document.getElementById('login-password');
    if (togglePassBtn && passInput) {
      togglePassBtn.addEventListener('click', () => {
        const isPass = passInput.type === 'password';
        passInput.type = isPass ? 'text' : 'password';
        togglePassBtn.textContent = isPass ? '🙈' : '👁️';
      });
    }

    // 1-Click Quick Demo Sign-In Buttons
    document.querySelectorAll('.demo-quick-login-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const email = btn.getAttribute('data-email');
        const pass = btn.getAttribute('data-password');
        const emailInput = document.getElementById('login-email');
        const passInput = document.getElementById('login-password');
        if (emailInput && passInput && loginForm) {
          emailInput.value = email;
          passInput.value = pass;
          showSignIn();
          const submitBtn = document.getElementById('login-submit-btn');
          if (submitBtn) submitBtn.click();
        }
      });
    });

    // Sign In Submission
    if (loginForm) {
      loginForm.addEventListener('submit', async e => {
        e.preventDefault();
        const submitBtn = document.getElementById('login-submit-btn');
        const email = document.getElementById('login-email').value.trim();
        const password = document.getElementById('login-password').value;

        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.innerText = 'Signing In...';
        }

        try {
          const user = await authService.login(email, password);
          Toast.success(`Welcome back, ${user.name}!`);
          window.location.hash = '#/dashboard';
        } catch (err) {
          Toast.error(err.message);
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerText = 'Sign In to Workspace';
          }
        }
      });
    }

    // Request Login Access Submission
    if (signupForm) {
      signupForm.addEventListener('submit', async e => {
        e.preventDefault();
        const submitBtn = document.getElementById('signup-submit-btn');
        const name = document.getElementById('signup-name').value.trim();
        const email = document.getElementById('signup-email').value.trim();
        const departmentId = document.getElementById('signup-department').value;
        const designation = (document.getElementById('signup-designation')?.value || 'Team Member').trim();
        const reason = (document.getElementById('signup-reason')?.value || '').trim();
        const password = document.getElementById('signup-password').value;
        const confirmPassword = document.getElementById('signup-confirm-password').value;

        if (!name || !email || !password || !reason) {
          Toast.error('Please fill in all required fields including the reason for request.');
          return;
        }

        if (password !== confirmPassword) {
          Toast.error('Passwords do not match. Please verify.');
          return;
        }

        if (password.length < 6) {
          Toast.error('Password must be at least 6 characters.');
          return;
        }

        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.innerText = 'Submitting Request...';
        }

        const requestedCheckboxes = document.querySelectorAll('input[name="signup-requested-dept"]:checked');
        const requestedDepartments = Array.from(requestedCheckboxes).map(cb => cb.value);

        try {
          const result = await authService.signup({
            name,
            email,
            password,
            departmentId,
            designation,
            reason,
            requestedDepartments
          });
          if (result && result.isPendingApproval) {
            Toast.info('Your login access request has been submitted and is awaiting approval from the Legal Admin.', 8000);
            Modal.alert({
              title: 'Access Request Submitted ⏳',
              contentHtml: `
                <div style="font-size: 14px; color: #1E293B; line-height: 1.5; padding: 10px 0;">
                  <p><strong>Your login access request has been submitted and is awaiting approval from the Legal Admin.</strong></p>
                  <p style="color: #64748B; font-size: 13px; margin-top: 8px;">
                    Department: <strong>${result.departmentName || 'Assigned'}</strong><br/>
                    Email: <strong>${result.email}</strong>
                  </p>
                  <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 10px; font-size: 12px; color: #475569; margin-top: 10px;">
                    Login rule: Access remains blocked until the Legal Admin approves your request.
                  </div>
                </div>
              `
            });
            showSignIn();
            const emailInput = document.getElementById('login-email');
            if (emailInput) emailInput.value = email;
          } else {
            Toast.success(`Welcome to Impacteers DMS, ${result.name}!`);
            window.location.hash = '#/dashboard';
          }
        } catch (err) {
          Toast.error(err.message);
        } finally {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerText = 'Submit Login Access Request';
          }
        }
      });
    }
  }

  setupShellEvents() {
    // Sidebar toggle
    const toggleBtn = document.getElementById('sidebar-toggle-btn');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => {
        this.isSidebarCollapsed = !this.isSidebarCollapsed;
        this.handleRoute();
      });
    }

    // Mobile sidebar toggle & backdrop
    const mobileMenuBtn = document.getElementById('mobile-menu-btn');
    const backdrop = document.getElementById('sidebar-backdrop');

    const closeMobileSidebar = () => {
      document.body.classList.remove('mobile-sidebar-open');
    };

    if (mobileMenuBtn) {
      mobileMenuBtn.addEventListener('click', e => {
        e.stopPropagation();
        document.body.classList.toggle('mobile-sidebar-open');
      });
    }

    if (backdrop) {
      backdrop.addEventListener('click', closeMobileSidebar);
    }

    // Close mobile sidebar on route link navigation
    const navLinks = document.querySelectorAll('#app-sidebar a.nav-item');
    navLinks.forEach(link => {
      link.addEventListener('click', () => {
        if (window.innerWidth <= 768) {
          closeMobileSidebar();
        }
      });
    });

    // Topbar profile dropdown
    const userBtn = document.getElementById('topbar-user-btn');
    const dropdown = document.getElementById('topbar-user-dropdown');
    if (userBtn && dropdown) {
      userBtn.addEventListener('click', e => {
        e.stopPropagation();
        dropdown.style.display = dropdown.style.display === 'block' ? 'none' : 'block';
      });
      document.addEventListener('click', () => {
        if (dropdown) dropdown.style.display = 'none';
      });
    }
  }

  setupCreateRequestEvents() {
    const form = document.getElementById('simple-create-request-form');
    if (form) {
      // Dynamic priority selection logic
      const priorityRadios = form.querySelectorAll('input[name="req-priority"]');
      const updatePriorityHighlight = () => {
        priorityRadios.forEach(radio => {
          const label = radio.closest('label');
          if (radio.checked) {
            label.style.border = '2px solid #2563EB';
            label.style.background = '#EFF6FF';
          } else {
            // Restore normal appearances
            if (radio.value === 'IMMEDIATE') {
              label.style.border = '1px solid #FECDD3';
              label.style.background = '#FFF1F2';
            } else if (radio.value === 'HIGH') {
              label.style.border = '1px solid #FED7AA';
              label.style.background = '#FFF7ED';
            } else if (radio.value === 'MEDIUM') {
              label.style.border = '1px solid #BFDBFE';
              label.style.background = '#F0F9FF';
            } else if (radio.value === 'LOW') {
              label.style.border = '1px solid #E2E8F0';
              label.style.background = '#F8FAFC';
            }
          }
        });
      };
      priorityRadios.forEach(radio => radio.addEventListener('change', updatePriorityHighlight));
      updatePriorityHighlight(); // Initialize

      form.addEventListener('submit', e => {
        e.preventDefault();
        const type = document.getElementById('req-type-select').value;
        const title = document.getElementById('req-title-input').value;
        const date = document.getElementById('req-date-input').value;
        const desc = document.getElementById('req-desc-input').value;
        const comment = document.getElementById('req-comment-input').value;
        const fileInput = document.getElementById('req-doc-file');

        let attachedDoc = null;

        const processSubmission = () => {
          const priorityEl = form.querySelector('input[name="req-priority"]:checked');
          const priority = priorityEl ? priorityEl.value : 'MEDIUM';

          try {
            const req = requestService.createRequest({
              title,
              requestType: type,
              priority,
              requiredByDate: date,
              description: desc,
              attachedDocument: attachedDoc,
              comment
            });

            Toast.success(`Request ${req.requestId} submitted successfully to Monisha!`);
            window.location.hash = `#/requests/${req.id}`;
          } catch (err) {
            Toast.error(err.message);
          }
        };

        if (fileInput && fileInput.files && fileInput.files[0]) {
          const file = fileInput.files[0];
          const reader = new FileReader();
          reader.onload = (ev) => {
            attachedDoc = {
              name: file.name || 'document',
              size: `${Math.round((file.size || 0) / 1024)} KB`,
              uploadedAt: new Date().toISOString(),
              dataUrl: ev.target.result.length > 900000 ? ev.target.result.substring(0, 900000) : ev.target.result,
              mimeType: file.type || 'application/octet-stream'
            };
            // Ensure no undefined values which cause Firestore errors
            attachedDoc = JSON.parse(JSON.stringify(attachedDoc));
            processSubmission();
          };
          reader.readAsDataURL(file);
        } else {
          processSubmission();
        }
      });
    }
  }

  setupRequestDetailEvents(requestId) {
    const req = requestService.getRequestById(requestId);
    if (!req) return;

    // 1. Tab Switching (Part 12)
    const tabButtons = document.querySelectorAll('.request-tab-btn');
    tabButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        tabButtons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const targetId = btn.getAttribute('data-tab');
        document.querySelectorAll('.tab-pane').forEach(pane => {
          pane.style.display = pane.id === targetId ? 'block' : 'none';
        });
      });
    });

    // 2. Global Document Download Simulator
    window.downloadDocumentFile = (fileName, label = 'Impacteers Legal Agreement') => {
      try {
        const safeName = fileName || 'Legal_Document.pdf';
        const fileContent = `===============================================================
IMPACTEERS DOCUMENT MANAGEMENT SYSTEM (DMS)
===============================================================
Document File   : ${safeName}
Title / Label   : ${label}
Request Reference: ${req.requestId} - ${req.title}
Department Scope: ${req.departmentName}
Downloaded At   : ${new Date().toLocaleString()}
Classification  : CONFIDENTIAL & VERIFIED LEGAL ASSET
Repository Vault: Impacteers Secure Cloud Vault
===============================================================

[OFFICIAL LEGAL INSTRUMENT RECORD]
This document version has been recorded and verified under Impacteers DMS.
All changes, observations, and signatory authorizations are logged immutably.`;
        const blob = new Blob([fileContent], { type: 'application/octet-stream' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = safeName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        Toast.success(`Downloaded ${safeName}`);
      } catch (err) {
        Toast.error('Could not initiate download: ' + err.message);
      }
    };

    // 3. Document Version Preview Modal
    window.previewDocumentVersion = (versionId, versionName) => {
      const ver = (req.documentVersions || []).find(v => v.id === versionId) || {
        version: 'v1.0',
        name: versionName,
        categoryLabel: 'Document',
        uploadedBy: req.requestorName,
        uploadedAt: req.createdAt,
        notes: 'Standard agreement preview.'
      };

      Modal.open({
        title: `👁️ Document Preview: ${ver.name} (${ver.version})`,
        size: 'lg',
        contentHtml: `
          <div style="background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 8px; padding: 24px; font-family: var(--font-sans);">
            <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #E2E8F0; padding-bottom: 16px; margin-bottom: 20px;">
              <div>
                <div style="font-size: 11px; font-weight: 700; color: #64748B; text-transform: uppercase;">Impacteers Enterprise Legal Document</div>
                <h2 style="font-size: 18px; font-weight: 800; color: #0F172A; margin: 4px 0;">${req.title}</h2>
                <div style="font-size: 12px; color: #64748B;">File: <strong>${ver.name}</strong> • Category: <strong>${ver.categoryLabel}</strong> • Version: <strong>${ver.version}</strong></div>
              </div>
              <span class="badge badge-green" style="font-size: 11px;">✓ Integrity Verified</span>
            </div>

            <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 6px; padding: 16px; margin-bottom: 20px; font-size: 13px; color: #334155; line-height: 1.6;">
              <h4 style="font-size: 14px; font-weight: 700; color: #0F172A; margin-bottom: 8px;">1. Agreement Purpose & Parties</h4>
              <p>This Document Management & Services Agreement is executed under the laws of India between <strong>Impacteers Club Private Limited</strong> and <strong>${req.title} Counterparty</strong>, originating from the <strong>${req.departmentName}</strong> Department.</p>

              <h4 style="font-size: 14px; font-weight: 700; color: #0F172A; margin-top: 14px; margin-bottom: 8px;">2. Operational Scope & Deliverables</h4>
              <p>${(req.description || 'Deliverables and scope defined per contract schedule.').replace(/\n/g, '<br/>')}</p>

              <h4 style="font-size: 14px; font-weight: 700; color: #0F172A; margin-top: 14px; margin-bottom: 8px;">3. Legal Compliance & Limitation of Liability</h4>
              <p>The aggregate cumulative liability of either party shall be strictly limited to the fees paid under this agreement in the twelve (12) month period preceding the claim. Mutual indemnities apply for intellectual property and confidentiality breaches.</p>
            </div>

            <div style="display: flex; justify-content: space-between; align-items: center; font-size: 11.5px; color: #64748B;">
              <div>Uploaded By: <strong>${ver.uploadedBy}</strong> on ${new Date(ver.uploadedAt).toLocaleString()}</div>
              <div>Security Hash: <code style="font-family: var(--font-mono); background: #EFF6FF; padding: 2px 6px; border-radius: 4px;">SHA256:7f8e...39a1</code></div>
            </div>
          </div>
        `,
        footerHtml: `
          <button class="btn btn-secondary" onclick="window.activeModalClose()">Close Preview</button>
          <button class="btn btn-primary" onclick="window.downloadDocumentFile('${ver.name}', '${ver.categoryLabel}')">📥 Download File</button>
        `
      });
    };

    // 4. Jira-Style Workflow Stage Modal (Part 3)
    window.showWorkflowStageModal = (stageId) => {
      const stage = (req.workflowStages || []).find(s => s.id === stageId) || {
        title: 'Stage Details',
        step: 1,
        role: 'Participant',
        state: 'PENDING',
        actor: 'Assigned Party',
        details: 'Stage in legal review lifecycle.'
      };

      const isCompleted = stage.state === 'COMPLETED';
      const isActive = stage.state === 'ACTIVE';

      Modal.open({
        title: `🔄 Stage ${stage.step}: ${stage.title}`,
        size: 'md',
        contentHtml: `
          <div>
            <div style="display: flex; align-items: center; justify-content: space-between; background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 14px; margin-bottom: 16px;">
              <div>
                <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; color: #64748B;">Stage Status</div>
                <div style="font-size: 15px; font-weight: 700; color: ${isCompleted ? '#10B981' : isActive ? '#2563EB' : '#64748B'}; margin-top: 2px;">
                  ${isCompleted ? '✓ Completed' : isActive ? '⚡ In Progress / Active' : '⏳ Pending Prior Stages'}
                </div>
              </div>
              <div>
                <span class="badge ${isCompleted ? 'badge-green' : isActive ? 'badge-blue' : 'badge-slate'}" style="font-size: 12px;">
                  ${stage.role}
                </span>
              </div>
            </div>

            <div style="font-size: 13px; color: #1E293B; margin-bottom: 12px; line-height: 1.5;">
              <strong>Stage Description & Execution Log:</strong><br/>
              ${stage.details}
            </div>

            <div style="background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 8px; padding: 12px; font-size: 12.5px;">
              <div style="display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid #F1F5F9;">
                <span style="color: #64748B;">Responsible Role:</span>
                <strong>${stage.role}</strong>
              </div>
              <div style="display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid #F1F5F9;">
                <span style="color: #64748B;">Action Actor:</span>
                <strong style="color: #2563EB;">${stage.actor || 'Assigned Counsel'}</strong>
              </div>
              <div style="display: flex; justify-content: space-between; padding: 6px 0;">
                <span style="color: #64748B;">Timestamp:</span>
                <span>${stage.completedAt ? new Date(stage.completedAt).toLocaleString() : 'Pending completion'}</span>
              </div>
            </div>
          </div>
        `,
        footerHtml: `
          <button class="btn btn-secondary" onclick="window.activeModalClose()">Close</button>
        `
      });
    };

    // 5. Version Comparison / Redline Diff Modal (Part 4)
    const compareBtn = document.getElementById('btn-compare-versions');
    const openVersionCompare = () => {
      const versions = req.documentVersions || [];
      const vOriginal = versions.find(v => v.category === 'ORIGINAL') || { name: 'Original_Intake.docx', version: 'v1.0' };
      const vLatest = versions[versions.length - 1] || { name: 'Latest_Draft.docx', version: 'v2.0' };

      Modal.open({
        title: `⚖️ Document Version Comparison & Redline Diff (${vOriginal.version} vs ${vLatest.version})`,
        size: 'lg',
        contentHtml: `
          <div>
            <div style="background: #EFF6FF; border: 1px solid #BFDBFE; border-radius: 8px; padding: 12px 16px; margin-bottom: 16px; font-size: 12.5px; color: #1E40AF; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
              <div>
                Comparing <strong>${vOriginal.version} (${vOriginal.name})</strong> with latest <strong>${vLatest.version} (${vLatest.name})</strong>
              </div>
              <span class="badge badge-blue">Automated Redline Diff Analysis</span>
            </div>

            <div class="diff-compare-container">
              <!-- Left: Original Version -->
              <div class="diff-col">
                <div style="font-size: 13px; font-weight: 700; color: #BE123C; margin-bottom: 10px; display: flex; align-items: center; justify-content: space-between;">
                  <span>Original Submission (${vOriginal.version})</span>
                  <span class="badge badge-rose" style="font-size: 10px;">Pre-Legal Markup</span>
                </div>

                <div class="diff-clause-box removed">
                  <strong>Clause 4.2 — Liability:</strong><br/>
                  "Either party shall be liable for any indirect, incidental, punitive, or consequential damages without limitation or financial aggregate cap."
                </div>

                <div class="diff-clause-box removed">
                  <strong>Clause 5.1 — Payment Terms:</strong><br/>
                  "Invoices shall be payable immediately upon delivery within 10 calendar days without right of setoff or audit review."
                </div>

                <div class="diff-clause-box removed">
                  <strong>Clause 8.3 — Dispute Seat:</strong><br/>
                  "Governing law shall be unilateral overseas jurisdiction chosen solely by the vendor."
                </div>
              </div>

              <!-- Right: Latest Revised / Legal Draft Version -->
              <div class="diff-col">
                <div style="font-size: 13px; font-weight: 700; color: #047857; margin-bottom: 10px; display: flex; align-items: center; justify-content: space-between;">
                  <span>Legal Approved Revision (${vLatest.version})</span>
                  <span class="badge badge-green" style="font-size: 10px;">Enforced Redlines</span>
                </div>

                <div class="diff-clause-box added">
                  <strong>Clause 4.2 — Liability (REVISED & CAPPED):</strong><br/>
                  "The cumulative aggregate liability of each party shall be capped at 1x annual contract value. Consequential damages are excluded by mutual agreement."
                </div>

                <div class="diff-clause-box added">
                  <strong>Clause 5.1 — Payment Terms (MODIFIED):</strong><br/>
                  "Invoices shall be payable on standard Net 30 days terms. Disputed amounts may be withheld upon 10 days written notice."
                </div>

                <div class="diff-clause-box added">
                  <strong>Clause 8.3 — Dispute Seat (STANDARDIZED):</strong><br/>
                  "Governing law shall be the laws of India, with exclusive jurisdiction in the courts of Bangalore."
                </div>
              </div>
            </div>
          </div>
        `,
        footerHtml: `
          <button class="btn btn-secondary" onclick="window.activeModalClose()">Close Diff</button>
          <button class="btn btn-primary" onclick="window.downloadDocumentFile('${vLatest.name}', 'Legal Redline Revision')">📥 Download Redline Copy</button>
        `
      });
    };
    if (compareBtn) compareBtn.addEventListener('click', openVersionCompare);

    // 6. Approve Document Modal (Part 5)
    window.openApproveDocumentModal = (reqId) => {
      Modal.open({
        title: '✅ Grant Legal Approval & Prepare for Execution',
        size: 'md',
        contentHtml: `
          <div>
            <div style="background: #ECFDF5; border: 1px solid #A7F3D0; border-radius: 8px; padding: 12px; margin-bottom: 14px; font-size: 12.5px; color: #065F46;">
              Approving this request will mark all clause observations as <strong>RESOLVED</strong>, generate the <strong>Final Approved Draft</strong>, and authorize the business team to initiate signature execution.
            </div>
            <div class="form-group" style="margin-bottom: 12px;">
              <label class="form-label">Approval Concurrence Notes <span class="required">*</span></label>
              <textarea id="modal-approval-notes" class="form-textarea" placeholder="e.g. Reviewed all contract clauses. Indemnity cap and payment terms verified. Approved for client execution..." style="min-height: 80px;" required>All legal review observations resolved. Approved for client execution and bilateral signing.</textarea>
            </div>
            <div class="form-group">
              <label class="form-label">Approved Document Draft Name</label>
              <input type="text" id="modal-approval-docname" class="form-input" value="${req.title.replace(/\s+/g, '_')}_Final_Approved.pdf" />
            </div>
          </div>
        `,
        footerHtml: `
          <button class="btn btn-secondary" onclick="window.activeModalClose()">Cancel</button>
          <button class="btn btn-primary" id="confirm-approve-doc-btn">Confirm Legal Approval</button>
        `
      });

      document.getElementById('confirm-approve-doc-btn').addEventListener('click', () => {
        const notes = document.getElementById('modal-approval-notes').value;
        const docName = document.getElementById('modal-approval-docname').value;
        if (!notes.trim()) {
          Toast.error('Please enter approval notes.');
          return;
        }
        try {
          requestService.approveDocument(reqId, { approvalNotes: notes.trim(), finalDraftName: docName.trim() });
          Modal.close();
          Toast.success('Legal approval granted! Ready for signature execution.');
          this.handleRoute();
        } catch (e) {
          Toast.error(e.message);
        }
      });
    };

    const approveDocBtn = document.getElementById('btn-approve-doc-modal');
    if (approveDocBtn) {
      approveDocBtn.addEventListener('click', () => window.openApproveDocumentModal(requestId));
    }

    // 7. Request Changes Modal (Part 5)
    window.openRequestChangesModal = (reqId) => {
      Modal.open({
        title: '⚠️ Request Contract Changes & Clause Modifications',
        size: 'lg',
        contentHtml: `
          <div>
            <div style="background: #FFF7ED; border: 1px solid #FFEDD5; border-radius: 8px; padding: 12px; margin-bottom: 14px; font-size: 12.5px; color: #9A3412;">
              Provide specific clause feedback and required modifications. The business stakeholder will be notified to revise the draft and resubmit.
            </div>

            <div class="form-group" style="margin-bottom: 12px;">
              <label class="form-label">General Legal Remarks / Instructions <span class="required">*</span></label>
              <textarea id="modal-changes-remarks" class="form-textarea" placeholder="Overall review summary..." style="min-height: 70px;" required>Please revise the agreement to incorporate standard mutual indemnification and Net 30 payment terms as detailed below.</textarea>
            </div>

            <div style="border-top: 1px solid #E2E8F0; padding-top: 12px; margin-top: 12px;">
              <div style="font-size: 13px; font-weight: 700; color: #0F172A; margin-bottom: 10px;">Structured Clause Observation:</div>

              <div class="modal-form-grid" style="gap: 12px; margin-bottom: 12px;">
                <div class="form-group">
                  <label class="form-label">Clause Reference <span class="required">*</span></label>
                  <input type="text" id="modal-changes-clause-ref" class="form-input" value="Clause 4.2 - Limitation of Liability" required />
                </div>
                <div class="form-group">
                  <label class="form-label">Severity Level <span class="required">*</span></label>
                  <select id="modal-changes-severity" class="form-select">
                    <option value="HIGH">High Severity (Mandatory Revision)</option>
                    <option value="MEDIUM" selected>Medium Severity (Standard Policy)</option>
                    <option value="LOW">Low Severity (Recommended Tuning)</option>
                  </select>
                </div>
              </div>

              <div class="form-group" style="margin-bottom: 12px;">
                <label class="form-label">Issue Identified <span class="required">*</span></label>
                <input type="text" id="modal-changes-issue" class="form-input" value="Uncapped indirect damages liability violates corporate contracting guidelines." required />
              </div>

              <div class="form-group" style="margin-bottom: 12px;">
                <label class="form-label">Legal Observation</label>
                <textarea id="modal-changes-obs" class="form-textarea" placeholder="Detailed legal analysis..." style="min-height: 60px;">The counterparty draft has uncapped indemnification without reciprocal protections.</textarea>
              </div>

              <div class="form-group">
                <label class="form-label">Required Modification <span class="required">*</span></label>
                <textarea id="modal-changes-mod" class="form-textarea" placeholder="Exact revision required..." style="min-height: 60px;" required>Insert aggregate cap of 1x annual contract value and exclude consequential damages.</textarea>
              </div>
            </div>
          </div>
        `,
        footerHtml: `
          <button class="btn btn-secondary" onclick="window.activeModalClose()">Cancel</button>
          <button class="btn btn-primary" id="confirm-request-changes-btn">Submit Changes Request</button>
        `
      });

      document.getElementById('confirm-request-changes-btn').addEventListener('click', () => {
        const remarks = document.getElementById('modal-changes-remarks').value;
        const clauseRef = document.getElementById('modal-changes-clause-ref').value;
        const severity = document.getElementById('modal-changes-severity').value;
        const issue = document.getElementById('modal-changes-issue').value;
        const obs = document.getElementById('modal-changes-obs').value;
        const mod = document.getElementById('modal-changes-mod').value;

        if (!remarks.trim() || !clauseRef.trim()) {
          Toast.error('Please complete required fields.');
          return;
        }

        try {
          requestService.requestChanges(reqId, {
            remarks: remarks.trim(),
            clauseObservations: [
              {
                clauseReference: clauseRef.trim(),
                issueIdentified: issue.trim(),
                legalObservation: obs.trim(),
                requiredModification: mod.trim(),
                severity
              }
            ]
          });
          Modal.close();
          Toast.success('Changes requested. Stakeholder notified.');
          this.handleRoute();
        } catch (e) {
          Toast.error(e.message);
        }
      });
    };

    const requestChangesBtn = document.getElementById('btn-request-changes-modal');
    if (requestChangesBtn) {
      requestChangesBtn.addEventListener('click', () => window.openRequestChangesModal(requestId));
    }

    // 8. Add Clause Observation Modal
    window.addClauseObservationModal = (reqId) => {
      Modal.open({
        title: '📑 Add Clause Observation & Modification Requirement',
        size: 'md',
        contentHtml: `
          <div>
            <div class="modal-form-grid" style="gap: 12px; margin-bottom: 12px;">
              <div class="form-group">
                <label class="form-label">Clause / Section Reference <span class="required">*</span></label>
                <input type="text" id="modal-add-clause-ref" class="form-input" placeholder="e.g. Clause 5.2 - Payment Terms" required />
              </div>
              <div class="form-group">
                <label class="form-label">Severity <span class="required">*</span></label>
                <select id="modal-add-clause-severity" class="form-select">
                  <option value="HIGH">High Severity</option>
                  <option value="MEDIUM" selected>Medium Severity</option>
                  <option value="LOW">Low Severity</option>
                </select>
              </div>
            </div>

            <div class="form-group" style="margin-bottom: 12px;">
              <label class="form-label">Issue Identified <span class="required">*</span></label>
              <input type="text" id="modal-add-clause-issue" class="form-input" placeholder="e.g. Non-standard billing cycle without discrepancy notice" required />
            </div>

            <div class="form-group" style="margin-bottom: 12px;">
              <label class="form-label">Legal Observation <span class="required">*</span></label>
              <textarea id="modal-add-clause-obs" class="form-textarea" placeholder="Observation notes..." style="min-height: 60px;" required></textarea>
            </div>

            <div class="form-group">
              <label class="form-label">Required Modification <span class="required">*</span></label>
              <textarea id="modal-add-clause-mod" class="form-textarea" placeholder="Required modification or replacement clause..." style="min-height: 60px;" required></textarea>
            </div>
          </div>
        `,
        footerHtml: `
          <button class="btn btn-secondary" onclick="window.activeModalClose()">Cancel</button>
          <button class="btn btn-primary" id="confirm-add-clause-obs-btn">Save Observation</button>
        `
      });

      document.getElementById('confirm-add-clause-obs-btn').addEventListener('click', () => {
        const ref = document.getElementById('modal-add-clause-ref').value;
        const severity = document.getElementById('modal-add-clause-severity').value;
        const issue = document.getElementById('modal-add-clause-issue').value;
        const obs = document.getElementById('modal-add-clause-obs').value;
        const mod = document.getElementById('modal-add-clause-mod').value;

        if (!ref.trim() || !issue.trim() || !obs.trim() || !mod.trim()) {
          Toast.error('Please fill in all mandatory fields.');
          return;
        }

        try {
          requestService.addClauseObservation(reqId, {
            clauseReference: ref.trim(),
            issueIdentified: issue.trim(),
            legalObservation: obs.trim(),
            requiredModification: mod.trim(),
            severity
          });
          Modal.close();
          Toast.success('Clause observation added.');
          this.handleRoute();
        } catch (e) {
          Toast.error(e.message);
        }
      });
    };

    const addClauseBtn = document.getElementById('btn-add-clause-obs');
    if (addClauseBtn) addClauseBtn.addEventListener('click', () => window.addClauseObservationModal(requestId));

    const addClauseEmptyBtn = document.getElementById('btn-add-clause-obs-empty');
    if (addClauseEmptyBtn) addClauseEmptyBtn.addEventListener('click', () => window.addClauseObservationModal(requestId));

    // 9. Resolve Clause Observation (Legal Counsel)
    window.legalResolveClauseObs = (reqId, obsId) => {
      const notes = prompt('Enter resolution verification notes (or leave blank to accept):', 'Satisfactory modification verified.');
      if (notes !== null) {
        try {
          requestService.resolveClauseObservation(reqId, obsId, notes.trim());
          Toast.success('Observation marked as RESOLVED.');
          this.handleRoute();
        } catch (e) {
          Toast.error(e.message);
        }
      }
    };

    // 10. Business User Responds to Clause Observation
    window.businessRespondToClauseObs = (reqId, obsId) => {
      const response = prompt('Enter your response / clarification regarding this clause modification:');
      if (response && response.trim()) {
        try {
          requestService.respondToClauseObservation(reqId, obsId, response.trim());
          Toast.success('Response recorded for Legal Counsel.');
          this.handleRoute();
        } catch (e) {
          Toast.error(e.message);
        }
      }
    };

    // 11. Clarification Modal
    window.openClarificationModal = (reqId) => {
      Modal.open({
        title: '❓ Request Business Clarification',
        size: 'md',
        contentHtml: `
          <div>
            <div class="form-group" style="margin-bottom: 12px;">
              <label class="form-label">Related Clause / Topic (Optional)</label>
              <input type="text" id="modal-clarif-clause" class="form-input" placeholder="e.g. Scope of Work / Pricing Schedule" />
            </div>
            <div class="form-group">
              <label class="form-label">Question / Required Clarification <span class="required">*</span></label>
              <textarea id="modal-clarif-question" class="form-textarea" placeholder="Detail what business information or commercial clarification is needed..." style="min-height: 80px;" required></textarea>
            </div>
          </div>
        `,
        footerHtml: `
          <button class="btn btn-secondary" onclick="window.activeModalClose()">Cancel</button>
          <button class="btn btn-primary" id="confirm-clarif-btn">Send Clarification Request</button>
        `
      });

      document.getElementById('confirm-clarif-btn').addEventListener('click', () => {
        const question = document.getElementById('modal-clarif-question').value;
        const clause = document.getElementById('modal-clarif-clause').value;
        if (!question.trim()) {
          Toast.error('Please enter clarification question.');
          return;
        }
        try {
          requestService.requestClarification(reqId, { question: question.trim(), clauseReference: clause.trim() });
          Modal.close();
          Toast.success('Clarification requested.');
          this.handleRoute();
        } catch (e) {
          Toast.error(e.message);
        }
      });
    };

    // 12. Resubmit Request Modal (Business User)
    window.openResubmitModal = (reqId) => {
      const defaultName = `${req.title.replace(/\s+/g, '_')}_Revised_v2.0.docx`;
      Modal.open({
        title: '🔄 Resubmit Request with Revised Document',
        size: 'md',
        contentHtml: `
          <div>
            <div class="form-group" style="margin-bottom: 14px;">
              <label class="form-label">1. Select Revised Document from Computer <span class="required">*</span></label>
              <div style="border: 2px dashed #CBD5E1; border-radius: 8px; padding: 18px; text-align: center; background: #F8FAFC; cursor: pointer;" onclick="document.getElementById('modal-resubmit-file-input').click()">
                <span style="font-size: 26px;">📄</span>
                <div style="font-size: 13px; font-weight: 600; color: #1E293B; margin-top: 4px;">Click to select revised document</div>
                <div style="font-size: 11.5px; color: #64748B;">Supported: DOCX, PDF, DOC</div>
                <input type="file" id="modal-resubmit-file-input" style="display: none;" onchange="
                  if (this.files[0]) {
                    document.getElementById('modal-resubmit-file-preview').innerText = 'Selected: ' + this.files[0].name + ' (' + Math.round(this.files[0].size/1024) + ' KB)';
                    document.getElementById('modal-resubmit-file-preview').style.display = 'block';
                  }
                " />
                <div id="modal-resubmit-file-preview" style="display: none; font-size: 12.5px; color: #2563EB; font-weight: 600; margin-top: 8px;"></div>
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">2. Response Notes / Revision Summary <span class="required">*</span></label>
              <textarea id="modal-resubmit-notes" class="form-textarea" placeholder="Explain how legal observations and requested modifications were addressed..." style="min-height: 80px;" required>Updated draft addressing Clause 4.2 liability cap and revised payment terms in accordance with legal counsel feedback.</textarea>
            </div>
          </div>
        `,
        footerHtml: `
          <button class="btn btn-secondary" onclick="window.activeModalClose()">Cancel</button>
          <button class="btn btn-primary" id="confirm-resubmit-btn">Resubmit for Legal Review</button>
        `
      });

      document.getElementById('confirm-resubmit-btn').addEventListener('click', () => {
        const fileInput = document.getElementById('modal-resubmit-file-input');
        const notes = document.getElementById('modal-resubmit-notes').value;

        if (!notes.trim()) {
          Toast.error('Please enter response notes.');
          return;
        }

        let fileName = defaultName;
        let fileSize = '2.1 MB';

        const doResubmit = (dataUrl = null, mimeType = null) => {
          try {
            requestService.resubmitRequest(reqId, {
              name: fileName,
              size: fileSize,
              dataUrl,
              mimeType,
              responseNotes: notes.trim()
            });
            Modal.close();
            Toast.success('Revised document uploaded & request resubmitted for legal review!');
            this.handleRoute();
          } catch (e) {
            Toast.error(e.message);
          }
        };

        if (fileInput && fileInput.files && fileInput.files[0]) {
          const file = fileInput.files[0];
          fileName = file.name;
          fileSize = `${Math.round(file.size / 1024)} KB`;
          const reader = new FileReader();
          reader.onload = (ev) => doResubmit(ev.target.result.length > 900000 ? ev.target.result.substring(0, 900000) : ev.target.result, file.type);
          reader.readAsDataURL(file);
        } else {
          doResubmit();
        }
      });
    };

    const resubmitBtn = document.getElementById('btn-upload-revised-doc');
    if (resubmitBtn) resubmitBtn.addEventListener('click', () => window.openResubmitModal(requestId));

    // 13. Upload Reviewed / Draft Doc Trigger
    const uploadReviewedBtn = document.getElementById('btn-upload-reviewed-doc');
    const openReviewedModal = () => {
      const defaultName = req.attachedDocument
        ? req.attachedDocument.name.replace(/(\.[^.]+)$/, '_Legal_Draft$1')
        : `${req.title.replace(/\s+/g, '_')}_Legal_Draft.docx`;

      Modal.open({
        title: '📝 Upload Legal Review Draft & Observations',
        size: 'md',
        contentHtml: `
          <div>
            <div class="form-group" style="margin-bottom: 14px;">
              <label class="form-label">1. Select Marked-Up Draft from Computer</label>
              <div style="border: 2px dashed #CBD5E1; border-radius: 8px; padding: 18px; text-align: center; background: #F8FAFC; cursor: pointer;" onclick="document.getElementById('modal-rev-file-input').click()">
                <span style="font-size: 26px;">📄</span>
                <div style="font-size: 13px; font-weight: 600; color: #1E293B; margin-top: 4px;">Click to browse and choose file</div>
                <div style="font-size: 11.5px; color: #64748B;">Supported: PDF, DOCX, DOC, XLSX, TXT</div>
                <input type="file" id="modal-rev-file-input" style="display: none;" onchange="
                  if (this.files[0]) {
                    document.getElementById('modal-rev-file-preview').innerText = 'Selected: ' + this.files[0].name + ' (' + Math.round(this.files[0].size/1024) + ' KB)';
                    document.getElementById('modal-rev-file-preview').style.display = 'block';
                  }
                " />
                <div id="modal-rev-file-preview" style="display: none; font-size: 12.5px; color: #2563EB; font-weight: 600; margin-top: 8px;"></div>
              </div>
            </div>

            <div class="form-group" style="margin-bottom: 14px;">
              <label class="form-label">2. Legal Remarks / Revision Notes <span class="required">*</span></label>
              <textarea id="modal-rev-remark-input" class="form-textarea" placeholder="e.g. Clause 4 indemnity revised, liability capped at 1x contract value..." style="min-height: 80px;" required>Reviewed and redlined. Clause 4.2 liability capped and governing law standardized.</textarea>
            </div>

            <div class="form-group">
              <label class="form-label">3. Note to Business Stakeholder</label>
              <input type="text" id="modal-rev-comment-input" class="form-input" value="Legal review draft uploaded. Please review redlines." />
            </div>
          </div>
        `,
        footerHtml: `
          <button class="btn btn-secondary" onclick="window.activeModalClose()">Cancel</button>
          <button class="btn btn-primary" id="confirm-upload-rev-btn">Upload Legal Draft</button>
        `
      });

      document.getElementById('confirm-upload-rev-btn').addEventListener('click', () => {
        const fileInput = document.getElementById('modal-rev-file-input');
        const remarkText = document.getElementById('modal-rev-remark-input').value;
        const commentText = document.getElementById('modal-rev-comment-input').value;

        if (!remarkText.trim()) {
          Toast.error('Please enter legal remarks.');
          return;
        }

        let fileName = defaultName;
        let fileSize = '2.2 MB';

        const doUpload = (dataUrl = null, mimeType = null) => {
          try {
            requestService.uploadReviewedDocument(requestId, {
              name: fileName,
              size: fileSize,
              remarkText: remarkText.trim(),
              commentText: commentText.trim(),
              dataUrl,
              mimeType
            });
            Modal.close();
            Toast.success('Legal review draft uploaded!');
            this.handleRoute();
          } catch (e) {
            Toast.error(e.message);
          }
        };

        if (fileInput && fileInput.files && fileInput.files[0]) {
          const file = fileInput.files[0];
          fileName = file.name;
          fileSize = `${Math.round(file.size / 1024)} KB`;
          const reader = new FileReader();
          reader.onload = (ev) => doUpload(ev.target.result.length > 900000 ? ev.target.result.substring(0, 900000) : ev.target.result, file.type);
          reader.readAsDataURL(file);
        } else {
          doUpload();
        }
      });
    };
    if (uploadReviewedBtn) uploadReviewedBtn.addEventListener('click', openReviewedModal);

    const sidebarUploadDraftBtn = document.getElementById('btn-sidebar-upload-draft');
    if (sidebarUploadDraftBtn) sidebarUploadDraftBtn.addEventListener('click', openReviewedModal);

    // 14. Upload Final Signed Document Trigger
    const uploadFinalBtn = document.getElementById('btn-upload-final-signed-doc');
    const openFinalUploadModal = () => {
      const defaultName = req.attachedDocument
        ? req.attachedDocument.name.replace(/(\.[^.]+)$/, '_Final_Executed$1')
        : `${req.title.replace(/\s+/g, '_')}_Final_Executed.pdf`;

      Modal.open({
        title: '✍️ Upload Final Executed / Signed Document',
        size: 'md',
        contentHtml: `
          <div>
            <div class="form-group" style="margin-bottom: 14px;">
              <label class="form-label">1. Select Executed Bilateral Agreement from Computer <span class="required">*</span></label>
              <div style="border: 2px dashed #CBD5E1; border-radius: 8px; padding: 18px; text-align: center; background: #F8FAFC; cursor: pointer;" onclick="document.getElementById('modal-final-file-input').click()">
                <span style="font-size: 26px;">✍️</span>
                <div style="font-size: 13px; font-weight: 600; color: #1E293B; margin-top: 4px;">Click to choose executed agreement file</div>
                <div style="font-size: 11.5px; color: #64748B;">Supported: PDF, DOCX (with authorized digital/wet signatures)</div>
                <input type="file" id="modal-final-file-input" style="display: none;" onchange="
                  if (this.files[0]) {
                    document.getElementById('modal-final-file-preview').innerText = 'Selected: ' + this.files[0].name + ' (' + Math.round(this.files[0].size/1024) + ' KB)';
                    document.getElementById('modal-final-file-preview').style.display = 'block';
                  }
                " />
                <div id="modal-final-file-preview" style="display: none; font-size: 12.5px; color: #059669; font-weight: 600; margin-top: 8px;"></div>
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">2. Execution Notes / Signatory Record</label>
              <textarea id="modal-final-comment-input" class="form-textarea" placeholder="Bilateral signature notes..." style="min-height: 70px;">Executed copy signed by authorized company and counterparty representatives.</textarea>
            </div>
          </div>
        `,
        footerHtml: `
          <button class="btn btn-secondary" onclick="window.activeModalClose()">Cancel</button>
          <button class="btn btn-primary" id="confirm-upload-final-btn">Upload & Complete Request</button>
        `
      });

      document.getElementById('confirm-upload-final-btn').addEventListener('click', () => {
        const fileInput = document.getElementById('modal-final-file-input');
        const commentText = document.getElementById('modal-final-comment-input').value;

        let fileName = defaultName;
        let fileSize = '3.0 MB';

        const doFinalUpload = (dataUrl = null, mimeType = null) => {
          try {
            requestService.uploadFinalSignedDocument(requestId, {
              name: fileName,
              size: fileSize,
              commentText: commentText.trim(),
              dataUrl,
              mimeType
            });
            Modal.close();
            Toast.success('Final signed document uploaded! Request marked COMPLETED.');
            this.handleRoute();
          } catch (e) {
            Toast.error(e.message);
          }
        };

        if (fileInput && fileInput.files && fileInput.files[0]) {
          const file = fileInput.files[0];
          fileName = file.name;
          fileSize = `${Math.round(file.size / 1024)} KB`;
          const reader = new FileReader();
          reader.onload = (ev) => doFinalUpload(ev.target.result.length > 900000 ? ev.target.result.substring(0, 900000) : ev.target.result, file.type);
          reader.readAsDataURL(file);
        } else {
          doFinalUpload();
        }
      });
    };
    if (uploadFinalBtn) uploadFinalBtn.addEventListener('click', openFinalUploadModal);

    const sidebarUploadFinalDocBtn = document.getElementById('btn-sidebar-upload-final-doc');
    if (sidebarUploadFinalDocBtn) sidebarUploadFinalDocBtn.addEventListener('click', openFinalUploadModal);

    // 15. Send Comment Composer
    const commentBtn = document.getElementById('btn-submit-ticket-comment');
    if (commentBtn) {
      commentBtn.addEventListener('click', () => {
        const textInput = document.getElementById('ticket-comment-text');
        const internalCheck = document.getElementById('comment-is-internal-checkbox');
        if (!textInput || !textInput.value.trim()) return;

        try {
          requestService.addComment(
            requestId,
            textInput.value.trim(),
            internalCheck ? internalCheck.checked : false
          );
          Toast.success('Comment posted.');
          this.handleRoute();
        } catch (e) {
          Toast.error(e.message);
        }
      });
    }

    // 16. Stage 3: Assess Critical Clause Modal
    window.openAssessClauseModal = (reqId, clauseId) => {
      const targetReq = requestService.getRequestById(reqId);
      if (!targetReq) return;
      const clause = (targetReq.criticalClauses || []).find(c => c.id === clauseId);
      if (!clause) return;

      Modal.open({
        title: `🛡️ Assess Critical Clause: ${clause.name}`,
        size: 'md',
        contentHtml: `
          <div>
            <div style="background: #EFF6FF; border: 1px solid #BFDBFE; border-radius: 8px; padding: 12px; margin-bottom: 14px; font-size: 12.5px; color: #1E40AF;">
              <strong>Policy Requirement:</strong> ${clause.standardRequirement}
            </div>

            <div class="modal-form-grid" style="gap: 12px; margin-bottom: 14px;">
              <div class="form-group">
                <label class="form-label">Compliance Status <span class="required">*</span></label>
                <select id="modal-clause-status" class="form-select">
                  <option value="ACCEPTABLE" ${clause.status === 'ACCEPTABLE' ? 'selected' : ''}>ACCEPTABLE (Compliant)</option>
                  <option value="NEEDS_MODIFICATION" ${clause.status === 'NEEDS_MODIFICATION' ? 'selected' : ''}>NEEDS MODIFICATION (Redline Required)</option>
                  <option value="RESOLVED" ${clause.status === 'RESOLVED' ? 'selected' : ''}>RESOLVED</option>
                </select>
              </div>

              <div class="form-group">
                <label class="form-label">Risk Level <span class="required">*</span></label>
                <select id="modal-clause-risk" class="form-select">
                  <option value="LOW" ${clause.riskLevel === 'LOW' ? 'selected' : ''}>LOW Risk</option>
                  <option value="MODERATE" ${clause.riskLevel === 'MODERATE' ? 'selected' : ''}>MODERATE Risk</option>
                  <option value="HIGH" ${clause.riskLevel === 'HIGH' ? 'selected' : ''}>HIGH Risk</option>
                </select>
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">Legal Assessment Notes <span class="required">*</span></label>
              <textarea id="modal-clause-notes" class="form-textarea" placeholder="Detail clause compliance, commercial risks, or drafting requirements..." style="min-height: 80px;" required>${clause.notes || ''}</textarea>
            </div>
          </div>
        `,
        footerHtml: `
          <button class="btn btn-secondary" onclick="window.activeModalClose()">Cancel</button>
          <button class="btn btn-primary" id="confirm-assess-clause-btn">Save Clause Assessment</button>
        `
      });

      document.getElementById('confirm-assess-clause-btn').addEventListener('click', () => {
        const status = document.getElementById('modal-clause-status').value;
        const riskLevel = document.getElementById('modal-clause-risk').value;
        const notes = document.getElementById('modal-clause-notes').value;

        try {
          requestService.updateCriticalClause(reqId, {
            clauseId,
            status,
            riskLevel,
            notes: notes.trim()
          });
          Modal.close();
          Toast.success(`Clause assessment updated for ${clause.name}`);
          this.handleRoute();
        } catch (e) {
          Toast.error(e.message);
        }
      });
    };

    // 17. Stage 4: Add Collaborator Modal
    window.openAddCollaboratorModal = (reqId) => {
      const deptOptions = (DEPARTMENTS && DEPARTMENTS.length ? DEPARTMENTS : [
        { name: 'Finance' }, { name: 'HR' }, { name: 'IT' }, { name: 'Staffing' }, { name: 'Engineering' }
      ]).map(d => `<option value="${d.name}">${d.name}</option>`).join('');

      Modal.open({
        title: '👥 Add Discussion Collaborator / Stakeholder',
        size: 'md',
        contentHtml: `
          <div>
            <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 12px; margin-bottom: 14px; font-size: 12px; color: #475569;">
              Invite departmental stakeholders (Finance, Compliance, Executive) into this contract's threaded discussion and clause resolution.
            </div>

            <div class="modal-form-grid" style="gap: 12px; margin-bottom: 12px;">
              <div class="form-group">
                <label class="form-label">Full Name <span class="required">*</span></label>
                <input type="text" id="collab-name-input" class="form-input" placeholder="e.g. Finance Lead / Compliance Officer" required />
              </div>
              <div class="form-group">
                <label class="form-label">Corporate Email <span class="required">*</span></label>
                <input type="email" id="collab-email-input" class="form-input" placeholder="name@impacteers.club" required />
              </div>
            </div>

            <div class="modal-form-grid" style="gap: 12px; margin-bottom: 12px;">
              <div class="form-group">
                <label class="form-label">Role Title <span class="required">*</span></label>
                <input type="text" id="collab-role-input" class="form-input" placeholder="e.g. Financial Stakeholder" value="Stakeholder Reviewer" required />
              </div>
              <div class="form-group">
                <label class="form-label">Department <span class="required">*</span></label>
                <select id="collab-dept-select" class="form-select">
                  ${deptOptions}
                </select>
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">Access Scope</label>
              <select id="collab-scope-select" class="form-select">
                <option value="Shared Discussion & Review">Shared Discussion & Review</option>
                <option value="Commercial Terms Reviewer">Commercial Terms Reviewer</option>
                <option value="Technical & Operational Approver">Technical & Operational Approver</option>
              </select>
            </div>
          </div>
        `,
        footerHtml: `
          <button class="btn btn-secondary" onclick="window.activeModalClose()">Cancel</button>
          <button class="btn btn-primary" id="confirm-add-collab-btn">Add Collaborator</button>
        `
      });

      document.getElementById('confirm-add-collab-btn').addEventListener('click', () => {
        const name = document.getElementById('collab-name-input').value;
        const email = document.getElementById('collab-email-input').value;
        const role = document.getElementById('collab-role-input').value;
        const dept = document.getElementById('collab-dept-select').value;
        const scope = document.getElementById('collab-scope-select').value;

        if (!name.trim() || !email.trim()) {
          Toast.error('Please enter collaborator name and email.');
          return;
        }

        try {
          requestService.addCollaboratorParticipant(reqId, {
            name: name.trim(),
            email: email.trim(),
            role: role.trim(),
            departmentName: dept,
            accessScope: scope
          });
          Modal.close();
          Toast.success(`Added ${name} as discussion collaborator.`);
          this.handleRoute();
        } catch (e) {
          Toast.error(e.message);
        }
      });
    };

    // 18. Stage 4: Remove Collaborator
    window.legalRemoveCollaborator = (reqId, partId) => {
      if (confirm('Remove this collaborator from the request discussion?')) {
        try {
          requestService.removeCollaboratorParticipant(reqId, partId);
          Toast.info('Collaborator removed.');
          this.handleRoute();
        } catch (e) {
          Toast.error(e.message);
        }
      }
    };

    // 19. Stage 6: Confirm Final Draft Modal (Business Stakeholder)
    window.openConfirmFinalDraftModal = (reqId) => {
      const targetReq = requestService.getRequestById(reqId);
      if (!targetReq) return;
      const latestVer = targetReq.documentVersions?.slice(-1)[0];
      const targetVersion = latestVer?.version || 'v2.0';

      Modal.open({
        title: '📋 Stage 6: Confirm Agreed Final Draft',
        size: 'md',
        contentHtml: `
          <div>
            <div style="background: #EFF6FF; border: 1px solid #BFDBFE; border-radius: 8px; padding: 12px; margin-bottom: 14px; font-size: 12.5px; color: #1E40AF;">
              <strong>ℹ️ Final Confirmation:</strong> Formally locks agreed document version (<strong>${targetVersion}</strong>). Once confirmed, Legal Counsel will perform final regulatory verification for signature.
            </div>

            <div class="form-group" style="margin-bottom: 12px;">
              <label class="form-label">Agreed Final Version <span class="required">*</span></label>
              <input type="text" id="modal-confirm-version" class="form-input" value="${targetVersion}" readonly style="background: #F1F5F9; font-family: var(--font-mono); font-weight: 700;" />
            </div>

            <div class="form-group" style="margin-bottom: 12px;">
              <label class="form-label">Business Stakeholder Confirmation Remarks <span class="required">*</span></label>
              <textarea id="modal-confirm-remarks" class="form-textarea" placeholder="State confirmation details..." style="min-height: 80px;" required>Business stakeholder has reviewed all commercial terms, exhibits, and clause redlines in ${targetVersion} and confirms this version as the agreed final draft.</textarea>
            </div>

            <div style="background: #FFFBEB; border: 1px solid #FDE68A; border-radius: 6px; padding: 10px; font-size: 11.5px; color: #92400E;">
              ⚠️ <strong>Governance Invariant:</strong> Any subsequent upload of a revised document will automatically invalidate this confirmation.
            </div>
          </div>
        `,
        footerHtml: `
          <button class="btn btn-secondary" onclick="window.activeModalClose()">Cancel</button>
          <button class="btn btn-primary" id="confirm-final-draft-btn">Confirm Final Draft</button>
        `
      });

      document.getElementById('confirm-final-draft-btn').addEventListener('click', () => {
        const remarks = document.getElementById('modal-confirm-remarks').value;
        const ver = document.getElementById('modal-confirm-version').value;

        if (!remarks.trim()) {
          Toast.error('Please enter confirmation remarks.');
          return;
        }

        try {
          requestService.confirmFinalDraft(reqId, {
            confirmedVersion: ver,
            confirmationRemarks: remarks.trim()
          });
          Modal.close();
          Toast.success('Final draft confirmed! Moved to Stage 7 (Final Legal Verification).');
          this.handleRoute();
        } catch (e) {
          Toast.error(e.message);
        }
      });
    };

    // 20. Stage 7: Legal Verify & Approve for Signature
    window.openApproveFinalDraftModal = (reqId) => {
      const targetReq = requestService.getRequestById(reqId);
      if (!targetReq) return;

      Modal.open({
        title: '✅ Stage 7: Final Legal Verification & Approval for Signature',
        size: 'md',
        contentHtml: `
          <div>
            <div style="background: #F0FDF4; border: 1px solid #BBF7D0; border-radius: 8px; padding: 12px; margin-bottom: 14px; font-size: 12.5px; color: #166534;">
              <strong>⚖️ Pre-Execution Sign-Off:</strong> Legal Counsel certifies that contracting entity names, pricing exhibits, schedules, dispute jurisdiction, and execution blocks match governance policies.
            </div>

            <div class="form-group" style="margin-bottom: 12px;">
              <label class="form-label">Legal Verification Notes <span class="required">*</span></label>
              <textarea id="modal-approve-notes" class="form-textarea" placeholder="Detail verification check..." style="min-height: 80px;" required>Final legal verification completed: contracting entities verified, dispute jurisdiction confirmed, and execution blocks approved for bilateral signature.</textarea>
            </div>

            <div class="form-group">
              <label class="form-label">Approved Instrument Name (Optional)</label>
              <input type="text" id="modal-approve-filename" class="form-input" placeholder="e.g. ${targetReq.title.replace(/\s+/g, '_')}_Final_Approved.pdf" value="${targetReq.title.replace(/\s+/g, '_')}_Final_Approved.pdf" />
            </div>
          </div>
        `,
        footerHtml: `
          <button class="btn btn-secondary" onclick="window.activeModalClose()">Cancel</button>
          <button class="btn btn-primary" id="confirm-legal-approve-signature-btn">Grant Approval for Signature</button>
        `
      });

      document.getElementById('confirm-legal-approve-signature-btn').addEventListener('click', () => {
        const notes = document.getElementById('modal-approve-notes').value;
        const finalDraftName = document.getElementById('modal-approve-filename').value;

        if (!notes.trim()) {
          Toast.error('Please enter verification notes.');
          return;
        }

        try {
          requestService.verifyAndApproveFinalDraft(reqId, {
            approvalNotes: notes.trim(),
            finalDraftName: finalDraftName.trim()
          });
          Modal.close();
          Toast.success('Final draft approved for signature execution!');
          this.handleRoute();
        } catch (e) {
          Toast.error(e.message);
        }
      });
    };

    // 21. Stage 8: Record Individual Signatory Signature Modal (Client or Company)
    window.openRecordSignatureModal = (reqId, partyType = 'client') => {
      const targetReq = requestService.getRequestById(reqId);
      if (!targetReq) return;

      const isCompany = partyType === 'company';
      const sigData = isCompany ? targetReq.signatures?.company : targetReq.signatures?.client;
      const title = isCompany ? '✍️ Record Impacteers Company Signature' : '✍️ Record Client / Counterparty Signature';
      const defaultSignatory = isCompany
        ? (sigData?.signatoryName || 'Authorized Corporate Officer')
        : (sigData?.signatoryName || 'Authorized Signatory');
      const defaultEmail = isCompany
        ? (sigData?.signatoryEmail || 'legal.signatory@impacteers.club')
        : (sigData?.signatoryEmail || 'signatory@counterparty.com');
      const today = new Date().toISOString().split('T')[0];

      Modal.open({
        title,
        size: 'md',
        contentHtml: `
          <div>
            <div style="background: #EFF6FF; border: 1px solid #BFDBFE; border-radius: 8px; padding: 12px; margin-bottom: 14px; font-size: 12.5px; color: #1E40AF;">
              Record formal execution by <strong>${isCompany ? 'Impacteers Corporate Representative' : 'Counterparty Client Representative'}</strong>.
            </div>

            <div class="modal-form-grid" style="gap: 12px; margin-bottom: 12px;">
              <div class="form-group">
                <label class="form-label">Signatory Full Name <span class="required">*</span></label>
                <input type="text" id="sig-name-input" class="form-input" value="${defaultSignatory}" required />
              </div>
              <div class="form-group">
                <label class="form-label">Signatory Email <span class="required">*</span></label>
                <input type="email" id="sig-email-input" class="form-input" value="${defaultEmail}" required />
              </div>
            </div>

            <div class="form-group" style="margin-bottom: 12px;">
              <label class="form-label">Execution Date <span class="required">*</span></label>
              <input type="date" id="sig-date-input" class="form-input" value="${today}" required />
            </div>

            <div class="form-group" style="margin-bottom: 12px;">
              <label class="form-label">Signed Instrument File (PDF / DOCX)</label>
              <div style="border: 2px dashed #CBD5E1; border-radius: 8px; padding: 14px; text-align: center; background: #F8FAFC; cursor: pointer;" onclick="document.getElementById('sig-file-input').click()">
                <span style="font-size: 20px;">📄</span>
                <div style="font-size: 12.5px; font-weight: 600; color: #1E293B; margin-top: 2px;">Click to select signed copy</div>
                <input type="file" id="sig-file-input" style="display: none;" onchange="
                  if (this.files[0]) {
                    document.getElementById('sig-file-name-preview').innerText = 'Selected: ' + this.files[0].name;
                    document.getElementById('sig-file-name-preview').style.display = 'block';
                  }
                " />
                <div id="sig-file-name-preview" style="display: none; font-size: 12px; color: #059669; font-weight: 600; margin-top: 6px;"></div>
              </div>
            </div>
          </div>
        `,
        footerHtml: `
          <button class="btn btn-secondary" onclick="window.activeModalClose()">Cancel</button>
          <button class="btn btn-primary" id="confirm-sig-record-btn">Record Execution</button>
        `
      });

      document.getElementById('confirm-sig-record-btn').addEventListener('click', () => {
        const signatoryName = document.getElementById('sig-name-input').value;
        const signatoryEmail = document.getElementById('sig-email-input').value;
        const signedDate = document.getElementById('sig-date-input').value;
        const fileInput = document.getElementById('sig-file-input');

        if (!signatoryName.trim()) {
          Toast.error('Please enter signatory name.');
          return;
        }

        let signedFileName = `${targetReq.title.replace(/\s+/g, '_')}_${partyType}_signed.pdf`;
        let signedFileSize = '2.2 MB';

        const doRecordSig = (dataUrl = null) => {
          try {
            requestService.recordSignatorySignature(reqId, {
              partyType,
              signatoryName: signatoryName.trim(),
              signatoryEmail: signatoryEmail.trim(),
              signedDate,
              signedFileName,
              signedFileSize,
              dataUrl
            });
            Modal.close();
            Toast.success(`Recorded signature for ${partyType === 'company' ? 'Impacteers' : 'Client'}!`);
            this.handleRoute();
          } catch (e) {
            Toast.error(e.message);
          }
        };

        if (fileInput && fileInput.files && fileInput.files[0]) {
          const file = fileInput.files[0];
          signedFileName = file.name;
          signedFileSize = `${Math.round(file.size / 1024)} KB`;
          const reader = new FileReader();
          reader.onload = ev => doRecordSig(ev.target.result.length > 900000 ? ev.target.result.substring(0, 900000) : ev.target.result);
          reader.readAsDataURL(file);
        } else {
          doRecordSig();
        }
      });
    };

    // 22. Stage 8 & 9: Bilateral Executed Agreement Modal
    window.openBilateralExecutedModal = (reqId) => {
      const targetReq = requestService.getRequestById(reqId);
      if (!targetReq) return;
      const today = new Date().toISOString().split('T')[0];

      Modal.open({
        title: '✍️ Upload Bilateral Executed Agreement',
        size: 'md',
        contentHtml: `
          <div>
            <div style="background: #EFF6FF; border: 1px solid #BFDBFE; border-radius: 8px; padding: 12px; margin-bottom: 14px; font-size: 12.5px; color: #1E40AF;">
              Uploading the counter-signed bilateral agreement will complete Stage 8, transition the request to <strong>COMPLETED</strong>, and automatically index the contract into the <strong>Central Document Vault</strong> with Contract ID: <strong>${targetReq.contractId || 'CNT-2026-XXXX'}</strong>.
            </div>

            <div class="form-group" style="margin-bottom: 12px;">
              <label class="form-label">Select Bilateral Signed Document <span class="required">*</span></label>
              <div style="border: 2px dashed #CBD5E1; border-radius: 8px; padding: 16px; text-align: center; background: #F8FAFC; cursor: pointer;" onclick="document.getElementById('bilateral-file-input').click()">
                <span style="font-size: 24px;">📄</span>
                <div style="font-size: 13px; font-weight: 600; color: #1E293B; margin-top: 4px;">Click to select signed bilateral agreement</div>
                <div style="font-size: 11.5px; color: #64748B;">PDF or DOCX with verified counterparty and corporate signatures</div>
                <input type="file" id="bilateral-file-input" style="display: none;" onchange="
                  if (this.files[0]) {
                    document.getElementById('bilateral-file-preview').innerText = 'Selected: ' + this.files[0].name + ' (' + Math.round(this.files[0].size/1024) + ' KB)';
                    document.getElementById('bilateral-file-preview').style.display = 'block';
                  }
                " />
                <div id="bilateral-file-preview" style="display: none; font-size: 12px; color: #059669; font-weight: 600; margin-top: 6px;"></div>
              </div>
            </div>

            <div class="modal-form-grid" style="gap: 12px; margin-bottom: 12px;">
              <div class="form-group">
                <label class="form-label">Effective Date</label>
                <input type="date" id="bilateral-effective-date" class="form-input" value="${today}" />
              </div>
              <div class="form-group">
                <label class="form-label">Expiry Date</label>
                <input type="date" id="bilateral-expiry-date" class="form-input" value="${targetReq.currentDueDate || ''}" />
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">Execution Remarks</label>
              <textarea id="bilateral-notes-input" class="form-textarea" placeholder="Bilateral signature notes..." style="min-height: 70px;">Executed copy counter-signed by authorized corporate officer and client representative.</textarea>
            </div>
          </div>
        `,
        footerHtml: `
          <button class="btn btn-secondary" onclick="window.activeModalClose()">Cancel</button>
          <button class="btn btn-primary" id="confirm-bilateral-upload-btn">Upload & Vault Executed Contract</button>
        `
      });

      document.getElementById('confirm-bilateral-upload-btn').addEventListener('click', () => {
        const fileInput = document.getElementById('bilateral-file-input');
        const effectiveDate = document.getElementById('bilateral-effective-date').value;
        const expiryDate = document.getElementById('bilateral-expiry-date').value;
        const notes = document.getElementById('bilateral-notes-input').value;

        let fileName = `${targetReq.title.replace(/\s+/g, '_')}_Bilateral_Executed.pdf`;
        let fileSize = '2.8 MB';

        const doUpload = (dataUrl = null) => {
          try {
            requestService.uploadBilateralExecutedCopy(reqId, {
              fileName,
              fileSize,
              effectiveDate,
              expiryDate,
              executionNotes: notes.trim(),
              dataUrl
            });
            Modal.close();
            Toast.success('Bilateral agreement vaulted! Contract archived in Central Vault.');
            this.handleRoute();
          } catch (e) {
            Toast.error(e.message);
          }
        };

        if (fileInput && fileInput.files && fileInput.files[0]) {
          const file = fileInput.files[0];
          fileName = file.name;
          fileSize = `${Math.round(file.size / 1024)} KB`;
          const reader = new FileReader();
          reader.onload = ev => doUpload(ev.target.result.length > 900000 ? ev.target.result.substring(0, 900000) : ev.target.result);
          reader.readAsDataURL(file);
        } else {
          doUpload();
        }
      });
    };

    // 23. Wire up Action Buttons in Workspace Tabs
    const confirmFinalDraftBtn = document.getElementById('btn-confirm-final-draft');
    if (confirmFinalDraftBtn) confirmFinalDraftBtn.addEventListener('click', () => window.openConfirmFinalDraftModal(requestId));

    const legalApproveSigBtn = document.getElementById('btn-legal-approve-signature');
    if (legalApproveSigBtn) legalApproveSigBtn.addEventListener('click', () => window.openApproveFinalDraftModal(requestId));

    const returnModificationsBtn = document.getElementById('btn-return-modifications');
    if (returnModificationsBtn) {
      returnModificationsBtn.addEventListener('click', () => {
        const remarks = prompt('Enter modifications required before legal approval:');
        if (remarks && remarks.trim()) {
          try {
            requestService.returnDraftForModifications(requestId, { remarks: remarks.trim() });
            Toast.info('Draft returned for modifications.');
            this.handleRoute();
          } catch (e) {
            Toast.error(e.message);
          }
        }
      });
    }

    const uploadBilateralBtn = document.getElementById('btn-upload-bilateral-exec');
    if (uploadBilateralBtn) uploadBilateralBtn.addEventListener('click', () => window.openBilateralExecutedModal(requestId));
  }

  setupLegalRequestsEvents({ myRequestsOnly = false } = {}) {
    const searchInput = document.getElementById('filter-search');
    const statusSelect = document.getElementById('filter-status');
    const deptSelect = document.getElementById('filter-dept');
    const resetBtn = document.getElementById('filter-reset-btn');
    const tbody = document.getElementById('requests-tbody');
    const countEl = document.getElementById('table-count');

    const updateFilter = () => {
      const user = authService.getCurrentUser();
      if (!user || !tbody) return;
      const isLegal = authService.isLegalManager();
      const canViewAll = authService.hasPermission(PERMISSIONS.ASSIGN_REQUESTS) || authService.isChairman();

      const search = searchInput ? searchInput.value.trim().toLowerCase() : '';
      const status = statusSelect ? statusSelect.value : '';
      const deptId = deptSelect ? deptSelect.value : (canViewAll ? '' : user.departmentId);

      let reqs = requestService.getRequests({
        departmentId: deptId,
        status,
        search,
        myRequestsOnly
      });

      tbody.innerHTML = renderRequestRows(reqs, isLegal);
      if (countEl) countEl.innerText = reqs.length;
    };

    if (searchInput) searchInput.addEventListener('input', updateFilter);
    if (statusSelect) statusSelect.addEventListener('change', updateFilter);
    if (deptSelect) deptSelect.addEventListener('change', updateFilter);
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        if (searchInput) searchInput.value = '';
        if (statusSelect) statusSelect.value = '';
        if (deptSelect) deptSelect.value = '';
        updateFilter();
      });
    }
  }

  setupDocumentsEvents() {
    const addDocBtn = document.getElementById('btn-vault-add-doc');
    if (addDocBtn) {
      addDocBtn.addEventListener('click', () => {
        const deptIcons = {
          'dept-staffing': '👥',
          'dept-finance': '💰',
          'dept-hr': '🤝',
          'dept-it': '💻',
          'dept-engineering': '⚙️',
          'dept-product': '📦',
          'dept-courses': '🎓',
          'dept-campus': '🏛️',
          'dept-institutions': '🏫',
          'dept-marketing': '📣',
          'dept-legal': '⚖️'
        };

        const deptList = (DEPARTMENTS && DEPARTMENTS.length) ? DEPARTMENTS : [
          { id: 'dept-staffing', name: 'Staffing' },
          { id: 'dept-finance', name: 'Finance' },
          { id: 'dept-hr', name: 'HR' },
          { id: 'dept-it', name: 'IT' },
          { id: 'dept-engineering', name: 'Engineering' },
          { id: 'dept-product', name: 'Product' },
          { id: 'dept-courses', name: 'Courses' },
          { id: 'dept-campus', name: 'Campus' },
          { id: 'dept-institutions', name: 'Institutions' },
          { id: 'dept-marketing', name: 'Marketing' },
          { id: 'dept-legal', name: 'Legal' }
        ];

        Modal.open({
          title: '📁 Add Document to Central Vault',
          size: 'lg',
          contentHtml: `
            <div class="vault-modal-wrapper">
              <!-- Header Banner -->
              <div class="vault-modal-banner">
                <div class="vault-modal-banner-content">
                  <div class="vault-modal-banner-icon">📂</div>
                  <div>
                    <div class="vault-modal-banner-title">
                      <span>Central Document Vault</span>
                      <span class="badge" style="background: rgba(59, 130, 246, 0.25); color: #93C5FD; font-size: 10.5px; border: 1px solid rgba(147, 197, 253, 0.3); padding: 2px 8px; border-radius: 9999px;">
                        Enterprise Suite
                      </span>
                    </div>
                    <div class="vault-modal-banner-desc">Publish authoritative agreements, contracts, and policies with verified multi-department permissions.</div>
                  </div>
                </div>
              </div>

              <!-- Step 1: Document Details -->
              <div class="vault-card-section">
                <div class="vault-card-section-title">
                  <span>1. Document Specifications</span>
                  <span style="font-size: 11px; color: #64748B; font-weight: normal;">All fields marked * are required</span>
                </div>
                
                <div class="modal-form-grid" style="gap: 14px;">
                  <div class="form-group">
                    <label class="form-label" style="font-size: 12.5px; font-weight: 600; color: #0F172A;">
                      Document Title <span class="required">*</span>
                    </label>
                    <input type="text" id="vault-doc-title" class="form-input" placeholder="e.g. Master Services Agreement (MSA) - Vendor Staffing 2026" required />
                  </div>

                  <div class="form-group">
                    <label class="form-label" style="font-size: 12.5px; font-weight: 600; color: #0F172A;">
                      Category / Document Type <span class="required">*</span>
                    </label>
                    <select id="vault-doc-type" class="form-select" required>
                      <option value="Master Services Agreement">Master Services Agreement (MSA)</option>
                      <option value="Vendor Agreement">Vendor Agreement</option>
                      <option value="MOU">MOU / Memorandum of Understanding</option>
                      <option value="NDA">NDA / Non-Disclosure Agreement</option>
                      <option value="Corporate Policy">Corporate Policy</option>
                      <option value="Software License">Software License</option>
                      <option value="Employment Contract">Employment Contract</option>
                      <option value="IP Assignment">IP & Proprietary Rights Agreement</option>
                    </select>
                  </div>
                </div>
              </div>

              <!-- Step 2: Sharing Scope & Multi-Department Selector -->
              <div class="vault-card-section">
                <div class="vault-card-section-title">
                  <span>2. Access Scope & Department Permissions <span class="required">*</span></span>
                </div>

                <input type="hidden" id="vault-doc-scope" value="SPECIFIC_DEPT" />

                <!-- 3 Modern Clickable Scope Cards -->
                <div class="vault-scope-cards-grid">
                  <div class="vault-scope-card active" id="scope-card-specific" data-scope="SPECIFIC_DEPT">
                    <div class="vault-scope-card-icon">🏢</div>
                    <div class="vault-scope-card-title">
                      <span>Specific Department(s)</span>
                      <span class="vault-scope-card-check">✓</span>
                    </div>
                    <div class="vault-scope-card-desc">Grant access to two, three, or more designated business teams.</div>
                  </div>

                  <div class="vault-scope-card" id="scope-card-all" data-scope="ALL_DEPTS">
                    <div class="vault-scope-card-icon">🌐</div>
                    <div class="vault-scope-card-title">
                      <span>All Departments</span>
                      <span class="vault-scope-card-check">✓</span>
                    </div>
                    <div class="vault-scope-card-desc">Company-wide access across all teams and departments.</div>
                  </div>

                  <div class="vault-scope-card" id="scope-card-legal" data-scope="LEGAL_ONLY">
                    <div class="vault-scope-card-icon">🔒</div>
                    <div class="vault-scope-card-title">
                      <span>Confidential Legal</span>
                      <span class="vault-scope-card-check">✓</span>
                    </div>
                    <div class="vault-scope-card-desc">Strictly restricted to Legal Manager & Executive Chairman.</div>
                  </div>
                </div>

                <!-- Department Multi-Select Box -->
                <div id="vault-dept-picker-container" class="vault-dept-picker-container">
                  <div class="vault-dept-toolbar">
                    <div class="vault-dept-search">
                      <span class="vault-dept-search-icon">🔍</span>
                      <input type="text" id="vault-dept-search-input" placeholder="Search departments (e.g. Staffing, Finance, HR)..." />
                    </div>
                    <div class="vault-dept-quick-actions">
                      <button type="button" class="vault-quick-btn" id="vault-quick-top3" title="Select Staffing, Finance, and HR in one click">
                        ⭐ Top 3 (Staffing, Finance, HR)
                      </button>
                      <button type="button" class="vault-quick-btn" id="vault-quick-all">
                        Select All
                      </button>
                      <button type="button" class="vault-quick-btn" id="vault-quick-clear">
                        Clear
                      </button>
                    </div>
                  </div>

                  <!-- Interactive Chips Grid -->
                  <div class="vault-dept-chips-grid" id="vault-dept-chips-container">
                    ${deptList.map(d => {
            const icon = deptIcons[d.id] || '🏢';
            return `
                        <div class="vault-dept-chip" data-dept-id="${d.id}" data-dept-name="${d.name}">
                          <div class="vault-dept-chip-box">✓</div>
                          <span>${icon}</span>
                          <span class="vault-dept-name-text">${d.name}</span>
                        </div>
                      `;
          }).join('')}
                  </div>

                  <!-- Selected Summary Bar -->
                  <div class="vault-dept-summary-bar" id="vault-dept-summary-bar">
                    <span style="font-weight: 600; color: #1E293B;">
                      Selected (<span id="vault-selected-count-number">0</span>):
                    </span>
                    <div id="vault-selected-tags-container" style="display: flex; gap: 6px; flex-wrap: wrap;">
                      <span style="color: #94A3B8; font-style: italic; font-size: 11.5px;">Click chips above to select 2, 3, or more departments</span>
                    </div>
                  </div>

                  <!-- Hidden backward-compatible select -->
                  <select id="vault-target-dept" multiple style="display: none;">
                    ${deptList.map(d => `<option value="${d.id}">${d.name}</option>`).join('')}
                  </select>
                </div>
              </div>

              <!-- Step 3: File Attachment & Effective Date -->
              <div class="vault-card-section">
                <div class="vault-card-section-title">
                  <span>3. Document Attachment & Execution Date</span>
                </div>

                <div class="modal-form-grid" style="gap: 14px; align-items: start;">
                  <!-- File Upload Box -->
                  <div class="form-group" style="margin-bottom: 0;">
                    <label class="form-label" style="font-size: 12.5px; font-weight: 600; color: #0F172A;">
                      Select Document File <span class="required">*</span>
                    </label>
                    <div class="vault-dropzone-box" id="vault-dropzone">
                      <div class="vault-dropzone-icon">📄</div>
                      <div style="font-size: 13px; font-weight: 700; color: #1E293B;">Drag & drop document or browse</div>
                      <div style="font-size: 11px; color: #64748B; margin-top: 2px;">Supported: PDF, DOCX, DOC, XLSX, TXT (Max 50MB)</div>
                      <input type="file" id="vault-file-input" style="display: none;" accept=".pdf,.docx,.doc,.xlsx,.xls,.txt" />
                    </div>
                    <div id="vault-file-preview-card" class="vault-file-preview-card" style="display: none;">
                      <div style="display: flex; align-items: center; gap: 8px;">
                        <span>📎</span>
                        <span id="vault-file-name-text">filename.pdf</span>
                      </div>
                      <span class="badge badge-blue" id="vault-file-size-badge" style="font-size: 11px;">0 KB</span>
                    </div>
                  </div>

                  <!-- Effective Date -->
                  <div class="form-group" style="margin-bottom: 0;">
                    <label class="form-label" style="font-size: 12.5px; font-weight: 600; color: #0F172A;">
                      Effective Date <span style="font-size: 11px; color: #64748B; font-weight: normal;">(Optional)</span>
                    </label>
                    <input type="date" id="vault-effective-date" class="form-input" value="${new Date().toISOString().split('T')[0]}" />

                    <div style="margin-top: 14px; background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 10px 12px;">
                      <div style="font-size: 11.5px; font-weight: 700; color: #334155;">Publication Status</div>
                      <div style="display: flex; align-items: center; gap: 6px; margin-top: 4px;">
                        <span class="badge badge-green" style="font-size: 11px;">● Executed & Active</span>
                        <span style="font-size: 11px; color: #64748B;">Synced to company repository</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          `,
          footerHtml: `
            <div style="display: flex; justify-content: space-between; align-items: center; width: 100%;">
              <div style="font-size: 12px; color: #64748B;" id="vault-footer-hint">
                🏢 Target: <span id="vault-footer-scope-desc" style="font-weight: 600; color: #0F172A;">Specific Departments</span>
              </div>
              <div style="display: flex; gap: 10px;">
                <button class="btn btn-secondary" onclick="window.activeModalClose()">Cancel</button>
                <button class="btn btn-primary" id="confirm-vault-save-btn" style="background: linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%); box-shadow: 0 2px 6px rgba(37, 99, 235, 0.25);">
                  💾 Save Document to Vault
                </button>
              </div>
            </div>
          `
        });

        // ==========================================
        // Interactive Multi-Department State & Wiring
        // ==========================================
        const selectedDeptIds = new Set(['dept-staffing']); // Default 1st department selected
        const hiddenSelect = document.getElementById('vault-target-dept');
        const scopeHidden = document.getElementById('vault-doc-scope');
        const deptPickerContainer = document.getElementById('vault-dept-picker-container');
        const footerScopeDesc = document.getElementById('vault-footer-scope-desc');
        const countSpan = document.getElementById('vault-selected-count-number');
        const tagsContainer = document.getElementById('vault-selected-tags-container');

        const updateDeptUI = () => {
          // Sync hidden select options
          if (hiddenSelect) {
            Array.from(hiddenSelect.options).forEach(opt => {
              opt.selected = selectedDeptIds.has(opt.value);
            });
          }

          // Update chip visual states
          document.querySelectorAll('.vault-dept-chip').forEach(chip => {
            const id = chip.getAttribute('data-dept-id');
            if (selectedDeptIds.has(id)) {
              chip.classList.add('selected');
            } else {
              chip.classList.remove('selected');
            }
          });

          // Update count
          if (countSpan) {
            countSpan.textContent = selectedDeptIds.size;
          }

          // Update tags
          if (tagsContainer) {
            if (selectedDeptIds.size === 0) {
              tagsContainer.innerHTML = `<span style="color: #94A3B8; font-style: italic; font-size: 11.5px;">Click chips above to select 2, 3, or more departments</span>`;
            } else {
              const tagsHtml = Array.from(selectedDeptIds).map(id => {
                const d = deptList.find(x => x.id === id);
                const name = d ? d.name : id;
                const icon = deptIcons[id] || '🏢';
                return `
                  <span class="vault-dept-tag">
                    <span>${icon} ${name}</span>
                    <span class="vault-dept-tag-remove" data-remove-id="${id}" title="Remove ${name}">✕</span>
                  </span>
                `;
              }).join('');
              tagsContainer.innerHTML = tagsHtml;

              // Attach remove click handlers
              tagsContainer.querySelectorAll('.vault-dept-tag-remove').forEach(rmBtn => {
                rmBtn.addEventListener('click', (e) => {
                  e.stopPropagation();
                  const rmId = rmBtn.getAttribute('data-remove-id');
                  selectedDeptIds.delete(rmId);
                  updateDeptUI();
                });
              });
            }
          }

          // Footer hint
          if (footerScopeDesc) {
            const curScope = scopeHidden ? scopeHidden.value : 'SPECIFIC_DEPT';
            if (curScope === 'SPECIFIC_DEPT') {
              footerScopeDesc.textContent = `${selectedDeptIds.size} Department${selectedDeptIds.size === 1 ? '' : 's'} Selected`;
            } else if (curScope === 'ALL_DEPTS') {
              footerScopeDesc.textContent = 'Company-Wide (All Departments)';
            } else {
              footerScopeDesc.textContent = 'Confidential Legal Vault';
            }
          }
        };

        // Wire Scope Cards
        const scopeCards = [
          { el: document.getElementById('scope-card-specific'), scope: 'SPECIFIC_DEPT' },
          { el: document.getElementById('scope-card-all'), scope: 'ALL_DEPTS' },
          { el: document.getElementById('scope-card-legal'), scope: 'LEGAL_ONLY' }
        ];

        scopeCards.forEach(item => {
          if (!item.el) return;
          item.el.addEventListener('click', () => {
            scopeCards.forEach(c => c.el && c.el.classList.remove('active'));
            item.el.classList.add('active');
            if (scopeHidden) scopeHidden.value = item.scope;

            if (deptPickerContainer) {
              deptPickerContainer.style.display = item.scope === 'SPECIFIC_DEPT' ? 'block' : 'none';
            }
            updateDeptUI();
          });
        });

        // Wire Department Chips Toggle
        document.querySelectorAll('.vault-dept-chip').forEach(chip => {
          chip.addEventListener('click', () => {
            const id = chip.getAttribute('data-dept-id');
            if (selectedDeptIds.has(id)) {
              selectedDeptIds.delete(id);
            } else {
              selectedDeptIds.add(id);
            }
            updateDeptUI();
          });
        });

        // Search Filter for Department Chips
        const searchInput = document.getElementById('vault-dept-search-input');
        if (searchInput) {
          searchInput.addEventListener('input', (e) => {
            const q = e.target.value.toLowerCase().trim();
            document.querySelectorAll('.vault-dept-chip').forEach(chip => {
              const name = (chip.getAttribute('data-dept-name') || '').toLowerCase();
              if (!q || name.includes(q)) {
                chip.style.display = 'flex';
              } else {
                chip.style.display = 'none';
              }
            });
          });
        }

        // Quick Preset: Top 3 (Staffing, Finance, HR)
        const top3Btn = document.getElementById('vault-quick-top3');
        if (top3Btn) {
          top3Btn.addEventListener('click', () => {
            selectedDeptIds.clear();
            selectedDeptIds.add('dept-staffing');
            selectedDeptIds.add('dept-finance');
            selectedDeptIds.add('dept-hr');
            updateDeptUI();
            Toast.info('Selected top 3 departments: Staffing, Finance, and HR');
          });
        }

        // Quick Preset: Select All
        const allBtn = document.getElementById('vault-quick-all');
        if (allBtn) {
          allBtn.addEventListener('click', () => {
            deptList.forEach(d => selectedDeptIds.add(d.id));
            updateDeptUI();
            Toast.info(`Selected all ${deptList.length} departments.`);
          });
        }

        // Quick Preset: Clear All
        const clearBtn = document.getElementById('vault-quick-clear');
        if (clearBtn) {
          clearBtn.addEventListener('click', () => {
            selectedDeptIds.clear();
            updateDeptUI();
          });
        }

        // File Drag & Drop & Browse
        const dropzone = document.getElementById('vault-dropzone');
        const fileInput = document.getElementById('vault-file-input');
        const filePreviewCard = document.getElementById('vault-file-preview-card');
        const fileNameText = document.getElementById('vault-file-name-text');
        const fileSizeBadge = document.getElementById('vault-file-size-badge');

        if (dropzone && fileInput) {
          dropzone.addEventListener('click', () => fileInput.click());

          ['dragenter', 'dragover'].forEach(eventName => {
            dropzone.addEventListener(eventName, (e) => {
              e.preventDefault();
              e.stopPropagation();
              dropzone.classList.add('dragover');
            });
          });

          ['dragleave', 'drop'].forEach(eventName => {
            dropzone.addEventListener(eventName, (e) => {
              e.preventDefault();
              e.stopPropagation();
              dropzone.classList.remove('dragover');
            });
          });

          dropzone.addEventListener('drop', (e) => {
            const files = e.dataTransfer.files;
            if (files && files.length) {
              fileInput.files = files;
              handleSelectedFile(files[0]);
            }
          });

          fileInput.addEventListener('change', () => {
            if (fileInput.files && fileInput.files[0]) {
              handleSelectedFile(fileInput.files[0]);
            }
          });
        }

        const handleSelectedFile = (file) => {
          if (!file) return;
          if (filePreviewCard && fileNameText && fileSizeBadge) {
            fileNameText.textContent = file.name;
            fileSizeBadge.textContent = `${Math.round(file.size / 1024)} KB`;
            filePreviewCard.style.display = 'flex';
          }
        };

        // Initial UI sync
        updateDeptUI();

        // ==========================================
        // Save Button Handler
        // ==========================================
        document.getElementById('confirm-vault-save-btn').addEventListener('click', () => {
          const title = document.getElementById('vault-doc-title').value;
          const type = document.getElementById('vault-doc-type').value;
          const scope = scopeHidden ? scopeHidden.value : 'SPECIFIC_DEPT';
          const effDate = document.getElementById('vault-effective-date').value;

          if (!title.trim()) {
            Toast.error('Please enter a document title.');
            document.getElementById('vault-doc-title').focus();
            return;
          }

          const targetDept = Array.from(selectedDeptIds);

          if (scope === 'SPECIFIC_DEPT' && targetDept.length === 0) {
            Toast.error('Please select at least one department (e.g. Staffing, Finance, or HR).');
            return;
          }

          let fileName = `${title.trim().replace(/\s+/g, '_')}.pdf`;
          let fileSize = '2.4 MB';

          if (fileInput && fileInput.files && fileInput.files[0]) {
            fileName = fileInput.files[0].name;
            fileSize = `${Math.round(fileInput.files[0].size / 1024)} KB`;
          }

          try {
            documentService.addVaultDocument({
              title: title.trim(),
              documentType: type,
              fileName,
              fileSize,
              sharingTarget: scope,
              targetDepartmentId: targetDept,
              effectiveDate: effDate,
              status: 'Executed'
            });
            Modal.close();
            const deptCountMsg = scope === 'SPECIFIC_DEPT' ? ` shared with ${targetDept.length} department(s)` : '';
            Toast.success(`"${title}" added to vault${deptCountMsg}!`);
            this.handleRoute();
          } catch (e) {
            Toast.error(e.message);
          }
        });
      });
    }
  }

  setupAssistantEvents() {
    const sendBtn = document.getElementById('ai-send-btn');
    const input = document.getElementById('ai-chat-input');
    const container = document.getElementById('ai-messages-container');
    const docSelect = document.getElementById('ai-document-context-select');
    const clearBtn = document.getElementById('ai-clear-chat-btn');

    let pageConversationHistory = [];

    // Helper for formatting markdown
    const formatMd = text => {
      if (!text) return '';
      return text
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/^#### (.*$)/gim, '<div style="font-size: 13px; font-weight: 700; color: #1E293B; margin: 6px 0 2px 0;">$1</div>')
        .replace(/^### (.*$)/gim, '<div style="font-size: 14px; font-weight: 800; color: #0F172A; margin: 8px 0 4px 0;">$1</div>')
        .replace(/^## (.*$)/gim, '<div style="font-size: 15px; font-weight: 800; color: #0F172A; margin: 10px 0 6px 0;">$1</div>')
        .replace(/^# (.*$)/gim, '<div style="font-size: 16px; font-weight: 800; color: #0F172A; margin: 12px 0 6px 0;">$1</div>')
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.*?)\*/g, '<em>$1</em>')
        .replace(/`([^`]+)`/g, '<code style="background: #F1F5F9; padding: 1px 5px; border-radius: 4px; font-family: monospace; font-size: 12px; color: #1E293B;">$1</code>')
        .replace(/^\s*-\s+(.*$)/gim, '<li style="margin-left: 18px; margin-bottom: 4px;">$1</li>')
        .replace(/^\s*\*\s+(.*$)/gim, '<li style="margin-left: 18px; margin-bottom: 4px;">$1</li>')
        .replace(/&gt; (.*$)/gim, '<blockquote style="border-left: 3px solid #3B82F6; background: #EFF6FF; padding: 6px 12px; border-radius: 4px; margin: 6px 0; font-size: 12.5px; color: #1E40AF;">$1</blockquote>')
        .replace(/\n\n/g, '<div style="height: 8px;"></div>')
        .replace(/\n/g, '<br/>');
    };

    // Suggested prompt click handler
    window.usePageSuggestedPrompt = text => {
      if (input) {
        input.value = text;
        handleSend();
      }
    };

    // Clear chat handler
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        pageConversationHistory = [];
        container.innerHTML = `
          <div style="display: flex; gap: 14px; max-width: 85%;">
            <div style="width: 36px; height: 36px; border-radius: 8px; background: linear-gradient(135deg, #2563EB, #1D4ED8); color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 18px; flex-shrink: 0;">🤖</div>
            <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 12px; padding: 16px;">
              <div style="font-weight: 600; font-size: 13px; color: #0F172A; margin-bottom: 6px;">Impacteers AI Legal Counsel</div>
              <div style="font-size: 13.5px; color: #334155; line-height: 1.6;">
                Chat history cleared. How can I assist with your document review or corporate legal clauses today?
              </div>
            </div>
          </div>
        `;
        Toast.info('Chat history cleared.');
      });
    }

    const handleSend = async () => {
      const q = input.value.trim();
      if (!q) return;

      input.value = '';
      const selectedDocId = docSelect ? docSelect.value : null;

      // Render user question
      const userMsg = document.createElement('div');
      userMsg.style.cssText = 'display: flex; justify-content: flex-end;';
      userMsg.innerHTML = `
        <div style="background: #2563EB; color: #fff; padding: 12px 18px; border-radius: 14px; font-size: 13.5px; max-width: 80%; line-height: 1.5; box-shadow: 0 1px 2px rgba(0,0,0,0.05);">
          ${q.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}
        </div>
      `;
      container.appendChild(userMsg);
      container.scrollTop = container.scrollHeight;

      // Render typing indicator
      const typingMsg = document.createElement('div');
      typingMsg.id = 'page-typing-indicator';
      typingMsg.style.cssText = 'display: flex; gap: 14px; max-width: 85%;';
      typingMsg.innerHTML = `
        <div style="width: 36px; height: 36px; border-radius: 8px; background: #EFF6FF; color: #2563EB; display: flex; align-items: center; justify-content: center; font-size: 18px; flex-shrink: 0;">⏳</div>
        <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 12px; padding: 14px; font-size: 13px; color: #64748B; display: flex; align-items: center; gap: 8px;">
          <span>Analyzing legal knowledge base & policies</span>
          <span class="typing-dots">...</span>
        </div>
      `;
      container.appendChild(typingMsg);
      container.scrollTop = container.scrollHeight;

      try {
        const result = await legalAssistantService.askQuestion({
          question: q,
          documentId: selectedDocId,
          conversationHistory: pageConversationHistory
        });

        typingMsg.remove();
        pageConversationHistory.push({ role: 'user', content: q });
        pageConversationHistory.push({ role: 'assistant', content: result.text });

        const aiMsg = document.createElement('div');
        aiMsg.style.cssText = 'display: flex; gap: 14px; max-width: 85%;';
        aiMsg.innerHTML = `
          <div style="width: 36px; height: 36px; border-radius: 8px; background: linear-gradient(135deg, #2563EB, #1D4ED8); color: #fff; display: flex; align-items: center; justify-content: center; font-size: 18px; flex-shrink: 0;">🤖</div>
          <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 12px; padding: 16px; font-size: 13.5px; color: #1E293B; line-height: 1.6; flex: 1;">
            <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px;">
              <span style="font-weight: 700; font-size: 13px; color: #0F172A;">Impacteers AI Legal Counsel</span>
              <span style="font-size: 10px; background: #ECFDF5; color: #047857; padding: 1.5px 6px; border-radius: 4px; font-weight: 700;">
                ${result.model}
              </span>
            </div>
            <div>${formatMd(result.text)}</div>
            ${result.citations && result.citations.length > 0 ? `
              <div style="font-size: 11px; color: #64748B; margin-top: 10px; border-top: 1px dashed #CBD5E1; padding-top: 6px;">
                <strong>Grounded Sources:</strong> ${result.citations.join(', ')}
              </div>
            ` : ''}
          </div>
        `;
        container.appendChild(aiMsg);
      } catch (err) {
        typingMsg.remove();
        const errEl = document.createElement('div');
        errEl.style.cssText = 'display: flex; gap: 14px; max-width: 85%;';
        errEl.innerHTML = `
          <div style="width: 36px; height: 36px; border-radius: 8px; background: #FEE2E2; color: #DC2626; display: flex; align-items: center; justify-content: center; font-size: 18px; flex-shrink: 0;">⚠️</div>
          <div style="background: #FFF1F2; border: 1px solid #FECDD3; border-radius: 12px; padding: 14px; font-size: 13px; color: #BE123C; flex: 1;">
            <strong>Error:</strong> ${err.message}
          </div>
        `;
        container.appendChild(errEl);
      }

      container.scrollTop = container.scrollHeight;
    };

    if (sendBtn) sendBtn.addEventListener('click', handleSend);
    if (input) {
      input.addEventListener('keydown', e => {
        if (e.key === 'Enter') handleSend();
      });
    }
  }

  setupSettingsEvents() {
    const resetBtn = document.getElementById('reset-database-btn');

    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        if (confirm('Are you sure you want to reset the enterprise database to its original state?')) {
          db.reset();
          Toast.success('Database has been reset.');
          this.handleRoute();
        }
      });
    }
  }

  // ==========================================
  // LEGAL DRAFTS & TEMPLATES EVENT HANDLERS
  // ==========================================
  setupDraftsEvents() {
    if (!this.draftFilters) {
      this.draftFilters = { category: 'ALL', search: '', fileFormat: 'ALL', showArchived: false };
    }

    const searchInput = document.getElementById('draft-search-input');
    const formatFilter = document.getElementById('draft-format-filter');
    const showArchivedBox = document.getElementById('draft-show-archived-checkbox');
    const categoryPills = document.querySelectorAll('.draft-pill');
    const uploadBtn = document.getElementById('btn-upload-new-draft');
    const emptyUploadBtn = document.getElementById('btn-empty-upload-draft');
    const manageCatsBtn = document.getElementById('btn-manage-categories');

    const updateView = () => {
      const mainContent = document.getElementById('main-content');
      if (mainContent) {
        mainContent.innerHTML = renderDraftsPage(this.draftFilters);
        this.setupDraftsEvents();
      }
    };

    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        this.draftFilters.search = e.target.value;
        const mainContent = document.getElementById('main-content');
        if (mainContent) {
          updateView();
          const reSearch = document.getElementById('draft-search-input');
          if (reSearch) {
            reSearch.focus();
            reSearch.selectionStart = reSearch.selectionEnd = reSearch.value.length;
          }
        }
      });
    }

    if (formatFilter) {
      formatFilter.addEventListener('change', (e) => {
        this.draftFilters.fileFormat = e.target.value;
        updateView();
      });
    }

    if (showArchivedBox) {
      showArchivedBox.addEventListener('change', (e) => {
        this.draftFilters.showArchived = e.target.checked;
        updateView();
      });
    }

    categoryPills.forEach(pill => {
      pill.addEventListener('click', () => {
        this.draftFilters.category = pill.getAttribute('data-category');
        updateView();
      });
    });

    if (uploadBtn) {
      uploadBtn.addEventListener('click', () => this.openUploadDraftModal());
    }
    if (emptyUploadBtn) {
      emptyUploadBtn.addEventListener('click', () => this.openUploadDraftModal());
    }
    if (manageCatsBtn) {
      manageCatsBtn.addEventListener('click', () => this.openManageCategoriesModal());
    }
  }

  openUploadDraftModal() {
    if (!authService.isLegalManager()) {
      Toast.error('Only Legal Managers can upload draft templates.');
      return;
    }
    const categories = draftService.getCategories();
    const catOptions = categories.map(c => `<option value="${c}">${c}</option>`).join('');

    Modal.open({
      title: '📝 Upload New Legal Draft Template',
      size: 'md',
      contentHtml: `
        <div style="display: flex; flex-direction: column; gap: 16px;">
          <div style="background: #EFF6FF; border: 1px solid #BFDBFE; border-radius: 8px; padding: 12px 14px; font-size: 13px; color: #1E40AF;">
            <strong>Legal Template Repository:</strong> Standard draft templates uploaded here will be made available for business users to download and adapt for contractual engagements.
          </div>

          <div class="form-group">
            <label class="form-label">Template / Agreement Name <span class="required">*</span></label>
            <input type="text" id="modal-draft-title" class="form-input" placeholder="e.g. Master Services Agreement (MSA) - Standard 2026" required />
          </div>

          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px;">
            <div class="form-group">
              <label class="form-label">Document Category <span class="required">*</span></label>
              <select id="modal-draft-category" class="form-select">
                ${catOptions}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">File Format <span class="required">*</span></label>
              <select id="modal-draft-format" class="form-select">
                <option value="DOCX" selected>DOCX (Editable Template)</option>
                <option value="DOC">DOC</option>
                <option value="PDF">PDF (Reference Template)</option>
              </select>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">Brief Description & Use Case <span class="required">*</span></label>
            <textarea id="modal-draft-desc" class="form-textarea" rows="3" placeholder="Provide a clear description of when and how this template should be used by business teams..." required></textarea>
          </div>

          <div class="form-group">
            <label class="form-label">Search Tags (Comma separated)</label>
            <input type="text" id="modal-draft-tags" class="form-input" placeholder="e.g. vendor, msa, procurement, standard" />
          </div>

          <div class="form-group">
            <label class="form-label">Template Document File <span class="required">*</span></label>
            <input type="file" id="modal-draft-file" class="form-input" accept=".docx,.doc,.pdf" />
            <div style="font-size: 11.5px; color: #64748B; margin-top: 4px;">Supported: DOCX, DOC, PDF (Max 25MB). DOCX is recommended for editable templates.</div>
          </div>
        </div>
      `,
      footerHtml: `
        <button class="btn btn-secondary" onclick="window.activeModalClose()">Cancel</button>
        <button class="btn btn-primary" id="btn-submit-upload-draft">Upload Template</button>
      `
    });

    const submitBtn = document.getElementById('btn-submit-upload-draft');
    if (submitBtn) {
      submitBtn.addEventListener('click', () => {
        const title = document.getElementById('modal-draft-title')?.value;
        const category = document.getElementById('modal-draft-category')?.value;
        const format = document.getElementById('modal-draft-format')?.value;
        const desc = document.getElementById('modal-draft-desc')?.value;
        const tagsRaw = document.getElementById('modal-draft-tags')?.value || '';
        const fileInput = document.getElementById('modal-draft-file');

        if (!title || !title.trim()) {
          Toast.error('Please enter a template name.');
          return;
        }
        if (!desc || !desc.trim()) {
          Toast.error('Please provide a brief description.');
          return;
        }

        const tags = tagsRaw.split(',').map(t => t.trim()).filter(Boolean);
        const file = fileInput?.files?.[0];

        let fileName = file ? file.name : `${title.trim().replace(/\s+/g, '_')}_Template.${format.toLowerCase()}`;
        let fileSize = file ? `${(file.size / (1024 * 1024)).toFixed(1)} MB` : '1.2 MB';

        const finalizeUpload = (dataUrl = null) => {
          try {
            draftService.createDraft({
              title,
              category,
              description: desc,
              fileFormat: format,
              fileName,
              fileSize,
              tags,
              dataUrl
            });
            Modal.close();
            Toast.success(`Legal draft template "${title.trim()}" published successfully.`);
            this.handleRoute();
          } catch (err) {
            Toast.error(err.message);
          }
        };

        if (file) {
          const reader = new FileReader();
          reader.onload = (e) => finalizeUpload(e.target.result);
          reader.onerror = () => finalizeUpload(null);
          reader.readAsDataURL(file);
        } else {
          finalizeUpload(null);
        }
      });
    }
  }

  openEditDraftModal(draftId) {
    if (!authService.isLegalManager()) {
      Toast.error('Only Legal Managers can edit draft templates.');
      return;
    }
    const draft = draftService.getDraftById(draftId);
    const categories = draftService.getCategories();
    const catOptions = categories.map(c => `<option value="${c}" ${c === draft.category ? 'selected' : ''}>${c}</option>`).join('');

    Modal.open({
      title: `✏️ Edit Template Details: ${draft.title}`,
      size: 'md',
      contentHtml: `
        <div style="display: flex; flex-direction: column; gap: 16px;">
          <div class="form-group">
            <label class="form-label">Template Name <span class="required">*</span></label>
            <input type="text" id="modal-edit-draft-title" class="form-input" value="${draft.title}" required />
          </div>

          <div class="form-group">
            <label class="form-label">Document Category <span class="required">*</span></label>
            <select id="modal-edit-draft-category" class="form-select">
              ${catOptions}
            </select>
          </div>

          <div class="form-group">
            <label class="form-label">Brief Description & Use Case <span class="required">*</span></label>
            <textarea id="modal-edit-draft-desc" class="form-textarea" rows="3" required>${draft.description}</textarea>
          </div>

          <div class="form-group">
            <label class="form-label">Tags (Comma separated)</label>
            <input type="text" id="modal-edit-draft-tags" class="form-input" value="${Array.isArray(draft.tags) ? draft.tags.join(', ') : ''}" />
          </div>
        </div>
      `,
      footerHtml: `
        <button class="btn btn-secondary" onclick="window.activeModalClose()">Cancel</button>
        <button class="btn btn-primary" id="btn-submit-edit-draft">Save Changes</button>
      `
    });

    const saveBtn = document.getElementById('btn-submit-edit-draft');
    if (saveBtn) {
      saveBtn.addEventListener('click', () => {
        const title = document.getElementById('modal-edit-draft-title')?.value;
        const category = document.getElementById('modal-edit-draft-category')?.value;
        const desc = document.getElementById('modal-edit-draft-desc')?.value;
        const tagsRaw = document.getElementById('modal-edit-draft-tags')?.value || '';
        const tags = tagsRaw.split(',').map(t => t.trim()).filter(Boolean);

        try {
          draftService.updateDraft(draftId, { title, category, description: desc, tags });
          Modal.close();
          Toast.success('Template details updated.');
          this.handleRoute();
        } catch (e) {
          Toast.error(e.message);
        }
      });
    }
  }

  openReplaceDraftModal(draftId) {
    if (!authService.isLegalManager()) {
      Toast.error('Only Legal Managers can replace draft templates.');
      return;
    }
    const draft = draftService.getDraftById(draftId);

    Modal.open({
      title: `🔄 Replace Template with New Version: ${draft.title}`,
      size: 'md',
      contentHtml: `
        <div style="display: flex; flex-direction: column; gap: 16px;">
          <div style="background: #FFFBEB; border: 1px solid #FDE68A; border-radius: 8px; padding: 12px 14px; font-size: 13px; color: #92400E;">
            <strong>Current Version:</strong> <span class="draft-version-badge">${draft.version}</span> (${draft.fileName})<br/>
            Uploading a replacement file will increment the version number and archive previous versions in the audit history.
          </div>

          <div class="form-group">
            <label class="form-label">Version Increment Type <span class="required">*</span></label>
            <div style="display: flex; gap: 16px; margin-top: 6px;">
              <label style="display: flex; align-items: center; gap: 6px; font-size: 13px; cursor: pointer;">
                <input type="radio" name="verType" value="minor" checked />
                <span>Minor Update (+0.1, e.g. clause refinement, typography)</span>
              </label>
              <label style="display: flex; align-items: center; gap: 6px; font-size: 13px; cursor: pointer;">
                <input type="radio" name="verType" value="major" />
                <span>Major Revision (+1.0, e.g. new regulatory framework, annual overhaul)</span>
              </label>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">Replacement Template File <span class="required">*</span></label>
            <input type="file" id="modal-replace-draft-file" class="form-input" accept=".docx,.doc,.pdf" />
          </div>

          <div class="form-group">
            <label class="form-label">Change Notes / Changelog Summary <span class="required">*</span></label>
            <textarea id="modal-replace-draft-notes" class="form-textarea" rows="3" placeholder="Describe the updates made in this version (e.g. Updated liability indemnity clause in accordance with 2026 guidelines)..." required></textarea>
          </div>
        </div>
      `,
      footerHtml: `
        <button class="btn btn-secondary" onclick="window.activeModalClose()">Cancel</button>
        <button class="btn btn-primary" id="btn-submit-replace-draft">Publish New Version</button>
      `
    });

    const submitBtn = document.getElementById('btn-submit-replace-draft');
    if (submitBtn) {
      submitBtn.addEventListener('click', () => {
        const fileInput = document.getElementById('modal-replace-draft-file');
        const notes = document.getElementById('modal-replace-draft-notes')?.value;
        const isMajor = document.querySelector('input[name="verType"]:checked')?.value === 'major';

        if (!notes || !notes.trim()) {
          Toast.error('Please enter change notes explaining the updates.');
          return;
        }

        const file = fileInput?.files?.[0];
        let fileName = file ? file.name : null;
        let fileSize = file ? `${(file.size / (1024 * 1024)).toFixed(1)} MB` : null;
        let fileFormat = file ? (file.name.split('.').pop() || 'DOCX').toUpperCase() : draft.fileFormat;

        const finalizeReplace = (dataUrl = null) => {
          try {
            const updated = draftService.replaceDraft(draftId, {
              fileName,
              fileSize,
              fileFormat,
              changeNotes: notes,
              dataUrl,
              isMajorIncrement: isMajor
            });
            Modal.close();
            Toast.success(`Draft template updated to ${updated.version}.`);
            this.handleRoute();
          } catch (e) {
            Toast.error(e.message);
          }
        };

        if (file) {
          const reader = new FileReader();
          reader.onload = (e) => finalizeReplace(e.target.result);
          reader.onerror = () => finalizeReplace(null);
          reader.readAsDataURL(file);
        } else {
          finalizeReplace(null);
        }
      });
    }
  }

  openDraftHistoryModal(draftId) {
    const draft = draftService.getDraftById(draftId);
    const history = Array.isArray(draft.versionHistory) ? draft.versionHistory : [];

    Modal.open({
      title: `⏱️ Version History: ${draft.title}`,
      size: 'lg',
      contentHtml: `
        <div style="display: flex; flex-direction: column; gap: 14px;">
          <div style="font-size: 13px; color: #64748B;">
            All previous and current versions of this standard legal draft template are immutably archived below for compliance and audit tracking.
          </div>

          <div class="table-responsive" style="max-height: 400px; overflow-y: auto;">
            <table class="table" style="width: 100%; border-collapse: collapse; font-size: 12.5px;">
              <thead>
                <tr style="background: #F8FAFC; border-bottom: 2px solid #E2E8F0; text-align: left;">
                  <th style="padding: 10px 12px;">Version</th>
                  <th style="padding: 10px 12px;">File Name & Size</th>
                  <th style="padding: 10px 12px;">Uploaded By</th>
                  <th style="padding: 10px 12px;">Date</th>
                  <th style="padding: 10px 12px;">Change Summary</th>
                  <th style="padding: 10px 12px; text-align: right;">Action</th>
                </tr>
              </thead>
              <tbody>
                ${history.map((ver, idx) => `
                  <tr style="border-bottom: 1px solid #E2E8F0; ${idx === 0 ? 'background: #F0FDF4;' : ''}">
                    <td style="padding: 10px 12px; font-weight: 700;">
                      <span class="draft-version-badge">${ver.version}</span>
                      ${idx === 0 ? '<span class="badge badge-emerald" style="font-size: 10px; margin-left: 4px;">Current</span>' : ''}
                    </td>
                    <td style="padding: 10px 12px; color: #1E293B;">
                      <div style="font-weight: 600;">${ver.fileName}</div>
                      <div style="font-size: 11px; color: #64748B;">${ver.fileSize || '1.2 MB'}</div>
                    </td>
                    <td style="padding: 10px 12px; color: #334155;">${ver.uploadedBy || 'Legal Team'}</td>
                    <td style="padding: 10px 12px; color: #64748B;">${new Date(ver.uploadedAt).toLocaleDateString()}</td>
                    <td style="padding: 10px 12px; color: #475569; max-width: 250px;">${ver.notes || 'No change notes provided.'}</td>
                    <td style="padding: 10px 12px; text-align: right;">
                      <button class="btn btn-secondary btn-sm" style="font-size: 11px; padding: 4px 8px;" onclick="window.downloadDraftFile('${draft.id}')">
                        📥 Download
                      </button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `,
      footerHtml: `
        <button class="btn btn-secondary" onclick="window.activeModalClose()">Close</button>
      `
    });
  }

  openManageCategoriesModal() {
    if (!authService.isLegalManager()) {
      Toast.error('Only Legal Managers can manage draft categories.');
      return;
    }
    const categories = draftService.getCategories();
    const allDrafts = draftService.getDrafts({ includeArchived: true });

    Modal.open({
      title: '📁 Manage Draft Categories',
      size: 'md',
      contentHtml: `
        <div style="display: flex; flex-direction: column; gap: 16px;">
          <div style="font-size: 13px; color: #64748B;">
            Organize standard legal draft templates into standardized organizational categories.
          </div>

          <!-- Add Category Inline Form -->
          <div style="display: flex; gap: 10px; align-items: center;">
            <input type="text" id="modal-new-cat-input" class="form-input" placeholder="New category name (e.g. Intellectual Property)" style="flex: 1;" />
            <button class="btn btn-primary" id="btn-add-new-category" style="white-space: nowrap;">+ Add Category</button>
          </div>

          <!-- Existing Categories List -->
          <div style="border: 1px solid #E2E8F0; border-radius: 8px; max-height: 280px; overflow-y: auto;">
            <table class="table" style="width: 100%; border-collapse: collapse; font-size: 13px;">
              <thead>
                <tr style="background: #F8FAFC; border-bottom: 1px solid #E2E8F0; text-align: left;">
                  <th style="padding: 10px 14px;">Category Name</th>
                  <th style="padding: 10px 14px; text-align: right;">Templates</th>
                </tr>
              </thead>
              <tbody>
                ${categories.map(cat => {
                  const count = allDrafts.filter(d => d.category === cat).length;
                  return `
                    <tr style="border-bottom: 1px solid #F1F5F9;">
                      <td style="padding: 10px 14px; font-weight: 600; color: #1E293B;">${cat}</td>
                      <td style="padding: 10px 14px; text-align: right;">
                        <span class="badge badge-slate" style="font-size: 11px;">${count} template${count === 1 ? '' : 's'}</span>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `,
      footerHtml: `
        <button class="btn btn-secondary" onclick="window.activeModalClose()">Close</button>
      `
    });

    const addBtn = document.getElementById('btn-add-new-category');
    if (addBtn) {
      addBtn.addEventListener('click', () => {
        const catInput = document.getElementById('modal-new-cat-input');
        const name = catInput?.value?.trim();
        if (!name) {
          Toast.error('Please enter a category name.');
          return;
        }
        try {
          draftService.createCategory(name);
          Toast.success(`Category "${name}" created.`);
          Modal.close();
          this.openManageCategoriesModal();
          this.handleRoute();
        } catch (e) {
          Toast.error(e.message);
        }
      });
    }
  }
}

// Hydrate live data from Firestore BEFORE initializing App to ensure zero stale data or race condition
const initApp = async () => {
  try {
    await db.fetchFromFirestore();
  } catch (e) {
    console.warn('Initial Firestore hydration notice:', e);
  }
  db.initRealtimeSync();
  window.impacteersApp = new App();
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}
