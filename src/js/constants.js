/**
 * Impacteers Legal docs
 * Constants & Role Definitions
 */

export const USER_ROLES = {
  LEGAL_MANAGER: 'LEGAL_MANAGER',
  CHAIRMAN: 'CHAIRMAN',
  BUSINESS_USER: 'BUSINESS_USER'
};

export const PERMISSION_CATEGORIES = {
  LEGAL_REQUESTS: 'Legal Requests',
  DOCUMENTS: 'Documents & Agreements',
  CONTRACTS: 'Contract Management',
  USER_MANAGEMENT: 'User & Access Management',
  REPORTS: 'Reports & Dashboard',
  SYSTEM: 'System / Administrative'
};

export const PERMISSIONS = {
  // Legal Requests
  VIEW_REQUESTS: { id: 'VIEW_REQUESTS', label: 'View Legal Requests', category: PERMISSION_CATEGORIES.LEGAL_REQUESTS },
  CREATE_REQUESTS: { id: 'CREATE_REQUESTS', label: 'Create Legal Requests', category: PERMISSION_CATEGORIES.LEGAL_REQUESTS },
  EDIT_REQUESTS: { id: 'EDIT_REQUESTS', label: 'Edit Legal Requests', category: PERMISSION_CATEGORIES.LEGAL_REQUESTS },
  ASSIGN_REQUESTS: { id: 'ASSIGN_REQUESTS', label: 'Assign Legal Requests', category: PERMISSION_CATEGORIES.LEGAL_REQUESTS },

  // Documents
  VIEW_DOCUMENTS: { id: 'VIEW_DOCUMENTS', label: 'View Documents', category: PERMISSION_CATEGORIES.DOCUMENTS },
  UPLOAD_DOCUMENTS: { id: 'UPLOAD_DOCUMENTS', label: 'Upload Documents', category: PERMISSION_CATEGORIES.DOCUMENTS },
  EDIT_DOCUMENTS: { id: 'EDIT_DOCUMENTS', label: 'Edit Documents', category: PERMISSION_CATEGORIES.DOCUMENTS },
  APPROVE_DOCUMENTS: { id: 'APPROVE_DOCUMENTS', label: 'Approve Documents', category: PERMISSION_CATEGORIES.DOCUMENTS },
  DELETE_DOCUMENTS: { id: 'DELETE_DOCUMENTS', label: 'Delete Documents', category: PERMISSION_CATEGORIES.DOCUMENTS },

  // Contracts
  VIEW_CONTRACTS: { id: 'VIEW_CONTRACTS', label: 'View Contracts', category: PERMISSION_CATEGORIES.CONTRACTS },
  CREATE_CONTRACTS: { id: 'CREATE_CONTRACTS', label: 'Create Contracts', category: PERMISSION_CATEGORIES.CONTRACTS },
  EDIT_CONTRACTS: { id: 'EDIT_CONTRACTS', label: 'Edit Contracts', category: PERMISSION_CATEGORIES.CONTRACTS },
  APPROVE_CONTRACTS: { id: 'APPROVE_CONTRACTS', label: 'Approve Contracts', category: PERMISSION_CATEGORIES.CONTRACTS },

  // User Management
  VIEW_USERS: { id: 'VIEW_USERS', label: 'View Users', category: PERMISSION_CATEGORIES.USER_MANAGEMENT },
  MANAGE_USERS: { id: 'MANAGE_USERS', label: 'Add/Edit Users', category: PERMISSION_CATEGORIES.USER_MANAGEMENT },
  MANAGE_ROLES: { id: 'MANAGE_ROLES', label: 'Assign Roles & Permissions', category: PERMISSION_CATEGORIES.USER_MANAGEMENT },

  // Reports
  VIEW_REPORTS: { id: 'VIEW_REPORTS', label: 'View Reports', category: PERMISSION_CATEGORIES.REPORTS },
  EXPORT_REPORTS: { id: 'EXPORT_REPORTS', label: 'Export Reports', category: PERMISSION_CATEGORIES.REPORTS },

  // System
  MANAGE_SETTINGS: { id: 'MANAGE_SETTINGS', label: 'Manage Admin Settings', category: PERMISSION_CATEGORIES.SYSTEM },
  VIEW_AUDIT_LOGS: { id: 'VIEW_AUDIT_LOGS', label: 'View Audit Logs', category: PERMISSION_CATEGORIES.SYSTEM }
};

