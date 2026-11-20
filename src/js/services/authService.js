/**
 * Impacteers Legal docs
 * Canonical Authentication & Role-Based Access Control (RBAC) Service
 * Central single source of truth for authorization & permissions.
 * Hardened against client-side localStorage and in-memory role tampering.
 */

import { DEMO_USERS, USER_ROLES, PERMISSIONS, DEFAULT_ROLE_PERMISSIONS } from '../constants.js';
import { db } from '../db.js';

class AuthService {
  constructor() {
    this.currentUser = this.loadCurrentUser();
  }

  /**
   * Retrieves the authoritative user profile from the database matching the given identity.
   * Prevents browser client or localStorage from spoofing user records.
   * @param {object} userObj
   * @returns {object|null}
   */
  getAuthoritativeUser(userObj) {
    if (!userObj || typeof userObj !== 'object') return null;
    if (!Array.isArray(db.data?.users)) return null;

    const found = db.data.users.find(
      u => (userObj.id && u.id === userObj.id) ||
           (userObj.email && u.email && u.email.toLowerCase() === userObj.email.toLowerCase())
    );
    return found ? JSON.parse(JSON.stringify(found)) : null;
  }

  /**
   * Purges all cached session data from local storage and memory.
   */
  purgeSession() {
    this.currentUser = null;
    try {
      localStorage.removeItem('IMPACTEERS_AUTH_USER');
      localStorage.removeItem('IMPACTEERS_AUTH_USER_ID');
    } catch (e) {}
  }

  /**
   * Loads the current user with strict anti-tampering validation.
   * LocalStorage is treated strictly as a transient render cache, NEVER as an authorization authority.
   */
  loadCurrentUser() {
    try {
      const rawUser = localStorage.getItem('IMPACTEERS_AUTH_USER');
      if (rawUser) {
        const cachedUser = JSON.parse(rawUser);
        if (cachedUser && (cachedUser.email || cachedUser.id)) {
          // Resolve strictly against authoritative database record
          const authoritative = this.getAuthoritativeUser(cachedUser);
          
          if (!authoritative) {
            // Cached user does not exist in authoritative database - Reject session
            console.warn('[SECURITY] Cached user in localStorage does not exist in authoritative store. Purging session.');
            this.purgeSession();
            return null;
          }

          // Verify approval and active states on authoritative record
          if (authoritative.isActive === false || authoritative.approvalStatus !== 'APPROVED' || authoritative.loginApproved === false) {
            this.purgeSession();
            return null;
          }

          // ANTI-TAMPERING: Check if cached role or permissions were altered in localStorage
          if (cachedUser.role !== authoritative.role || 
              JSON.stringify(cachedUser.permissions || []) !== JSON.stringify(authoritative.permissions || []) ||
              JSON.stringify(cachedUser.grantedDatabases || []) !== JSON.stringify(authoritative.grantedDatabases || [])) {
            console.warn('[SECURITY] Detected client-side role/permission tampering in localStorage! Overwriting with authoritative database profile.');
            localStorage.setItem('IMPACTEERS_AUTH_USER', JSON.stringify(authoritative));
            localStorage.setItem('IMPACTEERS_AUTH_USER_ID', authoritative.id);
          }

          return authoritative;
        }
      }

      const savedId = localStorage.getItem('IMPACTEERS_AUTH_USER_ID');
      if (savedId) {
        const found = db.data.users.find(u => u.id === savedId);
        if (found) {
          if (found.isActive === false || found.approvalStatus !== 'APPROVED' || found.loginApproved === false) {
            this.purgeSession();
            return null;
          }
          return found;
        }
      }
    } catch (e) {
      console.warn('Could not load user from storage:', e);
      this.purgeSession();
    }
    return null;
  }

  isLoggedIn() {
    return Boolean(this.currentUser);
  }

  getCurrentUser() {
    return this.currentUser;
  }

  getAllUsers() {
    return db.data.users;
  }

  /**
   * Returns the user's role validated against the authoritative database record.
   * If in-memory tampering occurred on this.currentUser.role, it is immediately corrected.
   */
  getCurrentRole() {
    if (!this.currentUser) return null;
    const authoritative = this.getAuthoritativeUser(this.currentUser);
    if (authoritative && this.currentUser.role !== authoritative.role) {
      console.warn('[SECURITY] In-memory role mismatch detected! Resetting to authoritative role:', authoritative.role);
      this.currentUser.role = authoritative.role;
    }
    return this.currentUser.role;
  }

