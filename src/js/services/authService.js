/**
 * Impacteers Legal docs
 * Authentication & Role-Based Access Control Service
 */

import { USER_ROLES } from '../constants.js';
import { db } from '../db.js';

import { dmsApi } from '../dmsApi.js';

class AuthService {
  currentUser = null;

  isLoggedIn() {
    return Boolean(this.currentUser);
  }

  async login(email, password) {
    const response = await dmsApi('login', { method: 'POST', json: { email, password } });
    const state = await response.json();
    db.load(state.rows);
    this.currentUser = state.user;
    window.dispatchEvent(new CustomEvent('auth:changed', { detail: state.user }));
    return state.user;
  }

  async signup(data) {
    const response = await dmsApi('signup', { method: 'POST', json: data });
    return response.json();
  }

  async logout() {
    await db.queue;
    await dmsApi('logout', { method: 'POST' });
    db.clear();
    this.currentUser = null;
    window.dispatchEvent(new CustomEvent('auth:changed'));
  }

  initAuth(callback) {
    db.refresh().then(({ user }) => {
      this.currentUser = user;
      callback(user);
    }).catch(error => {
      if (error.status !== 401) window.dispatchEvent(new CustomEvent('dms:save-error', { detail: error.message }));
      callback(null);
    });
  }

  getCurrentUser() {
    return this.currentUser;
  }

  getAllUsers() {
    return db.data.users;
  }

  // ==========================================
  // USER MANAGEMENT (CRUD)
  // ==========================================

  addUser(userData) {
    if (!this.isLegalAdmin()) throw new Error('Unauthorized');
    
    // Check if email/username exists
    const exists = db.data.users.find(u => u.email.toLowerCase() === userData.email.toLowerCase());
    if (exists) throw new Error('A user with this email already exists.');

    const newUser = {
      id: 'usr-' + Date.now().toString(36),
      name: userData.name,
      email: userData.email,
      role: userData.role || USER_ROLES.BUSINESS_USER,
      roleLabel: userData.roleLabel || 'User',
      departmentId: userData.departmentId || null,
      departmentName: userData.departmentName || '',
      avatar: userData.name.charAt(0).toUpperCase(),
      tagline: userData.tagline || '',
      isActive: true,
      permissions: userData.permissions || []
    };

    db.data.users.push(newUser);
    db.saveToStorage();
    this.logAudit('ADD_USER', `Added new user ${newUser.email}`, newUser.id);
    return newUser;
  }

  updateUser(userId, updates) {
    if (!this.isLegalAdmin()) throw new Error('Unauthorized');
    
    const userIndex = db.data.users.findIndex(u => u.id === userId);
    if (userIndex === -1) throw new Error('User not found.');

    const oldEmail = db.data.users[userIndex].email;
    const newEmail = updates.email ? updates.email.trim().toLowerCase() : oldEmail;

    // Check for email conflicts
    if (newEmail !== oldEmail.toLowerCase()) {
      const exists = db.data.users.find((u, i) => i !== userIndex && u.email.toLowerCase() === newEmail);
      if (exists) throw new Error(`A user with email '${newEmail}' already exists.`);
    }

    db.data.users[userIndex] = { ...db.data.users[userIndex], ...updates, email: newEmail };
    db.saveToStorage();
    
    // If the edited user is currently logged in, sync the active session
    if (this.currentUser && (this.currentUser.id === userId || this.currentUser.email.toLowerCase() === oldEmail.toLowerCase())) {
      this.currentUser = { ...this.currentUser, ...db.data.users[userIndex] };

    }

    this.logAudit('UPDATE_USER', `Updated user details for ${newEmail} (was: ${oldEmail})`, userId);
    return db.data.users[userIndex];
  }

  deleteUser(userId) {
    if (!this.isLegalAdmin()) throw new Error('Unauthorized');
    if (userId === this.currentUser.id) throw new Error('Cannot delete your own account.');

    const userIndex = db.data.users.findIndex(u => u.id === userId);
    if (userIndex === -1) throw new Error('User not found.');

    const deletedEmail = db.data.users[userIndex].email;
    db.data.users.splice(userIndex, 1);
    db.saveToStorage();
    this.logAudit('DELETE_USER', `Deleted user ${deletedEmail}`, userId);
  }

  logAudit(action, details, targetId = null) {
    if (!db.data.auditLogs) db.data.auditLogs = [];
    db.data.auditLogs.unshift({
      id: 'audit-' + Date.now(),
      actorId: this.currentUser ? this.currentUser.id : 'system',
      actorName: this.currentUser ? this.currentUser.name : 'System',
      action,
      details,
      targetId,
      timestamp: new Date().toISOString()
    });
    db.saveToStorage();
  }

  // ==========================================
  // ROLE HELPERS
  // ==========================================

  isLegalAdmin() {
    return this.isLegalManager();
  }

  isLegalManager() {
    return this.currentUser && (this.currentUser.role === USER_ROLES.LEGAL_MANAGER || this.currentUser.role === USER_ROLES.LEGAL_ADMIN);
  }

  isLegalTeam() {
    return this.isLegalManager();
  }

  isChairman() {
    return this.currentUser && this.currentUser.role === USER_ROLES.CHAIRMAN;
  }

  isBusinessUser() {
    return this.currentUser && this.currentUser.role === USER_ROLES.BUSINESS_USER;
  }

  /**
   * Check if user can view internal legal remarks
   */
  canViewInternalNotes() {
    return this.isLegalManager();
  }

  /**
   * Check if user can perform editing/workflow mutation
   */
  canMutate() {
    // Chairman is strictly VIEW-ONLY
    if (this.isChairman()) return false;
    return true;
  }

  /**
   * Check if user can access a department
   */
  canAccessDepartment(departmentId) {
    if (!this.currentUser) return false;
    if (this.isLegalManager() || this.isChairman()) return true;
    return this.currentUser.departmentId === departmentId;
  }

  /**
   * Check access to a document
   */
  canAccessDocument(doc) {
    if (!this.currentUser || !doc) return false;
    if (this.isLegalManager() || this.isChairman()) return true;
    if (doc.departmentId === 'LEGAL_ONLY' || doc.isPrivilegedOnly) return false;
    if (doc.departmentId === 'ALL' || this.currentUser.approvedDownloads?.includes(doc.id)) return true;
    if (doc.sharedWithDeptIds && doc.sharedWithDeptIds.includes(this.currentUser.departmentId)) return true;
    return this.currentUser.departmentId === doc.departmentId;
  }

  /**
   * Check access to a request
   */
  canAccessRequest(req) {
    if (!this.currentUser || !req) return false;
    if (this.isLegalManager() || this.isChairman()) return true;
    return this.currentUser.departmentId === req.departmentId || this.currentUser.id === req.requestorId;
  }
}

export const authService = new AuthService();