export const DEFAULT_ROLE_PERMISSIONS = {
  [USER_ROLES.LEGAL_MANAGER]: [
    'VIEW_REQUESTS',
    'CREATE_REQUESTS',
    'EDIT_REQUESTS',
    'ASSIGN_REQUESTS',
    'VIEW_DOCUMENTS',
    'UPLOAD_DOCUMENTS',
    'EDIT_DOCUMENTS',
    'APPROVE_DOCUMENTS',
    'DELETE_DOCUMENTS',
    'VIEW_CONTRACTS',
    'CREATE_CONTRACTS',
    'EDIT_CONTRACTS',
    'APPROVE_CONTRACTS',
    'VIEW_USERS',
    'MANAGE_USERS',
    'MANAGE_ROLES',
    'VIEW_REPORTS',
    'EXPORT_REPORTS',
    'MANAGE_SETTINGS',
    'VIEW_AUDIT_LOGS'
  ],
  LEGAL_ADMIN: [
    'VIEW_REQUESTS',
    'CREATE_REQUESTS',
    'EDIT_REQUESTS',
    'ASSIGN_REQUESTS',
    'VIEW_DOCUMENTS',
    'UPLOAD_DOCUMENTS',
    'EDIT_DOCUMENTS',
    'APPROVE_DOCUMENTS',
    'DELETE_DOCUMENTS',
    'VIEW_CONTRACTS',
    'CREATE_CONTRACTS',
    'EDIT_CONTRACTS',
    'APPROVE_CONTRACTS',
    'VIEW_USERS',
    'MANAGE_USERS',
    'MANAGE_ROLES',
    'VIEW_REPORTS',
    'EXPORT_REPORTS',
    'MANAGE_SETTINGS',
    'VIEW_AUDIT_LOGS'
  ],
  [USER_ROLES.CHAIRMAN]: [
    'VIEW_REQUESTS',
    'VIEW_DOCUMENTS',
    'VIEW_CONTRACTS',
    'VIEW_REPORTS',
    'VIEW_AUDIT_LOGS'
  ],
  [USER_ROLES.BUSINESS_USER]: [
    'VIEW_REQUESTS',
    'CREATE_REQUESTS',
    'VIEW_DOCUMENTS',
    'UPLOAD_DOCUMENTS'
  ]
};

export const REQUEST_STATUSES = {
  SUBMITTED: { label: 'New Request Submitted', color: 'indigo', badgeClass: 'badge-blue' },
  PENDING_ACCEPTANCE: { label: 'Pending Legal Acceptance', color: 'indigo', badgeClass: 'badge-blue' },
  PENDING_LEGAL_REVIEW: { label: 'Accepted – Pending Legal Review', color: 'blue', badgeClass: 'badge-blue' },
  ACCEPTED_PENDING_REVIEW: { label: 'Accepted – Pending Legal Review', color: 'blue', badgeClass: 'badge-blue' },
  UNDER_LEGAL_REVIEW: { label: 'Legal Review In Progress', color: 'purple', badgeClass: 'badge-purple' },
  LEGAL_REVIEW_IN_PROGRESS: { label: 'Legal Review In Progress', color: 'purple', badgeClass: 'badge-purple' },
  ACCEPTED: { label: 'Legal Review In Progress', color: 'blue', badgeClass: 'badge-blue' },
  CHANGES_REQUESTED: { label: 'Legal Observations Raised', color: 'orange', badgeClass: 'badge-orange' },
  BUSINESS_ACTION_REQUIRED: { label: 'Legal Observations Raised', color: 'orange', badgeClass: 'badge-orange' },
  BUSINESS_DISCUSSION: { label: 'Business Discussion In Progress', color: 'orange', badgeClass: 'badge-orange' },
  PENDING_CLARIFICATION: { label: 'Pending Business Discussion', color: 'amber', badgeClass: 'badge-amber' },
  PENDING_BUSINESS_CLARIFICATION: { label: 'Pending Business Clarification', color: 'amber', badgeClass: 'badge-amber' },
  RESUBMITTED: { label: 'Revised Draft Submitted', color: 'blue', badgeClass: 'badge-blue' },
  REVISED_DRAFT_SUBMITTED: { label: 'Revised Draft Submitted', color: 'blue', badgeClass: 'badge-blue' },
  RESCHEDULED: { label: 'Timeline Rescheduled', color: 'amber', badgeClass: 'badge-amber' },
  FINAL_DRAFT_CONFIRMED: { label: 'Final Draft Confirmed by Business', color: 'teal', badgeClass: 'badge-blue' },
  FINAL_LEGAL_APPROVED: { label: 'Approved for Signature', color: 'green', badgeClass: 'badge-green' },
  APPROVED: { label: 'Approved for Signature', color: 'green', badgeClass: 'badge-green' },
  LEGAL_APPROVED: { label: 'Approved for Signature', color: 'green', badgeClass: 'badge-green' },
  PENDING_SIGNATURE: { label: 'Signature Collection In Progress', color: 'teal', badgeClass: 'badge-blue' },
  AWAITING_CLIENT_SIGNATURE: { label: 'Awaiting Client Signature', color: 'amber', badgeClass: 'badge-amber' },
  AWAITING_COMPANY_SIGNATURE: { label: 'Awaiting Company Signature', color: 'amber', badgeClass: 'badge-amber' },
  SIGNATURES_IN_PROGRESS: { label: 'Signatures In Progress', color: 'amber', badgeClass: 'badge-amber' },
  FINAL_DOCUMENT_REQUIRED: { label: 'Awaiting Executed Document', color: 'teal', badgeClass: 'badge-blue' },
  AWAITING_FINAL_DOCUMENT: { label: 'Awaiting Executed Document', color: 'teal', badgeClass: 'badge-blue' },
  FULLY_EXECUTED: { label: 'Fully Executed & Vaulted', color: 'green', badgeClass: 'badge-green' },
  COMPLETED: { label: 'Completed & Vaulted', color: 'green', badgeClass: 'badge-green' },
  REJECTED: { label: 'Request Rejected', color: 'rose', badgeClass: 'badge-rose' }
};