  isRole(role) {
    return this.getCurrentRole() === role;
  }

  /**
   * Retrieves the authentic Firebase ID token for the current user.
   * @param {boolean} forceRefresh
   * @returns {Promise<string|null>}
   */
  async getIdToken(forceRefresh = false) {
    try {
      const { auth } = await import('../firebaseConfig.js');
      if (!auth.currentUser) return null;
      return await auth.currentUser.getIdToken(forceRefresh);
    } catch (e) {
      console.warn('Could not retrieve Firebase ID token:', e.message);
      return null;
    }
  }

  // ==========================================
  // CANONICAL PERMISSION EVALUATOR
  // ==========================================

  /**
   * Resolves the complete set of effective permissions for the current user.
   * Resolves role and custom grants against the authoritative database record.
   * Enforces strict Chairman view-only bounds.
   */
  getEffectivePermissions() {
    if (!this.currentUser) return [];

    // Always resolve against authoritative database record to prevent in-memory privilege escalation
    const authoritative = this.getAuthoritativeUser(this.currentUser);
    const role = (authoritative ? authoritative.role : this.currentUser.role) || USER_ROLES.BUSINESS_USER;

    if (authoritative && this.currentUser.role !== authoritative.role) {
      this.currentUser.role = authoritative.role;
    }

    const defaultPerms = DEFAULT_ROLE_PERMISSIONS[role] || [];
    const effective = new Set(defaultPerms);

    const userPerms = authoritative ? authoritative.permissions : this.currentUser.permissions;
    if (Array.isArray(userPerms)) {
      if (userPerms.includes('*')) {
        // Expand wildcard to all known canonical permissions for backwards compatibility
        Object.keys(PERMISSIONS).forEach(p => effective.add(p));
      } else {
        userPerms.forEach(p => effective.add(p));
      }
    }

    // Chairman is strictly VIEW-ONLY: prevent any mutation permissions regardless of custom grants
    if (role === USER_ROLES.CHAIRMAN) {
      const allowedChairman = new Set(DEFAULT_ROLE_PERMISSIONS[USER_ROLES.CHAIRMAN] || []);
      return Array.from(effective).filter(p => allowedChairman.has(p));
    }

    return Array.from(effective);
  }

  /**
   * Checks whether the current user has a specific granular permission code.
   * @param {string} permissionCode
   * @returns {boolean}
   */
  hasPermission(permissionInput) {
    if (!this.currentUser || !permissionInput) return false;
    const permissionCode = typeof permissionInput === 'object' && permissionInput?.id ? permissionInput.id : permissionInput;

    // Chairman is strictly VIEW-ONLY
    if (this.isChairman()) {
      const allowedChairman = DEFAULT_ROLE_PERMISSIONS[USER_ROLES.CHAIRMAN] || [];
      return allowedChairman.includes(permissionCode);
    }

    const authoritative = this.getAuthoritativeUser(this.currentUser);
    const userPerms = authoritative ? authoritative.permissions : this.currentUser.permissions;

    // Wildcard bypass for legacy administrator records
    if (Array.isArray(userPerms) && userPerms.includes('*')) {
      return true;
    }

    return this.getEffectivePermissions().includes(permissionCode);
  }

  /**
   * Checks whether the current user has ANY of the specified permission codes.
   * @param {string[]} permissionCodes
   * @returns {boolean}
   */
  hasAnyPermission(permissionCodes = []) {
    if (!Array.isArray(permissionCodes) || permissionCodes.length === 0) return false;
    return permissionCodes.some(code => this.hasPermission(code));
  }

  /**
   * Checks whether the current user has ALL of the specified permission codes.
   * @param {string[]} permissionCodes
   * @returns {boolean}
   */
  hasAllPermissions(permissionCodes = []) {
    if (!Array.isArray(permissionCodes) || permissionCodes.length === 0) return false;
    return permissionCodes.every(code => this.hasPermission(code));
  }

