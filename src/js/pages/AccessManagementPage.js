/**
 * Impacteers DMS — Access Management Page
 * Strict Department-Based Access Request & Approval System
 * Exclusively handles:
 * 1. Login / Profile Access Requests with Multi-Department Selection
 * 2. Department Database Access
 * 3. Document Download Permission
 * 4. User Access Profile Management & Selective Department Approvals
 * All requests routed to Legal Admin for central approval.
 */

import { authService } from '../services/authService.js';
import { accessRequestService, ACCESS_REQUEST_TYPES, ACCESS_STATUSES } from '../services/accessRequestService.js';
import { documentService } from '../services/documentService.js';
import { DEPARTMENTS, PERMISSIONS } from '../constants.js';
import { db } from '../db.js';

export function renderAccessManagementPage(filters = {}) {
  const user = authService.getCurrentUser();
  const canManageAccess = authService.hasPermission(PERMISSIONS.MANAGE_USERS) || authService.hasPermission(PERMISSIONS.MANAGE_ROLES);

  if (!user) {
    return `
      <div class="content-container" style="max-width: 600px; margin: 40px auto; text-align: center;">
        <div class="enterprise-card" style="padding: 32px 24px;">
          <div style="font-size: 40px; margin-bottom: 12px;">🔐</div>
          <h2 style="font-size: 20px; font-weight: 800; color: #0F172A; margin: 0 0 8px 0;">Access Request Required</h2>
          <p style="font-size: 13.5px; color: #64748B; margin-bottom: 20px;">
            A user must not be allowed to log in to the software until the Legal Admin approves the login request.
          </p>
          <a href="#/login" class="btn btn-primary" style="display: inline-block;">
            Request Login Access / Sign In
          </a>
        </div>
      </div>
    `;
  }

  if (canManageAccess) {
    return renderLegalAdminAccessView(filters);
  } else {
    return renderUserAccessView(user);
  }
}

/**
 * 1. Ordinary User View
 * Clean UI:
 * ACCESS
 * [ Request Login Access ] [ Request Database Access ] [ Request Document Download ]
 * ────────────────────────
 * MY REQUESTS
 * Request ID | Type | Department | Item | Date | Status
 */
