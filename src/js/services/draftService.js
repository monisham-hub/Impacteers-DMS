/**
 * Impacteers DMS - Legal Drafts & Templates Service
 * Centralized repository for standard legal draft templates managed exclusively by Legal Counsel
 */

import { db, DEFAULT_DRAFT_CATEGORIES, DEFAULT_DRAFT_TEMPLATES } from '../db.js';
import { authService } from './authService.js';
import { auditService } from './auditService.js';
import { USER_ROLES } from '../constants.js';

function dispatchEventSafe(eventName, detail = null) {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    try {
      window.dispatchEvent(new CustomEvent(eventName, { detail }));
    } catch (e) {
      // Ignore in non-browser environments
    }
  }
}

export class DraftService {
  constructor() {
    this._ensureDraftsInitialized();
  }

  _ensureDraftsInitialized() {
    if (!db.data) db.ensureSchema();
    if (!Array.isArray(db.data.draft_categories) || db.data.draft_categories.length === 0) {
      db.data.draft_categories = [...DEFAULT_DRAFT_CATEGORIES];
    }
    if (!Array.isArray(db.data.drafts) || db.data.drafts.length === 0) {
      db.data.drafts = JSON.parse(JSON.stringify(DEFAULT_DRAFT_TEMPLATES));
    }
  }

  /**
   * Check if current user is Legal Manager
   */
  _assertLegalManager(actionDescription = 'manage draft templates') {
    const user = authService.getCurrentUser();
    if (!user) throw new Error('Authentication required.');
    if (!authService.isLegalManager()) {
      throw new Error(`Unauthorized: Only users with the Legal Manager role have permission to ${actionDescription}.`);
    }
    return user;
  }