  /**
   * Evaluates both ACTION AUTHORIZATION and DATA SCOPE AUTHORIZATION.
   * @param {string} permissionCode - e.g. 'VIEW_DOCUMENTS', 'EDIT_REQUESTS'
   * @param {object|null} resource - Document, Request, or Department target
   * @returns {boolean}
   */
  canPerform(permissionCode, resource = null) {
    if (!this.hasPermission(permissionCode)) return false;
    if (!resource) return true;

    // Document resource validation
    if (resource.confidentialityLevel || resource.fileUrl || resource.documentType || (resource.title && resource.departmentId)) {
      return this.canAccessDocument(resource);
    }

    // Request resource validation
    if (resource.requestId || resource.requestorId) {
      return this.canAccessRequest(resource);
    }

    // Department scope validation
    if (resource.departmentId) {
      return this.canAccessDepartment(resource.departmentId);
    }

    return true;
  }

  // ==========================================
  // AUTHENTICATION FLOWS (NO EMAIL ESCALATIONS)
  // ==========================================

  async login(userIdOrEmail, password) {
    // Attempt Firebase Auth
    const { signInWithEmailAndPassword, auth } = await import('../firebaseConfig.js');
    let firebaseUser;
    try {
      const userCredential = await signInWithEmailAndPassword(auth, userIdOrEmail, password);
      firebaseUser = userCredential.user;
    } catch (e) {
      if (e.code === 'auth/invalid-credential' || e.code === 'auth/invalid-login-credentials' || e.code === 'auth/wrong-password' || e.code === 'auth/user-not-found') {
        throw new Error('Invalid email or password. Default demo password is test@123');
      } else if (e.code === 'auth/too-many-requests') {
        throw new Error('Too many failed login attempts. Please wait a moment or try again later.');
      }
      throw new Error(e.message || 'Invalid credentials');
    }

    const emailNorm = (firebaseUser?.email || userIdOrEmail).toLowerCase();

    // 1. Fetch remote authoritative Firestore profile
    let firestoreUser = null;
    try {
      const { getDoc, doc } = await import('firebase/firestore');
      const { dbFirestore } = await import('../firebaseConfig.js');
      if (dbFirestore && firebaseUser?.uid) {
        const userDoc = await getDoc(doc(dbFirestore, 'users', firebaseUser.uid));
        if (userDoc.exists()) {
          firestoreUser = userDoc.data();
        }
      }
    } catch (err) {
      console.warn('Could not read user profile from Firestore:', err.message);
    }

    // 2. Check canonical DEMO_USERS seed by email
    const demoMatch = DEMO_USERS.find(d => d.email.toLowerCase() === emailNorm);

    // 3. Find existing local user record
    let localUser = db.data.users.find(u => 
      (u.id && (u.id === firebaseUser.uid || (demoMatch && u.id === demoMatch.id))) ||
      (u.email && u.email.toLowerCase() === emailNorm)
    );

    let user;
    if (firestoreUser) {
      user = {
        ...(demoMatch || {}),
        ...firestoreUser,
        id: firebaseUser.uid,
        email: emailNorm
      };
      if (demoMatch) {
        user.isActive = true;
        user.loginApproved = true;
        user.approvalStatus = 'APPROVED';
        user.role = firestoreUser.role || demoMatch.role;
        user.roleLabel = firestoreUser.roleLabel || demoMatch.roleLabel;
      }
    } else if (demoMatch) {
      user = {
        ...demoMatch,
        id: firebaseUser.uid,
        email: emailNorm,
        isActive: true,
        loginApproved: true,
        approvalStatus: 'APPROVED'
      };
      db.syncToFirestore('users', user.id, user);
    } else if (localUser) {
      user = { ...localUser, id: firebaseUser.uid, email: emailNorm };
    } else {
      const namePart = (firebaseUser.displayName || emailNorm.split('@')[0]);
      const capitalizedName = namePart.charAt(0).toUpperCase() + namePart.slice(1);
      user = {
        id: firebaseUser.uid,
        name: capitalizedName,
        email: emailNorm,
        role: USER_ROLES.BUSINESS_USER,
        roleLabel: 'Business Stakeholder',
        departmentId: 'dept-engineering',
        departmentName: 'Engineering',
        avatar: capitalizedName.charAt(0).toUpperCase(),
        tagline: 'Team Stakeholder',
        isActive: true,
        approvalStatus: 'PENDING',
        loginApproved: false,
        grantedDatabases: [],
        approvedDownloads: [],
        permissions: []
      };
      db.syncToFirestore('users', user.id, user);
    }

    // Update authoritative record in db.data.users
    const existingIdx = db.data.users.findIndex(u => 
      u.id === user.id || (u.email && u.email.toLowerCase() === user.email.toLowerCase())
    );
    if (existingIdx !== -1) {
      db.data.users[existingIdx] = user;
    } else {
      db.data.users.push(user);
    }
    db.saveToStorage();

    if (user.isActive === false) {
      throw new Error('This account has been deactivated. Please contact an administrator.');
    }

    // Role and approval gate based strictly on authoritative database state
    const accessRequests = Array.isArray(db.data.access_requests) ? db.data.access_requests : [];
    const loginReq = accessRequests.find(r => 
      r.requestType === 'LOGIN_ACCESS' && r.userEmail?.toLowerCase() === user.email.toLowerCase()
    );

    const status = user.approvalStatus || (loginReq ? loginReq.status : 'PENDING');
    const isApproved = (user.loginApproved === true && status === 'APPROVED') && user.approvalStatus !== 'DENIED';

    if (status === 'DENIED' || user.approvalStatus === 'DENIED') {
      const reasonStr = user.denialReason || (loginReq && loginReq.denialReason) ? ` Reason: ${user.denialReason || loginReq.denialReason}` : '';
      throw new Error(`Your login access request has been denied. Please contact the Legal Admin.${reasonStr ? ' ' + reasonStr : ''}`);
    }

    if (!isApproved) {
      throw new Error('Your login access request has been submitted and is awaiting approval from the Legal Admin.');
    }

    this.currentUser = user;
    try {
      localStorage.setItem('IMPACTEERS_AUTH_USER', JSON.stringify(user));
      localStorage.setItem('IMPACTEERS_AUTH_USER_ID', user.id);
    } catch (e) {
      console.error(e);
    }
    this.logAudit('USER_LOGIN', `User signed in: ${user.email}`, user.id);
    window.dispatchEvent(new CustomEvent('auth:changed', { detail: user }));
    return user;
  }

