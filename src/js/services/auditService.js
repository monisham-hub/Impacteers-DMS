/**
 * Enterprise In-House Legal Management System
 * Immutable Audit Logging Service
 */

import { db } from '../db.js';
import { authService } from './authService.js';
import { PERMISSIONS } from '../constants.js';

class AuditService {
  /**
   * Log an immutable event
   */
  log({
    actorId = null,
    actorName = null,
    actorRole = null,
    action,
    objectType,
    objectId,
    previousValue = null,
    newValue = null,
    ipAddress = '10.0.4.82',
    userAgent = 'Enterprise-Legal-OS/2026.8'
  }) {
    const user = authService.getCurrentUser();
    const entry = {
      id: `aud-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      actorId: user ? user.id : (actorId || 'applicant'),
      actorName: user ? user.name : (actorName || 'Prospective User'),
      actorRole: user ? (user.roleLabel || user.role) : (actorRole || 'APPLICANT'),
      action,
      objectType: objectType || 'SYSTEM',
      objectId: String(objectId || arguments[0]?.target || ''),
      previousValue,
      newValue,
      ipAddress,
      userAgent,
      createdAt: new Date().toISOString()
    };

    // Prepend to maintain reverse chronological order
    db.data.auditLogs.unshift(entry);
    db.saveToStorage();

    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent('audit:new-entry', { detail: entry }));
    }
    return entry;
  }

  /**
   * Get all audit logs with RBAC check (Users with VIEW_AUDIT_LOGS permission)
   */
  getLogs({ action = '', objectType = '', search = '', limit = 100 } = {}) {
    if (!authService.hasPermission(PERMISSIONS.VIEW_AUDIT_LOGS)) {
      throw new Error('Unauthorized: You do not have permission to view audit logs.');
    }

    let logs = [...db.data.auditLogs];

    if (action) {
      logs = logs.filter(l => l.action.toLowerCase() === action.toLowerCase());
    }
    if (objectType) {
      logs = logs.filter(l => l.objectType.toLowerCase() === objectType.toLowerCase());
    }
    if (search) {
      const q = search.toLowerCase();
      logs = logs.filter(
        l =>
          l.actorName.toLowerCase().includes(q) ||
          l.action.toLowerCase().includes(q) ||
          l.objectId.toLowerCase().includes(q)
      );
    }

    return logs.slice(0, limit);
  }

  /**
   * Get logs for a specific request / document target
   */
  getLogsForTarget(targetId) {
    if (!targetId || !Array.isArray(db.data.auditLogs)) return [];
    const t = String(targetId).toLowerCase();
    return db.data.auditLogs
      .filter(l => (l.objectId && l.objectId.toLowerCase().includes(t)) || (l.target && l.target.toLowerCase().includes(t)))
      .map(l => ({
        ...l,
        timestamp: l.createdAt || l.timestamp || new Date().toISOString()
      }));
  }
}

export const auditService = new AuditService();
if (typeof window !== 'undefined') {
  window.auditService = auditService;
}

