/**
 * Impacteers DMS - Enterprise Legal Contract Lifecycle Management (CLM)
 * Complete 9-Stage Legal Lifecycle & 6-Tab Workspace Center
 */

import { authService } from '../services/authService.js';
import { requestService } from '../services/requestService.js';
import { REQUEST_STATUSES, REQUEST_PRIORITIES, PERMISSIONS, WORKFLOW_STAGES } from '../constants.js';
import { auditService } from '../services/auditService.js';

export function renderRequestDetailPage(requestId) {
  let req;
  try {
    req = requestService.getRequestById(requestId);
  } catch (err) {
    return `
      <div class="content-container">
        <div style="padding: 48px; text-align: center; background: #FFF1F2; border-radius: 12px; border: 1px solid #FECDD3;">
          <h2 style="color: #BE123C; font-size: 18px;">Access Denied</h2>
          <p style="color: #9F1239; margin-top: 6px;">${err.message}</p>
          <a href="#/dashboard" class="btn btn-primary btn-sm" style="margin-top: 14px;">Return to Dashboard</a>
        </div>
      </div>
    `;
  }

  if (!req) {
    return `
      <div class="content-container">
        <div style="padding: 48px; text-align: center; background: #FFFFFF; border-radius: 12px; border: 1px solid #E2E8F0;">
          <h2>Request Not Found</h2>
          <a href="#/dashboard" class="btn btn-primary btn-sm" style="margin-top: 14px;">Return to Dashboard</a>
        </div>
      </div>
    `;
  }

  const user = authService.getCurrentUser();
  if (!user) return '';

  const isLegal = authService.isLegalManager();
  const isChairman = authService.isChairman();
  const isRequestor = req.requestorId === user.id;

  const statusObj = REQUEST_STATUSES[req.status] || { label: req.status, badgeClass: 'badge-blue' };
  const priorityObj = REQUEST_PRIORITIES[req.priority] || { label: req.priority || 'Standard Priority', badgeClass: 'badge-blue', icon: '⚡' };

  // Calculate Overdue / Approaching Deadline Status
  const todayStr = new Date().toISOString().split('T')[0];
  const isOverdue = req.currentDueDate < todayStr && req.status !== 'COMPLETED';
  const isDueToday = req.currentDueDate === todayStr && req.status !== 'COMPLETED';

  // Counts for tabs
  const docCount = (req.documentVersions || []).length;
  const clauseCount = (req.clauseObservations || []).length;
  const openClauses = (req.clauseObservations || []).filter(c => c.status === 'OPEN').length;
  const commentCount = (req.comments || []).length;
  const auditLogs = auditService.getLogsForTarget(req.requestId) || [];
  const participantsCount = (req.participants || []).length;

  return `
    <div class="content-container" style="max-width: 1280px; padding: 20px 24px;">
      
      <!-- Top Breadcrumbs & Contextual Actions -->
      <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px; flex-wrap: wrap; gap: 12px;">
        <div style="display: flex; align-items: center; gap: 8px; font-size: 13px; color: #64748B;">
          <a href="#/requests" style="color: #2563EB; text-decoration: none; font-weight: 500;">Legal Requests</a>
          <span>/</span>
          <span class="badge badge-slate" style="font-size: 11.5px;">${req.departmentName}</span>
          <span>/</span>
          <span style="font-family: var(--font-mono); font-weight: 700; color: #0F172A;">${req.requestId}</span>
          ${req.contractId ? `<span style="font-family: var(--font-mono); font-size: 11.5px; background: #F1F5F9; padding: 2px 6px; border-radius: 4px; color: #475569;">(${req.contractId})</span>` : ''}
        </div>

        <!-- Role Action Bar -->
        ${isChairman
          ? `<span class="badge badge-slate" style="font-size: 12px; padding: 6px 12px;">👁️ Executive View-Only Mode</span>`
          : `<div style="display: flex; gap: 8px; flex-wrap: wrap;" id="request-top-actions">
                ${renderHeaderActionButtons(req, isLegal, isRequestor)}
              </div>`
        }
      </div>

      <!-- Overdue or Deadline Warning Alert (if applicable) -->
      ${isOverdue
        ? `
        <div style="background: #FFF1F2; border: 1px solid #FECDD3; border-left: 4px solid #E11D48; border-radius: 8px; padding: 12px 16px; margin-bottom: 16px; display: flex; align-items: center; justify-content: space-between;">
          <div style="display: flex; align-items: center; gap: 10px;">
            <span style="font-size: 20px;">🚨</span>
            <div>
              <strong style="color: #BE123C; font-size: 13.5px;">Target Completion Deadline Passed</strong>
              <div style="color: #9F1239; font-size: 12px;">This request was scheduled for completion on <strong>${req.currentDueDate}</strong>. Please expedite review or propose a revised timeline.</div>
            </div>
          </div>
          ${isLegal ? `<button class="btn btn-secondary btn-sm" onclick="window.legalRescheduleRequest('${req.id}')" style="font-size: 11.5px;">⏱️ Propose Reschedule</button>` : ''}
        </div>
      `
        : isDueToday
          ? `
        <div style="background: #FFFBEB; border: 1px solid #FDE68A; border-left: 4px solid #F59E0B; border-radius: 8px; padding: 12px 16px; margin-bottom: 16px; display: flex; align-items: center; gap: 10px;">
          <span style="font-size: 20px;">⚡</span>
          <div>
            <strong style="color: #92400E; font-size: 13.5px;">Required Completion Due Today (${req.currentDueDate})</strong>
            <div style="color: #78350F; font-size: 12px;">Standard SLA target matures today. Action required to complete review before close of business.</div>
          </div>
        </div>
      `
          : ''
      }

      <!-- Part 2: Request Header & Summary Card -->
      <div style="background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 12px; padding: 22px 24px; margin-bottom: 20px; box-shadow: 0 1px 3px rgba(0,0,0,0.03);">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 20px; flex-wrap: wrap;">
          
          <div style="flex: 1; min-width: 280px;">
            <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 10px; flex-wrap: wrap;">
              <span style="font-family: var(--font-mono); font-size: 13px; font-weight: 700; color: #2563EB; background: #EFF6FF; padding: 3px 10px; border-radius: 6px; border: 1px solid #BFDBFE;">
                ${req.requestId}
              </span>
              <span class="badge ${statusObj.badgeClass}" style="font-size: 12px; font-weight: 600; padding: 3px 10px;">
                ${statusObj.label}
              </span>
              <span class="badge ${priorityObj.badgeClass}" style="font-size: 12px; font-weight: 600; padding: 3px 10px;">
                ${priorityObj.icon || '⚡'} ${priorityObj.label}
              </span>
              <span class="badge badge-slate" style="font-size: 12px;">${req.requestType}</span>
            </div>
            
            <h1 style="font-size: 22px; font-weight: 800; color: #0F172A; margin: 0 0 8px 0; line-height: 1.3;">
              ${req.title}
            </h1>

            <div style="display: flex; align-items: center; gap: 16px; font-size: 12.5px; color: #64748B; flex-wrap: wrap; margin-top: 8px;">
              <span><strong>Department:</strong> <span style="color: #0F172A;">${req.departmentName}</span></span>
              <span>•</span>
              <span><strong>Requested By:</strong> <span style="color: #0F172A;">${req.requestorName} (${req.requestorRole || 'Business User'})</span></span>
              <span>•</span>
              <span><strong>Submitted:</strong> <span style="color: #0F172A;">${new Date(req.createdAt).toLocaleDateString()}</span></span>
            </div>
          </div>

          <!-- Header Right Metric: Target Due Date & Assigned Counsel -->
          <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 10px; padding: 14px 18px; text-align: right; min-width: 200px;">
            <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #64748B;">Target Completion Date</div>
            <div style="font-family: var(--font-mono); font-size: 20px; font-weight: 800; color: ${isOverdue ? '#BE123C' : '#B45309'}; margin: 4px 0;">
              ${req.currentDueDate}
            </div>
            <div style="font-size: 11.5px; color: #475569; display: flex; align-items: center; justify-content: flex-end; gap: 5px;">
              <span>Assigned Counsel:</span>
              <strong style="color: #2563EB;">⚖️ ${req.assignedLegalName}</strong>
            </div>
          </div>

        </div>
      </div>

      <!-- Part 3: Jira-Style Horizontal Workflow Progress Tracker (9 CLM Stages) -->
      ${renderWorkflowTracker(req)}

      <!-- Active Reschedule Banner (If proposal pending) -->
      ${renderRescheduleProposalBanner(req, isLegal, isChairman)}

      <!-- Part 12: 6 Main Workspace Tabs (Section 12) -->
      <div class="request-nav-tabs" id="request-detail-tabs">
        <button class="request-tab-btn active" data-tab="tab-overview">
          📁 Overview & Scope
        </button>
        <button class="request-tab-btn" data-tab="tab-documents">
          📄 Documents & Versions
          <span class="request-tab-badge">${docCount}</span>
        </button>
        <button class="request-tab-btn" data-tab="tab-legal-review">
          ⚖️ Legal Review & Clauses
          <span class="request-tab-badge" style="${openClauses > 0 ? 'background: #FFF1F2; color: #BE123C;' : ''}">
            ${clauseCount} ${openClauses > 0 ? `(${openClauses} open)` : ''}
          </span>
        </button>
        <button class="request-tab-btn" data-tab="tab-communication">
          💬 Communication / Conversation
          <span class="request-tab-badge">${commentCount}</span>
        </button>
        <button class="request-tab-btn" data-tab="tab-approvals-signatures">
          ✍️ Approvals & Signatures
          <span class="request-tab-badge" style="${req.signatures?.isFullyExecuted ? 'background: #ECFDF5; color: #047857;' : ''}">
            ${req.signatures?.isFullyExecuted ? '✓ Executed' : (req.signatures?.client?.status === 'SIGNED' || req.signatures?.company?.status === 'SIGNED') ? '1/2 Signed' : 'Pending'}
          </span>
        </button>
        <button class="request-tab-btn" data-tab="tab-activity-audit">
          ⏱️ Activity & Audit History
          <span class="request-tab-badge">${auditLogs.length + (req.workflowStages || []).length}</span>
        </button>
      </div>

      <!-- Main Two-Column Layout -->
      <div class="grid-2-1-col" style="gap: 24px;">
        
        <!-- Left Main Area (Tab Content) -->
        <div>
          
          <!-- TAB 1: OVERVIEW -->
          <div id="tab-overview" class="tab-pane active">
            
            <!-- Request Description Card -->
            <div class="enterprise-card" style="margin-bottom: 20px;">
              <div class="enterprise-card-header">
                <div class="enterprise-card-title">
                  <span>📝</span>
                  <span>Request Scope & Business Context</span>
                </div>
              </div>
              <div style="padding: 18px; font-size: 13.5px; line-height: 1.6; color: #1E293B;">
                ${(req.description || '').replace(/\n/g, '<br/>')}
              </div>
            </div>

            <!-- Contracting Parties & Key Terms Card -->
            <div class="enterprise-card" style="margin-bottom: 20px;">
              <div class="enterprise-card-header">
                <div class="enterprise-card-title">
                  <span>🤝</span>
                  <span>Contracting Parties & Key Commercial Terms</span>
                </div>
              </div>
              <div style="padding: 18px;">
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 16px;">
                  <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 14px;">
                    <div style="font-size: 11px; font-weight: 700; color: #64748B; text-transform: uppercase;">Counterparty / Client</div>
                    <div style="font-size: 14px; font-weight: 700; color: #0F172A; margin: 4px 0;">${req.signatures?.client?.counterpartyName || req.title + ' Counterparty'}</div>
                    <div style="font-size: 12px; color: #64748B;">Signatory: <strong>${req.signatures?.client?.signatoryName || 'Authorized Signatory'}</strong></div>
                  </div>

                  <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 14px;">
                    <div style="font-size: 11px; font-weight: 700; color: #64748B; text-transform: uppercase;">Impacteers Contracting Entity</div>
                    <div style="font-size: 14px; font-weight: 700; color: #0F172A; margin: 4px 0;">${req.signatures?.company?.companyName || 'Impacteers Club Private Limited'}</div>
                    <div style="font-size: 12px; color: #64748B;">Department: <strong>${req.departmentName}</strong> • Lead: <strong>${req.requestorName}</strong></div>
                  </div>
                </div>

                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; margin-top: 14px;">
                  <div style="border: 1px solid #F1F5F9; border-radius: 6px; padding: 10px 12px;">
                    <div style="font-size: 11px; color: #64748B;">Contract Reference</div>
                    <div style="font-family: var(--font-mono); font-weight: 700; color: #2563EB;">${req.contractId || req.requestId}</div>
                  </div>
                  <div style="border: 1px solid #F1F5F9; border-radius: 6px; padding: 10px 12px;">
                    <div style="font-size: 11px; color: #64748B;">Effective Date</div>
                    <div style="font-weight: 600; color: #0F172A;">${req.signatures?.effectiveDate || 'Upon Execution'}</div>
                  </div>
                  <div style="border: 1px solid #F1F5F9; border-radius: 6px; padding: 10px 12px;">
                    <div style="font-size: 11px; color: #64748B;">Expiry / Term</div>
                    <div style="font-weight: 600; color: #0F172A;">${req.signatures?.expiryDate || '12 Months SLA'}</div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Lifecycle Milestones Summary Card -->
            <div class="enterprise-card">
              <div class="enterprise-card-header">
                <div class="enterprise-card-title">
                  <span>⏱️</span>
                  <span>SLA & Lifecycle Progress Milestones</span>
                </div>
              </div>
              <div style="padding: 18px;">
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 14px;">
                  <div style="border-left: 3px solid #3B82F6; padding-left: 12px;">
                    <div style="font-size: 11px; color: #64748B;">1. Submission</div>
                    <div style="font-size: 13.5px; font-weight: 700; color: #0F172A;">${new Date(req.createdAt).toLocaleDateString()}</div>
                    <div style="font-size: 11.5px; color: #64748B;">By ${req.requestorName}</div>
                  </div>

                  <div style="border-left: 3px solid ${req.acceptanceDetails ? '#10B981' : '#F59E0B'}; padding-left: 12px;">
                    <div style="font-size: 11px; color: #64748B;">2. Legal Acceptance</div>
                    <div style="font-size: 13.5px; font-weight: 700; color: #0F172A;">
                      ${req.acceptanceDetails ? new Date(req.acceptanceDetails.acceptedAt).toLocaleDateString() : 'Pending Triage'}
                    </div>
                    <div style="font-size: 11.5px; color: #64748B;">Counsel: ${req.assignedLegalName}</div>
                  </div>

                  <div style="border-left: 3px solid ${isOverdue ? '#BE123C' : '#3B82F6'}; padding-left: 12px;">
                    <div style="font-size: 11px; color: #64748B;">3. Committed SLA</div>
                    <div style="font-size: 13.5px; font-weight: 700; color: ${isOverdue ? '#BE123C' : '#0F172A'};">
                      ${req.currentDueDate}
                    </div>
                    <div style="font-size: 11.5px; color: ${isOverdue ? '#BE123C' : '#64748B'};">
                      ${isOverdue ? 'Overdue Deadline' : 'On Track'}
                    </div>
                  </div>

                  <div style="border-left: 3px solid ${req.status === 'COMPLETED' ? '#10B981' : '#CBD5E1'}; padding-left: 12px;">
                    <div style="font-size: 11px; color: #64748B;">4. Final Archiving</div>
                    <div style="font-size: 13.5px; font-weight: 700; color: #0F172A;">
                      ${req.status === 'COMPLETED' ? '✓ Central Vault' : 'In Progress'}
                    </div>
                    <div style="font-size: 11.5px; color: #64748B;">Stage 9 Destination</div>
                  </div>
                </div>
              </div>
            </div>

          </div>

          <!-- TAB 2: DOCUMENTS & VERSIONS -->
          <div id="tab-documents" class="tab-pane" style="display: none;">
            
            <div class="enterprise-card" style="margin-bottom: 20px;">
              <div class="enterprise-card-header" style="flex-wrap: wrap; gap: 8px;">
                <div class="enterprise-card-title">
                  <span>📁</span>
                  <span>Document Workspace & Version History (${docCount} Versions)</span>
                </div>
                <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                  <button class="btn btn-secondary btn-sm" id="btn-compare-versions">
                    ⚖️ Compare Versions / Redline Diff
                  </button>
                  ${isLegal && req.status !== 'COMPLETED'
                    ? `<button class="btn btn-primary btn-sm" id="btn-upload-reviewed-doc">+ Upload Legal Draft</button>`
                    : ''
                  }
                  ${!isLegal && !isChairman && (req.status === 'CHANGES_REQUESTED' || req.status === 'PENDING_BUSINESS_CLARIFICATION')
                    ? `<button class="btn btn-primary btn-sm" id="btn-upload-revised-doc">+ Upload Revised Document</button>`
                    : ''
                  }
                </div>
              </div>

              <div style="padding: 16px;">
                
                <!-- 5 Document Categories Summary Cards (Section 4) -->
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; margin-bottom: 18px;">
                  ${renderCategoryCard('A. Original Intake', req.attachedDocument ? req.attachedDocument.name : 'No original file', req.requestorName, 'ORIGINAL', !!req.attachedDocument)}
                  ${renderCategoryCard('B. Legal Drafts', req.reviewedDocument ? req.reviewedDocument.name : 'Awaiting review draft', 'Monisha (Legal)', 'LEGAL_DRAFT', !!req.reviewedDocument)}
                  ${renderCategoryCard('C. Revised Versions', getLatestRevisedName(req), req.requestorName, 'REVISED', hasRevisedDocs(req))}
                  ${renderCategoryCard('D. Final Approved', getApprovedDraftName(req), 'Monisha (Legal)', 'FINAL_APPROVED', isApprovedDraftPresent(req))}
                  ${renderCategoryCard('E. Final Executed', req.finalDocument ? req.finalDocument.name : 'Awaiting bilateral signing', req.finalDocument ? req.finalDocument.uploadedBy : 'Signatories', 'FINAL_SIGNED', !!req.finalDocument)}
                </div>

                <!-- Complete Document Version Control Table (v1.0 - v6.0+) -->
                <div style="overflow-x: auto; border: 1px solid #E2E8F0; border-radius: 8px;">
                  <table class="doc-version-table">
                    <thead>
                      <tr>
                        <th>Version</th>
                        <th>Category</th>
                        <th>Document Name</th>
                        <th>Size</th>
                        <th>Uploaded By</th>
                        <th>Date & Time</th>
                        <th>Status / Change Notes</th>
                        <th style="text-align: right;">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${renderDocumentVersionRows(req)}
                    </tbody>
                  </table>
                </div>

              </div>
            </div>

          </div>

          <!-- TAB 3: LEGAL REVIEW & CLAUSES -->
          <div id="tab-legal-review" class="tab-pane" style="display: none;">
            
            <!-- Legal Review Summary Workspace -->
            <div class="enterprise-card" style="margin-bottom: 20px; border-left: 4px solid #2563EB;">
              <div class="enterprise-card-header" style="flex-wrap: wrap; gap: 8px;">
                <div class="enterprise-card-title">
                  <span>⚖️</span>
                  <span>Legal Review Workspace (Stage 3 & 4)</span>
                </div>
                ${isLegal && req.status !== 'COMPLETED'
                  ? `
                  <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                    ${req.status === 'ACCEPTED_PENDING_REVIEW'
                      ? `<button class="btn btn-primary btn-sm" onclick="window.legalStartSubstantiveReview('${req.id}')">⚡ Start Substantive Review</button>`
                      : ''
                    }
                    <button class="btn btn-secondary btn-sm" id="btn-add-clause-obs">+ Add Clause Observation</button>
                    <button class="btn btn-secondary btn-sm" id="btn-request-changes-modal">⚠️ Request Changes</button>
                    <button class="btn btn-primary btn-sm" id="btn-approve-doc-modal">✅ Approve Document</button>
                  </div>
                `
                  : ''
                }
              </div>
              <div style="padding: 16px;">
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 14px; margin-bottom: 14px;">
                  <div style="background: #F8FAFC; padding: 10px 14px; border-radius: 8px; border: 1px solid #E2E8F0;">
                    <div style="font-size: 11px; color: #64748B; font-weight: 600;">Assigned Counsel</div>
                    <div style="font-size: 13.5px; font-weight: 700; color: #0F172A; margin-top: 2px;">⚖️ ${req.assignedLegalName}</div>
                  </div>
                  <div style="background: #F8FAFC; padding: 10px 14px; border-radius: 8px; border: 1px solid #E2E8F0;">
                    <div style="font-size: 11px; color: #64748B; font-weight: 600;">Review Status</div>
                    <div style="font-size: 13.5px; font-weight: 700; color: #2563EB; margin-top: 2px;">${statusObj.label}</div>
                  </div>
                  <div style="background: #F8FAFC; padding: 10px 14px; border-radius: 8px; border: 1px solid #E2E8F0;">
                    <div style="font-size: 11px; color: #64748B; font-weight: 600;">Clause Observations</div>
                    <div style="font-size: 13.5px; font-weight: 700; color: ${openClauses > 0 ? '#BE123C' : '#047857'}; margin-top: 2px;">
                      ${clauseCount} Total (${openClauses} Open)
                    </div>
                  </div>
                  <div style="background: #F8FAFC; padding: 10px 14px; border-radius: 8px; border: 1px solid #E2E8F0;">
                    <div style="font-size: 11px; color: #64748B; font-weight: 600;">Substantive Review</div>
                    <div style="font-size: 13.5px; font-weight: 700; color: #0F172A; margin-top: 2px;">
                      ${req.substantiveReview?.isReviewStarted ? '✓ Active Review' : 'Pending Intake'}
                    </div>
                  </div>
                </div>

                <!-- 8 Critical Clauses Checklist (Stage 3 Section 6) -->
                <div style="margin-top: 20px; margin-bottom: 24px;">
                  <div style="font-size: 13px; font-weight: 700; color: #0F172A; margin-bottom: 12px; display: flex; align-items: center; justify-content: space-between;">
                    <span>🛡️ Critical Contract Clauses Checklist (Standard 8 Legal Pillars)</span>
                    <span style="font-size: 11.5px; color: #64748B; font-weight: 500;">Risk & Policy Governance</span>
                  </div>
                  ${renderClauseChecklist(req, isLegal)}
                </div>

                <!-- Structured Clause Observations List (Stage 4 Section 6) -->
                <div style="margin-top: 16px;">
                  <div style="font-size: 13px; font-weight: 700; color: #0F172A; margin-bottom: 12px; display: flex; align-items: center; justify-content: space-between;">
                    <span>Structured Clause Observations & Modification Requirements (${clauseCount})</span>
                    <span style="font-size: 11.5px; color: #64748B; font-weight: 500;">Bilateral Resolution Tracking</span>
                  </div>
                  
                  ${renderClauseObservations(req, isLegal, isChairman)}
                </div>

              </div>
            </div>

          </div>

          <!-- TAB 4: COMMUNICATION / CONVERSATION (STAGE 4) -->
          <div id="tab-communication" class="tab-pane tab-conversation" style="display: none;">
            
            <!-- Collaborators Card -->
            <div class="enterprise-card" style="margin-bottom: 18px;">
              <div class="enterprise-card-header" style="justify-content: space-between;">
                <div class="enterprise-card-title">
                  <span>👥</span>
                  <span>Active Discussion Collaborators & Stakeholders (${participantsCount})</span>
                </div>
                ${!isChairman && req.status !== 'COMPLETED'
                  ? `<button class="btn btn-secondary btn-sm" onclick="window.openAddCollaboratorModal('${req.id}')">+ Add Collaborator</button>`
                  : ''
                }
              </div>
              <div style="padding: 14px 18px;">
                <div style="font-size: 12px; color: #64748B; margin-bottom: 10px;">
                  Collaborators participate in discussion threads, clause resolution, and review drafting across departments.
                </div>
                <div style="display: flex; flex-wrap: wrap; gap: 8px;">
                  ${renderCollaboratorsList(req, isLegal)}
                </div>
              </div>
            </div>

            <!-- Email-Style Discussion Workspace -->
            <div class="enterprise-card">
              <div class="enterprise-card-header">
                <div class="enterprise-card-title">
                  <span>💬</span>
                  <span>Communication Workspace & Discussion Thread</span>
                </div>
              </div>
              <div style="padding: 16px;">
                
                <!-- Chat Feed -->
                <div style="display: flex; flex-direction: column; gap: 12px; margin-bottom: 20px;">
                  ${renderConversationFeed(req)}
                </div>

                <!-- Comment Composer -->
                ${!isChairman && req.status !== 'COMPLETED'
                  ? `
                  <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 14px;">
                    <div class="form-group" style="margin-bottom: 10px;">
                      <textarea id="ticket-comment-text" class="form-textarea" placeholder="Type a message, reply, observation, or business explanation..." style="min-height: 80px;"></textarea>
                    </div>
                    <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;">
                      ${isLegal
                        ? `
                        <label style="display: flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 600; color: #92400E; cursor: pointer;">
                          <input type="checkbox" id="comment-is-internal-checkbox" />
                          <span>🔒 Internal Legal Note (Legal Team Only - Hidden from Business)</span>
                        </label>
                      `
                        : `<div></div>`
                      }
                      <button class="btn btn-primary btn-sm" id="btn-submit-ticket-comment">
                        Send Comment
                      </button>
                    </div>
                  </div>
                `
                  : ''
                }

              </div>
            </div>

          </div>

          <!-- TAB 5: APPROVALS & SIGNATURES (STAGES 6, 7 & 8) -->
          <div id="tab-approvals-signatures" class="tab-pane" style="display: none;">
            
            <!-- Stage 6: Business Final Draft Confirmation Card -->
            <div class="enterprise-card" style="margin-bottom: 20px;">
              <div class="enterprise-card-header">
                <div class="enterprise-card-title">
                  <span>📋</span>
                  <span>Stage 6: Business Stakeholder Final Draft Confirmation</span>
                </div>
                ${req.businessConfirmation?.isValid
                  ? `<span class="badge badge-green">✓ Draft Confirmed</span>`
                  : `<span class="badge badge-orange">Confirmation Pending</span>`
                }
              </div>
              <div style="padding: 18px;">
                ${req.businessConfirmation?.isValid
                  ? `
                  <div style="background: #ECFDF5; border: 1px solid #A7F3D0; border-radius: 8px; padding: 14px; display: flex; align-items: flex-start; gap: 12px;">
                    <span style="font-size: 22px;">✅</span>
                    <div style="flex: 1;">
                      <strong style="color: #065F46; font-size: 13.5px;">Final Draft Confirmed & Locked for Execution</strong>
                      <div style="color: #047857; font-size: 12.5px; margin-top: 4px;">
                        Version: <strong>${req.businessConfirmation.confirmedVersion}</strong> • Confirmed by: <strong>${req.businessConfirmation.confirmedBy}</strong> on ${new Date(req.businessConfirmation.confirmedAt).toLocaleString()}
                      </div>
                      <div style="color: #065F46; font-size: 12px; margin-top: 6px; font-style: italic;">
                        "${req.businessConfirmation.remarks}"
                      </div>
                    </div>
                  </div>
                `
                  : `
                  <div>
                    ${req.businessConfirmation && !req.businessConfirmation.isValid
                      ? `
                      <div class="invalidation-alert">
                        <span>⚠️</span>
                        <div>
                          <strong>Prior Confirmation Invalidated:</strong> A new document revision was uploaded. Business stakeholders must re-confirm the final draft before Legal signs off.
                        </div>
                      </div>
                    `
                      : ''
                    }
                    <p style="font-size: 13px; color: #475569; margin-bottom: 14px;">
                      Before legal verification and signature execution, the business requester or department owner must formally confirm that commercial terms, service levels, and clause redlines in the latest draft are acceptable.
                    </p>
                    ${!isChairman && req.status !== 'COMPLETED'
                      ? `<button class="btn btn-primary btn-sm" id="btn-confirm-final-draft">📋 Confirm Final Draft</button>`
                      : ''
                    }
                  </div>
                `
                }
              </div>
            </div>

            <!-- Stage 7: Final Legal Verification Card -->
            <div class="enterprise-card" style="margin-bottom: 20px;">
              <div class="enterprise-card-header">
                <div class="enterprise-card-title">
                  <span>✅</span>
                  <span>Stage 7: Final Legal Verification & Pre-Execution Sign-Off</span>
                </div>
                ${req.legalVerification?.isApproved
                  ? `<span class="badge badge-green">✓ Legal Approved for Signature</span>`
                  : `<span class="badge badge-slate">Verification Pending</span>`
                }
              </div>
              <div style="padding: 18px;">
                ${req.legalVerification?.isApproved
                  ? `
                  <div style="background: #F0FDF4; border: 1px solid #BBF7D0; border-radius: 8px; padding: 14px;">
                    <div style="display: flex; align-items: center; justify-content: space-between;">
                      <strong style="color: #166534; font-size: 13.5px;">✓ Legal Clearance Granted for Bilateral Execution</strong>
                      <span class="badge badge-green">Verified by ${req.legalVerification.verifiedBy}</span>
                    </div>
                    <div style="font-size: 12px; color: #15803D; margin-top: 6px;">
                      ${req.legalVerification.notes}
                    </div>
                  </div>
                `
                  : `
                  <div>
                    <div style="font-size: 12.5px; color: #475569; margin-bottom: 12px;">
                      Pre-execution legal verification ensures contracting entities, pricing exhibits, schedules, dispute jurisdictions, and authorized signatory blocks match regulatory policies.
                    </div>
                    ${isLegal && req.status !== 'COMPLETED'
                      ? `
                      <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                        <button class="btn btn-primary btn-sm" id="btn-legal-approve-signature">✅ Approve Final Draft for Signature</button>
                        <button class="btn btn-secondary btn-sm" id="btn-return-modifications">↩️ Return for Modifications</button>
                      </div>
                    `
                      : `<div style="font-size: 12px; color: #64748B;">Awaiting Legal Counsel sign-off.</div>`
                    }
                  </div>
                `
                }
              </div>
            </div>

            <!-- Stage 8: Dual Signature Management Workspace (Section 10) -->
            <div class="enterprise-card" style="margin-bottom: 20px;">
              <div class="enterprise-card-header">
                <div class="enterprise-card-title">
                  <span>✍️</span>
                  <span>Stage 8: Dual Signature Tracking (Client & Company)</span>
                </div>
                ${req.signatures?.isFullyExecuted
                  ? `<span class="badge badge-green">✓ Fully Executed</span>`
                  : `<span class="badge badge-amber">Signatures In Progress</span>`
                }
              </div>
              <div style="padding: 18px;">
                
                <!-- Dual Signature Grid -->
                <div class="signature-grid">
                  
                  <!-- Party 1: Client Signature Card -->
                  <div class="signature-party-card ${req.signatures?.client?.status === 'SIGNED' ? 'signed' : 'awaiting'}">
                    <div>
                      <div class="signature-card-header">
                        <div style="display: flex; align-items: center; gap: 10px;">
                          <div class="signatory-avatar">C</div>
                          <div>
                            <div style="font-size: 11px; font-weight: 700; color: #64748B; text-transform: uppercase;">Counterparty</div>
                            <div style="font-size: 13.5px; font-weight: 700; color: #0F172A;">Client / Customer</div>
                          </div>
                        </div>
                        <span class="badge ${req.signatures?.client?.status === 'SIGNED' ? 'badge-green' : 'badge-amber'}">
                          ${req.signatures?.client?.status === 'SIGNED' ? '✓ Signed' : '⏳ Awaiting Signature'}
                        </span>
                      </div>

                      <div style="font-size: 12.5px; color: #334155; line-height: 1.6; margin-bottom: 14px;">
                        <div>Counterparty: <strong>${req.signatures?.client?.counterpartyName || req.title + ' Counterparty'}</strong></div>
                        <div>Signatory: <strong>${req.signatures?.client?.signatoryName || 'Authorized Signatory'}</strong></div>
                        <div>Email: <strong>${req.signatures?.client?.signatoryEmail || 'signatory@counterparty.com'}</strong></div>
                        ${req.signatures?.client?.signedAt ? `<div>Signed Date: <strong>${req.signatures?.client?.signedAt}</strong></div>` : ''}
                        ${req.signatures?.client?.signedDocumentName ? `<div>Signed Doc: <strong style="color: #2563EB;">${req.signatures?.client?.signedDocumentName}</strong></div>` : ''}
                      </div>
                    </div>

                    ${!isChairman && req.signatures?.client?.status !== 'SIGNED'
                      ? `<button class="btn btn-secondary btn-sm" style="width: 100%;" onclick="window.openRecordSignatureModal('${req.id}', 'client')">✍️ Record Client Signature</button>`
                      : req.signatures?.client?.status === 'SIGNED'
                        ? `<div style="text-align: center; font-size: 11.5px; color: #059669; font-weight: 600;">✓ Client Execution Verified</div>`
                        : ''
                    }
                  </div>

                  <!-- Party 2: Company Signature Card -->
                  <div class="signature-party-card ${req.signatures?.company?.status === 'SIGNED' ? 'signed' : 'awaiting'}">
                    <div>
                      <div class="signature-card-header">
                        <div style="display: flex; align-items: center; gap: 10px;">
                          <div class="signatory-avatar company">I</div>
                          <div>
                            <div style="font-size: 11px; font-weight: 700; color: #64748B; text-transform: uppercase;">Company Entity</div>
                            <div style="font-size: 13.5px; font-weight: 700; color: #0F172A;">Impacteers Club</div>
                          </div>
                        </div>
                        <span class="badge ${req.signatures?.company?.status === 'SIGNED' ? 'badge-green' : 'badge-amber'}">
                          ${req.signatures?.company?.status === 'SIGNED' ? '✓ Signed' : '⏳ Awaiting Signature'}
                        </span>
                      </div>

                      <div style="font-size: 12.5px; color: #334155; line-height: 1.6; margin-bottom: 14px;">
                        <div>Entity: <strong>${req.signatures?.company?.companyName || 'Impacteers Club Private Limited'}</strong></div>
                        <div>Signatory: <strong>${req.signatures?.company?.signatoryName || 'Authorized Corporate Officer'}</strong></div>
                        <div>Email: <strong>${req.signatures?.company?.signatoryEmail || 'signatory@impacteers.club'}</strong></div>
                        ${req.signatures?.company?.signedAt ? `<div>Signed Date: <strong>${req.signatures?.company?.signedAt}</strong></div>` : ''}
                        ${req.signatures?.company?.signedDocumentName ? `<div>Signed Doc: <strong style="color: #059669;">${req.signatures?.company?.signedDocumentName}</strong></div>` : ''}
                      </div>
                    </div>

                    ${!isChairman && req.signatures?.company?.status !== 'SIGNED'
                      ? `<button class="btn btn-secondary btn-sm" style="width: 100%;" onclick="window.openRecordSignatureModal('${req.id}', 'company')">✍️ Record Company Signature</button>`
                      : req.signatures?.company?.status === 'SIGNED'
                        ? `<div style="text-align: center; font-size: 11.5px; color: #059669; font-weight: 600;">✓ Company Execution Verified</div>`
                        : ''
                    }
                  </div>

                </div>

                <!-- Bilateral Executed Copy Upload Bar -->
                <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 14px; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px;">
                  <div>
                    <strong style="font-size: 13px; color: #0F172A;">Bilateral Executed Instrument</strong>
                    <div style="font-size: 12px; color: #64748B;">Upload single bilateral counter-signed agreement to complete Stage 8 and auto-vault.</div>
                  </div>
                  ${!isChairman && req.status !== 'COMPLETED'
                    ? `<button class="btn btn-primary btn-sm" id="btn-upload-bilateral-exec">📄 Upload Bilateral Executed Agreement</button>`
                    : `<span class="badge badge-green">✓ Archived in Document Vault</span>`
                  }
                </div>

              </div>
            </div>

          </div>

          <!-- TAB 6: ACTIVITY & AUDIT HISTORY -->
          <div id="tab-activity-audit" class="tab-pane" style="display: none;">
            
            <div class="enterprise-card" style="margin-bottom: 20px;">
              <div class="enterprise-card-header">
                <div class="enterprise-card-title">
                  <span>⏱️</span>
                  <span>Jira-Style Activity Timeline & Immutable Audit Trail</span>
                </div>
              </div>
              <div style="padding: 18px;">
                
                <!-- Vertical Timeline -->
                <div class="jira-timeline">
                  ${renderVerticalTimeline(req, auditLogs)}
                </div>

              </div>
            </div>

          </div>

        </div>

        <!-- Right Column: Sidebar, Metadata, Next Required Action (Part 9) -->
        <div>
          
          <!-- Dynamic Next Required Action Card -->
          <div class="next-action-card ${req.status === 'COMPLETED' ? 'success' : isOverdue ? 'warning' : ''}">
            <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #475569; margin-bottom: 6px;">
              ⚡ Next Required Action
            </div>
            <div style="font-size: 13.5px; font-weight: 700; color: #0F172A; margin-bottom: 4px;">
              ${req.nextAction ? req.nextAction.actionText : 'Review document and proceed.'}
            </div>
            <div style="display: flex; align-items: center; justify-content: space-between; font-size: 12px; color: #64748B; margin-top: 8px;">
              <span>Action Owner: <strong style="color: #2563EB;">${req.nextAction ? req.nextAction.ownerName : 'Legal Counsel'}</strong></span>
              <span class="badge ${req.nextAction ? req.nextAction.statusClass : 'badge-blue'}">${req.nextAction ? req.nextAction.urgency : 'Active'}</span>
            </div>
          </div>

          <!-- Quick Contextual Action Buttons -->
          ${!isChairman
            ? `
            <div class="enterprise-card" style="margin-bottom: 20px;">
              <div class="enterprise-card-header">
                <div class="enterprise-card-title">
                  <span>⚡</span>
                  <span>Workflow Actions</span>
                </div>
              </div>
              <div style="padding: 14px; display: flex; flex-direction: column; gap: 8px;">
                ${renderSidebarWorkflowButtons(req, isLegal, isRequestor)}
              </div>
            </div>
          `
            : ''
          }

          <!-- Ticket Details Card -->
          <div class="enterprise-card" style="margin-bottom: 20px;">
            <div class="enterprise-card-header">
              <div class="enterprise-card-title">
                <span>📋</span>
                <span>Ticket Metadata</span>
              </div>
            </div>
            <div style="padding: 16px; font-size: 12.5px;">
              <div style="padding: 8px 0; border-bottom: 1px solid #F1F5F9; display: flex; justify-content: space-between;">
                <span style="color: #64748B;">Request ID:</span>
                <strong style="font-family: var(--font-mono); color: #2563EB;">${req.requestId}</strong>
              </div>
              <div style="padding: 8px 0; border-bottom: 1px solid #F1F5F9; display: flex; justify-content: space-between;">
                <span style="color: #64748B;">Contract ID:</span>
                <strong style="font-family: var(--font-mono); color: #475569;">${req.contractId || req.requestId}</strong>
              </div>
              <div style="padding: 8px 0; border-bottom: 1px solid #F1F5F9; display: flex; justify-content: space-between;">
                <span style="color: #64748B;">Request Type:</span>
                <strong>${req.requestType}</strong>
              </div>
              <div style="padding: 8px 0; border-bottom: 1px solid #F1F5F9; display: flex; justify-content: space-between;">
                <span style="color: #64748B;">Department:</span>
                <span class="badge badge-slate">${req.departmentName}</span>
              </div>
              <div style="padding: 8px 0; border-bottom: 1px solid #F1F5F9; display: flex; justify-content: space-between;">
                <span style="color: #64748B;">Requested By:</span>
                <strong>${req.requestorName}</strong>
              </div>
              <div style="padding: 8px 0; border-bottom: 1px solid #F1F5F9; display: flex; justify-content: space-between;">
                <span style="color: #64748B;">Assigned Counsel:</span>
                <strong style="color: #2563EB;">${req.assignedLegalName}</strong>
              </div>
              <div style="padding: 8px 0; border-bottom: 1px solid #F1F5F9; display: flex; justify-content: space-between;">
                <span style="color: #64748B;">Submitted On:</span>
                <span>${new Date(req.createdAt).toLocaleDateString()}</span>
              </div>
              <div style="padding: 8px 0; border-bottom: 1px solid #F1F5F9; display: flex; justify-content: space-between;">
                <span style="color: #64748B;">Target Due Date:</span>
                <strong style="color: ${isOverdue ? '#BE123C' : '#B45309'};">${req.currentDueDate}</strong>
              </div>
              <div style="padding: 8px 0; display: flex; justify-content: space-between;">
                <span style="color: #64748B;">Current Status:</span>
                <span class="badge ${statusObj.badgeClass}">${statusObj.label}</span>
              </div>
            </div>
          </div>

          <!-- Document Security & Integrity Stamp -->
          <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 14px; font-size: 11.5px; color: #64748B; text-align: center;">
            <div style="font-weight: 700; color: #1E293B; margin-bottom: 4px;">🛡️ Enterprise Audit & Tamper Proof</div>
            All document uploads, redlines, clause observations, and approvals are bound to authentic actor credentials and logged in the immutable audit trail.
          </div>

        </div>

      </div>
    </div>
  `;
}