export const CLM_WORKFLOW_STAGES = [
  { id: 'STAGE_1_NEW_REQUEST', step: 1, label: 'New Request', role: 'Business Requester', icon: '📝', description: 'Intake and submission of agreement requirement' },
  { id: 'STAGE_2_LEGAL_ACCEPTANCE', step: 2, label: 'Legal Acceptance', role: 'Legal Counsel', icon: '📥', description: 'Legal triage, acceptance and committed completion date' },
  { id: 'STAGE_3_LEGAL_REVIEW', step: 3, label: 'Legal Review', role: 'Legal Counsel', icon: '⚖️', description: 'Substantive contract review and critical clause analysis' },
  { id: 'STAGE_4_BUSINESS_DISCUSSION', step: 4, label: 'Business Discussion', role: 'Legal & Business', icon: '💬', description: 'Collaborative discussion on legal observations' },
  { id: 'STAGE_5_REVISION_NEGOTIATION', step: 5, label: 'Revision & Negotiation', role: 'Business Team', icon: '🔄', description: 'Document drafting and counterparty negotiations' },
  { id: 'STAGE_6_FINAL_DRAFT_CONFIRMATION', step: 6, label: 'Final Draft Confirmation', role: 'Business Team', icon: '📋', description: 'Business stakeholder formal confirmation of final draft' },
  { id: 'STAGE_7_FINAL_LEGAL_VERIFICATION', step: 7, label: 'Final Legal Verification', role: 'Legal Counsel', icon: '✅', description: 'Legal Counsel final sign-off and approval for execution' },
  { id: 'STAGE_8_SIGNATURE_COLLECTION', step: 8, label: 'Signature Collection', role: 'Client & Company', icon: '✍️', description: 'Dual signature tracking for Client and Company' },
  { id: 'STAGE_9_DOCUMENT_VAULT', step: 9, label: 'Document Vault', role: 'Central Repository', icon: '🏛️', description: 'Permanent executed agreement storage and metadata indexing' }
];

export const WORKFLOW_STAGES = CLM_WORKFLOW_STAGES;

export const CONTRACT_STATUSES = {
  ACTIVE: { id: 'ACTIVE', label: 'Active' },
  EXPIRING_SOON: { id: 'EXPIRING_SOON', label: 'Expiring Soon' },
  EXPIRED: { id: 'EXPIRED', label: 'Expired' },
  TERMINATED: { id: 'TERMINATED', label: 'Terminated' },
  RENEWED: { id: 'RENEWED', label: 'Renewed' }
};

export const REQUEST_TYPES = [
  'Draft a Document',
  'Review a Document',
  'Verify a Document',
  'Legal Opinion',
  'Other'
];

export const REQUEST_PRIORITIES = {
  IMMEDIATE: { id: 'IMMEDIATE', label: 'Immediate Action Required', badgeClass: 'badge-rose', icon: '🚨' },
  HIGH: { id: 'HIGH', label: 'High Priority', badgeClass: 'badge-orange', icon: '🔥' },
  MEDIUM: { id: 'MEDIUM', label: 'Standard Priority', badgeClass: 'badge-blue', icon: '⚡' },
  LOW: { id: 'LOW', label: 'Low Priority / Flexible', badgeClass: 'badge-slate', icon: '🌱' }
};

