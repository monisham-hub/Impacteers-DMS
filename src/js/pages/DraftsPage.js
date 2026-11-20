/**
 * Impacteers DMS - Legal Drafts & Templates Page
 * Standardized Legal Template Repository with RBAC and Review Integration
 */

import { authService } from '../services/authService.js';
import { draftService } from '../services/draftService.js';

export function renderDraftsPage({ category = 'ALL', search = '', fileFormat = 'ALL', showArchived = false } = {}) {
  const user = authService.getCurrentUser();
  if (!user) return '';

  const isLegal = authService.isLegalManager();
  const isChairman = authService.isChairman();

  const categories = draftService.getCategories();
  const drafts = draftService.getDrafts({
    category: category === 'ALL' ? '' : category,
    search,
    fileFormat: fileFormat === 'ALL' ? '' : fileFormat,
    includeArchived: isLegal && showArchived
  });

  const allDrafts = draftService.getDrafts({ includeArchived: isLegal });
  const totalActive = allDrafts.filter(d => !d.isArchived).length;
  const totalDownloads = allDrafts.reduce((acc, d) => acc + (d.downloadCount || 0), 0);

  return `
    <div class="content-container" style="max-width: 1300px; padding: 24px;">
      
      <!-- Top Breadcrumbs -->
      <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px; flex-wrap: wrap; gap: 12px;">
        <div style="display: flex; align-items: center; gap: 8px; font-size: 13px; color: #64748B;">
          <a href="#/dashboard" style="color: #2563EB; text-decoration: none; font-weight: 500;">DMS Workspace</a>
          <span>/</span>
          <span style="font-weight: 700; color: #0F172A;">Legal Drafts & Templates</span>
        </div>

        <!-- Role Action Bar -->
        <div style="display: flex; gap: 10px; align-items: center; flex-wrap: wrap;">
          ${isChairman ? `
            <span class="badge badge-slate" style="font-size: 12px; padding: 6px 12px;">
              👁️ Executive View-Only Mode
            </span>
          ` : ''}

          ${isLegal ? `
            <button class="btn btn-secondary btn-sm" id="btn-manage-categories">
              📁 Manage Categories
            </button>
            <button class="btn btn-primary btn-sm" id="btn-upload-new-draft">
              + Upload Draft Template
            </button>
          ` : ''}
        </div>
      </div>

      <!-- Header & Scope Banner -->
      <div style="background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 12px; padding: 22px 24px; margin-bottom: 20px; box-shadow: 0 1px 3px rgba(0,0,0,0.03);">
        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 20px;">
          <div>
            <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 6px;">
              <span style="font-size: 26px;">📝</span>
              <h1 style="font-size: 22px; font-weight: 800; color: #0F172A; margin: 0; line-height: 1.2;">
                Legal Drafts & Templates
              </h1>
              <span class="badge badge-blue" style="font-size: 11px; font-weight: 600;">
                Legal Repository
              </span>
            </div>
            <p style="font-size: 13.5px; color: #64748B; margin: 0;">
              Access standard legal document templates approved and uploaded by the Legal Team. Download and adapt for your departmental contracts, then submit for legal review.
            </p>
          </div>

          <!-- Quick Metrics Grid -->
          <div style="display: flex; gap: 12px; flex-wrap: wrap;">
            <div class="draft-stat-card">
              <div class="draft-stat-num">${totalActive}</div>
              <div class="draft-stat-label">Active Templates</div>
            </div>
            <div class="draft-stat-card">
              <div class="draft-stat-num">${categories.length}</div>
              <div class="draft-stat-label">Categories</div>
            </div>
            <div class="draft-stat-card">
              <div class="draft-stat-num">${totalDownloads}</div>
              <div class="draft-stat-label">Total Downloads</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Search, Categories & Filter Control Bar -->
      <div style="background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 12px; padding: 18px 20px; margin-bottom: 22px; box-shadow: 0 1px 2px rgba(0,0,0,0.02);">
        
        <!-- Search and Primary Controls -->
        <div style="display: flex; gap: 14px; align-items: center; flex-wrap: wrap; margin-bottom: 14px;">
          <div style="flex: 1; min-width: 260px; position: relative;">
            <span style="position: absolute; left: 12px; top: 50%; transform: translateY(-50%); color: #94A3B8; font-size: 15px;">🔍</span>
            <input 
              type="text" 
              id="draft-search-input" 
              class="form-input" 
              placeholder="Search draft templates by name, keyword, description, or tags..." 
              value="${search}" 
              style="padding-left: 36px; font-size: 13.5px;"
            />
          </div>

          <div style="min-width: 160px;">
            <select id="draft-format-filter" class="form-select" style="font-size: 13px;">
              <option value="ALL" ${fileFormat === 'ALL' ? 'selected' : ''}>All File Formats</option>
              <option value="DOCX" ${fileFormat === 'DOCX' ? 'selected' : ''}>DOCX (Editable)</option>
              <option value="DOC" ${fileFormat === 'DOC' ? 'selected' : ''}>DOC</option>
              <option value="PDF" ${fileFormat === 'PDF' ? 'selected' : ''}>PDF (Reference)</option>
            </select>
          </div>

          ${isLegal ? `
            <label style="display: flex; align-items: center; gap: 6px; font-size: 12.5px; color: #475569; font-weight: 600; cursor: pointer; user-select: none;">
              <input type="checkbox" id="draft-show-archived-checkbox" ${showArchived ? 'checked' : ''} />
              <span>Show Archived</span>
            </label>
          ` : ''}
        </div>

        <!-- Category Filter Pills -->
        <div class="draft-filter-pills" id="draft-category-pills">
          <button class="draft-pill ${category === 'ALL' ? 'active' : ''}" data-category="ALL">
            All Categories <span class="pill-count">${totalActive}</span>
          </button>
          ${categories.map(cat => {
            const count = allDrafts.filter(d => (!d.isArchived || showArchived) && d.category === cat).length;
            const isActive = category === cat;
            return `
              <button class="draft-pill ${isActive ? 'active' : ''}" data-category="${cat}">
                ${cat} <span class="pill-count">${count}</span>
              </button>
            `;
          }).join('')}
        </div>

      </div>

      <!-- Results Count & Listing -->
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px;">
        <div style="font-size: 13px; color: #64748B;">
          Showing <strong>${drafts.length}</strong> template${drafts.length === 1 ? '' : 's'}
        </div>
      </div>

      <!-- Drafts Grid Container -->
      <div class="draft-grid" id="drafts-container">
        ${drafts.length === 0 ? renderEmptyState(isLegal, search, category) : drafts.map(d => renderDraftCard(d, isLegal, isChairman)).join('')}
      </div>

    </div>
  `;
}