function renderUserAccessView(user) {
  const userDeptId = user.departmentId || 'dept-legal';
  const dept = DEPARTMENTS.find(d => d.id === userDeptId) || { id: userDeptId, name: user.departmentName || 'General' };
  const requests = accessRequestService.getRequests({ myRequestsOnly: true });

  const grantedDepts = Array.isArray(user.grantedDatabases) ? user.grantedDatabases : [];
  const grantedCount = grantedDepts.length;

  return `
    <div class="content-container" style="max-width: 1100px;">
      
      <!-- Clean Page Title & 3 Action Buttons -->
      <div class="page-header" style="margin-bottom: 20px;">
        <div>
          <h1 class="page-title" style="font-size: 24px; font-weight: 800; color: #0F172A; letter-spacing: -0.02em; margin: 0;">
            ACCESS
          </h1>
          <p class="page-subtitle" style="font-size: 13px; color: #64748B; margin-top: 4px;">
            Current Department: <strong style="color: #0F172A;">${dept.name}</strong> • Approved Databases: <strong>${grantedCount}</strong>
          </p>
        </div>

        <!-- 3 Request Buttons -->
        <div style="display: flex; gap: 8px; align-items: center; flex-wrap: wrap;">
          <button class="btn btn-secondary" id="btn-request-login-access" onclick="window.openRequestLoginAccessModal()" style="font-size: 12.5px; padding: 8px 14px; font-weight: 600; display: flex; align-items: center; gap: 6px;">
            <span>🔑</span>
            <span>Request Login Access</span>
          </button>
          <button class="btn btn-primary" id="btn-request-db-access" onclick="window.openRequestDbAccessModal()" style="font-size: 12.5px; padding: 8px 14px; font-weight: 600; display: flex; align-items: center; gap: 6px;">
            <span>🗄️</span>
            <span>Request Database Access</span>
          </button>
          <button class="btn btn-secondary" id="btn-request-doc-download" onclick="window.openRequestDocDownloadModal()" style="font-size: 12.5px; padding: 8px 14px; font-weight: 600; display: flex; align-items: center; gap: 6px;">
            <span>📥</span>
            <span>Request Document Download</span>
          </button>
        </div>
      </div>

      <!-- Contracts Database Directory Overview -->
      <div class="enterprise-card" style="margin-bottom: 24px; padding: 20px;">
        <div style="margin-bottom: 12px;">
          <h2 style="font-size: 16px; font-weight: 800; color: #0F172A; margin: 0 0 4px 0; display: flex; align-items: center; gap: 8px;">
            <span>🗄️</span> Contracts Database
          </h2>
          <p style="font-size: 12.5px; color: #64748B; margin: 0;">
            Central enterprise database indexing all active contracts, department agreements, and approved legal records.
          </p>
        </div>

        <!-- 11 Departments Grid -->
        <div style="
          display: grid; 
          grid-template-columns: repeat(auto-fill, minmax(165px, 1fr)); 
          gap: 8px; 
          margin-top: 14px;
        ">
          ${DEPARTMENTS.map(d => {
            const isUserDept = d.id === dept.id;
            const isGranted = grantedDepts.includes(d.id);
            return `
              <div style="
                border: 1.5px solid ${isGranted ? '#10B981' : isUserDept ? '#2563EB' : '#E2E8F0'};
                background: ${isGranted ? '#ECFDF5' : isUserDept ? '#F0F7FF' : '#F8FAFC'};
                border-radius: 8px;
                padding: 10px 12px;
                display: flex;
                flex-direction: column;
                justify-content: space-between;
              ">
                <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 4px;">
                  <span style="font-size: 12.5px; font-weight: 700; color: #0F172A;">${d.name}</span>
                  ${isUserDept ? `<span style="font-size: 10px; font-weight: 700; color: #2563EB; background: #DBEAFE; padding: 1px 5px; border-radius: 4px;">Current</span>` : ''}
                </div>
                <div style="font-size: 11px; color: ${isGranted ? '#059669' : '#D97706'}; font-weight: 600;">
                  ${isGranted ? '✓ Access Granted' : '🔒 Access Locked'}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <hr style="border: 0; border-top: 1px solid #E2E8F0; margin: 24px 0;" />

      <!-- My Requests Section -->
      <div class="enterprise-card">
        <div class="enterprise-card-header" style="padding: 14px 20px; border-bottom: 1px solid #F1F5F9; display: flex; justify-content: space-between; align-items: center;">
          <div style="font-size: 15px; font-weight: 800; color: #0F172A; letter-spacing: -0.01em;">
            MY REQUESTS (${requests.length})
          </div>
          <div style="font-size: 12px; color: #64748B;">
            Personal Requests & Status History
          </div>
        </div>

        <div style="overflow-x: auto;">
          <table class="data-table" style="width: 100%; border-collapse: collapse;">
            <thead>
              <tr style="background: #F8FAFC; border-bottom: 1px solid #E2E8F0; text-align: left;">
                <th style="padding: 12px 16px; font-size: 12px; font-weight: 700; color: #475569;">Request ID</th>
                <th style="padding: 12px 16px; font-size: 12px; font-weight: 700; color: #475569;">Type</th>
                <th style="padding: 12px 16px; font-size: 12px; font-weight: 700; color: #475569;">Department</th>
                <th style="padding: 12px 16px; font-size: 12px; font-weight: 700; color: #475569;">Item / Requested Scope</th>
                <th style="padding: 12px 16px; font-size: 12px; font-weight: 700; color: #475569;">Date</th>
                <th style="padding: 12px 16px; font-size: 12px; font-weight: 700; color: #475569;">Status</th>
                <th style="padding: 12px 16px; font-size: 12px; font-weight: 700; color: #475569; text-align: right;">Action</th>
              </tr>
            </thead>
            <tbody>
              ${renderUserRequestsTableRows(requests)}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

/**
 * Render user's own requests rows
 */
function renderUserRequestsTableRows(requests) {
  if (!requests || requests.length === 0) {
    return `
      <tr>
        <td colspan="7" style="text-align: center; padding: 48px 16px; color: #94A3B8;">
          <div style="font-size: 32px; margin-bottom: 8px;">🗂️</div>
          <div style="font-size: 14px; font-weight: 600; color: #475569;">No access requests submitted yet.</div>
          <div style="font-size: 12px; color: #94A3B8; margin-top: 4px;">
            Use the buttons above to request login access, database access, or permission to download documents.
          </div>
        </td>
      </tr>
    `;
  }

  return requests.map(r => {
    const formattedDate = new Date(r.createdAt).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });

    let typeBadge = '';
    if (r.requestType === ACCESS_REQUEST_TYPES.LOGIN_ACCESS) {
      typeBadge = `<span class="badge badge-blue" style="font-size: 11px;">🔑 Login Access</span>`;
    } else if (r.requestType === ACCESS_REQUEST_TYPES.DATABASE_ACCESS) {
      typeBadge = `<span class="badge badge-purple" style="font-size: 11px;">🗄️ Database Access</span>`;
    } else {
      typeBadge = `<span class="badge badge-slate" style="font-size: 11px;">📥 Document Download</span>`;
    }

    const canDownload = r.requestType === ACCESS_REQUEST_TYPES.DOCUMENT_DOWNLOAD && r.status === ACCESS_STATUSES.APPROVED;

    return `
      <tr style="border-bottom: 1px solid #F1F5F9;">
        <td style="padding: 12px 16px; font-family: var(--font-mono); font-weight: 700; font-size: 12.5px; color: #2563EB;">
          ${r.requestId || r.id}
        </td>
        <td style="padding: 12px 16px;">
          ${typeBadge}
        </td>
        <td style="padding: 12px 16px; font-size: 13px; font-weight: 600; color: #334155;">
          ${r.currentDepartmentName || r.departmentName}
        </td>
        <td style="padding: 12px 16px;">
          <div style="font-weight: 600; font-size: 13px; color: #0F172A;">${r.itemLabel}</div>
          ${Array.isArray(r.approvedDepartmentNames) && r.approvedDepartmentNames.length > 0 ? `
            <div style="font-size: 11px; color: #16A34A; margin-top: 2px;">Approved: <strong>${r.approvedDepartmentNames.join(', ')}</strong></div>
          ` : ''}
          <div style="font-size: 11.5px; color: #64748B; margin-top: 2px;">Reason: "${r.reason}"</div>
        </td>
        <td style="padding: 12px 16px; font-size: 12px; color: #64748B;">
          ${formattedDate}
        </td>
        <td style="padding: 12px 16px;">
          ${renderStatusBadge(r.status, r.denialReason)}
        </td>
        <td style="padding: 12px 16px; text-align: right;">
          ${
            canDownload
              ? `<button class="btn btn-primary btn-sm" onclick="window.userDownloadApprovedDoc('${r.id}')" style="font-size: 11px; padding: 4px 10px;">⬇ Download</button>`
              : `<span style="font-size: 11.5px; color: #94A3B8;">—</span>`
          }
        </td>
      </tr>
    `;
  }).join('');
}

/**
 * 2. Legal Admin Approval Dashboard View
 * Includes Access Requests table and User Access Profiles management
 */
