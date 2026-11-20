/**
 * Impacteers Legal docs
 * Minimal Dynamic Role-Based Sidebar
 */

import { authService } from '../services/authService.js';
import { notificationService } from '../services/notificationService.js';
import { requestService } from '../services/requestService.js';
import { PERMISSIONS } from '../constants.js';

export function renderSidebar(activeRoute = 'dashboard', isCollapsed = false) {
  const user = authService.getCurrentUser();
  if (!user) return '';

  const deptName = user.departmentName || 'Department';
  const navItems = [];

  // 1. Dashboard (adapts by view permission)
  if (authService.isChairman() && authService.hasPermission(PERMISSIONS.VIEW_REPORTS)) {
    navItems.push({ route: 'dashboard', label: 'Executive Dashboard', icon: '🏛️' });
  } else if (authService.hasPermission(PERMISSIONS.ASSIGN_REQUESTS)) {
    navItems.push({ route: 'dashboard', label: 'Dashboard', icon: '📊' });
  } else {
    navItems.push({ route: 'dashboard', label: 'Dashboard', icon: '🏠' });
  }

  // 2. Requests Queue / My Requests
  if (authService.hasPermission(PERMISSIONS.VIEW_REQUESTS)) {
    let pendingBadge = 0;
    try {
      const reqs = requestService.getRequests();
      if (authService.isLegalManager()) {
        pendingBadge = reqs.filter(r => r.status === 'PENDING_ACCEPTANCE' || r.status === 'RESCHEDULED').length;
      } else {
        pendingBadge = reqs.filter(r => r.status === 'BUSINESS_ACTION_REQUIRED').length;
      }
    } catch (e) { }

    if (authService.hasPermission(PERMISSIONS.ASSIGN_REQUESTS)) {
      navItems.push({ route: 'requests', label: 'Requests Queue', icon: '⚖️', badge: pendingBadge });
    } else if (authService.isChairman()) {
      navItems.push({ route: 'requests', label: 'All Requests', icon: '📋' });
    } else {
      navItems.push({ route: 'my-requests', label: 'My Requests', icon: '📋', badge: pendingBadge });
    }
  }

  // 3. Drafts Repository (Standard Legal Draft Templates - Accessible to All Roles)
  navItems.push({ route: 'drafts', label: 'Drafts', icon: '📝' });

  // 4. Documents Vault (Administrative / Legal privilege)
  if (authService.hasPermission(PERMISSIONS.DELETE_DOCUMENTS) || authService.hasPermission(PERMISSIONS.APPROVE_DOCUMENTS)) {
    navItems.push({ route: 'documents', label: 'Documents Vault', icon: '📁' });
  }

  // 4. Document Database / Department Docs
  if (authService.hasPermission(PERMISSIONS.VIEW_DOCUMENTS)) {
    if (authService.hasPermission(PERMISSIONS.ASSIGN_REQUESTS) || authService.isChairman()) {
      navItems.push({ route: 'departments', label: 'Document Database', icon: '🗄️' });
    } else {
      navItems.push({ route: 'department-docs', label: `${deptName} Documents`, icon: '📁' });
    }
  }

  // 5. Calendar (Requires request planning/editing)
  if (authService.hasPermission(PERMISSIONS.VIEW_REQUESTS) && authService.hasPermission(PERMISSIONS.EDIT_REQUESTS)) {
    navItems.push({ route: 'calendar', label: 'Calendar', icon: '📅' });
  }

  // 6. Access Management / Approvals
  if (authService.hasPermission(PERMISSIONS.MANAGE_USERS) || authService.hasPermission(PERMISSIONS.MANAGE_ROLES)) {
    navItems.push({ route: 'access', label: 'Access Requests', icon: '🔐' });
  } else {
    navItems.push({ route: 'access', label: 'Access Management', icon: '🔐' });
  }

  // 7. Create Request (Only users with CREATE_REQUESTS mutation permission)
  if (authService.hasPermission(PERMISSIONS.CREATE_REQUESTS) && !authService.hasPermission(PERMISSIONS.ASSIGN_REQUESTS)) {
    navItems.push({ route: 'create-request', label: 'Create Request', icon: '➕', highlight: true });
  }

  return `
    <aside id="app-sidebar" class="sidebar" style="
      width: ${isCollapsed ? '72px' : '250px'};
      background: #0F172A;
      color: #F8FAFC;
      display: flex;
      flex-direction: column;
      height: 100vh;
      position: fixed;
      left: 0;
      top: 0;
      z-index: 100;
      border-right: 1px solid #1E293B;
      transition: width 0.2s cubic-bezier(0.16, 1, 0.3, 1);
    ">
      <!-- Sidebar Header & Exact Logo (No white background) -->
      <div style="
        height: 60px;
        padding: 0 16px;
        display: flex;
        align-items: center;
        justify-content: ${isCollapsed ? 'center' : 'space-between'};
        border-bottom: 1px solid #1E293B;
      ">
        <div style="display: flex; align-items: center; gap: 10px; overflow: hidden; ${isCollapsed ? 'display: none;' : ''}">
          <img src="./assets/impacteers-logo.png" alt="Impacteers Logo" style="height: 28px; width: auto; display: block; flex-shrink: 0;" />
          <div style="overflow: hidden;">
            <div style="font-size: 13.5px; font-weight: 800; color: #FFFFFF; letter-spacing: -0.01em; white-space: nowrap; line-height: 1.1;">
              Impacteers DMS
            </div>
            <div style="font-size: 9.5px; color: #94A3B8; white-space: nowrap; margin-top: 2px;">Document Management System</div>
          </div>
        </div>
        ${isCollapsed
      ? `<img src="./assets/impacteers-logo.png" alt="Impacteers" style="height: 22px; width: auto; object-fit: contain;" />`
      : ''
    }

        <button id="sidebar-toggle-btn" title="Toggle Sidebar" style="
          background: transparent;
          border: 1px solid #334155;
          color: #94A3B8;
          border-radius: 6px;
          width: 26px;
          height: 26px;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          font-size: 11px;
          transition: all 0.15s ease;
        " onmouseover="this.style.borderColor='#60A5FA'; this.style.color='#FFFFFF';" onmouseout="this.style.borderColor='#334155'; this.style.color='#94A3B8';">
          ${isCollapsed ? '▶' : '◀'}
        </button>
      </div>

      <!-- Navigation Links -->
      <div style="flex: 1; overflow-y: auto; padding: 14px 10px; display: flex; flex-direction: column; gap: 5px;">
        ${navItems
      .map(item => {
        const isActive = activeRoute === item.route;
        return `
            <a href="#/${item.route}" class="nav-item ${isActive ? 'active' : ''}" style="
              display: flex;
              align-items: center;
              gap: 12px;
              padding: 9px 12px;
              border-radius: 8px;
              color: ${isActive ? '#FFFFFF' : item.highlight ? '#60A5FA' : '#94A3B8'};
              background: ${isActive ? 'linear-gradient(135deg, #2563EB, #1D4ED8)' : item.highlight ? 'rgba(37, 99, 235, 0.14)' : 'transparent'};
              box-shadow: ${isActive ? '0 4px 12px rgba(37, 99, 235, 0.3)' : 'none'};
              text-decoration: none;
              font-size: 13px;
              font-weight: ${isActive || item.highlight ? '700' : '500'};
              transition: all 0.15s ease;
            " onmouseover="if(!${isActive}) { this.style.background='#1E293B'; this.style.color='#FFFFFF'; }"
               onmouseout="if(!${isActive}) { this.style.background='${item.highlight ? 'rgba(37, 99, 235, 0.14)' : 'transparent'}'; this.style.color='${item.highlight ? '#60A5FA' : '#94A3B8'}'; }">
              <span style="font-size: 16px; min-width: 22px; text-align: center;">${item.icon}</span>
              <span style="flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; ${isCollapsed ? 'display: none;' : ''}">
                ${item.label}
              </span>
              ${item.badge && item.badge > 0
            ? `<span style="font-size: 10px; background: #EF4444; color: #FFFFFF; min-width: 18px; height: 18px; padding: 0 4px; border-radius: 9999px; display: flex; align-items: center; justify-content: center; font-weight: 700; ${isCollapsed ? 'position: absolute; right: 6px; top: 6px;' : ''}">${item.badge}</span>`
            : ''
          }
            </a>
          `;
      })
      .join('')}
      </div>

      <!-- User info & Logout in sidebar footer -->
      <div style="
        padding: 12px 14px;
        border-top: 1px solid #1E293B;
        background: #090D16;
      ">
        <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px;">
          <div style="display: flex; align-items: center; gap: 10px; overflow: hidden;">
            <div style="
              width: 32px;
              height: 32px;
              border-radius: 8px;
              background: linear-gradient(135deg, #1E293B, #334155);
              border: 1px solid #475569;
              color: #60A5FA;
              font-weight: 700;
              display: flex;
              align-items: center;
              justify-content: center;
              font-size: 12px;
              flex-shrink: 0;
            ">${user.avatar || 'U'}</div>
            <div style="flex: 1; overflow: hidden; ${isCollapsed ? 'display: none;' : ''}">
              <div style="font-size: 12.5px; font-weight: 700; color: #F8FAFC; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                ${user.name}
              </div>
              <div style="font-size: 10.5px; color: #60A5FA; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                ${user.roleLabel || user.tagline}
              </div>
            </div>
          </div>
          <button 
            type="button"
            onclick="window.confirmLogout()"
            title="Sign out of DMS"
            style="
              background: transparent;
              border: 1px solid #334155;
              border-radius: 6px;
              color: #EF4444;
              width: 28px;
              height: 28px;
              display: flex;
              align-items: center;
              justify-content: center;
              cursor: pointer;
              font-size: 13px;
              flex-shrink: 0;
              transition: all 0.15s ease;
              ${isCollapsed ? 'display: none;' : ''}
            "
            onmouseover="this.style.background='rgba(239,68,68,0.15)'; this.style.borderColor='#EF4444';"
            onmouseout="this.style.background='transparent'; this.style.borderColor='#334155';"
          >
            🚪
          </button>
        </div>
      </div>
    </aside>
  `;
}