/**
 * Renders the Jira-style Horizontal Workflow Tracker (9 Canonical Stages)
 */
function renderWorkflowTracker(req) {
  const stages = req.workflowStages || [];

  return `
    <div class="jira-workflow-tracker">
      <div class="workflow-tracker-header">
        <div class="workflow-tracker-title">
          <span>🔄</span>
          <span>Legal Workflow Tracker & Stage Progression</span>
        </div>
        <div style="font-size: 11.5px; color: #64748B;">
          Click any stage node to view execution details & audit log
        </div>
      </div>

      <div class="workflow-stages-container">
        ${stages
          .map((st, i) => {
            const isCompleted = st.state === 'COMPLETED';
            const isActive = st.state === 'ACTIVE';
            const isLast = i === stages.length - 1;

            const stateClass = isCompleted ? 'completed' : isActive ? 'active' : 'pending';
            const iconOrNumber = isCompleted ? '✓' : st.step;

            return `
            <div class="workflow-stage-item ${stateClass}" onclick="window.showWorkflowStageModal('${st.id}')">
              ${!isLast ? '<div class="workflow-stage-connector"></div>' : ''}
              <div class="workflow-stage-node">
                ${iconOrNumber}
              </div>
              <div class="workflow-stage-label">
                ${st.title}
              </div>
              <div class="workflow-stage-role">
                ${st.role}
              </div>
              ${st.completedAt
                ? `<div style="font-size: 9.5px; color: #10B981; font-weight: 600; margin-top: 2px;">✓ ${new Date(st.completedAt).toLocaleDateString([], { month: 'short', day: 'numeric' })}</div>`
                : isActive
                  ? `<div style="font-size: 9.5px; color: #2563EB; font-weight: 700; margin-top: 2px;">⚡ Active</div>`
                  : ''
              }
            </div>
          `;
          })
          .join('')}
      </div>
    </div>
  `;
}

