/**
 * Impacteers DMS — Access Management & Department Segregation Service
 * Exclusively manages:
 * 1. Request Permission to Access a Database
 * 2. Request Permission to Download a Document
 * Strict backend-level department isolation and Legal Admin approval workflow.
 */

import { db } from '../db.js';
import { authService } from './authService.js';
import { auditService } from './auditService.js';
import { notificationService } from './notificationService.js';
import { DEPARTMENTS } from '../constants.js';

export const ACCESS_REQUEST_TYPES = {
  LOGIN_ACCESS: 'LOGIN_ACCESS',
  DATABASE_ACCESS: 'DATABASE_ACCESS',
  DOCUMENT_DOWNLOAD: 'DOCUMENT_DOWNLOAD'
};

export const ACCESS_STATUSES = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  DENIED: 'DENIED'
};

class AccessRequestService {
  /**
   * Generates formatted request ID: REQ-000124
   */
  generateRequestId() {
    const list = Array.isArray(db.data.access_requests) ? db.data.access_requests : [];
    const num = list.length + 1;
    return `REQ-${String(num).padStart(6, '0')}`;
  }

  /**
   * Request Login / Account Access
   * A new user must first request permission to log in to the software.
   * Fields: Full Name, Official Email, Department, Designation / Role, Reason for Request
   */
  createLoginAccessRequest({ fullName, email, departmentId, designation = 'Team Member', reason = '', requestedDepartments = [] } = {}) {
    if (!fullName || !fullName.trim()) {
      throw new Error('Please provide your Full Name.');
    }
    if (!email || !email.trim() || !email.includes('@')) {
      throw new Error('Please provide a valid Official Email address.');
    }
    if (!departmentId) {
      throw new Error('Please select your Current Department / Organisation.');
    }
    if (!reason || !reason.trim()) {
      throw new Error('Please provide a reason for the access request.');
    }

    const dept = DEPARTMENTS.find(d => d.id === departmentId) || {
      id: departmentId,
      name: 'General'
    };

    // If no requested departments chosen, default to user's current department
    const reqDepts = Array.isArray(requestedDepartments) && requestedDepartments.length > 0
      ? Array.from(new Set(requestedDepartments))
      : [dept.id];

    const reqDeptNames = reqDepts.map(id => DEPARTMENTS.find(d => d.id === id)?.name || id);

    let user = db.data.users?.find(u => u.email?.toLowerCase() === email.trim().toLowerCase());
    if (!user) {
      user = {
        id: 'usr-' + Date.now().toString(36),
        name: fullName.trim(),
        email: email.trim().toLowerCase(),
        role: 'BUSINESS_USER',
        roleLabel: `${dept.name} Stakeholder`,
        departmentId: dept.id,
        departmentName: dept.name,
        avatar: fullName.trim().charAt(0).toUpperCase() || 'U',
        tagline: designation ? designation.trim() : 'Team Member',
        isActive: true,
        approvalStatus: 'PENDING',
        loginApproved: false,
        permissions: [],
        grantedDatabases: [],
        approvedDownloads: []
      };
      if (!Array.isArray(db.data.users)) db.data.users = [];
      db.data.users.push(user);
      db.saveToStorage();
      db.syncToFirestore('users', user.id, user);
    }

    const requestId = this.generateRequestId();
    const newRequest = {
      id: requestId,
      requestId: requestId,
      userId: user.id,
      userName: fullName.trim(),
      userEmail: email.trim().toLowerCase(),
      departmentId: dept.id,
      departmentName: dept.name,
      currentDepartmentId: dept.id,
      currentDepartmentName: dept.name,
      requestedDepartments: reqDepts,
      requestedDepartmentNames: reqDeptNames,
      approvedDepartments: [],
      approvedDepartmentNames: [],
      deniedDepartments: [],
      deniedDepartmentNames: [],
      designation: designation ? designation.trim() : 'Team Member',
      requestType: ACCESS_REQUEST_TYPES.LOGIN_ACCESS,
      requestTypeLabel: 'Login Access',
      targetItem: {
        application: 'Impacteers DMS',
        scope: reqDeptNames.join(', ')
      },
      itemLabel: `Login + ${reqDeptNames.join(', ')}`,
      reason: reason.trim(),
      status: ACCESS_STATUSES.PENDING,
      createdAt: new Date().toISOString(),
      reviewedAt: null,
      reviewedBy: null,
      denialReason: null
    };

    if (!Array.isArray(db.data.access_requests)) {
      db.data.access_requests = [];
    }

    db.data.access_requests.unshift(newRequest);
    db.saveToStorage();
    db.syncToFirestore('access_requests', newRequest.id, newRequest);

    auditService.log({
      action: 'REQUEST_LOGIN_ACCESS',
      objectType: 'ACCESS_REQUEST',
      objectId: newRequest.id,
      newValue: {
        currentDepartment: dept.name,
        requestedDepartments: reqDeptNames,
        user: email.trim().toLowerCase(),
        designation: newRequest.designation,
        reason: newRequest.reason
      }
    });

    notificationService.broadcastToLegal({
      title: 'New Login & Database Access Request',
      message: `${fullName.trim()} (${dept.name} - ${newRequest.designation}) requested login & access to: ${reqDeptNames.join(', ')}.`,
      category: 'ACCESS',
      linkUrl: `#/access`
    });

    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent('access:updated', { detail: newRequest }));
    }
    return newRequest;
  }

  /**
   * Request Permission to Access a Database
   * Strictly locks request to the authenticated user's department
   */
  createDatabaseAccessRequest({ reason = '' } = {}) {
    const user = authService.getCurrentUser();
    if (!user) throw new Error('Authentication required.');

    if (!reason || !reason.trim()) {
      throw new Error('Please provide a reason for the database access request.');
    }

    // Backend-level Security Check: Extract department directly from session
    const userDeptId = user.departmentId || 'dept-legal';
    const dept = DEPARTMENTS.find(d => d.id === userDeptId) || {
      id: 'dept-legal',
      name: 'Legal'
    };

    const requestId = this.generateRequestId();
    const newRequest = {
      id: requestId,
      requestId: requestId,
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      departmentId: dept.id,
      departmentName: dept.name,
      requestType: ACCESS_REQUEST_TYPES.DATABASE_ACCESS,
      requestTypeLabel: 'Database Access',
      targetItem: {
        databaseName: 'Contracts Database',
        accessScope: `${dept.name} Contracts & Legal Records`
      },
      itemLabel: `Contracts Database (${dept.name})`,
      reason: reason.trim(),
      status: ACCESS_STATUSES.PENDING,
      createdAt: new Date().toISOString(),
      reviewedAt: null,
      reviewedBy: null,
      denialReason: null
    };

    if (!Array.isArray(db.data.access_requests)) {
      db.data.access_requests = [];
    }

    db.data.access_requests.unshift(newRequest);
    db.saveToStorage();
    db.syncToFirestore('access_requests', newRequest.id, newRequest);

    auditService.log({
      action: 'REQUEST_DATABASE_ACCESS',
      objectType: 'ACCESS_REQUEST',
      objectId: newRequest.id,
      newValue: {
        department: dept.name,
        user: user.email,
        item: newRequest.itemLabel
      }
    });

    notificationService.broadcastToLegal({
      title: 'New Database Access Request',
      message: `${user.name} (${dept.name}) requested access to ${newRequest.itemLabel}.`,
      category: 'ACCESS',
      linkUrl: `#/access`
    });

    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent('access:updated', { detail: newRequest }));
    }
    return newRequest;
  }

  /**
   * Request Permission to Download a Document
   * Strictly enforces that the requested document belongs to the authenticated user's department
   */
  createDocumentDownloadRequest({ documentId, reason = '' } = {}) {
    const user = authService.getCurrentUser();
    if (!user) throw new Error('Authentication required.');

    if (!documentId) {
      throw new Error('Please select a valid document.');
    }
    if (!reason || !reason.trim()) {
      throw new Error('Please provide a reason for the download request.');
    }

    const doc = db.data.documents.find(d => d.id === documentId && !d.isArchived);
    if (!doc) {
      throw new Error('Requested document could not be found.');
    }

    // Backend-level Security Enforcement: Department segregation check
    const userDeptId = user.departmentId || 'dept-legal';
    const isLegal = authService.isLegalManager();

    if (!isLegal && doc.departmentId && doc.departmentId !== userDeptId && doc.departmentId !== 'ALL') {
      throw new Error(`Security Violation: You can only request downloads for documents within your assigned department.`);
    }

    const dept = DEPARTMENTS.find(d => d.id === (doc.departmentId || userDeptId)) || {
      id: userDeptId,
      name: user.departmentName || 'General'
    };

    const requestId = this.generateRequestId();
    const newRequest = {
      id: requestId,
      requestId: requestId,
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      departmentId: dept.id,
      departmentName: dept.name,
      requestType: ACCESS_REQUEST_TYPES.DOCUMENT_DOWNLOAD,
      requestTypeLabel: 'Document Download',
      targetItem: {
        documentId: doc.id,
        documentName: doc.title,
        fileUrl: doc.dataUrl || doc.fileUrl || null
      },
      itemLabel: doc.title,
      reason: reason.trim(),
      status: ACCESS_STATUSES.PENDING,
      createdAt: new Date().toISOString(),
      reviewedAt: null,
      reviewedBy: null,
      denialReason: null
    };

    if (!Array.isArray(db.data.access_requests)) {
      db.data.access_requests = [];
    }

    db.data.access_requests.unshift(newRequest);
    db.saveToStorage();
    db.syncToFirestore('access_requests', newRequest.id, newRequest);

    auditService.log({
      action: 'REQUEST_DOCUMENT_DOWNLOAD',
      objectType: 'ACCESS_REQUEST',
      objectId: newRequest.id,
      newValue: {
        department: dept.name,
        user: user.email,
        document: doc.title
      }
    });

    notificationService.broadcastToLegal({
      title: 'New Document Download Request',
      message: `${user.name} (${dept.name}) requested download permission for "${doc.title}".`,
      category: 'ACCESS',
      linkUrl: `#/access`
    });

    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent('access:updated', { detail: newRequest }));
    }
    return newRequest;
  }

  /**
   * Get filtered access requests
   * Ordinary users strictly receive only their own requests.
   * Legal Admin can view all requests across departments.
   */
  getRequests({ departmentId = '', requestType = '', status = '', myRequestsOnly = false } = {}) {
    const user = authService.getCurrentUser();
    if (!user) return [];

    const isLegal = authService.isLegalManager();
    let list = Array.isArray(db.data.access_requests) ? [...db.data.access_requests] : [];

    // Ordinary user isolation: only see their own requests
    if (!isLegal || myRequestsOnly) {
      list = list.filter(r => r.userId === user.id || r.userEmail?.toLowerCase() === user.email?.toLowerCase());
    }

    if (departmentId && departmentId !== 'ALL') {
      list = list.filter(r => r.departmentId === departmentId);
    }

    if (requestType && requestType !== 'ALL') {
      list = list.filter(r => r.requestType === requestType);
    }

    if (status && status !== 'ALL') {
      list = list.filter(r => r.status === status);
    }

    return list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  /**
   * Pending counts per department for Legal Admin summary cards
   */
  getPendingCountsByDepartment() {
    const counts = {};
    DEPARTMENTS.forEach(d => {
      counts[d.id] = 0;
    });

    const list = Array.isArray(db.data.access_requests) ? db.data.access_requests : [];
    list.forEach(r => {
      if (r.status === ACCESS_STATUSES.PENDING && r.departmentId) {
        counts[r.departmentId] = (counts[r.departmentId] || 0) + 1;
      }
    });

    return counts;
  }

  /**
   * Legal Admin: Approve Access Request (Individual, Selective, or Complete)
   * @param {string} requestId
   * @param {object} options - { approvedDepartments: string[], grantAll: boolean }
   */
  approveRequest(requestId, options = {}) {
    if (!authService.isLegalManager()) {
      throw new Error('Unauthorized: Only the Legal Admin can approve access requests.');
    }

    const list = db.data.access_requests || [];
    const request = list.find(r => r.id === requestId || r.requestId === requestId);
    if (!request) throw new Error('Access request not found.');

    const admin = authService.getCurrentUser();
    if (admin && (request.userId === admin.id || request.userEmail?.toLowerCase() === admin.email?.toLowerCase())) {
      if (!authService.isLegalAdmin()) {
        throw new Error('Unauthorized: You cannot approve your own access request.');
      }
    }

    request.status = ACCESS_STATUSES.APPROVED;
    request.reviewedAt = new Date().toISOString();
    request.reviewedBy = admin ? admin.email : 'admin@impacteers.club';
    request.denialReason = null;

    // Calculate departments to approve
    let deptsToGrant = [];
    if (options.grantAll) {
      deptsToGrant = DEPARTMENTS.map(d => d.id);
    } else if (Array.isArray(options.approvedDepartments) && options.approvedDepartments.length > 0) {
      deptsToGrant = options.approvedDepartments;
    } else if (Array.isArray(request.requestedDepartments) && request.requestedDepartments.length > 0) {
      deptsToGrant = request.requestedDepartments;
    } else if (request.departmentId) {
      deptsToGrant = [request.departmentId];
    }

    request.approvedDepartments = deptsToGrant;
    request.approvedDepartmentNames = deptsToGrant.map(id => DEPARTMENTS.find(d => d.id === id)?.name || id);
    if (Array.isArray(request.requestedDepartments) && request.requestedDepartments.length > 0) {
      request.deniedDepartments = request.requestedDepartments.filter(id => !deptsToGrant.includes(id));
      request.deniedDepartmentNames = request.deniedDepartments.map(id => DEPARTMENTS.find(d => d.id === id)?.name || id);
    }

    // Grant access to user profile
    let targetUser = db.data.users.find(u => u.id === request.userId || u.email?.toLowerCase() === request.userEmail?.toLowerCase());
    if (!targetUser && request.requestType === ACCESS_REQUEST_TYPES.LOGIN_ACCESS) {
      targetUser = {
        id: 'usr-' + Date.now().toString(36),
        name: request.userName,
        email: request.userEmail.toLowerCase(),
        role: 'BUSINESS_USER',
        roleLabel: `${request.departmentName} Stakeholder`,
        departmentId: request.departmentId,
        departmentName: request.departmentName,
        avatar: (request.userName || 'U').charAt(0).toUpperCase(),
        tagline: request.designation || 'Team Member',
        approvalStatus: ACCESS_STATUSES.APPROVED,
        loginApproved: true,
        isActive: true,
        permissions: [],
        grantedDatabases: [],
        approvedDownloads: []
      };
      db.data.users.push(targetUser);
    }

    if (targetUser) {
      if (!Array.isArray(targetUser.grantedDatabases)) {
        targetUser.grantedDatabases = [];
      }
      if (!Array.isArray(targetUser.approvedDownloads)) {
        targetUser.approvedDownloads = [];
      }

      if (request.requestType === ACCESS_REQUEST_TYPES.LOGIN_ACCESS) {
        targetUser.approvalStatus = ACCESS_STATUSES.APPROVED;
        targetUser.loginApproved = true;
        targetUser.isActive = true;
        deptsToGrant.forEach(deptId => {
          if (!targetUser.grantedDatabases.includes(deptId)) {
            targetUser.grantedDatabases.push(deptId);
          }
        });
      } else if (request.requestType === ACCESS_REQUEST_TYPES.DATABASE_ACCESS) {
        deptsToGrant.forEach(deptId => {
          if (!targetUser.grantedDatabases.includes(deptId)) {
            targetUser.grantedDatabases.push(deptId);
          }
        });
      } else if (request.requestType === ACCESS_REQUEST_TYPES.DOCUMENT_DOWNLOAD) {
        const docId = request.targetItem?.documentId;
        if (docId && !targetUser.approvedDownloads.includes(docId)) {
          targetUser.approvedDownloads.push(docId);
        }
      }

      db.syncToFirestore('users', targetUser.id, targetUser);
    }

    db.saveToStorage();
    db.syncToFirestore('access_requests', request.id, request);

    auditService.log({
      action: 'APPROVE_ACCESS_REQUEST',
      objectType: 'ACCESS_REQUEST',
      objectId: request.id,
      newValue: {
        status: ACCESS_STATUSES.APPROVED,
        requestType: request.requestType,
        targetItem: request.itemLabel,
        approvedDepartments: request.approvedDepartmentNames,
        approvedFor: request.userEmail
      }
    });

    notificationService.send({
      userId: request.userId,
      title: 'Access Request Approved ✅',
      message: `Your request for ${request.itemLabel} was approved (Granted databases: ${request.approvedDepartmentNames.join(', ')}).`,
      category: 'ACCESS',
      linkUrl: `#/access`
    });

    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent('access:updated', { detail: request }));
    }
    return request;
  }

  /**
   * Legal Admin: Direct User Access Profile Management
   * Allows adding or removing individual database permissions anytime.
   */
  updateUserAccessProfile(userId, { grantedDatabases, loginApproved, approvalStatus } = {}) {
    if (!authService.isLegalAdmin()) {
      throw new Error('Unauthorized: Only the Legal Admin can update user access profiles.');
    }

    const targetUser = db.data.users.find(u => u.id === userId || u.email?.toLowerCase() === userId?.toLowerCase());
    if (!targetUser) throw new Error('User not found.');

    if (Array.isArray(grantedDatabases)) {
      targetUser.grantedDatabases = [...new Set(grantedDatabases)];
    }
    if (typeof loginApproved === 'boolean') {
      targetUser.loginApproved = loginApproved;
    }
    if (approvalStatus) {
      targetUser.approvalStatus = approvalStatus;
    }

    db.saveToStorage();
    db.syncToFirestore('users', targetUser.id, targetUser);

    auditService.log({
      action: 'UPDATE_USER_ACCESS_PROFILE',
      objectType: 'USER_PROFILE',
      objectId: targetUser.id,
      newValue: {
        user: targetUser.email,
        grantedDatabases: targetUser.grantedDatabases,
        loginApproved: targetUser.loginApproved,
        approvalStatus: targetUser.approvalStatus
      }
    });

    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent('access:updated', { detail: targetUser }));
    }
    return targetUser;
  }

  /**
   * Legal Admin: Deny Access Request
   */
  denyRequest(requestId, denialReason = '') {
    if (!authService.isLegalManager()) {
      throw new Error('Unauthorized: Only the Legal Admin can deny access requests.');
    }

    const list = db.data.access_requests || [];
    const request = list.find(r => r.id === requestId || r.requestId === requestId);
    if (!request) throw new Error('Access request not found.');

    const admin = authService.getCurrentUser();
    request.status = ACCESS_STATUSES.DENIED;
    request.reviewedAt = new Date().toISOString();
    request.reviewedBy = admin ? admin.email : 'admin@impacteers.club';
    request.denialReason = denialReason ? denialReason.trim() : 'Request denied by Legal Admin.';

    // Update target user record if it exists
    const targetUser = db.data.users.find(u => u.id === request.userId || u.email?.toLowerCase() === request.userEmail?.toLowerCase());
    if (targetUser && request.requestType === ACCESS_REQUEST_TYPES.LOGIN_ACCESS) {
      targetUser.approvalStatus = ACCESS_STATUSES.DENIED;
      targetUser.loginApproved = false;
      targetUser.denialReason = request.denialReason;
      db.syncToFirestore('users', targetUser.id, targetUser);
    }

    db.saveToStorage();
    db.syncToFirestore('access_requests', request.id, request);

    auditService.log({
      action: 'DENY_ACCESS_REQUEST',
      objectType: 'ACCESS_REQUEST',
      objectId: request.id,
      newValue: {
        status: ACCESS_STATUSES.DENIED,
        denialReason: request.denialReason,
        deniedFor: request.userEmail
      }
    });

    notificationService.send({
      userId: request.userId,
      title: 'Access Request Denied ❌',
      message: `Your request for ${request.itemLabel} was denied: ${request.denialReason}`,
      category: 'ACCESS',
      linkUrl: `#/access`
    });

    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent('access:updated', { detail: request }));
    }
    return request;
  }
}

export const accessRequestService = new AccessRequestService();