function renderLegalAdminAccessView(filters = {}) {
  const activeTab = filters.tab || 'requests';
  const selectedDept = filters.departmentId || 'ALL';
  const selectedType = filters.requestType || 'ALL';
  const selectedStatus = filters.status || 'ALL';

  const pendingCounts = accessRequestService.getPendingCountsByDepartment();
  const totalPending = Object.values(pendingCounts).reduce((a, b) => a + b, 0);

  const requests = accessRequestService.getRequests({
    departmentId: selectedDept,
    requestType: selectedType,
    status: selectedStatus
  });

  const users = Array.isArray(db.data.users) ? db.data.users : [];

  return `
    <div class="content-container" style="max-width: 1250px;">
      
      <!-- Page Header -->
      <div class="page-header" style="margin-bottom: 20px;">
        <div>
          <div class="page-title" style="font-size: 24px; font-weight: 800; color: #0F172A; display: flex; align-items: center; gap: 8px;">
            <span>🛡️</span>
            <span>ACCESS MANAGEMENT & APPROVAL CONSOLE</span>
          </div>
          <div class="page-subtitle" style="font-size: 13.5px; color: #64748B; margin-top: 4px;">
            Legal Admin Central Authority • Review login requests, selectively grant multiple department databases, and manage user access profiles.
          </div>
        </div>
        <div style="background: #EFF6FF; border: 1px solid #BFDBFE; padding: 8px 16px; border-radius: 8px; text-align: right;">
          <div style="font-size: 11px; font-weight: 700; color: #1E40AF; text-transform: uppercase;">Pending Requests</div>
          <div style="font-size: 20px; font-weight: 800; color: #1D4ED8;">${totalPending}</div>
        </div>
      </div>

      <!-- Navigation Tabs: Requests vs User Access Profiles -->
      <div style="display: flex; gap: 8px; margin-bottom: 20px; border-bottom: 2px solid #E2E8F0; padding-bottom: 2px;">
        <button 
          onclick="window.adminSwitchAccessTab('requests')"
          style="
            background: ${activeTab === 'requests' ? '#2563EB' : 'transparent'};
            color: ${activeTab === 'requests' ? '#FFFFFF' : '#475569'};
            font-size: 13.5px;
            font-weight: 700;
            padding: 9px 18px;
            border: none;
            border-radius: 8px 8px 0 0;
            cursor: pointer;
            display: flex;
            align-items: center;
            gap: 8px;
            transition: all 0.2s ease;
          "
        >
          <span>📋</span>
          <span>Access Requests (${requests.length})</span>
        </button>

        <button 
          onclick="window.adminSwitchAccessTab('profiles')"
          style="
            background: ${activeTab === 'profiles' ? '#2563EB' : 'transparent'};
            color: ${activeTab === 'profiles' ? '#FFFFFF' : '#475569'};
            font-size: 13.5px;
            font-weight: 700;
            padding: 9px 18px;
            border: none;
            border-radius: 8px 8px 0 0;
            cursor: pointer;
            display: flex;
            align-items: center;
            gap: 8px;
            transition: all 0.2s ease;
          "
        >
          <span>👥</span>
          <span>User Access Profiles (${users.length})</span>
        </button>
      </div>

      ${activeTab === 'requests' ? renderAdminRequestsTab(requests, pendingCounts, selectedDept, selectedType, selectedStatus, totalPending) : renderAdminUserProfilesTab(users)}

    </div>
  `;
}

/**
 * Tab 1: Access Requests Table & Department Segregation Summary
 */