/**
 * Category Card Helper for Document Management
 */
function renderCategoryCard(title, docName, owner, category, isAvailable) {
  return `
    <div class="doc-category-card ${isAvailable ? 'featured' : ''}">
      <div>
        <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; color: #64748B; margin-bottom: 4px;">
          ${title}
        </div>
        <div style="font-size: 12.5px; font-weight: 700; color: #0F172A; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${docName}">
          ${docName}
        </div>
        <div style="font-size: 11px; color: #64748B; margin-top: 2px;">
          ${isAvailable ? `By ${owner}` : 'Pending intake'}
        </div>
      </div>
      <div>
        <span class="badge ${isAvailable ? 'badge-green' : 'badge-slate'}" style="font-size: 10px;">
          ${isAvailable ? 'Available' : 'Awaiting'}
        </span>
      </div>
    </div>
  `;
}

/**
 * Renders Document Version Control Rows
 */
function renderDocumentVersionRows(req) {
  const versions = req.documentVersions || [];
  if (versions.length === 0) {
    return `
      <tr>
        <td colspan="8" style="text-align: center; color: #64748B; padding: 24px;">No document versions recorded.</td>
      </tr>
    `;
  }

  const categoryBadges = {
    ORIGINAL: 'badge-blue',
    LEGAL_DRAFT: 'badge-purple',
    REVISED: 'badge-orange',
    FINAL_APPROVED: 'badge-green',
    FINAL_SIGNED: 'badge-green'
  };

  return versions
    .map(ver => {
      const isLatest = ver.isLatest;
      const badgeCls = categoryBadges[ver.category] || 'badge-slate';

      return `
        <tr style="${isLatest ? 'background: #F0FDF4; font-weight: 500;' : ''}">
          <td>
            <div style="display: flex; align-items: center; gap: 6px;">
              <strong style="font-family: var(--font-mono); color: #0F172A;">${ver.version}</strong>
              ${isLatest ? '<span class="badge badge-green" style="font-size: 9.5px; padding: 1px 6px;">Latest</span>' : ''}
            </div>
          </td>
          <td>
            <span class="badge ${badgeCls}" style="font-size: 10.5px;">${ver.categoryLabel || ver.category}</span>
          </td>
          <td>
            <div style="display: flex; align-items: center; gap: 8px;">
              <span>📄</span>
              <span style="font-weight: 600; color: #0F172A;">${ver.name}</span>
            </div>
          </td>
          <td style="color: #64748B; font-family: var(--font-mono); font-size: 11.5px;">${ver.size || '2.0 MB'}</td>
          <td>
            <div style="font-size: 12px; font-weight: 600; color: #1E293B;">${ver.uploadedBy}</div>
            <div style="font-size: 10.5px; color: #64748B;">${ver.uploadedByRole || 'Participant'}</div>
          </td>
          <td style="color: #475569; font-size: 11.5px;">
            ${new Date(ver.uploadedAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
          </td>
          <td>
            <div style="font-size: 11.5px; color: #334155; max-width: 260px;" title="${ver.notes}">
              <strong>${ver.status || ''}:</strong> ${ver.notes || 'No change notes logged.'}
            </div>
          </td>
          <td style="text-align: right; white-space: nowrap;">
            <button class="btn btn-secondary btn-sm" style="padding: 4px 8px; font-size: 11px;" onclick="window.previewDocumentVersion('${ver.id}', '${ver.name}')">
              👁️ Preview
            </button>
            <button class="btn btn-primary btn-sm" style="padding: 4px 8px; font-size: 11px;" onclick="window.downloadDocumentFile('${ver.name}', '${ver.categoryLabel}')">
              📥 Download
            </button>
          </td>
        </tr>
      `;
    })
    .join('');
}