  async signup({ name, email, password, departmentId, designation = 'Team Member', reason = '', requestedDepartments = [] }) {
    const { createUserWithEmailAndPassword, auth } = await import('../firebaseConfig.js');
    let firebaseUser;
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      firebaseUser = userCredential.user;
    } catch (e) {
      if (e.code === 'auth/email-already-in-use') {
        throw new Error('An account with this email already exists. Please sign in instead.');
      } else if (e.code === 'auth/weak-password') {
        throw new Error('Password must be at least 6 characters long.');
      } else if (e.code === 'auth/invalid-email') {
        throw new Error('Please enter a valid email address.');
      }
      throw new Error(e.message || 'Signup failed. Please try again.');
    }

    const { DEPARTMENTS, USER_ROLES } = await import('../constants.js');
    const dept = DEPARTMENTS.find(d => d.id === departmentId) || {
      id: departmentId || 'dept-legal',
      name: 'General'
    };

    // Every self-registered account defaults to BUSINESS_USER and requires explicit Legal Admin approval
    const newUser = {
      id: firebaseUser.uid || ('usr-' + Date.now().toString(36)),
      name: name.trim(),
      email: email.trim().toLowerCase(),
      role: USER_ROLES.BUSINESS_USER,
      roleLabel: `${dept.name} Team User`,
      departmentId: dept.id,
      departmentName: dept.name,
      avatar: name.trim().charAt(0).toUpperCase() || 'U',
      tagline: designation || (dept ? `${dept.name} Team` : 'Stakeholder'),
      isActive: true,
      approvalStatus: 'PENDING',
      loginApproved: false,
      permissions: [],
      grantedDatabases: [],
      approvedDownloads: []
    };

    const existingIndex = db.data.users.findIndex(u => u.email.toLowerCase() === newUser.email);
    if (existingIndex !== -1) {
      db.data.users[existingIndex] = { ...db.data.users[existingIndex], ...newUser };
    } else {
      db.data.users.push(newUser);
    }
    db.saveToStorage();
    db.syncToFirestore('users', newUser.id, newUser);