function renderAdminRequestsTab(requests, pendingCounts, selectedDept, selectedType, selectedStatus, totalPending) {
  return `
    <!-- 11 Department Breakdown Cards -->
    <div style="margin-bottom: 24px;">
      <div style="font-size: 12.5px; font-weight: 700; color: #475569; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 10px;">
        Department Segregation Overview
      </div>
      <div style="
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
        gap: 10px;
      ">
        <!-- All Departments Card -->
        <div 
          onclick="window.adminFilterAccessRequests('ALL', '${selectedType}', '${selectedStatus}')"
          style="
            background: ${selectedDept === 'ALL' ? '#1E293B' : '#FFFFFF'};
            color: ${selectedDept === 'ALL' ? '#FFFFFF' : '#0F172A'};
            border: 1.5px solid ${selectedDept === 'ALL' ? '#1E293B' : '#E2E8F0'};
            border-radius: 10px;
            padding: 12px 14px;
            cursor: pointer;
            transition: all 0.15s ease;
            box-shadow: 0 1px 3px rgba(0,0,0,0.03);
          "
        >
          <div style="font-size: 12px; font-weight: 700; opacity: 0.85;">All Departments</div>
          <div style="font-size: 16px; font-weight: 800; margin-top: 4px; color: ${selectedDept === 'ALL' ? '#60A5FA' : '#2563EB'};">
            ${totalPending} Pending
          </div>
        </div>

        ${DEPARTMENTS.map(d => {
          const count = pendingCounts[d.id] || 0;
          const isSelected = selectedDept === d.id;
          return `
            <div 
              onclick="window.adminFilterAccessRequests('${d.id}', '${selectedType}', '${selectedStatus}')"
              style="
                background: ${isSelected ? '#2563EB' : '#FFFFFF'};
                color: ${isSelected ? '#FFFFFF' : '#0F172A'};
                border: 1.5px solid ${isSelected ? '#2563EB' : '#E2E8F0'};
                border-radius: 10px;
                padding: 12px 14px;
                cursor: pointer;
                transition: all 0.15s ease;
                box-shadow: 0 1px 3px rgba(0,0,0,0.03);
              "
            >
              <div style="font-size: 12px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${d.name}</div>
              <div style="font-size: 15px; font-weight: 800; margin-top: 4px; color: ${isSelected ? '#FFFFFF' : count > 0 ? '#D97706' : '#94A3B8'};">
                ${count} Pending
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>

    <!-- Filters Bar -->
    <div style="
      background: #FFFFFF;
      border: 1px solid #E2E8F0;
      border-radius: 10px;
      padding: 12px 16px;
      margin-bottom: 16px;
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      box-shadow: 0 1px 2px rgba(0,0,0,0.02);
    ">
      <div style="display: flex; align-items: center; gap: 8px;">
        <label style="font-size: 12px; font-weight: 700; color: #475569; text-transform: uppercase;">Department:</label>
        <select 
          id="admin-filter-dept" 
          class="form-select" 
          style="font-size: 12.5px; height: 34px; padding: 4px 10px; min-width: 150px;"
          onchange="window.adminApplyFilters()"
        >
          <option value="ALL" ${selectedDept === 'ALL' ? 'selected' : ''}>All Departments</option>
          ${DEPARTMENTS.map(d => `<option value="${d.id}" ${selectedDept === d.id ? 'selected' : ''}>${d.name}</option>`).join('')}
        </select>
      </div>

      <div style="display: flex; align-items: center; gap: 8px;">
        <label style="font-size: 12px; font-weight: 700; color: #475569; text-transform: uppercase;">Type:</label>
        <select 
          id="admin-filter-type" 
          class="form-select" 
          style="font-size: 12.5px; height: 34px; padding: 4px 10px; min-width: 170px;"
          onchange="window.adminApplyFilters()"
        >
          <option value="ALL" ${selectedType === 'ALL' ? 'selected' : ''}>All Request Types</option>
          <option value="${ACCESS_REQUEST_TYPES.LOGIN_ACCESS}" ${selectedType === ACCESS_REQUEST_TYPES.LOGIN_ACCESS ? 'selected' : ''}>Login Access</option>
          <option value="${ACCESS_REQUEST_TYPES.DATABASE_ACCESS}" ${selectedType === ACCESS_REQUEST_TYPES.DATABASE_ACCESS ? 'selected' : ''}>Database Access</option>
          <option value="${ACCESS_REQUEST_TYPES.DOCUMENT_DOWNLOAD}" ${selectedType === ACCESS_REQUEST_TYPES.DOCUMENT_DOWNLOAD ? 'selected' : ''}>Document Download</option>
        </select>
      </div>

      <div style="display: flex; align-items: center; gap: 8px;">
        <label style="font-size: 12px; font-weight: 700; color: #475569; text-transform: uppercase;">Status:</label>
        <select 
          id="admin-filter-status" 
          class="form-select" 
          style="font-size: 12.5px; height: 34px; padding: 4px 10px; min-width: 140px;"
          onchange="window.adminApplyFilters()"
        >
          <option value="ALL" ${selectedStatus === 'ALL' ? 'selected' : ''}>All Statuses</option>
          <option value="${ACCESS_STATUSES.PENDING}" ${selectedStatus === ACCESS_STATUSES.PENDING ? 'selected' : ''}>Pending</option>
          <option value="${ACCESS_STATUSES.APPROVED}" ${selectedStatus === ACCESS_STATUSES.APPROVED ? 'selected' : ''}>Approved</option>
          <option value="${ACCESS_STATUSES.DENIED}" ${selectedStatus === ACCESS_STATUSES.DENIED ? 'selected' : ''}>Denied</option>
        </select>
      </div>

      <div style="margin-left: auto; font-size: 12.5px; color: #64748B;">
        Showing <strong>${requests.length}</strong> request${requests.length === 1 ? '' : 's'}
      </div>
    </div>

    <!-- Admin Request Table: Request ID | User | Current Dept. | Requested Access | Type | Status | Action -->
    <div class="enterprise-card">
      <div style="overflow-x: auto;">
        <table class="data-table" style="width: 100%; border-collapse: collapse;">
          <thead>
            <tr style="background: #F8FAFC; border-bottom: 1px solid #E2E8F0; text-align: left;">
              <th style="padding: 12px 14px; font-size: 12px; font-weight: 700; color: #475569;">Request ID</th>
              <th style="padding: 12px 14px; font-size: 12px; font-weight: 700; color: #475569;">User</th>
              <th style="padding: 12px 14px; font-size: 12px; font-weight: 700; color: #475569;">Current Dept.</th>
              <th style="padding: 12px 14px; font-size: 12px; font-weight: 700; color: #475569;">Requested Access</th>
              <th style="padding: 12px 14px; font-size: 12px; font-weight: 700; color: #475569;">Type</th>
              <th style="padding: 12px 14px; font-size: 12px; font-weight: 700; color: #475569;">Status</th>
              <th style="padding: 12px 14px; font-size: 12px; font-weight: 700; color: #475569; text-align: right;">Action</th>
            </tr>
          </thead>
          <tbody>
            ${renderAdminRequestsTableRows(requests)}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderAdminRequestsTableRows(requests) {
  if (!requests || requests.length === 0) {
    return `
      <tr>
        <td colspan="7" style="text-align: center; padding: 48px 16px; color: #94A3B8;">
          <div style="font-size: 32px; margin-bottom: 8px;">📂</div>
          <div style="font-size: 14px; font-weight: 600; color: #475569;">No access requests match the selected filters.</div>
          <div style="font-size: 12px; color: #94A3B8; margin-top: 4px;">Change the department, type, or status filters above.</div>
        </td>
      </tr>
    `;
  }

  return requests.map(r => {
    let typeBadge = '';
    if (r.requestType === ACCESS_REQUEST_TYPES.LOGIN_ACCESS) {
      typeBadge = `<span class="badge badge-blue" style="font-size: 11px;">🔑 Login</span>`;
    } else if (r.requestType === ACCESS_REQUEST_TYPES.DATABASE_ACCESS) {
      typeBadge = `<span class="badge badge-purple" style="font-size: 11px;">🗄️ Database</span>`;
    } else {
      typeBadge = `<span class="badge badge-slate" style="font-size: 11px;">📥 Download</span>`;
    }

    // Requested Access text
    let requestedAccessText = r.itemLabel || '—';
    if (Array.isArray(r.requestedDepartmentNames) && r.requestedDepartmentNames.length > 0) {
      requestedAccessText = r.requestedDepartmentNames.join(', ');
    }

    return `
      <tr style="border-bottom: 1px solid #F1F5F9;">
        <td style="padding: 12px 14px; font-family: var(--font-mono); font-weight: 700; font-size: 12px; color: #2563EB;">
          ${r.requestId || r.id}
        </td>
        <td style="padding: 12px 14px;">
          <div style="font-weight: 700; font-size: 13px; color: #0F172A;">${r.userName}</div>
          <div style="font-size: 11.5px; color: #64748B;">${r.userEmail}</div>
          ${r.designation ? `<div style="font-size: 10.5px; color: #94A3B8; margin-top: 1px;">${r.designation}</div>` : ''}
        </td>
        <td style="padding: 12px 14px;">
          <span class="badge badge-slate" style="font-size: 11px; font-weight: 600;">
            ${r.currentDepartmentName || r.departmentName}
          </span>
        </td>
        <td style="padding: 12px 14px;">
          <div style="font-size: 12.5px; font-weight: 600; color: #1E293B;">${requestedAccessText}</div>
          ${Array.isArray(r.approvedDepartmentNames) && r.approvedDepartmentNames.length > 0 ? `
            <div style="font-size: 11px; color: #16A34A; margin-top: 2px;">Approved: ${r.approvedDepartmentNames.join(', ')}</div>
          ` : ''}
        </td>
        <td style="padding: 12px 14px;">
          ${typeBadge}
        </td>
        <td style="padding: 12px 14px;">
          ${renderStatusBadge(r.status, r.denialReason)}
        </td>
        <td style="padding: 12px 14px; text-align: right;">
          <button 
            class="btn btn-primary btn-sm" 
            onclick="window.openReviewAccessRequestModal('${r.id}')"
            style="font-size: 11.5px; padding: 5px 12px; font-weight: 700;"
          >
            Review
          </button>
        </td>
      </tr>
    `;
  }).join('');
}

/**
 * Tab 2: User Access Profiles Management View (Sections 9, 10, 11)
 */
function renderAdminUserProfilesTab(users) {
  return `
    <div class="enterprise-card" style="padding: 20px;">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
        <div>
          <h2 style="font-size: 16px; font-weight: 800; color: #0F172A; margin: 0 0 4px 0;">
            USER ACCESS PROFILES
          </h2>
          <p style="font-size: 12.5px; color: #64748B; margin: 0;">
            Manage and adjust department database permissions for approved users.
          </p>
        </div>
      </div>

      <div style="overflow-x: auto;">
        <table class="data-table" style="width: 100%; border-collapse: collapse;">
          <thead>
            <tr style="background: #F8FAFC; border-bottom: 1px solid #E2E8F0; text-align: left;">
              <th style="padding: 12px 16px; font-size: 12px; font-weight: 700; color: #475569;">User</th>
              <th style="padding: 12px 16px; font-size: 12px; font-weight: 700; color: #475569;">Current Dept.</th>
              <th style="padding: 12px 16px; font-size: 12px; font-weight: 700; color: #475569;">Login Status</th>
              <th style="padding: 12px 16px; font-size: 12px; font-weight: 700; color: #475569;">Granted Databases</th>
              <th style="padding: 12px 16px; font-size: 12px; font-weight: 700; color: #475569;">Document Download</th>
              <th style="padding: 12px 16px; font-size: 12px; font-weight: 700; color: #475569; text-align: right;">Action</th>
            </tr>
          </thead>
          <tbody>
            ${users.map(u => {
              const isMonisha = u.email?.toLowerCase().includes('monisha');
              const isApproved = isMonisha || u.approvalStatus === 'APPROVED' || u.loginApproved === true;
              const grantedDepts = Array.isArray(u.grantedDatabases) ? u.grantedDatabases : [];
              const grantedDeptNames = grantedDepts.map(id => DEPARTMENTS.find(d => d.id === id)?.name || id);
              const downloadCount = Array.isArray(u.approvedDownloads) ? u.approvedDownloads.length : 0;

              return `
                <tr style="border-bottom: 1px solid #F1F5F9;">
                  <td style="padding: 12px 16px;">
                    <div style="font-weight: 700; font-size: 13.5px; color: #0F172A;">${u.name}</div>
                    <div style="font-size: 11.5px; color: #64748B;">${u.email}</div>
                    <div style="font-size: 11px; color: #94A3B8;">${u.tagline || u.roleLabel || 'Member'}</div>
                  </td>
                  <td style="padding: 12px 16px;">
                    <span class="badge badge-slate" style="font-size: 11px;">${u.departmentName || 'General'}</span>
                  </td>
                  <td style="padding: 12px 16px;">
                    ${isApproved ? `<span style="font-size: 12px; color: #16A34A; font-weight: 700;">✓ Approved</span>` : `<span style="font-size: 12px; color: #D97706; font-weight: 700;">● Pending</span>`}
                  </td>
                  <td style="padding: 12px 16px;">
                    <div style="font-size: 12.5px; font-weight: 700; color: #1E293B;">
                      ${isMonisha ? 'All Departments (Legal Admin)' : `${grantedDepts.length} Department${grantedDepts.length === 1 ? '' : 's'}`}
                    </div>
                    <div style="font-size: 11px; color: #64748B; margin-top: 2px;">
                      ${isMonisha ? 'Full Enterprise Database Access' : (grantedDeptNames.length > 0 ? grantedDeptNames.join(', ') : 'None assigned')}
                    </div>
                  </td>
                  <td style="padding: 12px 16px; font-size: 12px; color: #475569;">
                    <span class="badge badge-slate" style="font-size: 11px;">Controlled (${downloadCount} active)</span>
                  </td>
                  <td style="padding: 12px 16px; text-align: right;">
                    <button 
                      class="btn btn-secondary btn-sm" 
                      onclick="window.openUserAccessProfileModal('${u.id}')"
                      style="font-size: 11.5px; padding: 4px 10px;"
                    >
                      Manage Profile
                    </button>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderStatusBadge(status, denialReason) {
  if (status === ACCESS_STATUSES.PENDING) {
    return `
      <span class="badge badge-amber" style="font-size: 11.5px; display: inline-flex; align-items: center; gap: 5px;">
        <span style="color: #D97706;">●</span> Pending
      </span>
    `;
  }
  if (status === ACCESS_STATUSES.APPROVED) {
    return `
      <span class="badge badge-green" style="font-size: 11.5px; display: inline-flex; align-items: center; gap: 5px;">
        <span style="color: #16A34A;">●</span> Approved
      </span>
    `;
  }
  if (status === ACCESS_STATUSES.DENIED) {
    return `
      <div>
        <span class="badge badge-rose" style="font-size: 11.5px; display: inline-flex; align-items: center; gap: 5px;">
          <span style="color: #DC2626;">●</span> Denied
        </span>
        ${denialReason ? `<div style="font-size: 10.5px; color: #DC2626; margin-top: 3px;">"${denialReason}"</div>` : ''}
      </div>
    `;
  }
  return `<span class="badge badge-slate">${status}</span>`;
}

/**
 * 1. Request Login Access Modal Form HTML
 * Fields: Full Name, Official Email, Current Department / Organisation, Designation / Role, Reason, 11 Checkboxes
 */
export function renderRequestLoginAccessModalHtml(user) {
  const userDeptId = user?.departmentId || 'dept-hr';
  const dept = DEPARTMENTS.find(d => d.id === userDeptId) || { id: userDeptId, name: user?.departmentName || 'HR' };

  return `
    <div>
      <div style="background: #EFF6FF; border: 1px solid #BFDBFE; border-radius: 8px; padding: 10px 14px; margin-bottom: 16px; font-size: 12.5px; color: #1E40AF;">
        ℹ️ A new user must first request permission to log in to the software. You may request access to one or multiple department databases.
      </div>

      <div class="form-group" style="margin-bottom: 12px;">
        <label class="form-label" style="font-size: 12px; font-weight: 700; color: #334155;">
          Full Name <span style="color: #EF4444;">*</span>
        </label>
        <input 
          type="text" 
          id="req-login-name" 
          class="form-input" 
          value="${user?.name || ''}"
          placeholder="e.g. Jordan Smith" 
          required 
          style="font-size: 13px;"
        />
      </div>

      <div class="form-group" style="margin-bottom: 12px;">
        <label class="form-label" style="font-size: 12px; font-weight: 700; color: #334155;">
          Official Email <span style="color: #EF4444;">*</span>
        </label>
        <input 
          type="email" 
          id="req-login-email" 
          class="form-input" 
          value="${user?.email || ''}"
          placeholder="e.g. jordan@impacteers.club" 
          required 
          style="font-size: 13px;"
        />
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 12px;">
        <div class="form-group" style="margin: 0;">
          <label class="form-label" style="font-size: 12px; font-weight: 700; color: #334155;">
            Current Department / Organisation <span style="color: #EF4444;">*</span>
          </label>
          <select 
            id="req-login-department" 
            class="form-select" 
            style="font-size: 13px;"
            required
          >
            ${DEPARTMENTS.map(d => `<option value="${d.id}" ${d.id === dept.id ? 'selected' : ''}>${d.name}</option>`).join('')}
          </select>
        </div>

        <div class="form-group" style="margin: 0;">
          <label class="form-label" style="font-size: 12px; font-weight: 700; color: #334155;">
            Designation / Role <span style="color: #EF4444;">*</span>
          </label>
          <input 
            type="text" 
            id="req-login-designation" 
            class="form-input" 
            placeholder="e.g. Senior Legal Executive" 
            required 
            style="font-size: 13px;"
          />
        </div>
      </div>

      <!-- Departments / Databases Access Required Checkboxes -->
      <div class="form-group" style="margin-bottom: 12px;">
        <label class="form-label" style="font-size: 12px; font-weight: 700; color: #334155; margin-bottom: 4px;">
          Departments / Databases Access Required <span style="color: #EF4444;">*</span>
        </label>
        <div style="
          background: #F8FAFC; 
          border: 1.5px solid #CBD5E1; 
          border-radius: 8px; 
          padding: 10px; 
          display: grid; 
          grid-template-columns: repeat(auto-fill, minmax(110px, 1fr)); 
          gap: 6px 10px;
          max-height: 120px;
          overflow-y: auto;
        ">
          ${DEPARTMENTS.map(d => `
            <label style="display: flex; align-items: center; gap: 6px; font-size: 12px; color: #334155; cursor: pointer; user-select: none;">
              <input type="checkbox" name="modal-requested-dept" value="${d.id}" ${d.id === dept.id ? 'checked' : ''} />
              <span>${d.name}</span>
            </label>
          `).join('')}
        </div>
        <div style="font-size: 11px; color: #64748B; margin-top: 4px;">
          Select one or multiple department databases you need access to.
        </div>
      </div>

      <div class="form-group" style="margin-bottom: 18px;">
        <label class="form-label" style="font-size: 12px; font-weight: 700; color: #334155;">
          Reason for Request <span style="color: #EF4444;">*</span>
        </label>
        <textarea 
          id="req-login-reason" 
          class="form-textarea" 
          rows="3" 
          placeholder="Explain why you require access to the requested department databases..." 
          required 
          style="font-size: 13px; line-height: 1.5;"
        ></textarea>
      </div>

      <div style="text-align: right; display: flex; justify-content: flex-end; gap: 8px;">
        <button type="button" class="btn btn-secondary" onclick="window.activeModalClose()">Cancel</button>
        <button type="button" class="btn btn-primary" onclick="window.submitLoginAccessRequest()">Submit Access Request</button>
      </div>
    </div>
  `;
}

/**
 * 2. Review Access Request Modal HTML (Sections 3, 4, 5, 6)
 * Supports selective approval, grant all requested, grant complete access, or deny
 */
export function renderReviewAccessRequestModalHtml(requestId) {
  const list = db.data.access_requests || [];
  const req = list.find(r => r.id === requestId || r.requestId === requestId);
  if (!req) return `<div>Request not found.</div>`;

  const requestedDepts = Array.isArray(req.requestedDepartments) && req.requestedDepartments.length > 0
    ? req.requestedDepartments
    : (req.departmentId ? [req.departmentId] : []);

  return `
    <div>
      <!-- User Summary Header -->
      <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 10px; padding: 14px 16px; margin-bottom: 18px;">
        <div style="display: flex; justify-content: space-between; align-items: flex-start;">
          <div>
            <div style="font-size: 16px; font-weight: 800; color: #0F172A;">${req.userName}</div>
            <div style="font-size: 12.5px; color: #64748B; margin-top: 2px;">${req.userEmail}</div>
            <div style="font-size: 12px; color: #475569; margin-top: 4px;">
              Current Department: <strong>${req.currentDepartmentName || req.departmentName}</strong> • Designation: <strong>${req.designation || 'Team Member'}</strong>
            </div>
          </div>
          <div>
            <span class="badge badge-blue" style="font-size: 11px;">${req.requestTypeLabel || req.requestType}</span>
          </div>
        </div>

        <div style="margin-top: 10px; padding-top: 8px; border-top: 1px solid #E2E8F0; font-size: 12.5px; color: #334155;">
          <strong>Reason for Request:</strong> "${req.reason}"
        </div>
      </div>

      <hr style="border: 0; border-top: 1px solid #E2E8F0; margin: 16px 0;" />

      <!-- Section: Department Access Requested -->
      <div style="margin-bottom: 18px;">
        <div style="font-size: 12.5px; font-weight: 700; color: #334155; text-transform: uppercase; letter-spacing: 0.04em; margin-bottom: 8px;">
          DEPARTMENT ACCESS REQUESTED BY USER
        </div>
        <div style="display: flex; flex-wrap: wrap; gap: 6px;">
          ${DEPARTMENTS.map(d => {
            const isReq = requestedDepts.includes(d.id);
            return `
              <span style="
                padding: 4px 8px;
                border-radius: 6px;
                font-size: 11.5px;
                font-weight: 600;
                background: ${isReq ? '#DBEAFE' : '#F1F5F9'};
                color: ${isReq ? '#1E40AF' : '#94A3B8'};
                border: 1px solid ${isReq ? '#93C5FD' : '#E2E8F0'};
              ">
                ${isReq ? '☑' : '☐'} ${d.name}
              </span>
            `;
          }).join('')}
        </div>
      </div>

      <!-- Section: Grant Database Access (Admin Selection Checklist) -->
      <div style="background: #F0FDF4; border: 1.5px solid #BBF7D0; border-radius: 10px; padding: 14px 16px; margin-bottom: 20px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
          <div style="font-size: 12.5px; font-weight: 800; color: #166534; text-transform: uppercase; letter-spacing: 0.04em;">
            Grant Database Access (Final Approved Access)
          </div>
          <div style="font-size: 11px; color: #15803D;">
            Check/uncheck to selectively approve individual databases
          </div>
        </div>

        <div style="
          display: grid; 
          grid-template-columns: repeat(auto-fill, minmax(115px, 1fr)); 
          gap: 6px 10px;
          margin-top: 8px;
        ">
          ${DEPARTMENTS.map(d => {
            const isReq = requestedDepts.includes(d.id);
            return `
              <label style="display: flex; align-items: center; gap: 6px; font-size: 12px; color: #1E293B; cursor: pointer; user-select: none;">
                <input type="checkbox" name="admin-selective-dept" value="${d.id}" ${isReq ? 'checked' : ''} class="admin-selective-dept-cb" />
                <span>${d.name}</span>
              </label>
            `;
          }).join('')}
        </div>
      </div>

      <!-- Optional Denial Reason Input -->
      <div class="form-group" style="margin-bottom: 18px;">
        <label class="form-label" style="font-size: 11.5px; font-weight: 700; color: #64748B; text-transform: uppercase;">
          Denial Reason (Applicable only if denying)
        </label>
        <input 
          type="text" 
          id="review-deny-reason" 
          class="form-input" 
          placeholder="e.g. Unjustified department access, contractor scope restricted." 
          style="font-size: 12.5px;" 
        />
      </div>

      <!-- 4 Action Buttons -->
      <div style="display: flex; flex-wrap: wrap; gap: 8px; justify-content: flex-end; align-items: center;">
        <button type="button" class="btn btn-secondary" onclick="window.activeModalClose()" style="font-size: 12px;">
          Cancel
        </button>

        <button 
          type="button" 
          class="btn btn-danger" 
          onclick="window.adminDenyFromReviewModal('${req.id}')"
          style="font-size: 12px; font-weight: 700; background: #DC2626; border-color: #DC2626;"
        >
          ✕ Deny Request
        </button>

        <button 
          type="button" 
          class="btn btn-secondary" 
          onclick="window.adminGrantCompleteAccess('${req.id}')"
          style="font-size: 12px; font-weight: 700; background: #0284C7; color: #FFFFFF; border-color: #0284C7;"
          title="Grants access to all 11 department databases with standard user privileges"
        >
          ★ Grant Complete Access
        </button>

        <button 
          type="button" 
          class="btn btn-primary" 
          onclick="window.adminApproveSelectedAccess('${req.id}')"
          style="font-size: 12px; font-weight: 700; background: #16A34A; border-color: #16A34A;"
        >
          ✓ Approve Selected Access
        </button>
      </div>
    </div>
  `;
}

/**
 * 3. User Access Profile Modal HTML (Sections 9, 10, 11)
 * Displays complete profile, access summary, and editable database checklist
 */
export function renderUserAccessProfileModalHtml(userId) {
  const user = db.data.users.find(u => u.id === userId);
  if (!user) return `<div>User profile not found.</div>`;

  const isMonisha = user.email?.toLowerCase().includes('monisha');
  const isApproved = isMonisha || user.approvalStatus === 'APPROVED' || user.loginApproved === true;
  const grantedDepts = Array.isArray(user.grantedDatabases) ? user.grantedDatabases : [];
  const downloadCount = Array.isArray(user.approvedDownloads) ? user.approvedDownloads.length : 0;

  return `
    <div>
      <!-- User Header -->
      <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 12px 16px; margin-bottom: 16px;">
        <div style="display: flex; justify-content: space-between; align-items: flex-start;">
          <div>
            <div style="font-size: 16px; font-weight: 800; color: #0F172A;">${user.name}</div>
            <div style="font-size: 12.5px; color: #64748B;">${user.email}</div>
            <div style="font-size: 12px; color: #334155; margin-top: 2px;">
              Current Department: <strong>${user.departmentName || 'General'}</strong> • Role: <strong>${user.tagline || user.roleLabel}</strong>
            </div>
          </div>
          <div>
            <span class="badge ${isApproved ? 'badge-green' : 'badge-amber'}" style="font-size: 11px;">
              ${isApproved ? '● Login Approved' : '● Pending Approval'}
            </span>
          </div>
        </div>
      </div>

      <!-- Access Summary (Section 11) -->
      <div style="background: #EFF6FF; border: 1px solid #DBEAFE; border-radius: 8px; padding: 12px 14px; margin-bottom: 16px;">
        <div style="font-size: 12px; font-weight: 800; color: #1E40AF; text-transform: uppercase; margin-bottom: 6px;">
          ACCESS SUMMARY
        </div>
        <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px; font-size: 12px;">
          <div>
            <span style="color: #64748B;">Login Access:</span><br/>
            <strong style="color: ${isApproved ? '#16A34A' : '#D97706'};">${isApproved ? '✓ Approved' : 'Pending'}</strong>
          </div>
          <div>
            <span style="color: #64748B;">Database Access:</span><br/>
            <strong style="color: #1E293B;">${grantedDepts.length} Departments</strong>
          </div>
          <div>
            <span style="color: #64748B;">Document Download:</span><br/>
            <strong style="color: #1E293B;">Controlled (${downloadCount})</strong>
          </div>
        </div>
      </div>

      <hr style="border: 0; border-top: 1px solid #E2E8F0; margin: 16px 0;" />

      <!-- Database Access Checkboxes -->
      <div style="margin-bottom: 18px;">
        <div style="font-size: 12.5px; font-weight: 700; color: #334155; text-transform: uppercase; margin-bottom: 6px;">
          DATABASE ACCESS (Permitted Areas)
        </div>
        <p style="font-size: 11.5px; color: #64748B; margin: 0 0 10px 0;">
          Select or uncheck departments to modify which databases this user can access:
        </p>

        <div style="
          background: #F8FAFC; 
          border: 1.5px solid #CBD5E1; 
          border-radius: 8px; 
          padding: 10px; 
          display: grid; 
          grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); 
          gap: 6px 10px;
          max-height: 140px;
          overflow-y: auto;
        ">
          ${DEPARTMENTS.map(d => {
            const isChecked = grantedDepts.includes(d.id);
            return `
              <label style="display: flex; align-items: center; gap: 6px; font-size: 12px; color: #1E293B; cursor: pointer; user-select: none;">
                <input type="checkbox" name="user-profile-db-cb" value="${d.id}" ${isChecked ? 'checked' : ''} />
                <span>${d.name}</span>
              </label>
            `;
          }).join('')}
        </div>
      </div>

      <!-- Action Buttons -->
      <div style="text-align: right; display: flex; justify-content: flex-end; gap: 8px;">
        <button type="button" class="btn btn-secondary" onclick="window.activeModalClose()">Cancel</button>
        <button type="button" class="btn btn-primary" onclick="window.saveUserAccessProfile('${user.id}')">Save Changes</button>
      </div>
    </div>
  `;
}

/**
 * 4. Request Database Access Modal Form HTML
 */
export function renderRequestDbAccessModalHtml(user) {
  const userDeptId = user.departmentId || 'dept-legal';
  const dept = DEPARTMENTS.find(d => d.id === userDeptId) || { id: userDeptId, name: user.departmentName || 'General' };

  return `
    <div>
      <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 12px 16px; margin-bottom: 16px;">
        <div style="font-size: 12px; color: #64748B;">Requesting User:</div>
        <div style="font-size: 13.5px; font-weight: 700; color: #0F172A; margin-top: 2px;">
          ${user.name} (${user.email})
        </div>
      </div>

      <div class="form-group" style="margin-bottom: 14px;">
        <label class="form-label" style="font-size: 12.5px; font-weight: 700; color: #334155;">
          Department
        </label>
        <input 
          type="text" 
          class="form-input" 
          value="${dept.name}" 
          disabled 
          style="background: #F1F5F9; color: #475569; font-weight: 700; cursor: not-allowed;" 
        />
      </div>

      <div class="form-group" style="margin-bottom: 14px;">
        <label class="form-label" style="font-size: 12.5px; font-weight: 700; color: #334155;">
          Database
        </label>
        <input 
          type="text" 
          class="form-input" 
          value="Contracts Database" 
          disabled 
          style="background: #F1F5F9; color: #475569; font-weight: 600; cursor: not-allowed;" 
        />
      </div>

      <div class="form-group" style="margin-bottom: 14px;">
        <label class="form-label" style="font-size: 12.5px; font-weight: 700; color: #334155;">
          Access Requested For
        </label>
        <input 
          type="text" 
          class="form-input" 
          value="${dept.name} Contracts & Legal Records" 
          disabled 
          style="background: #F1F5F9; color: #475569; font-weight: 600; cursor: not-allowed;" 
        />
      </div>

      <div class="form-group" style="margin-bottom: 18px;">
        <label class="form-label" style="font-size: 12.5px; font-weight: 700; color: #334155;">
          Reason for Request <span style="color: #EF4444;">*</span>
        </label>
        <textarea 
          id="req-db-reason" 
          class="form-textarea" 
          rows="3" 
          placeholder="Please explain why you require access to the ${dept.name} Contracts & Legal Records database..." 
          required 
          style="font-size: 13px; line-height: 1.5;"
        ></textarea>
      </div>

      <div style="text-align: right; display: flex; justify-content: flex-end; gap: 8px;">
        <button type="button" class="btn btn-secondary" onclick="window.activeModalClose()">Cancel</button>
        <button type="button" class="btn btn-primary" onclick="window.submitDatabaseAccessRequest()">Submit Access Request</button>
      </div>
    </div>
  `;
}

/**
 * 5. Request Document Download Modal Form HTML
 */
export function renderRequestDocDownloadModalHtml(user) {
  const userDeptId = user.departmentId || 'dept-legal';
  const dept = DEPARTMENTS.find(d => d.id === userDeptId) || { id: userDeptId, name: user.departmentName || 'General' };
  
  const canViewAllDocs = authService.hasPermission(PERMISSIONS.ASSIGN_REQUESTS) || authService.isChairman();
  const allDocs = documentService.getDocuments({ departmentId: canViewAllDocs ? '' : userDeptId });
  const deptDocs = canViewAllDocs ? allDocs : allDocs.filter(d => d.departmentId === userDeptId || d.departmentId === 'ALL');

  return `
    <div>
      <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 12px 16px; margin-bottom: 16px;">
        <div style="font-size: 12px; color: #64748B;">Requesting User:</div>
        <div style="font-size: 13.5px; font-weight: 700; color: #0F172A; margin-top: 2px;">
          ${user.name} (${user.email})
        </div>
      </div>

      <div class="form-group" style="margin-bottom: 14px;">
        <label class="form-label" style="font-size: 12.5px; font-weight: 700; color: #334155;">
          Department
        </label>
        <input 
          type="text" 
          class="form-input" 
          value="${dept.name}" 
          disabled 
          style="background: #F1F5F9; color: #475569; font-weight: 700; cursor: not-allowed;" 
        />
      </div>

      <div class="form-group" style="margin-bottom: 14px;">
        <label class="form-label" style="font-size: 12.5px; font-weight: 700; color: #334155;">
          Document <span style="color: #EF4444;">*</span>
        </label>
        ${
          deptDocs.length === 0
            ? `
            <div style="padding: 12px; background: #FFFBEB; border: 1px solid #FDE68A; border-radius: 8px; font-size: 12.5px; color: #92400E;">
              No documents currently indexed under the <strong>${dept.name}</strong> department repository.
            </div>
          `
            : `
            <select id="req-doc-select" class="form-select" style="font-size: 13px;" required>
              <option value="">-- Select a document to request download --</option>
              ${deptDocs.map(d => `<option value="${d.id}">${d.title} (${d.fileType || 'PDF'})</option>`).join('')}
            </select>
          `
        }
      </div>

      <div class="form-group" style="margin-bottom: 18px;">
        <label class="form-label" style="font-size: 12.5px; font-weight: 700; color: #334155;">
          Reason for Download <span style="color: #EF4444;">*</span>
        </label>
        <textarea 
          id="req-doc-reason" 
          class="form-textarea" 
          rows="3" 
          placeholder="Please explain the reason for requesting to download this document..." 
          required 
          style="font-size: 13px; line-height: 1.5;"
        ></textarea>
      </div>

      <div style="text-align: right; display: flex; justify-content: flex-end; gap: 8px;">
        <button type="button" class="btn btn-secondary" onclick="window.activeModalClose()">Cancel</button>
        <button 
          type="button" 
          class="btn btn-primary" 
          onclick="window.submitDocumentDownloadRequest()"
          ${deptDocs.length === 0 ? 'disabled' : ''}
        >
          Request Download Permission
        </button>
      </div>
    </div>
  `;
}

/**
 * 6. Denial Reason Modal HTML
 */
export function renderDenialModalHtml(requestId) {
  return `
    <div>
      <p style="font-size: 13.5px; color: #334155; margin-bottom: 14px;">
        You are denying access request <strong>${requestId}</strong>. You may provide an optional reason below to notify the requesting user.
      </p>

      <div class="form-group" style="margin-bottom: 18px;">
        <label class="form-label" style="font-size: 12.5px; font-weight: 700; color: #334155;">
          Reason for Denial
        </label>
        <textarea 
          id="admin-deny-reason" 
          class="form-textarea" 
          rows="3" 
          placeholder="e.g. Incomplete business justification, unauthorized department role, or duplicate request."
          style="font-size: 13px; line-height: 1.5;"
        ></textarea>
      </div>

      <div style="text-align: right; display: flex; justify-content: flex-end; gap: 8px;">
        <button type="button" class="btn btn-secondary" onclick="window.activeModalClose()">Cancel</button>
        <button type="button" class="btn btn-danger" onclick="window.confirmDenyAccessRequest('${requestId}')">Confirm Denial</button>
      </div>
    </div>
  `;
}