/**
 * 8 Critical Clauses Checklist Renderer (Stage 3 Section 6)
 */
function renderClauseChecklist(req, isLegal) {
  const clauses = req.criticalClauses || [];
  if (clauses.length === 0) return '';

  const riskBadgeCls = {
    LOW: 'badge-risk-low',
    MODERATE: 'badge-risk-moderate',
    HIGH: 'badge-risk-high'
  };

  const statusBadgeCls = {
    ACCEPTABLE: 'badge-green',
    NEEDS_MODIFICATION: 'badge-orange',
    RESOLVED: 'badge-green'
  };

  return `
    <div style="overflow-x: auto; border: 1px solid #E2E8F0; border-radius: 8px;">
      <table class="clause-checklist-table">
        <thead>
          <tr>
            <th>Clause & Topic</th>
            <th>Standard Impacteers Policy Requirement</th>
            <th>Compliance Status</th>
            <th>Risk Level</th>
            <th>Legal Assessment Notes</th>
            ${isLegal ? '<th style="text-align: right;">Action</th>' : ''}
          </tr>
        </thead>
        <tbody>
          ${clauses
            .map(c => {
              const rBadge = riskBadgeCls[c.riskLevel] || 'badge-risk-low';
              const sBadge = statusBadgeCls[c.status] || 'badge-slate';
              return `
              <tr>
                <td>
                  <strong style="color: #0F172A;">${c.name}</strong>
                </td>
                <td style="color: #475569; font-size: 12px; max-width: 280px;">
                  ${c.standardRequirement}
                </td>
                <td>
                  <span class="badge ${sBadge}" style="font-size: 11px;">${c.status.replace(/_/g, ' ')}</span>
                </td>
                <td>
                  <span class="badge ${rBadge}" style="font-size: 11px;">${c.riskLevel} Risk</span>
                </td>
                <td style="color: #334155; font-size: 12px; max-width: 240px;">
                  ${c.notes || 'Complies with standard contracting terms.'}
                </td>
                ${isLegal
                  ? `
                  <td style="text-align: right; white-space: nowrap;">
                    <button class="btn btn-secondary btn-sm" style="padding: 3px 8px; font-size: 11px;" onclick="window.openAssessClauseModal('${req.id}', '${c.id}')">
                      Assess
                    </button>
                  </td>
                `
                  : ''
                }
              </tr>
            `;
            })
            .join('')}
        </tbody>
      </table>
    </div>
  `;
}