/**
 * Render Individual Draft Card
 */
function renderDraftCard(draft, isLegal, isChairman) {
  const formatBadgeClass = draft.fileFormat === 'PDF' ? 'badge-rose' : 'badge-blue';
  const isArchived = Boolean(draft.isArchived);

  return `
    <div class="draft-card ${isArchived ? 'archived' : ''}">
      
      <!-- Header Strip -->
      <div class="draft-card-header">
        <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
          <span class="badge ${formatBadgeClass}" style="font-size: 10.5px; font-weight: 700;">
            ${draft.fileFormat}
          </span>
          <span class="badge badge-slate" style="font-size: 11px;">
            ${draft.category}
          </span>
          ${isArchived ? `
            <span class="badge badge-amber" style="font-size: 10px;">
              🗄️ Archived
            </span>
          ` : ''}
        </div>

        <div style="display: flex; align-items: center; gap: 6px;">
          <span class="draft-version-badge" title="Current Version">${draft.version}</span>
        </div>
      </div>

      <!-- Title & Description -->
      <div style="flex: 1; margin-bottom: 14px;">
        <h3 class="draft-card-title" title="${draft.title}">
          ${draft.title}
        </h3>
        <p class="draft-card-desc">
          ${draft.description}
        </p>

        <!-- Tags -->
        ${Array.isArray(draft.tags) && draft.tags.length > 0 ? `
          <div style="display: flex; flex-wrap: wrap; gap: 4px; margin-top: 8px;">
            ${draft.tags.map(t => `<span class="badge badge-slate" style="font-size: 10px; padding: 2px 6px;">#${t}</span>`).join('')}
          </div>
        ` : ''}
      </div>

      <!-- Metadata Strip -->
      <div class="draft-card-meta">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 3px;">
          <span>Uploaded by: <strong style="color: #0F172A;">${draft.uploadedBy}</strong></span>
          <span>Size: <strong style="color: #0F172A;">${draft.fileSize}</strong></span>
        </div>
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <span>Updated: ${new Date(draft.updatedAt || draft.createdAt).toLocaleDateString()}</span>
          <span>Downloads: <strong>${draft.downloadCount || 0}</strong></span>
        </div>
      </div>

      <!-- Action Buttons Bar -->
      <div class="draft-card-actions">
        
        <!-- Primary User Actions -->
        <div style="display: flex; gap: 6px; flex: 1;">
          <button class="btn btn-secondary btn-sm" style="flex: 1; padding: 6px 10px; font-size: 12px;" onclick="window.previewDraftTemplate('${draft.id}')" title="Preview clauses and description">
            👁️ Preview
          </button>
          
          <button class="btn btn-secondary btn-sm" style="flex: 1; padding: 6px 10px; font-size: 12px;" onclick="window.downloadDraftFile('${draft.id}')" title="Download template file">
            📥 Download
          </button>
        </div>

        <!-- Submit for Legal Review Action (Business User & Legal Manager; Chairman view-only) -->
        ${!isChairman && !isArchived ? `
          <a href="#/create-request?fromDraft=${draft.id}" class="btn btn-primary btn-sm" style="padding: 6px 12px; font-size: 12px; text-decoration: none; display: inline-flex; align-items: center; justify-content: center; gap: 4px;" title="Submit modified template for Legal Review">
            📝 Submit for Review
          </a>
        ` : ''}

        <!-- Legal Manager Maintenance Menu -->
        ${isLegal ? `
          <div style="display: flex; gap: 4px; align-items: center; border-left: 1px solid #E2E8F0; padding-left: 6px; margin-left: 2px;">
            <button class="btn btn-secondary btn-sm" style="padding: 6px 8px; font-size: 12px;" onclick="window.openDraftHistoryModal('${draft.id}')" title="Version History">
              ⏱️
            </button>
            <button class="btn btn-secondary btn-sm" style="padding: 6px 8px; font-size: 12px;" onclick="window.openEditDraftModal('${draft.id}')" title="Edit Metadata">
              ✏️
            </button>
            <button class="btn btn-secondary btn-sm" style="padding: 6px 8px; font-size: 12px;" onclick="window.openReplaceDraftModal('${draft.id}')" title="Replace with New Version">
              🔄
            </button>
            ${isArchived ? `
              <button class="btn btn-secondary btn-sm" style="padding: 6px 8px; font-size: 12px; color: #047857;" onclick="window.restoreArchivedDraft('${draft.id}')" title="Restore to Active">
                ♻️
              </button>
            ` : `
              <button class="btn btn-secondary btn-sm" style="padding: 6px 8px; font-size: 12px; color: #B45309;" onclick="window.confirmArchiveDraft('${draft.id}')" title="Archive Template">
                🗄️
              </button>
            `}
            <button class="btn btn-secondary btn-sm" style="padding: 6px 8px; font-size: 12px; color: #DC2626;" onclick="window.confirmDeleteDraft('${draft.id}')" title="Permanently Delete">
              🗑️
            </button>
          </div>
        ` : ''}

      </div>

    </div>
  `;
}

/**
 * Render Empty State
 */
function renderEmptyState(isLegal, search, category) {
  return `
    <div style="grid-column: 1 / -1; background: #FFFFFF; border: 1px dashed #CBD5E1; border-radius: 12px; padding: 48px; text-align: center; color: #64748B;">
      <span style="font-size: 36px;">📑</span>
      <h3 style="font-size: 16px; font-weight: 700; color: #0F172A; margin: 10px 0 4px 0;">No Draft Templates Found</h3>
      <p style="font-size: 13px; max-width: 440px; margin: 0 auto 16px auto;">
        ${search ? `No templates match your search for "<strong>${search}</strong>". Try clearing your search or category filters.` : `There are no legal draft templates available in the selected category.`}
      </p>
      ${isLegal ? `
        <button class="btn btn-primary btn-sm" id="btn-empty-upload-draft">
          + Upload Legal Draft Template
        </button>
      ` : ''}
    </div>
  `;
}