export const DEPARTMENTS = [
  { id: 'dept-legal', code: 'LEGAL', name: 'Legal', description: 'Legal Team, Compliance & Corporate Governance' },
  { id: 'dept-hr', code: 'HR', name: 'HR', description: 'Human Resources & Employment Agreements' },
  { id: 'dept-it', code: 'IT', name: 'IT', description: 'Information Technology, Cloud & Software Licensing' },
  { id: 'dept-engineering', code: 'ENGINEERING', name: 'Engineering', description: 'Software Development & Technical Compliance' },
  { id: 'dept-product', code: 'PRODUCT', name: 'Product', description: 'Product Specifications & IP Agreements' },
  { id: 'dept-staffing', code: 'STAFFING', name: 'Staffing', description: 'Recruitment & Vendor Staffing MSAs' },
  { id: 'dept-finance', code: 'FINANCE', name: 'Finance', description: 'Finance, Banking & Treasury Agreements' },
  { id: 'dept-courses', code: 'COURSES', name: 'Courses', description: 'Curriculum Licensing & Content Agreements' },
  { id: 'dept-campus', code: 'CAMPUS', name: 'Campus', description: 'University Tie-ups & Academic MOUs' },
  { id: 'dept-institutions', code: 'INSTITUTIONS', name: 'Institutions', description: 'Institutional Training Partnerships' },
  { id: 'dept-marketing', code: 'MARKETING', name: 'Marketing', description: 'Marketing Agencies, Influencers & Brand' }
];

export const DEMO_USERS = [
  {
    id: 'gWIgphLGJpPSWtsad84wOwnabhp1',
    name: 'Monisha',
    email: 'monisha.m@impacteers.com',
    role: USER_ROLES.LEGAL_MANAGER,
    roleLabel: 'Legal Manager',
    departmentId: 'dept-legal',
    departmentName: 'Legal Team',
    avatar: 'M',
    tagline: 'Legal Operations Manager',
    isActive: true,
    approvalStatus: 'APPROVED',
    loginApproved: true,
    grantedDatabases: ['dept-legal'],
    approvedDownloads: [],
    permissions: []
  },
  {
    id: 'xTAMdNFKVAV1OQrN9j9rnrXMoZF3',
    name: 'Monisha',
    email: 'monisha@impacteers.club',
    role: USER_ROLES.LEGAL_MANAGER,
    roleLabel: 'Legal Manager',
    departmentId: 'dept-legal',
    departmentName: 'Legal Team',
    avatar: 'M',
    tagline: 'Legal Operations Manager',
    isActive: true,
    approvalStatus: 'APPROVED',
    loginApproved: true,
    grantedDatabases: ['dept-legal'],
    approvedDownloads: [],
    permissions: []
  },
  {
    id: 'IFYfyllKv6VwajGA6ot3J9VLgLw1',
    name: 'Legal Admin',
    email: 'admin@impacteers.club',
    role: USER_ROLES.LEGAL_MANAGER,
    roleLabel: 'Legal Manager',
    departmentId: 'dept-legal',
    departmentName: 'Legal Administration',
    avatar: 'A',
    tagline: 'Legal Manager (Administration)',
    isActive: true,
    approvalStatus: 'APPROVED',
    loginApproved: true,
    grantedDatabases: ['dept-legal'],
    approvedDownloads: [],
    permissions: ['*']
  },
  {
    id: 'FtJsFy6utTNlqFG0Dw65bTtSdP93',
    name: 'Chairman',
    email: 'chairman@impacteers.club',
    role: USER_ROLES.CHAIRMAN,
    roleLabel: 'Chairman',
    departmentId: null,
    departmentName: 'Executive Office',
    avatar: 'C',
    tagline: 'Chairman (Executive View-Only)',
    isActive: true,
    approvalStatus: 'APPROVED',
    loginApproved: true,
    grantedDatabases: [],
    approvedDownloads: [],
    permissions: []
  },
  {
    id: 'akPI1kOdWyQXfs8DBmxsY6fLb9h2',
    name: 'Edwin',
    email: 'edwin@impacteers.club',
    role: USER_ROLES.BUSINESS_USER,
    roleLabel: 'HR Team User',
    departmentId: 'dept-hr',
    departmentName: 'HR',
    avatar: 'E',
    tagline: 'HR Team Stakeholder',
    isActive: true,
    approvalStatus: 'APPROVED',
    loginApproved: true,
    grantedDatabases: ['dept-hr'],
    approvedDownloads: [],
    permissions: []
  },
  {
    id: 'AEpxFep2JqQ4hNDLApEzYHxGnns1',
    name: 'Vikram Singh',
    email: 'vikram.singh@impacteers.club',
    role: USER_ROLES.BUSINESS_USER,
    roleLabel: 'Engineering Stakeholder',
    departmentId: 'dept-engineering',
    departmentName: 'Engineering',
    avatar: 'V',
    tagline: 'Engineering Lead & Stakeholder',
    isActive: true,
    approvalStatus: 'APPROVED',
    loginApproved: true,
    grantedDatabases: ['dept-engineering'],
    approvedDownloads: [],
    permissions: []
  }
];