/**
 * Renders Structured Clause Observations List
 */
function renderClauseObservations(req, isLegal, isChairman) {
  const observations = req.clauseObservations || [];
  if (observations.length === 0) {
    return `
      <div style="background: #F8FAFC; border: 1px dashed #CBD5E1; border-radius: 8px; padding: 24px; text-align: center; color: #64748B;">
        <span style="font-size: 24px;">⚖️</span>
        <div style="font-size: 13.5px; font-weight: 600; margin-top: 4px;">No Structured Clause Observations</div>
        <p style="font-size: 12px; margin-top: 2px;">Legal Counsel has not flagged any non-standard clause provisions for revision.</p>
        ${isLegal && req.status !== 'COMPLETED'
          ? `<button class="btn btn-primary btn-sm" id="btn-add-clause-obs-empty" style="margin-top: 8px;">+ Add Clause Observation</button>`
          : ''
        }
      </div>
    `;
  }

  return observations
    .map(obs => {
      const isResolved = obs.status === 'RESOLVED';
      const isAddressed = obs.status === 'ADDRESSED';
      const severityColor = obs.severity === 'HIGH' ? '#BE123C' : obs.severity === 'MEDIUM' ? '#B45309' : '#2563EB';
      const severityBadgeCls = obs.severity === 'HIGH' ? 'badge-rose' : obs.severity === 'MEDIUM' ? 'badge-orange' : 'badge-blue';

      return `
        <div class="clause-obs-card ${isResolved ? 'resolved' : ''}">
          <div class="clause-obs-header">
            <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
              <span style="font-size: 15px;">📜</span>
              <span class="clause-obs-title">${obs.clauseReference}</span>
              <span class="badge ${severityBadgeCls}" style="font-size: 10.5px;">${obs.severity} Severity</span>
              <span class="badge ${isResolved ? 'badge-green' : isAddressed ? 'badge-blue' : 'badge-orange'}" style="font-size: 10.5px;">
                ${isResolved ? '✓ Resolved' : isAddressed ? '⚡ Addressed in Revision' : '⚠️ Modification Required'}
              </span>
            </div>
            <div style="font-size: 11px; color: #64748B;">
              Logged by <strong>${obs.createdBy}</strong>
            </div>
          </div>

          <div style="margin-bottom: 8px;">
            <div style="font-size: 12px; font-weight: 700; color: #0F172A; margin-bottom: 2px;">Issue Identified:</div>
            <div style="font-size: 12.5px; color: ${severityColor}; font-weight: 600;">${obs.issueIdentified}</div>
          </div>

          <div style="margin-bottom: 8px;">
            <div style="font-size: 12px; font-weight: 700; color: #0F172A; margin-bottom: 2px;">Legal Observation:</div>
            <div style="font-size: 12.5px; color: #334155; line-height: 1.5;">${obs.legalObservation}</div>
          </div>

          <div style="margin-bottom: 10px;">
            <div style="font-size: 12px; font-weight: 700; color: #0F172A; margin-bottom: 2px;">Required Modification:</div>
            <div class="clause-obs-mod-box">${obs.requiredModification}</div>
          </div>

          <!-- Bilateral Response & Resolution Tracking -->
          ${obs.businessResponse
            ? `
            <div style="background: #EFF6FF; border: 1px solid #BFDBFE; border-radius: 6px; padding: 10px 12px; margin-bottom: 8px; font-size: 12px;">
              <div style="font-weight: 700; color: #1E40AF; margin-bottom: 2px;">
                💬 Response from ${obs.businessResponse.respondedBy} (${new Date(obs.businessResponse.respondedAt).toLocaleDateString()}):
              </div>
              <div style="color: #1E3A8A;">${obs.businessResponse.text}</div>
            </div>
          `
            : ''
          }

          ${obs.resolutionNotes
            ? `
            <div style="background: #ECFDF5; border: 1px solid #A7F3D0; border-radius: 6px; padding: 10px 12px; margin-bottom: 8px; font-size: 12px;">
              <div style="font-weight: 700; color: #065F46; margin-bottom: 2px;">
                ✓ Resolution Verified by ${obs.resolutionNotes.resolvedBy}:
              </div>
              <div style="color: #047857;">${obs.resolutionNotes.text}</div>
            </div>
          `
            : ''
          }

          <!-- Contextual Action Buttons -->
          ${!isChairman && !isResolved && req.status !== 'COMPLETED'
            ? `
            <div style="display: flex; justify-content: flex-end; gap: 8px; margin-top: 10px; border-top: 1px solid #F1F5F9; padding-top: 8px;">
              ${!isLegal
                ? `
                <button class="btn btn-secondary btn-sm" style="font-size: 11.5px;" onclick="window.businessRespondToClauseObs('${req.id}', '${obs.id}')">
                  💬 Respond / Clarify
                </button>
              `
                : `
                <button class="btn btn-primary btn-sm" style="font-size: 11.5px;" onclick="window.legalResolveClauseObs('${req.id}', '${obs.id}')">
                  ✓ Mark Resolved
                </button>
              `
              }
            </div>
          `
            : ''
          }
        </div>
      `;
    })
    .join('');
}