  /**
   * Get all drafts matching search, category, and archive criteria
   * Non-legal users (Business User, Chairman) are strictly denied archived drafts
   */
  getDrafts({ category = '', search = '', fileFormat = '', includeArchived = false } = {}) {
    this._ensureDraftsInitialized();
    const user = authService.getCurrentUser();
    if (!user) return [];

    const isLegal = authService.isLegalManager();
    const allowArchived = isLegal && Boolean(includeArchived);

    let list = db.data.drafts || [];

    // Filter archived drafts
    if (!allowArchived) {
      list = list.filter(d => !d.isArchived);
    }

    // Filter by category
    if (category && category !== 'ALL') {
      const catLower = category.toLowerCase().trim();
      list = list.filter(d => (d.category || '').toLowerCase().trim() === catLower);
    }

    // Filter by file format (DOCX, DOC, PDF)
    if (fileFormat && fileFormat !== 'ALL') {
      const formatUpper = fileFormat.toUpperCase().trim();
      list = list.filter(d => (d.fileFormat || '').toUpperCase().trim() === formatUpper);
    }

    // Filter by search keyword
    if (search && search.trim()) {
      const q = search.toLowerCase().trim();
      list = list.filter(d => {
        const titleMatch = (d.title || '').toLowerCase().includes(q);
        const descMatch = (d.description || '').toLowerCase().includes(q);
        const catMatch = (d.category || '').toLowerCase().includes(q);
        const fileMatch = (d.fileName || '').toLowerCase().includes(q);
        const tagsMatch = Array.isArray(d.tags) && d.tags.some(t => t.toLowerCase().includes(q));
        return titleMatch || descMatch || catMatch || fileMatch || tagsMatch;
      });
    }

    // Return deep copies sorted by last updated descending
    return list
      .map(d => JSON.parse(JSON.stringify(d)))
      .sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt));
  }

  /**
   * Get single draft by ID
   */
  getDraftById(draftId) {
    this._ensureDraftsInitialized();
    const user = authService.getCurrentUser();
    if (!user) throw new Error('Authentication required.');

    const draft = (db.data.drafts || []).find(d => d.id === draftId);
    if (!draft) {
      throw new Error('Draft template not found.');
    }

    // Non-legal users cannot access archived drafts
    if (draft.isArchived && !authService.isLegalManager()) {
      throw new Error('Access Denied: This legal draft has been archived and is not available for download.');
    }

    return JSON.parse(JSON.stringify(draft));
  }

  /**
   * Upload new standard legal draft template (Legal Manager Only)
   */
  createDraft({
    title,
    category,
    description,
    fileFormat = 'DOCX',
    fileName = '',
    fileSize = '1.2 MB',
    tags = [],
    dataUrl = null
  }) {
    const user = this._assertLegalManager('upload new legal draft templates');

    if (!title || !title.trim()) {
      throw new Error('Draft name / title is required.');
    }
    if (!category || !category.trim()) {
      throw new Error('Document category is required.');
    }
    if (!description || !description.trim()) {
      throw new Error('Brief description is required.');
    }

    const safeFormat = (fileFormat || 'DOCX').toUpperCase().trim();
    if (!['DOCX', 'DOC', 'PDF'].includes(safeFormat)) {
      throw new Error(`Unsupported format "${safeFormat}". Only DOCX, DOC, and PDF files are supported.`);
    }

    this._ensureDraftsInitialized();

    const timestamp = new Date().toISOString();
    const safeTitle = title.trim();
    const safeFileName = fileName?.trim() || `${safeTitle.replace(/\s+/g, '_')}_Template.${safeFormat.toLowerCase()}`;

    const newDraft = {
      id: `draft-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      title: safeTitle,
      category: category.trim(),
      description: description.trim(),
      fileFormat: safeFormat,
      fileName: safeFileName,
      fileSize: fileSize || '1.2 MB',
      dataUrl: dataUrl || null,
      version: 'v1.0',
      uploadedBy: user.name,
      uploadedById: user.id,
      uploadedByRole: user.roleLabel || 'Legal Manager',
      createdAt: timestamp,
      updatedAt: timestamp,
      isArchived: false,
      tags: Array.isArray(tags) ? tags.map(t => String(t).trim()).filter(Boolean) : [],
      downloadCount: 0,
      versionHistory: [
        {
          version: 'v1.0',
          fileName: safeFileName,
          fileSize: fileSize || '1.2 MB',
          uploadedBy: user.name,
          uploadedAt: timestamp,
          notes: 'Initial standard legal draft template uploaded by Legal Team.'
        }
      ]
    };

    db.data.drafts.unshift(newDraft);
    db.saveToStorage();
    db.syncToFirestore('drafts', newDraft.id, newDraft);

    auditService.log({
      actorName: user.name,
      actorRole: user.roleLabel || 'Legal Manager',
      action: 'UPLOAD_LEGAL_DRAFT',
      target: `${newDraft.title} (${newDraft.version})`
    });

    dispatchEventSafe('draft:created', newDraft);
    dispatchEventSafe('draft:updated', newDraft);
    return JSON.parse(JSON.stringify(newDraft));
  }

  /**
   * Edit draft metadata: title, category, description, tags (Legal Manager Only)
   */
  updateDraft(draftId, { title, category, description, tags } = {}) {
    const user = this._assertLegalManager('edit draft template details');
    this._ensureDraftsInitialized();

    const draft = (db.data.drafts || []).find(d => d.id === draftId);
    if (!draft) throw new Error('Draft template not found.');

    if (title !== undefined) {
      if (!title.trim()) throw new Error('Draft title cannot be empty.');
      draft.title = title.trim();
    }
    if (category !== undefined) {
      if (!category.trim()) throw new Error('Category cannot be empty.');
      draft.category = category.trim();
    }
    if (description !== undefined) {
      if (!description.trim()) throw new Error('Description cannot be empty.');
      draft.description = description.trim();
    }
    if (tags !== undefined && Array.isArray(tags)) {
      draft.tags = tags.map(t => String(t).trim()).filter(Boolean);
    }

    draft.updatedAt = new Date().toISOString();

    db.saveToStorage();
    db.syncToFirestore('drafts', draft.id, draft);

    auditService.log({
      actorName: user.name,
      actorRole: user.roleLabel || 'Legal Manager',
      action: 'EDIT_LEGAL_DRAFT',
      target: `${draft.title} (${draft.id})`
    });

    dispatchEventSafe('draft:updated', draft);
    return JSON.parse(JSON.stringify(draft));
  }

  /**
   * Replace existing draft with updated file version (Legal Manager Only)
   * Automatically calculates version increment and preserves complete version history
   */
  replaceDraft(draftId, {
    fileName,
    fileSize = '1.3 MB',
    fileFormat = 'DOCX',
    changeNotes = '',
    dataUrl = null,
    isMajorIncrement = false
  } = {}) {
    const user = this._assertLegalManager('replace draft templates');
    this._ensureDraftsInitialized();

    const draft = (db.data.drafts || []).find(d => d.id === draftId);
    if (!draft) throw new Error('Draft template not found.');

    const safeFormat = (fileFormat || draft.fileFormat || 'DOCX').toUpperCase().trim();
    if (!['DOCX', 'DOC', 'PDF'].includes(safeFormat)) {
      throw new Error(`Unsupported format "${safeFormat}". Only DOCX, DOC, and PDF files are supported.`);
    }

    // Version calculation
    const currentVer = draft.version || 'v1.0';
    const match = currentVer.match(/^v?(\d+)(?:\.(\d+))?/);
    let major = 1;
    let minor = 0;
    if (match) {
      major = parseInt(match[1], 10) || 1;
      minor = parseInt(match[2] || '0', 10);
    }

    const nextVer = isMajorIncrement ? `v${major + 1}.0` : `v${major}.${minor + 1}`;
    const timestamp = new Date().toISOString();
    const safeFileName = fileName?.trim() || `${draft.title.replace(/\s+/g, '_')}_${nextVer}.${safeFormat.toLowerCase()}`;

    // Prepend to version history
    if (!Array.isArray(draft.versionHistory)) {
      draft.versionHistory = [];
    }
    draft.versionHistory.unshift({
      version: nextVer,
      fileName: safeFileName,
      fileSize: fileSize || draft.fileSize,
      uploadedBy: user.name,
      uploadedAt: timestamp,
      notes: changeNotes.trim() || `Replaced draft template with ${nextVer}.`
    });

    draft.version = nextVer;
    draft.fileName = safeFileName;
    draft.fileSize = fileSize || draft.fileSize;
    draft.fileFormat = safeFormat;
    draft.dataUrl = dataUrl || null;
    draft.uploadedBy = user.name;
    draft.uploadedById = user.id;
    draft.updatedAt = timestamp;

    db.saveToStorage();
    db.syncToFirestore('drafts', draft.id, draft);

    auditService.log({
      actorName: user.name,
      actorRole: user.roleLabel || 'Legal Manager',
      action: 'REPLACE_LEGAL_DRAFT',
      target: `${draft.title} (${currentVer} → ${nextVer})`
    });

    dispatchEventSafe('draft:updated', draft);
    return JSON.parse(JSON.stringify(draft));
  }

  /**
   * Archive draft template (Legal Manager Only)
   */
  archiveDraft(draftId) {
    const user = this._assertLegalManager('archive draft templates');
    this._ensureDraftsInitialized();

    const draft = (db.data.drafts || []).find(d => d.id === draftId);
    if (!draft) throw new Error('Draft template not found.');

    draft.isArchived = true;
    draft.archivedAt = new Date().toISOString();
    draft.archivedBy = user.name;
    draft.updatedAt = new Date().toISOString();

    db.saveToStorage();
    db.syncToFirestore('drafts', draft.id, draft);

    auditService.log({
      actorName: user.name,
      actorRole: user.roleLabel || 'Legal Manager',
      action: 'ARCHIVE_LEGAL_DRAFT',
      target: `${draft.title} (${draft.id})`
    });

    dispatchEventSafe('draft:updated', draft);
    return JSON.parse(JSON.stringify(draft));
  }

  /**
   * Restore archived draft template (Legal Manager Only)
   */
  restoreDraft(draftId) {
    const user = this._assertLegalManager('restore archived draft templates');
    this._ensureDraftsInitialized();

    const draft = (db.data.drafts || []).find(d => d.id === draftId);
    if (!draft) throw new Error('Draft template not found.');

    draft.isArchived = false;
    draft.restoredAt = new Date().toISOString();
    draft.restoredBy = user.name;
    draft.updatedAt = new Date().toISOString();

    db.saveToStorage();
    db.syncToFirestore('drafts', draft.id, draft);

    auditService.log({
      actorName: user.name,
      actorRole: user.roleLabel || 'Legal Manager',
      action: 'RESTORE_LEGAL_DRAFT',
      target: `${draft.title} (${draft.id})`
    });

    dispatchEventSafe('draft:updated', draft);
    return JSON.parse(JSON.stringify(draft));
  }

  /**
   * Permanently delete draft template (Legal Manager Only)
   */
  deleteDraft(draftId) {
    const user = this._assertLegalManager('delete draft templates');
    this._ensureDraftsInitialized();

    const index = (db.data.drafts || []).findIndex(d => d.id === draftId);
    if (index === -1) throw new Error('Draft template not found.');

    const deleted = db.data.drafts.splice(index, 1)[0];
    db.saveToStorage();
    db.deleteFromFirestore('drafts', draftId);

    auditService.log({
      actorName: user.name,
      actorRole: user.roleLabel || 'Legal Manager',
      action: 'DELETE_LEGAL_DRAFT',
      target: `${deleted.title} (${draftId})`
    });

    dispatchEventSafe('draft:deleted', { id: draftId });
    return true;
  }

  /**
   * Download draft template (Legal Manager, Business User, Chairman)
   * Increments download count and records audit trail without altering repository copy
   */
  downloadDraft(draftId) {
    const user = authService.getCurrentUser();
    if (!user) throw new Error('Authentication required to download draft templates.');
    this._ensureDraftsInitialized();

    const draft = (db.data.drafts || []).find(d => d.id === draftId);
    if (!draft) throw new Error('Draft template not found.');

    if (draft.isArchived && !authService.isLegalManager()) {
      throw new Error('Access Denied: Cannot download archived draft.');
    }

    draft.downloadCount = (draft.downloadCount || 0) + 1;
    draft.lastDownloadedAt = new Date().toISOString();
    db.saveToStorage();

    auditService.log({
      actorName: user.name,
      actorRole: user.roleLabel || user.tagline || 'User',
      action: 'DOWNLOAD_LEGAL_DRAFT',
      target: `${draft.title} (${draft.version} - ${draft.fileName})`
    });

    return {
      id: draft.id,
      title: draft.title,
      fileName: draft.fileName,
      fileFormat: draft.fileFormat,
      version: draft.version,
      category: draft.category,
      dataUrl: draft.dataUrl || null
    };
  }

  /**
   * Get draft categories
   */
  getCategories() {
    this._ensureDraftsInitialized();
    return [...(db.data.draft_categories || DEFAULT_DRAFT_CATEGORIES)];
  }

  /**
   * Create new draft category (Legal Manager Only)
   */
  createCategory(name) {
    const user = this._assertLegalManager('create draft categories');
    if (!name || !name.trim()) throw new Error('Category name cannot be empty.');
    this._ensureDraftsInitialized();

    const safeName = name.trim();
    if (!db.data.draft_categories.includes(safeName)) {
      db.data.draft_categories.push(safeName);
      db.saveToStorage();

      auditService.log({
        actorName: user.name,
        actorRole: user.roleLabel || 'Legal Manager',
        action: 'CREATE_DRAFT_CATEGORY',
        target: safeName
      });
    }

    return this.getCategories();
  }

  /**
   * Rename draft category (Legal Manager Only)
   */
  renameCategory(oldName, newName) {
    const user = this._assertLegalManager('rename draft categories');
    if (!oldName || !newName || !newName.trim()) {
      throw new Error('Valid old and new category names are required.');
    }
    this._ensureDraftsInitialized();

    const idx = db.data.draft_categories.indexOf(oldName);
    if (idx !== -1) {
      db.data.draft_categories[idx] = newName.trim();
      // Update existing drafts
      (db.data.drafts || []).forEach(d => {
        if (d.category === oldName) {
          d.category = newName.trim();
        }
      });
      db.saveToStorage();

      auditService.log({
        actorName: user.name,
        actorRole: user.roleLabel || 'Legal Manager',
        action: 'RENAME_DRAFT_CATEGORY',
        target: `${oldName} → ${newName.trim()}`
      });
    }

    return this.getCategories();
  }
}

export const draftService = new DraftService();