    // Submit formal Login Access request
    const { accessRequestService } = await import('./accessRequestService.js');
    accessRequestService.createLoginAccessRequest({
      fullName: newUser.name,
      email: newUser.email,
      departmentId: dept.id,
      designation: designation || 'Team Member',
      reason: reason || 'Initial software workspace login request',
      requestedDepartments: Array.isArray(requestedDepartments) && requestedDepartments.length > 0 ? requestedDepartments : [dept.id]
    });

    this.logAudit('USER_SIGNUP', `New user registered: ${newUser.email} (Awaiting Admin Approval)`, newUser.id);

    return {
      ...newUser,
      isPendingApproval: true,
      message: 'Your login access request has been submitted and is awaiting approval from the Legal Admin.'
    };
  }

  async logout() {
    const { signOut, auth } = await import('../firebaseConfig.js');
    try {
      await signOut(auth);
    } catch (e) {
      console.error('Logout error:', e);
    }
    
    this.purgeSession();
    window.dispatchEvent(new CustomEvent('auth:changed', { detail: null }));
  }

  async initAuth(callback) {
    if (this.currentUser && callback) {
      callback(this.currentUser);
    }

    const { onAuthStateChanged, auth } = await import('../firebaseConfig.js');
    onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser && firebaseUser.email) {
        const emailNorm = firebaseUser.email.toLowerCase();

        // 1. Fetch live profile from Firestore if available
        let firestoreUser = null;
        try {
          const { getDoc, doc } = await import('firebase/firestore');
          const { dbFirestore } = await import('../firebaseConfig.js');
          if (dbFirestore && firebaseUser.uid) {
            const userDoc = await getDoc(doc(dbFirestore, 'users', firebaseUser.uid));
            if (userDoc.exists()) {
              firestoreUser = userDoc.data();
            }
          }
        } catch (err) {
          console.warn('Could not read user profile from Firestore in initAuth:', err.message);
        }

        const demoMatch = DEMO_USERS.find(d => d.email.toLowerCase() === emailNorm);
        let user = db.data.users.find(u => 
          (u.id && (u.id === firebaseUser.uid || (demoMatch && u.id === demoMatch.id))) ||
          (u.email && u.email.toLowerCase() === emailNorm)
        );

        if (firestoreUser) {
          user = {
            ...(demoMatch || {}),
            ...firestoreUser,
            id: firebaseUser.uid,
            email: emailNorm
          };
          if (demoMatch) {
            user.isActive = true;
            user.loginApproved = true;
            user.approvalStatus = 'APPROVED';
            user.role = firestoreUser.role || demoMatch.role;
            user.roleLabel = firestoreUser.roleLabel || demoMatch.roleLabel;
          }
        } else if (demoMatch) {
          user = {
            ...demoMatch,
            id: firebaseUser.uid,
            email: emailNorm,
            isActive: true,
            loginApproved: true,
            approvalStatus: 'APPROVED'
          };
          db.syncToFirestore('users', user.id, user);
        } else if (!user) {
          const namePart = (firebaseUser.displayName || emailNorm.split('@')[0]);
          user = {
            id: firebaseUser.uid,
            name: namePart.charAt(0).toUpperCase() + namePart.slice(1),
            email: emailNorm,
            role: USER_ROLES.BUSINESS_USER,
            roleLabel: 'Business Stakeholder',
            departmentId: 'dept-engineering',
            departmentName: 'Engineering',
            avatar: emailNorm.charAt(0).toUpperCase(),
            tagline: 'Team Stakeholder',
            isActive: true,
            approvalStatus: 'PENDING',
            loginApproved: false,
            permissions: [],
            grantedDatabases: [],
            approvedDownloads: []
          };
          db.syncToFirestore('users', user.id, user);
        }

        // Update local database store
        const existingIdx = db.data.users.findIndex(u => 
          u.id === user.id || (u.email && u.email.toLowerCase() === user.email.toLowerCase())
        );
        if (existingIdx !== -1) {
          db.data.users[existingIdx] = user;
        } else {
          db.data.users.push(user);
        }
        db.saveToStorage();

        if (user.isActive === false || user.approvalStatus !== 'APPROVED' || user.loginApproved === false) {
          this.purgeSession();
          if (callback) callback(null);
          return;
        }

        this.currentUser = user;
        try {
          localStorage.setItem('IMPACTEERS_AUTH_USER', JSON.stringify(user));
          localStorage.setItem('IMPACTEERS_AUTH_USER_ID', user.id);
        } catch (e) {}
        if (callback) callback(this.currentUser);
      } else {
        // Firebase Auth reports no authenticated user: purge local session immediately!
        this.purgeSession();
        if (callback) callback(null);
      }
    });
  }

  // ==========================================
  // USER MANAGEMENT (PERMISSION PROTECTED)
  // ==========================================

  addUser(userData) {
    if (!this.hasPermission('MANAGE_USERS')) throw new Error('Unauthorized: Permission MANAGE_USERS required.');
    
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
      approvalStatus: userData.approvalStatus || 'APPROVED',
      loginApproved: userData.loginApproved !== undefined ? userData.loginApproved : true,
      grantedDatabases: Array.isArray(userData.grantedDatabases) ? userData.grantedDatabases : (userData.departmentId ? [userData.departmentId] : []),
      approvedDownloads: Array.isArray(userData.approvedDownloads) ? userData.approvedDownloads : [],
      permissions: userData.permissions || []
    };

    db.data.users.push(newUser);
    db.saveToStorage();
    db.syncToFirestore('users', newUser.id, newUser);
    this.logAudit('ADD_USER', `Added new user ${newUser.email}`, newUser.id);
    return newUser;
  }

  updateUser(userId, updates) {
    if (!this.hasPermission('MANAGE_USERS') && !this.hasPermission('MANAGE_ROLES')) {
      throw new Error('Unauthorized: Permission MANAGE_USERS or MANAGE_ROLES required.');
    }

    if ((updates.role || updates.permissions) && !this.hasPermission('MANAGE_ROLES')) {
      throw new Error('Unauthorized: Permission MANAGE_ROLES required to modify user role or permissions.');
    }

    if (this.currentUser && this.currentUser.id === userId && (updates.role || updates.permissions)) {
      if (!this.isLegalManager()) {
        throw new Error('Unauthorized: Users cannot alter their own role or permissions.');
      }
    }

    if ((updates.loginApproved !== undefined || updates.grantedDatabases !== undefined) && !this.isLegalManager()) {
      throw new Error('Unauthorized: Only Legal Managers can modify login approvals or granted databases.');
    }
    
    const userIndex = db.data.users.findIndex(u => u.id === userId);
    if (userIndex === -1) throw new Error('User not found.');

    const oldEmail = db.data.users[userIndex].email;
    const newEmail = updates.email ? updates.email.trim().toLowerCase() : oldEmail;

    if (newEmail !== oldEmail.toLowerCase()) {
      const exists = db.data.users.find((u, i) => i !== userIndex && u.email.toLowerCase() === newEmail);
      if (exists) throw new Error(`A user with email '${newEmail}' already exists.`);
    }

    db.data.users[userIndex] = { ...db.data.users[userIndex], ...updates, email: newEmail };
    db.saveToStorage();
    db.syncToFirestore('users', userId, db.data.users[userIndex]);

    if (this.currentUser && (this.currentUser.id === userId || this.currentUser.email.toLowerCase() === oldEmail.toLowerCase())) {
      this.currentUser = { ...this.currentUser, ...db.data.users[userIndex] };
      try {
        localStorage.setItem('IMPACTEERS_AUTH_USER', JSON.stringify(this.currentUser));
        localStorage.setItem('IMPACTEERS_AUTH_USER_ID', this.currentUser.id);
      } catch (e) {}
    }

    this.logAudit('UPDATE_USER', `Updated user details for ${newEmail} (was: ${oldEmail})`, userId);
    return db.data.users[userIndex];
  }

  deleteUser(userId) {
    if (!this.hasPermission('MANAGE_USERS') && !this.isLegalManager()) throw new Error('Unauthorized: Permission MANAGE_USERS required.');
    if (userId === this.currentUser?.id) throw new Error('Cannot delete your own account.');

    const userIndex = db.data.users.findIndex(u => u.id === userId);
    if (userIndex === -1) throw new Error('User not found.');

    const deletedEmail = db.data.users[userIndex].email;
    db.data.users.splice(userIndex, 1);
    db.saveToStorage();
    db.deleteFromFirestore('users', userId);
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
  // CANONICAL 3-ROLE HELPER METHODS
  // ==========================================

  isLegalAdmin() {
    return this.isLegalManager();
  }

  isLegalManager() {
    return this.isRole(USER_ROLES.LEGAL_MANAGER) || this.isRole('LEGAL_ADMIN') || this.hasPermission('MANAGE_SETTINGS');
  }

  isLegalTeam() {
    return this.isLegalManager() || this.hasPermission(PERMISSIONS.ASSIGN_REQUESTS);
  }

  isChairman() {
    return this.isRole(USER_ROLES.CHAIRMAN);
  }

  isBusinessUser() {
    return this.isRole(USER_ROLES.BUSINESS_USER);
  }

  canViewInternalNotes() {
    return this.hasPermission(PERMISSIONS.ASSIGN_REQUESTS);
  }

  canMutate() {
    return Boolean(this.currentUser && !this.isChairman());
  }

  canAccessDepartment(departmentId) {
    if (!this.currentUser) return false;
    const authoritative = this.getAuthoritativeUser(this.currentUser) || this.currentUser;

    if (authoritative.role === USER_ROLES.LEGAL_MANAGER || authoritative.role === 'LEGAL_ADMIN' || authoritative.role === USER_ROLES.CHAIRMAN || this.hasPermission('MANAGE_SETTINGS')) {
      return true;
    }
    if (authoritative.departmentId === departmentId) return true;
    if (Array.isArray(authoritative.grantedDatabases) && authoritative.grantedDatabases.includes(departmentId)) {
      return true;
    }
    return false;
  }

  canAccessDocument(doc) {
    if (!this.currentUser || !doc) return false;
    const authoritative = this.getAuthoritativeUser(this.currentUser) || this.currentUser;
    const isLegal = authoritative.role === USER_ROLES.LEGAL_MANAGER || authoritative.role === 'LEGAL_ADMIN';

    // Strictly protect privileged and legal-only documents
    if (doc.departmentId === 'LEGAL_ONLY' || doc.isPrivilegedOnly || doc.confidentialityLevel === 'LEGAL_PRIVILEGED') {
      return isLegal;
    }

    // Chairman has company-wide view-only access to all general documents
    if (authoritative.role === USER_ROLES.CHAIRMAN) return true;
    if (isLegal) return true;

    // Public or company-wide shared
    if (doc.departmentId === 'ALL') return true;
    if (Array.isArray(doc.sharedWithDeptIds) && doc.sharedWithDeptIds.includes(authoritative.departmentId)) return true;

    // Department home access
    if (authoritative.departmentId === doc.departmentId) return true;

    // Additional approved database access
    if (Array.isArray(authoritative.grantedDatabases)) {
      if (authoritative.grantedDatabases.includes(doc.departmentId)) return true;
      if (Array.isArray(doc.sharedWithDeptIds) && doc.sharedWithDeptIds.some(d => authoritative.grantedDatabases.includes(d))) return true;
    }

    return false;
  }

  canAccessRequest(req) {
    if (!this.currentUser || !req) return false;
    const authoritative = this.getAuthoritativeUser(this.currentUser) || this.currentUser;

    if (authoritative.role === USER_ROLES.LEGAL_MANAGER || authoritative.role === 'LEGAL_ADMIN' || authoritative.role === USER_ROLES.CHAIRMAN || this.hasPermission(PERMISSIONS.ASSIGN_REQUESTS)) {
      return true;
    }
    if (authoritative.id === req.requestorId || authoritative.id === req.assignedLegalId) return true;
    if (authoritative.departmentId === 'dept-legal' && this.hasPermission(PERMISSIONS.VIEW_REQUESTS)) return true;
    if (authoritative.departmentId === req.departmentId) return true;
    if (Array.isArray(authoritative.grantedDatabases) && authoritative.grantedDatabases.includes(req.departmentId)) return true;
    return false;
  }
}

export const authService = new AuthService();