/**
 * Collaborators List Renderer
 */
function renderCollaboratorsList(req, isLegal) {
  const participants = req.participants || [];
  return participants
    .map(p => `
      <div class="collaborator-pill">
        <span class="dot"></span>
        <strong>${p.name}</strong>
        <span style="color: #64748B;">(${p.role} - ${p.departmentName})</span>
        ${isLegal && !p.isPrimary && req.status !== 'COMPLETED'
          ? `<span onclick="window.legalRemoveCollaborator('${req.id}', '${p.id}')" style="cursor: pointer; color: #94A3B8; margin-left: 4px;" title="Remove Collaborator">&times;</span>`
          : ''
        }
      </div>
    `)
    .join('');
}

/**
 * Vertical Timeline Renderer
 */
function renderVerticalTimeline(req, auditLogs) {
  const stages = req.workflowStages || [];
  const combined = [];

  stages.forEach(st => {
    if (st.completedAt || st.state === 'ACTIVE') {
      combined.push({
        type: 'STAGE',
        title: st.title,
        actor: st.actor,
        role: st.role,
        time: st.completedAt || req.updatedAt,
        details: st.details,
        isCompleted: st.state === 'COMPLETED'
      });
    }
  });

  (auditLogs || []).forEach(log => {
    combined.push({
      type: 'AUDIT',
      title: log.action.replace(/_/g, ' '),
      actor: log.actorName,
      role: log.actorRole,
      time: log.timestamp,
      details: `Target: ${log.target}`,
      isCompleted: true
    });
  });

  combined.sort((a, b) => new Date(b.time) - new Date(a.time));

  return combined
    .slice(0, 15)
    .map(item => `
      <div class="jira-timeline-item">
        <div class="jira-timeline-marker ${item.isCompleted ? 'completed' : 'active'}"></div>
        <div class="jira-timeline-content">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 2px;">
            <strong style="color: #0F172A; font-size: 13px;">${item.title}</strong>
            <span style="font-size: 11px; color: #64748B;">
              ${new Date(item.time).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>
          <div style="font-size: 12px; color: #475569;">
            Actor: <strong style="color: #2563EB;">${item.actor}</strong> (${item.role})
          </div>
          <div style="font-size: 11.5px; color: #64748B; margin-top: 4px;">
            ${item.details}
          </div>
        </div>
      </div>
    `)
    .join('');
}

