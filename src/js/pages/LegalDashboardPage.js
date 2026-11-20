/**
 * Impacteers Legal docs
 * Legal Manager Dashboard (Monisha)
 */

import { requestService } from '../services/requestService.js';
import { REQUEST_STATUSES, REQUEST_PRIORITIES } from '../constants.js';

export function renderLegalDashboardPage() {
  const allRequests = requestService.getRequests();
  const todayStr = new Date().toISOString().split('T')[0];
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';

  const newRequests = allRequests.filter(r => r.status === 'PENDING_ACCEPTANCE' || r.status === 'RESCHEDULED');
  const inProgress = allRequests.filter(r => r.status === 'ACCEPTED' || r.status === 'UNDER_LEGAL_REVIEW' || r.status === 'BUSINESS_ACTION_REQUIRED' || r.status === 'FINAL_DOCUMENT_REQUIRED');
  const dueToday = allRequests.filter(r => r.currentDueDate === todayStr && r.status !== 'COMPLETED' && r.status !== 'REJECTED');
  const overdue = allRequests.filter(r => r.currentDueDate && r.currentDueDate < todayStr && r.status !== 'COMPLETED' && r.status !== 'REJECTED');
  const completed = allRequests.filter(r => r.status === 'COMPLETED');

  return `
    <div class="content-container">
      <!-- Welcome Header Banner -->
      <div style="
        background: linear-gradient(135deg, #0F172A 0%, #1E293B 100%);
        border-radius: 14px;
        padding: 22px 26px;
        color: #FFFFFF;
        margin-bottom: 22px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        box-shadow: 0 4px 15px rgba(15, 23, 42, 0.08);
        flex-wrap: wrap;
      ">
        <div style="display: flex; align-items: center; gap: 16px;">
          <div style="
            width: 48px;
            height: 48px;
            border-radius: 12px;
            background: rgba(37, 99, 235, 0.25);
            border: 1px solid rgba(59, 130, 246, 0.4);
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 24px;
          ">
            ⚖️
          </div>
          <div>
            <h1 style="font-size: 22px; font-weight: 800; color: #F8FAFC; letter-spacing: -0.02em; margin: 0;">
              ${greeting}, Monisha
            </h1>
            <p style="font-size: 13px; color: #94A3B8; margin-top: 3px;">
              Legal Manager • Full Control over Agreements, Multi-Department Sharing & Request Triage
            </p>
          </div>
        </div>

        <!-- Quick Action Buttons on Header -->
        <div style="display: flex; gap: 10px; align-items: center; flex-wrap: wrap;">
          <button 
            class="btn btn-primary btn-sm" 
            onclick="window.location.hash='#/documents'; setTimeout(() => { const b = document.getElementById('btn-vault-add-doc'); if (b) b.click(); }, 120);"
            style="font-size: 12.5px; padding: 8px 14px; font-weight: 700; background: linear-gradient(135deg, #2563EB, #1D4ED8); box-shadow: 0 4px 12px rgba(37, 99, 235, 0.35);"
          >
            📁 + Add Document to Vault
          </button>
          <a 
            href="#/requests" 
            class="btn btn-secondary btn-sm"
            style="font-size: 12.5px; padding: 8px 14px; font-weight: 600; background: rgba(255, 255, 255, 0.1); border-color: rgba(255, 255, 255, 0.2); color: #F8FAFC;"
            onmouseover="this.style.background='rgba(255, 255, 255, 0.2)'"
            onmouseout="this.style.background='rgba(255, 255, 255, 0.1)'"
          >
            Requests Queue (${newRequests.length}) →
          </a>
        </div>
      </div>

      <!-- 5 Key Action Cards -->
      <div class="kpi-grid" style="margin-bottom: 22px;">
        <div class="kpi-card" onclick="window.location.hash='#/requests'" style="border-top: 3px solid #2563EB; cursor: pointer;">
          <div class="kpi-card-header">
            <span class="kpi-title">New Requests</span>
            <div class="kpi-icon-wrapper" style="background: #EFF6FF; color: #1D4ED8;">📥</div>
          </div>
          <div class="kpi-value" style="color: ${newRequests.length > 0 ? '#1D4ED8' : '#0F172A'};">${newRequests.length}</div>
          <div class="kpi-subtext">Waiting for acceptance</div>
        </div>

        <div class="kpi-card" onclick="window.location.hash='#/requests'" style="border-top: 3px solid #7C3AED; cursor: pointer;">
          <div class="kpi-card-header">
            <span class="kpi-title">In Progress</span>
            <div class="kpi-icon-wrapper" style="background: #FAF5FF; color: #7C3AED;">⚙️</div>
          </div>
          <div class="kpi-value" style="color: #7C3AED;">${inProgress.length}</div>
          <div class="kpi-subtext">Under active review</div>
        </div>

        <div class="kpi-card" onclick="window.location.hash='#/requests'" style="border-top: 3px solid #F59E0B; cursor: pointer;">
          <div class="kpi-card-header">
            <span class="kpi-title">Due Today</span>
            <div class="kpi-icon-wrapper" style="background: #FFFBEB; color: #B45309;">⏳</div>
          </div>
          <div class="kpi-value" style="color: ${dueToday.length > 0 ? '#B45309' : '#0F172A'};">${dueToday.length}</div>
          <div class="kpi-subtext">Target turnaround today</div>
        </div>

        <div class="kpi-card" onclick="window.location.hash='#/requests'" style="border-top: 3px solid #DC2626; cursor: pointer;">
          <div class="kpi-card-header">
            <span class="kpi-title">Overdue</span>
            <div class="kpi-icon-wrapper" style="background: #FFF1F2; color: #BE123C;">🚨</div>
          </div>
          <div class="kpi-value" style="color: ${overdue.length > 0 ? '#BE123C' : '#0F172A'};">${overdue.length}</div>
          <div class="kpi-subtext">Past target date</div>
        </div>

        <div class="kpi-card" onclick="window.location.hash='#/documents'" style="border-top: 3px solid #10B981; cursor: pointer;">
          <div class="kpi-card-header">
            <span class="kpi-title">Completed & Vault</span>
            <div class="kpi-icon-wrapper" style="background: #ECFDF5; color: #047857;">✓</div>
          </div>
          <div class="kpi-value" style="color: #047857;">${completed.length}</div>
          <div class="kpi-subtext">Stored in repository</div>
        </div>
      </div>

      <!-- Actionable Requests Queue -->
      <div class="enterprise-card" style="box-shadow: 0 2px 8px rgba(0,0,0,0.04); border-radius: 12px; overflow: hidden;">
        <div class="enterprise-card-header" style="display: flex; justify-content: space-between; align-items: center; padding: 14px 20px;">
          <div class="enterprise-card-title" style="font-size: 14px; font-weight: 700; color: #0F172A; display: flex; align-items: center; gap: 8px;">
            <span>📥</span>
            <span>Legal Requests Requiring Action (${newRequests.length + inProgress.length})</span>
          </div>
          <a href="#/requests" style="font-size: 12px; color: #2563EB; font-weight: 600; text-decoration: none;">
            View Full Queue →
          </a>
        </div>
        <div class="table-responsive">
          <table class="enterprise-table" style="width: 100%; border-collapse: collapse;">
            <thead>
              <tr style="background: #F8FAFC; border-bottom: 1px solid #E2E8F0;">
                <th style="padding: 10px 16px; font-size: 11.5px; font-weight: 700; color: #475569; text-transform: uppercase;">Ticket ID</th>
                <th style="padding: 10px 16px; font-size: 11.5px; font-weight: 700; color: #475569; text-transform: uppercase;">Title</th>
                <th style="padding: 10px 16px; font-size: 11.5px; font-weight: 700; color: #475569; text-transform: uppercase;">Department</th>
                <th style="padding: 10px 16px; font-size: 11.5px; font-weight: 700; color: #475569; text-transform: uppercase;">Requested By</th>
                <th style="padding: 10px 16px; font-size: 11.5px; font-weight: 700; color: #475569; text-transform: uppercase;">Required By</th>
                <th style="padding: 10px 16px; font-size: 11.5px; font-weight: 700; color: #475569; text-transform: uppercase;">Status</th>
                <th style="padding: 10px 16px; font-size: 11.5px; font-weight: 700; color: #475569; text-transform: uppercase; text-align: right;">Action</th>
              </tr>
            </thead>
            <tbody>
              ${
                allRequests.length === 0
                  ? '<tr><td colspan="7" style="text-align: center; padding: 40px; color: #94A3B8;">No requests in queue.</td></tr>'
                  : allRequests
                      .slice(0, 8)
                      .map(r => {
                        const statusObj = REQUEST_STATUSES[r.status] || { label: r.status, badgeClass: 'badge-blue' };
                        const prio = REQUEST_PRIORITIES[r.priority] || { label: r.priority || 'Medium', icon: '⚡' };
                        return `
                        <tr style="border-bottom: 1px solid #F1F5F9; transition: background 0.1s ease;" onmouseover="this.style.background='#F8FAFC'" onmouseout="this.style.background='transparent'">
                          <td style="padding: 12px 16px; vertical-align: middle;">
                            <a href="#/requests/${r.id}" style="font-family: var(--font-mono); font-weight: 700; color: #2563EB; text-decoration: none; font-size: 12.5px;">
                              ${r.requestId}
                            </a>
                          </td>
                          <td style="padding: 12px 16px; vertical-align: middle; font-weight: 600; color: #0F172A; font-size: 13px;">
                            <div style="display: flex; align-items: center; gap: 6px;">
                              <span>${prio.icon}</span>
                              <span>${r.title}</span>
                            </div>
                          </td>
                          <td style="padding: 12px 16px; vertical-align: middle;">
                            <span class="badge badge-slate" style="font-size: 11px;">🏢 ${r.departmentName}</span>
                          </td>
                          <td style="padding: 12px 16px; vertical-align: middle; font-size: 12px; color: #334155;">
                            ${r.requestorName}
                          </td>
                          <td style="padding: 12px 16px; vertical-align: middle; font-family: var(--font-mono); font-size: 12px; font-weight: 600; color: #0F172A;">
                            ${r.currentDueDate}
                          </td>
                          <td style="padding: 12px 16px; vertical-align: middle;">
                            <span class="badge ${statusObj.badgeClass}" style="font-size: 11px;">${statusObj.label}</span>
                          </td>
                          <td style="padding: 12px 16px; vertical-align: middle; text-align: right;">
                            <a href="#/requests/${r.id}" class="btn btn-secondary btn-sm" style="padding: 4px 10px; font-size: 11.5px; font-weight: 600;">
                              Review Ticket →
                            </a>
                          </td>
                        </tr>
                      `;
                      })
                      .join('')
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}
