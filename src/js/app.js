/**
 * Impacteers Legal docs
 * Main Application Orchestrator & Role-Based Router
 */

import { db } from './db.js';
import { authService } from './services/authService.js';
import { requestService } from './services/requestService.js';
import { documentService } from './services/documentService.js';
import { contractService } from './services/contractService.js';
import { notificationService } from './services/notificationService.js';

import { renderSidebar } from './components/Sidebar.js';
import { renderTopbar } from './components/Topbar.js';
import { renderLoginPage } from './components/LoginPage.js';
import { Modal } from './components/Modal.js';
import { Toast } from './components/Toast.js';

import { renderBusinessDashboardPage } from './pages/BusinessDashboardPage.js';
import { renderLegalDashboardPage } from './pages/LegalDashboardPage.js';
import { renderChairmanDashboardPage } from './pages/ChairmanDashboardPage.js';
import { renderCreateRequestPage } from './pages/CreateRequestPage.js';
import { renderDepartmentDocumentsPage, renderDepartmentDocRows } from './pages/DepartmentDocumentsPage.js';
import { renderLegalRequestsPage } from './pages/LegalRequestsPage.js';
import { renderRequestDetailPage } from './pages/RequestDetailPage.js';
import { renderDocumentsPage, renderVaultDocRows } from './pages/DocumentsPage.js';
import { renderDepartmentsPage, renderDatabaseDocRows } from './pages/DepartmentsPage.js';
import { renderCalendarPage } from './pages/CalendarPage.js';
import { renderLegalAssistantPage } from './pages/LegalAssistantPage.js';
import { renderNotificationsPage } from './pages/NotificationsPage.js';
import { renderAuditLogsPage } from './pages/AuditLogsPage.js';
import { renderAdminSettingsPage } from './pages/AdminSettingsPage.js';
import { renderAboutPage } from './pages/AboutPage.js';
import { renderFloatingLegalAssistant, mountFloatingLegalAssistant } from './components/FloatingLegalAssistant.js';
import { mountLegalChats, getRequestDraft, clearRequestDraft, resetLegalChat } from './components/LegalChat.js';
import { legalAssistantService } from './services/legalAssistantService.js';
import { storeDmsFile, getDmsFile, saveDmsFile } from './services/dmsFileService.js';
import { renderLegalAdminPage, renderUserFormModal } from './pages/LegalAdminPage.js';
import { renderAccessManagementPage, renderRequestLoginAccessModalHtml, renderRequestDbAccessModalHtml, renderRequestDocDownloadModalHtml, renderDenialModalHtml } from './pages/AccessManagementPage.js';
import { accessRequestService } from './services/accessRequestService.js';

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

    window.addEventListener('dms:save-error', event => {
      const message = document.createElement('span');
      message.textContent = event.detail;
      Toast.error(message.innerHTML);
      if (authService.isLoggedIn()) this.handleRoute();
    });
    window.addEventListener('focus', async () => {
      if (!authService.isLoggedIn() || document.getElementById('active-modal-backdrop') ||
          document.activeElement?.matches('input, textarea, select') ||
          this.currentRoute === 'create-request') return;
      try {
        await db.enqueue(() => db.flush());
        const { user, changed } = await db.refresh();
        authService.currentUser = user;
        if (changed) this.handleRoute();
      } catch (error) {
        if (error.status === 401) {
          authService.currentUser = null;
          db.clear();
          this.handleRoute();
        }
      }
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
  }

  bindWindowGlobals() {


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

      document.getElementById('confirm-logout-btn').addEventListener('click', async () => {
        try {
          await authService.logout();
        } catch {
          Toast.error('Could not end your session. Try again.');
          return;
        }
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

    // Workflow Actions for Monisha
    window.legalAcceptRequest = reqId => {
      try {
        requestService.acceptRequest(reqId);
        Toast.success('Request accepted and moved to Under Legal Review.');
        this.handleRoute();
      } catch (e) {
        Toast.error(e.message);
      }
    };

    window.legalRejectRequest = reqId => {
      const reason = prompt('Please enter mandatory rejection reason:');
      if (reason && reason.trim()) {
        try {
          requestService.rejectRequest(reqId, reason.trim());
          Toast.info('Request rejected.');
          this.handleRoute();
        } catch (e) {
          Toast.error(e.message);
        }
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

    window.downloadDocumentFileById = async (reqId, docField) => {
      if (!['attachedDocument', 'reviewedDocument', 'finalDocument'].includes(docField)) return;
      try {
        const doc = requestService.getRequestById(reqId)?.[docField];
        if (!doc) throw new Error('Document not found.');
        saveDmsFile(await getDmsFile(doc), doc.name);
      } catch (error) {
        Toast.error(error.message);
      }
    };

    window.downloadVaultFileById = async (documentId) => {
      try {
        const { file, blob } = await legalAssistantService.openSource(`vault:${decodeURIComponent(documentId)}`);
        saveDmsFile(blob, file.name || file.fileName);
      } catch (error) {
        Toast.error(error.message);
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

      try {
        accessRequestService.createLoginAccessRequest({
          fullName,
          email,
          departmentId,
          designation,
          reason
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

    window.adminFilterAccessRequests = (deptId, type, status) => {
      this.currentAccessFilters = {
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
        departmentId: deptEl ? deptEl.value : 'ALL',
        requestType: typeEl ? typeEl.value : 'ALL',
        status: statusEl ? statusEl.value : 'ALL'
      };
      this.handleRoute();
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

    window.userDownloadApprovedDoc = async requestId => {
      const request = db.data.access_requests.find(record => record.id === requestId);
      if (!request || request.status !== 'APPROVED' || !request.targetItem?.documentId) {
        Toast.error('Download permission not approved.');
        return;
      }
      await window.downloadVaultFileById(encodeURIComponent(request.targetItem.documentId));
    };
  }

  handleRoute() {
    const appEl = document.getElementById('app');
    if (!appEl) return;

    const hash = window.location.hash || '#/dashboard';
    const [routePath, query] = hash.replace('#/', '').split('?');
    let route = routePath;
    let subParam = null;
    let recordId = null;

    if (route.includes('/')) {
      const parts = route.split('/');
      route = parts[0];
      subParam = parts[1];
      try {
        recordId = parts[2] ? decodeURIComponent(parts[2]) : null;
      } catch {
        recordId = null;
      }
    }

    this.currentRoute = route;

    // 1. Check if user is logged in
    if (!authService.isLoggedIn() || route === 'login') {
      resetLegalChat();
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
      mainContent.innerHTML = renderCreateRequestPage();
      if (new URLSearchParams(query).get('draft') === 'assistant' && authService.canMutate()) {
        const description = document.getElementById('req-desc-input');
        const draft = getRequestDraft();
        if (description && draft) description.value = draft;
      }
      this.setupCreateRequestEvents();
    } else if (route === 'my-requests') {
      mainContent.innerHTML = renderLegalRequestsPage({ myRequestsOnly: true });
    } else if (route === 'requests') {
      if (subParam) {
        mainContent.innerHTML = renderRequestDetailPage(subParam);
        this.setupRequestDetailEvents(subParam);
      } else {
        mainContent.innerHTML = renderLegalRequestsPage({ myRequestsOnly: false });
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
      mainContent.innerHTML = renderDepartmentsPage();
    } else if (route === 'calendar') {
      if (authService.isChairman()) {
        mainContent.innerHTML = renderChairmanDashboardPage();
      } else {
        mainContent.innerHTML = renderCalendarPage();
      }
    } else if (route === 'assistant') {
      mainContent.innerHTML = renderLegalAssistantPage();
      if (subParam === 'contract' && recordId) {
        const contract = legalAssistantService.getContract(recordId);
        const card = document.createElement('section');
        card.className = 'content-container';
        const title = document.createElement('h1');
        title.className = 'page-title';
        title.textContent = contract?.name || 'Contract unavailable';
        const details = document.createElement('p');
        details.textContent = contract
          ? [contract.contractId, contract.counterparty, contract.status,
            contract.expiryDate && `Expiry ${contract.expiryDate}`,
            contract.renewalDate && `Renewal ${contract.renewalDate}`,
            contract.noticePeriodDays && `Notice period ${contract.noticePeriodDays} days`].filter(Boolean).join(' · ')
          : 'This contract was removed or is outside your current access.';
        card.append(title, details);
        mainContent.prepend(card);
      }
    } else if (route === 'notifications') {
      mainContent.innerHTML = renderNotificationsPage();
    } else if (route === 'audit-logs') {
      mainContent.innerHTML = renderAuditLogsPage();
    } else if (route === 'settings') {
      mainContent.innerHTML = renderAdminSettingsPage();

    } else if (route === 'access' || route === 'legal-admin') {
      mainContent.innerHTML = renderAccessManagementPage(this.currentAccessFilters || {});
    } else if (route === 'about') {
      mainContent.innerHTML = renderAboutPage();
    } else {
      mainContent.innerHTML = authService.isLegalManager()
        ? renderLegalDashboardPage()
        : renderBusinessDashboardPage();
    }

    mountFloatingLegalAssistant();
    mountLegalChats({
      requestId: route === 'requests' ? subParam : null,
      vaultId: route === 'assistant' && subParam === 'vault' ? recordId : null
    });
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

        if (password.length < 12) {
          Toast.error('Password must be at least 12 characters.');
          return;
        }

        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.innerText = 'Submitting Request...';
        }

        try {
          const result = await authService.signup({ name, email, password, departmentId, designation, reason });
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

      form.addEventListener('submit', async event => {
        event.preventDefault();
        if (!authService.canMutate()) return;
        const type = document.getElementById('req-type-select').value;
        const title = document.getElementById('req-title-input').value.trim();
        const date = document.getElementById('req-date-input').value;
        const description = document.getElementById('req-desc-input').value.trim();
        const comment = document.getElementById('req-comment-input').value;
        const file = document.getElementById('req-doc-file')?.files[0];
        const priority = form.querySelector('input[name="req-priority"]:checked')?.value || 'MEDIUM';
        const submit = form.querySelector('[type="submit"]');
        if (!title || !type || !date || !description) {
          Toast.error('Please fill in all mandatory fields.');
          return;
        }
        submit.disabled = true;
        try {
          const recordId = `req-${crypto.randomUUID()}`;
          const requestorUid = authService.getCurrentUser()?.id;
          const attachedDocument = file ? {
            name: file.name, size: `${Math.round(file.size / 1024)} KB`,
            uploadedAt: new Date().toISOString(),
            ...await storeDmsFile('requests', recordId, file)
          } : null;
          const req = await requestService.createRequest({
            title, requestType: type, priority, requiredByDate: date, description,
            attachedDocument, comment, recordId, requestorUid
          });
          if (new URLSearchParams(location.hash.split('?')[1]).get('draft') === 'assistant') clearRequestDraft();
          Toast.success(`Request ${req.requestId} submitted successfully.`);
          window.location.hash = `#/requests/${req.id}`;
        } catch (error) {
          Toast.error(error.message);
        } finally {
          submit.disabled = false;
        }
      });
    }
  }

  setupRequestDetailEvents(requestId) {
    // Add Remark Button (Monisha)
    const addRemarkBtn = document.getElementById('btn-add-legal-remark');
    if (addRemarkBtn) {
      addRemarkBtn.addEventListener('click', () => {
        const text = prompt('Enter Legal Review Remark (e.g. Clause 5 — Payment terms should be revised):');
        if (text && text.trim()) {
          try {
            requestService.addRemark(requestId, text.trim());
            Toast.success('Legal remark added.');
            this.handleRoute();
          } catch (e) {
            Toast.error(e.message);
          }
        }
      });
    }

    // Upload Reviewed / Revised Doc (Monisha)
    const uploadReviewedBtn = document.getElementById('btn-upload-reviewed-doc');
    if (uploadReviewedBtn) {
      uploadReviewedBtn.addEventListener('click', () => {
        const req = requestService.getRequestById(requestId);
        const defaultName = req.attachedDocument
          ? req.attachedDocument.name.replace(/(\.[^.]+)$/, '_Legal_Reviewed$1')
          : `${req.title.replace(/\s+/g, '_')}_Legal_Reviewed.docx`;

        Modal.open({
          title: '📝 Upload Reviewed / Revised Document',
          contentHtml: `
            <div>
              <!-- File Picker -->
              <div class="form-group" style="margin-bottom: 16px;">
                <label class="form-label" style="font-size: 13px; font-weight: 600; color: #0F172A;">
                  1. Select Reviewed Document from Computer <span class="required">*</span>
                </label>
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

              <!-- Legal Remarks -->
              <div class="form-group" style="margin-bottom: 16px;">
                <label class="form-label" style="font-size: 13px; font-weight: 600; color: #0F172A;">
                  2. Legal Remarks / Revision Notes <span class="required">*</span>
                </label>
                <textarea id="modal-rev-remark-input" class="form-textarea" placeholder="e.g. Clause 5 payment terms updated to Net 30 days. Liability cap limited to 2x contract value..." style="min-height: 80px;" required>Clause 5 payment terms verified and revised. Liability cap limited to standard terms.</textarea>
              </div>

              <!-- Note to Stakeholder -->
              <div class="form-group" style="margin-bottom: 8px;">
                <label class="form-label" style="font-size: 13px; font-weight: 600; color: #0F172A;">
                  3. Note to Business Stakeholder <span style="font-size: 11px; color: #64748B; font-weight: 400;">(Optional)</span>
                </label>
                <input type="text" id="modal-rev-comment-input" class="form-input" placeholder="e.g. Reviewed copy attached. Please execute with client..." value="Reviewed copy attached. Please proceed with client execution and upload final signed agreement." />
              </div>
            </div>
          `,
          footerHtml: `
            <button class="btn btn-secondary" onclick="window.activeModalClose()">Cancel</button>
            <button class="btn btn-primary" id="confirm-upload-rev-btn">Upload & Submit to Business</button>
          `,
          size: 'md'
        });

        document.getElementById('confirm-upload-rev-btn').addEventListener('click', async event => {
          const file = document.getElementById('modal-rev-file-input')?.files[0];
          const remarkText = document.getElementById('modal-rev-remark-input').value.trim();
          const commentText = document.getElementById('modal-rev-comment-input').value.trim();
          if (!remarkText) {
            Toast.error('Please enter legal review remarks.');
            return;
          }
          const button = event.currentTarget;
          button.disabled = true;
          try {
            const request = requestService.getRequestById(requestId);
            if (!request || !authService.isLegalManager()) throw new Error('You cannot upload a reviewed file for this request.');
            const storage = file ? await storeDmsFile('requests', request.id, file) : {};
            await requestService.uploadReviewedDocument(request.id, {
              name: file?.name || defaultName,
              size: file ? `${Math.round(file.size / 1024)} KB` : '2.4 MB',
              remarkText, commentText, ...storage
            });
            Modal.close();
            Toast.success('Reviewed document and remarks submitted.');
            this.handleRoute();
          } catch (error) {
            Toast.error(error.message);
          } finally {
            button.disabled = false;
          }
        });
      });
    }

    // Upload Final Signed Document (Business or Legal)
    const uploadFinalBtn = document.getElementById('btn-upload-final-signed-doc');
    if (uploadFinalBtn) {
      uploadFinalBtn.addEventListener('click', () => {
        const req = requestService.getRequestById(requestId);
        const defaultName = req.attachedDocument
          ? req.attachedDocument.name.replace(/(\.[^.]+)$/, '_Final_Executed$1')
          : `${req.title.replace(/\s+/g, '_')}_Final_Executed.pdf`;

        Modal.open({
          title: '✍️ Upload Final Executed / Signed Document',
          contentHtml: `
            <div>
              <!-- File Picker -->
              <div class="form-group" style="margin-bottom: 16px;">
                <label class="form-label" style="font-size: 13px; font-weight: 600; color: #0F172A;">
                  1. Select Final Signed PDF from Computer <span class="required">*</span>
                </label>
                <div style="border: 2px dashed #CBD5E1; border-radius: 8px; padding: 18px; text-align: center; background: #F8FAFC; cursor: pointer;" onclick="document.getElementById('modal-final-file-input').click()">
                  <span style="font-size: 26px;">✍️</span>
                  <div style="font-size: 13px; font-weight: 600; color: #1E293B; margin-top: 4px;">Click to browse and choose signed document</div>
                  <div style="font-size: 11.5px; color: #64748B;">Supported: PDF, DOCX, DOC (Executed & Signed)</div>
                  <input type="file" id="modal-final-file-input" style="display: none;" onchange="
                    if (this.files[0]) {
                      document.getElementById('modal-final-file-preview').innerText = 'Selected: ' + this.files[0].name + ' (' + Math.round(this.files[0].size/1024) + ' KB)';
                      document.getElementById('modal-final-file-preview').style.display = 'block';
                    }
                  " />
                  <div id="modal-final-file-preview" style="display: none; font-size: 12.5px; color: #059669; font-weight: 600; margin-top: 8px;"></div>
                </div>
              </div>

              <!-- Execution Comment -->
              <div class="form-group" style="margin-bottom: 8px;">
                <label class="form-label" style="font-size: 13px; font-weight: 600; color: #0F172A;">
                  2. Execution / Signature Comments <span style="font-size: 11px; color: #64748B; font-weight: 400;">(Optional)</span>
                </label>
                <textarea id="modal-final-comment-input" class="form-textarea" placeholder="e.g. Executed and signed by both parties on 27 Aug 2026..." style="min-height: 70px;">Executed copy signed by client and company authorized signatory.</textarea>
              </div>
            </div>
          `,
          footerHtml: `
            <button class="btn btn-secondary" onclick="window.activeModalClose()">Cancel</button>
            <button class="btn btn-primary" id="confirm-upload-final-btn">Upload Final Document</button>
          `,
          size: 'md'
        });

        document.getElementById('confirm-upload-final-btn').addEventListener('click', async event => {
          const file = document.getElementById('modal-final-file-input')?.files[0];
          const commentText = document.getElementById('modal-final-comment-input').value.trim();
          if (!file) {
            Toast.error('Please select a final signed document before uploading.');
            return;
          }
          const button = event.currentTarget;
          button.disabled = true;
          try {
            const request = requestService.getRequestById(requestId);
            if (!request || !authService.canMutate()) throw new Error('You cannot upload a signed file for this request.');
            const storage = await storeDmsFile('requests', request.id, file);
            await requestService.uploadFinalSignedDocument(request.id, {
              name: file.name, size: `${Math.round(file.size / 1024)} KB`, commentText, ...storage
            });
            Modal.close();
            Toast.success('Final signed document uploaded.');
            this.handleRoute();
          } catch (error) {
            Toast.error(error.message);
          } finally {
            button.disabled = false;
          }
        });
      });
    }

    // Send Comment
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
  }

  setupDocumentsEvents() {
    const addDocBtn = document.getElementById('btn-vault-add-doc');
    if (addDocBtn) {
      addDocBtn.addEventListener('click', () => {
        const modal = Modal.open({
          title: '📁 Add Document to Central Vault',
          contentHtml: `
            <form id="vault-upload-form" novalidate>
              <!-- 1. Document Title -->
              <div class="form-group" style="margin-bottom: 16px;">
                <label class="form-label" style="font-size: 13px; font-weight: 600; color: #0F172A;">
                  1. Document Title <span class="required">*</span>
                </label>
                <input type="text" id="vault-doc-title" class="form-input" placeholder="e.g. Staffing Framework Master Services Agreement" required />
              </div>

              <!-- 2. Document Type -->
              <div class="form-group" style="margin-bottom: 16px;">
                <label class="form-label" style="font-size: 13px; font-weight: 600; color: #0F172A;">
                  2. Document Category / Type <span class="required">*</span>
                </label>
                <select id="vault-doc-type" class="form-select" required>
                  <option value="Master Services Agreement">Master Services Agreement (MSA)</option>
                  <option value="Vendor Agreement">Vendor Agreement</option>
                  <option value="MOU">MOU / Memorandum of Understanding</option>
                  <option value="NDA">NDA / Non-Disclosure Agreement</option>
                  <option value="Corporate Policy">Corporate Policy</option>
                  <option value="Software License">Software License</option>
                  <option value="Employment Contract">Employment Contract</option>
                </select>
              </div>

              <!-- 3. Sharing / Access Permission -->
              <div class="form-group" style="margin-bottom: 16px;">
                <label class="form-label" style="font-size: 13px; font-weight: 600; color: #0F172A;">
                  3. Share With Department / Scope <span class="required">*</span>
                </label>
                <select id="vault-doc-scope" class="form-select" onchange="
                  const deptPicker = document.getElementById('vault-dept-picker-container');
                  if (deptPicker) {
                    deptPicker.style.display = this.value === 'SPECIFIC_DEPT' ? 'block' : 'none';
                  }
                " required>
                  <option value="SPECIFIC_DEPT">🏢 Specific Department (e.g. Staffing, Finance, HR...)</option>
                  <option value="ALL_DEPTS">🌐 All Departments (Company-Wide Access)</option>
                  <option value="LEGAL_ONLY">🔒 Only Legal Manager & Chairman (Confidential Legal Vault)</option>
                </select>
              </div>

              <!-- Specific Dept Picker -->
              <div class="form-group" id="vault-dept-picker-container" style="margin-bottom: 16px;">
                <label class="form-label" style="font-size: 13px; font-weight: 600; color: #0F172A;">
                  Select Target Department <span class="required">*</span>
                </label>
                <select id="vault-target-dept" class="form-select" multiple size="4">
                  <option value="dept-staffing">Staffing</option>
                  <option value="dept-finance">Finance</option>
                  <option value="dept-hr">HR</option>
                  <option value="dept-it">IT</option>
                  <option value="dept-engineering">Engineering</option>
                  <option value="dept-product">Product</option>
                  <option value="dept-courses">Courses</option>
                  <option value="dept-campus">Campus</option>
                  <option value="dept-institutions">Institutions</option>
                  <option value="dept-marketing">Marketing</option>
                </select>
              </div>

              <!-- 4. File Picker -->
              <div class="form-group" style="margin-bottom: 16px;">
                <label class="form-label" style="font-size: 13px; font-weight: 600; color: #0F172A;">
                  4. Select Document File from Computer <span class="required">*</span>
                </label>
                <div style="border: 2px dashed #CBD5E1; border-radius: 8px; padding: 18px; text-align: center; background: #F8FAFC; cursor: pointer;" onclick="document.getElementById('vault-file-input').click()">
                  <span style="font-size: 26px;">📄</span>
                  <div style="font-size: 13px; font-weight: 600; color: #1E293B; margin-top: 4px;">Click to browse and choose file</div>
                  <div style="font-size: 11.5px; color: #64748B;">Supported: PDF, DOCX, DOC, XLSX, TXT</div>
                  <input type="file" id="vault-file-input" style="display: none;" onchange="
                    if (this.files[0]) {
                      document.getElementById('vault-file-preview').innerText = 'Selected: ' + this.files[0].name + ' (' + Math.round(this.files[0].size/1024) + ' KB)';
                      document.getElementById('vault-file-preview').style.display = 'block';
                    }
                  " />
                  <div id="vault-file-preview" style="display: none; font-size: 12.5px; color: #2563EB; font-weight: 600; margin-top: 8px;"></div>
                </div>
              </div>

              <!-- 5. Effective Date -->
              <div class="form-group" style="margin-bottom: 8px;">
                <label class="form-label" style="font-size: 13px; font-weight: 600; color: #0F172A;">
                  5. Effective Date <span style="font-size: 11px; color: #64748B;">(Optional)</span>
                </label>
                <input type="date" id="vault-effective-date" class="form-input" value="${new Date().toISOString().split('T')[0]}" />
              </div>
            </form>
          `,
          footerHtml: `
            <p id="vault-save-status" class="vault-save-status" role="status" aria-live="polite"></p>
            <button class="btn btn-secondary" type="button" id="vault-cancel-btn">Cancel</button>
            <button class="btn btn-primary" type="submit" form="vault-upload-form" id="confirm-vault-save-btn">Save Document to Vault</button>
          `,
          size: 'md'
        });

        const form = modal.container.querySelector('#vault-upload-form');
        const dialog = modal.container.closest('.modal-content');
        const button = dialog.querySelector('#confirm-vault-save-btn');
        const status = dialog.querySelector('#vault-save-status');
        const setStatus = (message, isError = false) => {
          status.textContent = message;
          status.classList.toggle('vault-save-error', isError);
        };
        let uploaded;

        dialog.querySelector('#vault-cancel-btn').addEventListener('click', modal.close);
        form.addEventListener('submit', async event => {
          event.preventDefault();
          if (button.disabled) return;
          const title = form.querySelector('#vault-doc-title').value.trim();
          const type = form.querySelector('#vault-doc-type').value;
          const scope = form.querySelector('#vault-doc-scope').value;
          const targetDept = Array.from(form.querySelector('#vault-target-dept').selectedOptions, option => option.value);
          const effDate = form.querySelector('#vault-effective-date').value;
          const file = form.querySelector('#vault-file-input').files[0];

          if (!title || !type || !file || (scope === 'SPECIFIC_DEPT' && !targetDept.length)) {
            const error = !title ? 'Enter a document title.' : !type ? 'Choose a document category.' :
              !file ? 'Choose a file to upload.' : 'Choose at least one department.';
            setStatus(error, true);
            return;
          }

          button.disabled = true;
          form.setAttribute('aria-busy', 'true');
          button.textContent = 'Saving…';
          setStatus('Checking vault access and uploading the file…');
          try {
            const owner = authService.getCurrentUser()?.id;
            const shareKey = JSON.stringify([owner, scope, targetDept]);
            if (uploaded?.file !== file || uploaded.shareKey !== shareKey) {
              const recordId = `doc-${crypto.randomUUID()}`;
              const storage = await storeDmsFile('documents', recordId, file);
              uploaded = { file, shareKey, recordId, storage };
            }
            setStatus('File uploaded. Saving the vault record to PostgreSQL…');
            await documentService.addVaultDocument({
              title,
              documentType: type,
              fileName: file.name,
              fileSize: `${Math.round(file.size / 1024)} KB`,
              sharingTarget: scope,
              targetDepartmentId: targetDept,
              effectiveDate: effDate,
              status: 'Executed',
              recordId: uploaded.recordId,
              ...uploaded.storage
            });
            if (dialog.isConnected && dialog.closest('.modal-backdrop').classList.contains('open')) modal.close();
            Toast.success('Document added to the vault.');
          } catch (error) {
            setStatus(error.message, true);
            if (!dialog.isConnected || !dialog.closest('.modal-backdrop').classList.contains('open')) {
              Toast.error('The document could not be saved to the vault.');
            }
          } finally {
            button.disabled = false;
            form.removeAttribute('aria-busy');
            button.textContent = 'Save Document to Vault';
          }
        });
      });
    }
  }

}

const initApp = () => {
  window.impacteersApp = new App();
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}