/**
 * Conversation Feed Renderer
 */
function renderConversationFeed(req) {
  const comments = req.comments || [];
  if (comments.length === 0) {
    return `<div style="text-align: center; color: #64748B; padding: 24px;">No discussion messages yet.</div>`;
  }

  return comments
    .map(c => `
      <div style="background: ${c.isInternalLegalOnly ? '#FFFBEB' : '#FFFFFF'}; border: 1px solid ${c.isInternalLegalOnly ? '#FDE68A' : '#E2E8F0'}; border-radius: 8px; padding: 14px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
          <div style="display: flex; align-items: center; gap: 8px;">
            <strong style="font-size: 13px; color: #0F172A;">${c.authorName}</strong>
            <span style="font-size: 11px; color: #64748B;">(${c.authorRole})</span>
            ${c.isInternalLegalOnly ? '<span class="badge badge-amber" style="font-size: 10px;">🔒 Internal Legal Note</span>' : ''}
          </div>
          <span style="font-size: 11px; color: #64748B;">
            ${new Date(c.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>
        <div style="font-size: 13px; color: #1E293B; line-height: 1.5; white-space: pre-wrap;">${c.text}</div>
      </div>
    `)
    .join('');
}

/**
 * Top Action Buttons
 */
function renderHeaderActionButtons(req, isLegal, isRequestor) {
  if (req.status === 'COMPLETED' || req.status === 'FULLY_EXECUTED') {
    return `<span class="badge badge-green" style="font-size: 12.5px; padding: 6px 14px;">✓ Workflow Completed & Vaulted</span>`;
  }
  if (req.status === 'REJECTED') {
    return `<span class="badge badge-rose" style="font-size: 12.5px; padding: 6px 14px;">✕ Request Rejected</span>`;
  }

  let buttons = '';

  if (isLegal) {
    if (req.status === 'PENDING_ACCEPTANCE' || req.status === 'SUBMITTED') {
      buttons += `
        <button class="btn btn-primary btn-sm" onclick="window.legalAcceptRequest('${req.id}')">📥 Accept Request</button>
        <button class="btn btn-danger btn-sm" onclick="window.legalRejectRequest('${req.id}')">🚫 Reject Request</button>
        <button class="btn btn-secondary btn-sm" onclick="window.legalRescheduleRequest('${req.id}')">⏱️ Reschedule</button>
      `;
    } else if (req.status === 'ACCEPTED_PENDING_REVIEW') {
      buttons += `
        <button class="btn btn-primary btn-sm" onclick="window.legalStartSubstantiveReview('${req.id}')">⚖️ Start Legal Review</button>
        <button class="btn btn-secondary btn-sm" onclick="window.legalRescheduleRequest('${req.id}')">⏱️ Reschedule</button>
      `;
    } else if (req.status === 'UNDER_LEGAL_REVIEW' || req.status === 'ACCEPTED' || req.status === 'RESUBMITTED') {
      buttons += `
        <button class="btn btn-primary btn-sm" onclick="window.openApproveDocumentModal('${req.id}')">✅ Approve Document</button>
        <button class="btn btn-secondary btn-sm" onclick="window.openRequestChangesModal('${req.id}')">⚠️ Request Changes</button>
        <button class="btn btn-secondary btn-sm" onclick="window.openClarificationModal('${req.id}')">❓ Clarification</button>
      `;
    } else if (req.status === 'FINAL_DRAFT_CONFIRMED') {
      buttons += `
        <button class="btn btn-primary btn-sm" onclick="window.openApproveFinalDraftModal('${req.id}')">✅ Approve for Signature</button>
        <button class="btn btn-secondary btn-sm" onclick="window.openRequestChangesModal('${req.id}')">↩️ Return for Changes</button>
      `;
    } else if (req.status === 'APPROVED' || req.status === 'FINAL_LEGAL_APPROVED' || req.status === 'PENDING_SIGNATURE' || req.status.includes('SIGNATURE')) {
      buttons += `
        <button class="btn btn-primary btn-sm" onclick="window.legalMarkCompleted('${req.id}')">✓ Complete & Archive to Vault</button>
      `;
    }
  } else if (isRequestor) {
    if (req.status === 'CHANGES_REQUESTED' || req.status === 'PENDING_BUSINESS_CLARIFICATION') {
      buttons += `
        <button class="btn btn-primary btn-sm" onclick="window.openResubmitModal('${req.id}')">🔄 Upload Revised Doc & Resubmit</button>
      `;
    } else if (req.status === 'RESUBMITTED' || req.status === 'UNDER_LEGAL_REVIEW') {
      buttons += `
        <button class="btn btn-primary btn-sm" onclick="window.openConfirmFinalDraftModal('${req.id}')">📋 Confirm Final Draft</button>
      `;
    } else if (req.status === 'APPROVED' || req.status === 'FINAL_LEGAL_APPROVED' || req.status.includes('SIGNATURE')) {
      buttons += `
        <button class="btn btn-primary btn-sm" id="btn-upload-final-signed-doc">✍️ Upload Final Signed Document</button>
      `;
    }
  }

  return buttons;
}

/**
 * Sidebar Quick Action Buttons
 */
function renderSidebarWorkflowButtons(req, isLegal, isRequestor) {
  if (req.status === 'COMPLETED' || req.status === 'FULLY_EXECUTED') {
    return `
      <div style="font-size: 12.5px; color: #047857; background: #ECFDF5; padding: 10px; border-radius: 6px; text-align: center; font-weight: 600;">
        ✓ Document is fully executed & stored in Central Repository.
      </div>
    `;
  }

  let html = '';

  if (isLegal) {
    if (req.status === 'PENDING_ACCEPTANCE' || req.status === 'SUBMITTED') {
      html += `
        <button class="btn btn-primary btn-sm" style="width: 100%;" onclick="window.legalAcceptRequest('${req.id}')">📥 Accept Request</button>
        <button class="btn btn-secondary btn-sm" style="width: 100%;" onclick="window.legalRescheduleRequest('${req.id}')">⏱️ Propose Reschedule</button>
        <button class="btn btn-danger btn-sm" style="width: 100%;" onclick="window.legalRejectRequest('${req.id}')">🚫 Reject Request</button>
      `;
    } else if (req.status === 'ACCEPTED_PENDING_REVIEW') {
      html += `
        <button class="btn btn-primary btn-sm" style="width: 100%;" onclick="window.legalStartSubstantiveReview('${req.id}')">⚡ Start Substantive Review</button>
        <button class="btn btn-secondary btn-sm" style="width: 100%;" onclick="window.legalRescheduleRequest('${req.id}')">⏱️ Propose Reschedule</button>
      `;
    } else {
      html += `
        <button class="btn btn-primary btn-sm" style="width: 100%;" onclick="window.openApproveDocumentModal('${req.id}')">✅ Grant Legal Approval</button>
        <button class="btn btn-secondary btn-sm" style="width: 100%;" onclick="window.openRequestChangesModal('${req.id}')">⚠️ Request Clause Changes</button>
        <button class="btn btn-secondary btn-sm" style="width: 100%;" onclick="window.openClarificationModal('${req.id}')">❓ Request Clarification</button>
        <button class="btn btn-secondary btn-sm" style="width: 100%;" id="btn-sidebar-upload-draft">📝 Upload Legal Draft</button>
        <button class="btn btn-secondary btn-sm" style="width: 100%;" onclick="window.legalMarkCompleted('${req.id}')">✓ Complete & Archive to Vault</button>
      `;
    }
  }

  if (isRequestor) {
    if (req.status === 'CHANGES_REQUESTED' || req.status === 'PENDING_BUSINESS_CLARIFICATION') {
      html += `
        <button class="btn btn-primary btn-sm" style="width: 100%;" onclick="window.openResubmitModal('${req.id}')">🔄 Resubmit with Revised Document</button>
      `;
    }
    if (req.status === 'RESUBMITTED' || req.status === 'UNDER_LEGAL_REVIEW') {
      html += `
        <button class="btn btn-primary btn-sm" style="width: 100%;" onclick="window.openConfirmFinalDraftModal('${req.id}')">📋 Confirm Final Draft</button>
      `;
    }
    if (req.status === 'APPROVED' || req.status === 'FINAL_LEGAL_APPROVED' || req.status.includes('SIGNATURE')) {
      html += `
        <button class="btn btn-secondary btn-sm" style="width: 100%;" id="btn-sidebar-upload-final-doc">✍️ Upload Final Signed Copy</button>
      `;
    }
  }

  return html;
}

/**
 * Reschedule proposal banner
 */
function renderRescheduleProposalBanner(req, isLegal, isChairman) {
  if (req.status !== 'RESCHEDULED' || !req.rescheduleProposal) return '';

  const p = req.rescheduleProposal;
  return `
    <div style="background: #FFFBEB; border: 1px solid #FDE68A; border-left: 4px solid #F59E0B; border-radius: 8px; padding: 14px 18px; margin-bottom: 20px;">
      <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 10px;">
        <div>
          <div style="font-size: 13.5px; font-weight: 700; color: #92400E;">
            ⏱️ Timeline Reschedule Proposal
          </div>
          <div style="font-size: 12.5px; color: #78350F; margin-top: 4px;">
            Legal Counsel proposed shifting target completion date from <strong>${p.originalDate}</strong> to <strong>${p.proposedDate}</strong>.
          </div>
          <div style="font-size: 12px; color: #92400E; margin-top: 4px; font-style: italic;">
            Reason: "${p.reason}"
          </div>
        </div>
        ${!isLegal && !isChairman
          ? `
          <div style="display: flex; gap: 8px;">
            <button class="btn btn-primary btn-sm" onclick="window.businessAcceptReschedule('${req.id}')">✓ Accept Date</button>
            <button class="btn btn-secondary btn-sm" onclick="window.businessDeclineReschedule('${req.id}')">✕ Counter-Propose</button>
          </div>
        `
          : ''
        }
      </div>
    </div>
  `;
}

function getLatestRevisedName(req) {
  const rev = (req.documentVersions || []).filter(v => v.category === 'REVISED').slice(-1)[0];
  return rev ? rev.name : 'Awaiting business revisions';
}

function hasRevisedDocs(req) {
  return (req.documentVersions || []).some(v => v.category === 'REVISED');
}

function getApprovedDraftName(req) {
  const app = (req.documentVersions || []).find(v => v.category === 'FINAL_APPROVED');
  return app ? app.name : 'Awaiting legal final sign-off';
}

function isApprovedDraftPresent(req) {
  return (req.documentVersions || []).some(v => v.category === 'FINAL_APPROVED');
}
