/**
 * Impacteers DMS — Enterprise In-House Legal & Document Management System
 * Database Engine, Storage Store & Schema Migration
 */

import { DEPARTMENTS, DEMO_USERS, REQUEST_TYPES, USER_ROLES } from './constants.js';
import { dbFirestore } from './firebaseConfig.js';
import { collection, doc, setDoc, getDocs, deleteDoc, onSnapshot } from 'firebase/firestore';

const DB_STORAGE_KEY = 'IMPACTEERS_DMS_STORE_V6_LIVE';

export const DEFAULT_DRAFT_CATEGORIES = [
  'Non-Disclosure Agreements (NDA)',
  'Service Agreements',
  'Consultancy Agreements',
  'Employment and HR Documents',
  'Vendor Agreements',
  'Memorandum of Understanding (MOU)',
  'Partnership Agreements',
  'Legal Notices',
  'Other Legal Templates'
];

export const DEFAULT_DRAFT_TEMPLATES = [
  {
    id: 'draft-msa-001',
    title: 'Master Services Agreement (MSA) Standard Template',
    category: 'Service Agreements',
    description: 'Enterprise master framework contract for professional, technical, and managed software services with mutual liability caps and Net 30 payment milestones.',
    fileFormat: 'DOCX',
    fileName: 'Master_Services_Agreement_Standard_Template.docx',
    fileSize: '1.2 MB',
    dataUrl: null,
    version: 'v1.0',
    uploadedBy: 'Monisha',
    uploadedById: 'usr-monisha',
    uploadedByRole: 'Legal Manager',
    createdAt: '2026-10-12T10:00:00.000Z',
    updatedAt: '2026-10-12T10:00:00.000Z',
    isArchived: false,
    tags: ['Services', 'Bilateral', 'Standard Framework', 'Net 30'],
    downloadCount: 28,
    versionHistory: [
      {
        version: 'v1.0',
        fileName: 'Master_Services_Agreement_Standard_Template.docx',
        fileSize: '1.2 MB',
        uploadedBy: 'Monisha',
        uploadedAt: '2026-10-12T10:00:00.000Z',
        notes: 'Initial standard legal draft template approved by Legal Team.'
      }
    ]
  },
  {
    id: 'draft-nda-002',
    title: 'Mutual Non-Disclosure Agreement (NDA)',
    category: 'Non-Disclosure Agreements (NDA)',
    description: 'Standard mutual confidentiality covenant protecting proprietary IP, source code, financial projections, and commercial discussions for a 3-year term.',
    fileFormat: 'DOCX',
    fileName: 'Mutual_NDA_Standard_Bilateral.docx',
    fileSize: '840 KB',
    dataUrl: null,
    version: 'v2.0',
    uploadedBy: 'Monisha',
    uploadedById: 'usr-monisha',
    uploadedByRole: 'Legal Manager',
    createdAt: '2026-09-01T09:30:00.000Z',
    updatedAt: '2026-11-04T11:15:00.000Z',
    isArchived: false,
    tags: ['NDA', 'Confidentiality', 'Mutual', 'IP Protection'],
    downloadCount: 52,
    versionHistory: [
      {
        version: 'v2.0',
        fileName: 'Mutual_NDA_Standard_Bilateral.docx',
        fileSize: '840 KB',
        uploadedBy: 'Monisha',
        uploadedAt: '2026-11-04T11:15:00.000Z',
        notes: 'Updated Section 4 with statutory trade secret definition under 2026 guidelines.'
      },
      {
        version: 'v1.0',
        fileName: 'Mutual_NDA_Standard_Bilateral_v1.docx',
        fileSize: '810 KB',
        uploadedBy: 'Monisha',
        uploadedAt: '2026-09-01T09:30:00.000Z',
        notes: 'Initial baseline template.'
      }
    ]
  },
  {
    id: 'draft-consultancy-003',
    title: 'Independent Consultant Services Agreement',
    category: 'Consultancy Agreements',
    description: 'Specialist advisory and consultant engagement agreement with deliverable-based milestones, background IP retention, and work product assignment.',
    fileFormat: 'DOCX',
    fileName: 'Independent_Consultant_Agreement_Template.docx',
    fileSize: '960 KB',
    dataUrl: null,
    version: 'v1.1',
    uploadedBy: 'Monisha',
    uploadedById: 'usr-monisha',
    uploadedByRole: 'Legal Manager',
    createdAt: '2026-10-05T14:00:00.000Z',
    updatedAt: '2026-10-25T16:20:00.000Z',
    isArchived: false,
    tags: ['Consultancy', 'Advisory', 'Milestones', 'Work Product'],
    downloadCount: 19,
    versionHistory: [
      {
        version: 'v1.1',
        fileName: 'Independent_Consultant_Agreement_Template.docx',
        fileSize: '960 KB',
        uploadedBy: 'Monisha',
        uploadedAt: '2026-10-25T16:20:00.000Z',
        notes: 'Added tax compliance indemnity and TDS clause clarification.'
      },
      {
        version: 'v1.0',
        fileName: 'Independent_Consultant_Agreement_Template_v1.docx',
        fileSize: '930 KB',
        uploadedBy: 'Monisha',
        uploadedAt: '2026-10-05T14:00:00.000Z',
        notes: 'Initial consultant draft template.'
      }
    ]
  },
  {
    id: 'draft-hr-004',
    title: 'Standard Employment Agreement & Offer Annexure',
    category: 'Employment and HR Documents',
    description: 'Comprehensive employment instrument covering probation terms, employee IP assignment, non-solicitation, and institutional code of ethics.',
    fileFormat: 'DOCX',
    fileName: 'Standard_Employment_Agreement_Annexure.docx',
    fileSize: '1.4 MB',
    dataUrl: null,
    version: 'v1.0',
    uploadedBy: 'Monisha',
    uploadedById: 'usr-monisha',
    uploadedByRole: 'Legal Manager',
    createdAt: '2026-08-20T11:00:00.000Z',
    updatedAt: '2026-08-20T11:00:00.000Z',
    isArchived: false,
    tags: ['HR', 'Employment', 'Offer', 'Non-Solicitation'],
    downloadCount: 41,
    versionHistory: [
      {
        version: 'v1.0',
        fileName: 'Standard_Employment_Agreement_Annexure.docx',
        fileSize: '1.4 MB',
        uploadedBy: 'Monisha',
        uploadedAt: '2026-08-20T11:00:00.000Z',
        notes: 'Standard HR appointment template.'
      }
    ]
  },
  {
    id: 'draft-vendor-005',
    title: 'Vendor Procurement & Services Framework Agreement',
    category: 'Vendor Agreements',
    description: 'Standard procurement template for hardware, equipment, software licenses, and IT infrastructure vendors with SLA service credits.',
    fileFormat: 'DOCX',
    fileName: 'Vendor_Procurement_Framework_Agreement.docx',
    fileSize: '1.1 MB',
    dataUrl: null,
    version: 'v1.2',
    uploadedBy: 'Monisha',
    uploadedById: 'usr-monisha',
    uploadedByRole: 'Legal Manager',
    createdAt: '2026-09-15T15:30:00.000Z',
    updatedAt: '2026-11-02T13:45:00.000Z',
    isArchived: false,
    tags: ['Vendor', 'Procurement', 'SLA', 'Service Credits'],
    downloadCount: 33,
    versionHistory: [
      {
        version: 'v1.2',
        fileName: 'Vendor_Procurement_Framework_Agreement.docx',
        fileSize: '1.1 MB',
        uploadedBy: 'Monisha',
        uploadedAt: '2026-11-02T13:45:00.000Z',
        notes: 'Reinforced 48-hour hardware replacement warranty provisions.'
      }
    ]
  },
  {
    id: 'draft-mou-006',
    title: 'Memorandum of Understanding (MOU) – Bilateral Collaboration',
    category: 'Memorandum of Understanding (MOU)',
    description: 'Non-binding bilateral memorandum to establish mutual collaboration, pilot project evaluations, and academic/commercial cooperation.',
    fileFormat: 'DOCX',
    fileName: 'MOU_Bilateral_Collaboration_Template.docx',
    fileSize: '780 KB',
    dataUrl: null,
    version: 'v1.0',
    uploadedBy: 'Monisha',
    uploadedById: 'usr-monisha',
    uploadedByRole: 'Legal Manager',
    createdAt: '2026-10-01T10:15:00.000Z',
    updatedAt: '2026-10-01T10:15:00.000Z',
    isArchived: false,
    tags: ['MOU', 'Collaboration', 'Preliminary', 'Non-Binding'],
    downloadCount: 22,
    versionHistory: [
      {
        version: 'v1.0',
        fileName: 'MOU_Bilateral_Collaboration_Template.docx',
        fileSize: '780 KB',
        uploadedBy: 'Monisha',
        uploadedAt: '2026-10-01T10:15:00.000Z',
        notes: 'Standard bilateral MOU draft.'
      }
    ]
  },
  {
    id: 'draft-partnership-007',
    title: 'Strategic Commercial Partnership Agreement',
    category: 'Partnership Agreements',
    description: 'Formal commercial partnership agreement covering co-branding, joint lead generation, cross-marketing rights, and revenue share schedules.',
    fileFormat: 'DOCX',
    fileName: 'Commercial_Partnership_Agreement_Template.docx',
    fileSize: '1.3 MB',
    dataUrl: null,
    version: 'v1.0',
    uploadedBy: 'Monisha',
    uploadedById: 'usr-monisha',
    uploadedByRole: 'Legal Manager',
    createdAt: '2026-10-18T12:00:00.000Z',
    updatedAt: '2026-10-18T12:00:00.000Z',
    isArchived: false,
    tags: ['Partnership', 'Commercial', 'Revenue Share', 'Co-Marketing'],
    downloadCount: 17,
    versionHistory: [
      {
        version: 'v1.0',
        fileName: 'Commercial_Partnership_Agreement_Template.docx',
        fileSize: '1.3 MB',
        uploadedBy: 'Monisha',
        uploadedAt: '2026-10-18T12:00:00.000Z',
        notes: 'Standard partnership template.'
      }
    ]
  },
  {
    id: 'draft-notice-008',
    title: 'Formal Legal Notice of Non-Compliance & Cure',
    category: 'Legal Notices',
    description: 'Authoritative formal demand notice for contractual breach or delayed SLA deliverables providing statutory 15-day rectification window.',
    fileFormat: 'DOCX',
    fileName: 'Legal_Notice_NonCompliance_Cure_Template.docx',
    fileSize: '620 KB',
    dataUrl: null,
    version: 'v1.0',
    uploadedBy: 'Monisha',
    uploadedById: 'usr-monisha',
    uploadedByRole: 'Legal Manager',
    createdAt: '2026-10-28T09:00:00.000Z',
    updatedAt: '2026-10-28T09:00:00.000Z',
    isArchived: false,
    tags: ['Notice', 'Demand Letter', 'Breach', 'Cure Period'],
    downloadCount: 11,
    versionHistory: [
      {
        version: 'v1.0',
        fileName: 'Legal_Notice_NonCompliance_Cure_Template.docx',
        fileSize: '620 KB',
        uploadedBy: 'Monisha',
        uploadedAt: '2026-10-28T09:00:00.000Z',
        notes: 'Standard legal breach and cure notice.'
      }
    ]
  },
  {
    id: 'draft-dpa-009',
    title: 'Data Processing Agreement (DPA) & Privacy Addendum',
    category: 'Other Legal Templates',
    description: 'Data privacy addendum establishing cross-border data transfer security, breach notification within 6 hours, and audit rights.',
    fileFormat: 'DOCX',
    fileName: 'Data_Processing_Agreement_DPA_Template.docx',
    fileSize: '1.1 MB',
    dataUrl: null,
    version: 'v1.0',
    uploadedBy: 'Monisha',
    uploadedById: 'usr-monisha',
    uploadedByRole: 'Legal Manager',
    createdAt: '2026-11-01T16:00:00.000Z',
    updatedAt: '2026-11-01T16:00:00.000Z',
    isArchived: false,
    tags: ['Privacy', 'DPA', 'Security', 'Compliance'],
    downloadCount: 26,
    versionHistory: [
      {
        version: 'v1.0',
        fileName: 'Data_Processing_Agreement_DPA_Template.docx',
        fileSize: '1.1 MB',
        uploadedBy: 'Monisha',
        uploadedAt: '2026-11-01T16:00:00.000Z',
        notes: 'Standard privacy compliance template.'
      }
    ]
  }
];

export class LegalDatabase {
  constructor() {
    // Clear all legacy and stale stores if present in browser
    try {
      const keysToPurge = [
        'IMPACTEERS_LEGAL_DOCS_STORE_V1',
        'IMPACTEERS_LEGAL_DOCS_STORE_V2',
        'IMPACTEERS_LEGAL_DOCS_STORE_V3',
        'IMPACTEERS_LEGAL_DOCS_STORE_V4',
        'IMPACTEERS_LEGAL_DOCS_STORE_V4_CLEAN',
        'IMPACTEERS_LEGAL_DOCS_STORE_V5_LIVE',
        'impacteers_dms_db'
      ];
      keysToPurge.forEach(k => localStorage.removeItem(k));
    } catch (e) { }

    this.data = this.loadFromStorage() || this.initializeSeedData();
    this.ensureSchema();
  }

  loadFromStorage() {
    try {
      const serialized = localStorage.getItem(DB_STORAGE_KEY);
      if (serialized) {
        return JSON.parse(serialized);
      }
    } catch (e) {
      console.warn('Could not read from localStorage, using fresh clean initial state:', e);
    }
    return null;
  }

  saveToStorage() {
    try {
      localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(this.data));
    } catch (e) {
      console.error('Could not save to localStorage:', e);
    }
  }

  async syncToFirestore(collectionName, docId, documentData) {
    try {
      if (!dbFirestore) return;

      const safeData = JSON.parse(JSON.stringify(documentData));

      if (safeData.attachedDocument && safeData.attachedDocument.dataUrl) {
        delete safeData.attachedDocument.dataUrl;
      }
      if (safeData.reviewedDocument && safeData.reviewedDocument.dataUrl) {
        delete safeData.reviewedDocument.dataUrl;
      }
      if (safeData.finalDocument && safeData.finalDocument.dataUrl) {
        delete safeData.finalDocument.dataUrl;
      }
      if (safeData.dataUrl) {
        delete safeData.dataUrl;
      }
      if (Array.isArray(safeData.documentVersions)) {
        safeData.documentVersions.forEach(v => {
          if (v && v.dataUrl) delete v.dataUrl;
        });
      }

      await setDoc(doc(dbFirestore, collectionName, docId), safeData);
      console.log(`Synced ${docId} to Firestore collection ${collectionName}`);
    } catch (e) {
      console.warn('Failed to sync to Firestore:', e.message);
    }
  }

  async deleteFromFirestore(collectionName, docId) {
    try {
      if (!dbFirestore) return;
      await deleteDoc(doc(dbFirestore, collectionName, docId));
      console.log(`Deleted ${docId} from Firestore collection ${collectionName}`);
    } catch (e) {
      console.warn(`Failed to delete ${docId} from Firestore:`, e.message);
    }
  }

  initRealtimeSync() {
    if (!dbFirestore) return;

    try {
      // 1. Real-time requests listener
      onSnapshot(collection(dbFirestore, 'requests'), (snapshot) => {
        const liveRequests = [];
        snapshot.forEach(d => {
          const item = d.data();
          if (item) liveRequests.push({ id: d.id, ...item });
        });
        this.data.requests = liveRequests;
        this.saveToStorage();
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('request:updated'));
        }
      }, (err) => console.warn('Requests real-time sync notice:', err.message));

      // 2. Real-time documents listener
      onSnapshot(collection(dbFirestore, 'documents'), (snapshot) => {
        const liveDocs = [];
        snapshot.forEach(d => {
          const item = d.data();
          if (item) liveDocs.push({ id: d.id, ...item });
        });
        this.data.documents = liveDocs;
        this.saveToStorage();
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('document:updated'));
        }
      }, (err) => console.warn('Documents real-time sync notice:', err.message));

      // 3. Real-time contracts listener
      onSnapshot(collection(dbFirestore, 'contracts'), (snapshot) => {
        const liveContracts = [];
        snapshot.forEach(d => {
          const item = d.data();
          if (item) liveContracts.push({ id: d.id, ...item });
        });
        this.data.contracts = liveContracts;
        this.saveToStorage();
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('contract:updated'));
        }
      }, (err) => console.warn('Contracts real-time sync notice:', err.message));

      // 4. Real-time users listener
      onSnapshot(collection(dbFirestore, 'users'), (snapshot) => {
        const liveUsers = [];
        snapshot.forEach(d => {
          const uData = d.data();
          if (uData) liveUsers.push({ id: d.id, ...uData });
        });
        if (liveUsers.length > 0) {
          this.data.users = liveUsers;
          this.saveToStorage();
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('user:updated'));
          }
        }
      }, (err) => console.warn('Users real-time sync notice:', err.message));

      // 5. Real-time access requests listener
      onSnapshot(collection(dbFirestore, 'access_requests'), (snapshot) => {
        const liveAccessRequests = [];
        snapshot.forEach(d => {
          const item = d.data();
          if (item) liveAccessRequests.push({ id: d.id, ...item });
        });
        this.data.access_requests = liveAccessRequests;
        this.saveToStorage();
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('access:updated'));
        }
      }, (err) => console.warn('Access requests real-time sync notice:', err.message));

      // 6. Real-time drafts listener
      onSnapshot(collection(dbFirestore, 'drafts'), (snapshot) => {
        const liveDrafts = [];
        snapshot.forEach(d => {
          const item = d.data();
          if (item) liveDrafts.push({ id: d.id, ...item });
        });
        if (liveDrafts.length > 0) {
          this.data.drafts = liveDrafts;
          this.saveToStorage();
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('draft:updated'));
          }
        }
      }, (err) => console.warn('Drafts real-time sync notice:', err.message));
    } catch (e) {
      console.warn('Real-time sync initialization skipped:', e);
    }
  }

  async fetchFromFirestore() {
    try {
      if (!dbFirestore) return;

      // 1. Fetch live requests from Firestore (source of truth)
      const reqSnapshot = await getDocs(collection(dbFirestore, 'requests'));
      const liveRequests = [];
      reqSnapshot.forEach(d => {
        const item = d.data();
        if (item) liveRequests.push({ id: d.id, ...item });
      });
      this.data.requests = liveRequests;

      // 2. Fetch live documents from Firestore (source of truth)
      try {
        const docSnapshot = await getDocs(collection(dbFirestore, 'documents'));
        const liveDocs = [];
        docSnapshot.forEach(d => {
          const item = d.data();
          if (item) liveDocs.push({ id: d.id, ...item });
        });
        this.data.documents = liveDocs;
      } catch (err) {
        console.warn('Documents collection fetch skipped:', err.message);
      }

      // 3. Fetch live contracts from Firestore (source of truth)
      try {
        const cntSnapshot = await getDocs(collection(dbFirestore, 'contracts'));
        const liveContracts = [];
        cntSnapshot.forEach(d => {
          const item = d.data();
          if (item) liveContracts.push({ id: d.id, ...item });
        });
        this.data.contracts = liveContracts;
      } catch (err) {
        console.warn('Contracts collection fetch skipped:', err.message);
      }

      // 4. Fetch live users from Firestore (source of truth)
      try {
        const usersSnapshot = await getDocs(collection(dbFirestore, 'users'));
        const liveUsers = [];
        usersSnapshot.forEach(d => {
          const uData = d.data();
          if (uData && (uData.email || uData.id)) {
            liveUsers.push({ id: d.id, ...uData });
          }
        });

        const currentSavedUser = (() => {
          try {
            const raw = localStorage.getItem('IMPACTEERS_AUTH_USER');
            return raw ? JSON.parse(raw) : null;
          } catch (e) { return null; }
        })();

        if (liveUsers.length > 0) {
          this.data.users = liveUsers;
          if (currentSavedUser) {
            const matched = this.data.users.find(
              u => (currentSavedUser.id && u.id === currentSavedUser.id) || (u.email && u.email.toLowerCase() === currentSavedUser.email?.toLowerCase())
            );
            if (matched) {
              localStorage.setItem('IMPACTEERS_AUTH_USER', JSON.stringify(matched));
            }
          }
        } else {
          // If Firestore users collection is empty/cleared, only keep active session user or minimal primary user
          if (currentSavedUser) {
            this.data.users = [currentSavedUser];
          } else {
            this.data.users = [...DEMO_USERS];
          }
        }
      } catch (err) {
        console.warn('Users collection fetch skipped:', err.message);
      }

      // 5. Fetch live access requests from Firestore (source of truth)
      try {
        const accessSnapshot = await getDocs(collection(dbFirestore, 'access_requests'));
        const liveAccessRequests = [];
        accessSnapshot.forEach(d => {
          const item = d.data();
          if (item) liveAccessRequests.push({ id: d.id, ...item });
        });
        this.data.access_requests = liveAccessRequests;
      } catch (err) {
        console.warn('Access requests collection fetch skipped:', err.message);
      }

      this.saveToStorage();
      console.log(`Successfully hydrated from Firestore. Requests: ${this.data.requests.length}, Documents: ${this.data.documents.length}, Contracts: ${this.data.contracts.length}, Users: ${this.data.users.length}, AccessRequests: ${(this.data.access_requests || []).length}`);

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('request:updated'));
        window.dispatchEvent(new CustomEvent('document:updated'));
        window.dispatchEvent(new CustomEvent('contract:updated'));
        window.dispatchEvent(new CustomEvent('user:updated'));
        window.dispatchEvent(new CustomEvent('access:updated'));
      }
    } catch (e) {
      console.warn('Failed to fetch from Firestore:', e.message);
    }
  }

  reset() {
    this.data = this.initializeSeedData();
    this.saveToStorage();
    return this.data;
  }

  resetToSeed() {
    return this.reset();
  }

  /**
   * Guarantees all tables/arrays exist and are clean & iterable
   */
  ensureSchema() {
    if (!this.data || typeof this.data !== 'object') {
      this.data = this.initializeSeedData();
    }
    if (!Array.isArray(this.data.contracts)) {
      this.data.contracts = [];
    }
    if (!Array.isArray(this.data.documents)) {
      this.data.documents = [];
    }
    if (!Array.isArray(this.data.requests)) {
      this.data.requests = [];
    }
    if (!Array.isArray(this.data.access_requests)) {
      this.data.access_requests = [];
    }
    if (!Array.isArray(this.data.users)) {
      this.data.users = [...DEMO_USERS];
    }
    this.data.departments = [...DEPARTMENTS];
    if (!Array.isArray(this.data.notifications)) {
      this.data.notifications = [];
    }
    if (!Array.isArray(this.data.auditLogs)) {
      this.data.auditLogs = [];
    }
    if (!Array.isArray(this.data.comments)) {
      this.data.comments = [];
    }
    if (!Array.isArray(this.data.legalRemarks)) {
      this.data.legalRemarks = [];
    }
    if (!Array.isArray(this.data.requestTypes)) {
      this.data.requestTypes = [
        { id: 'rt-1', name: 'Draft a Document', slaDays: 3 },
        { id: 'rt-2', name: 'Review a Document', slaDays: 3 },
        { id: 'rt-3', name: 'Verify a Document', slaDays: 2 },
        { id: 'rt-4', name: 'Legal Opinion', slaDays: 4 },
        { id: 'rt-5', name: 'Other', slaDays: 5 }
      ];
    }
    if (!Array.isArray(this.data.expiryAlertDays)) {
      this.data.expiryAlertDays = [90, 60, 30, 15, 7];
    }
    if (!Array.isArray(this.data.draft_categories) || this.data.draft_categories.length === 0) {
      this.data.draft_categories = [...DEFAULT_DRAFT_CATEGORIES];
    }
    if (!Array.isArray(this.data.drafts) || this.data.drafts.length === 0) {
      this.data.drafts = JSON.parse(JSON.stringify(DEFAULT_DRAFT_TEMPLATES));
    }
    this.saveToStorage();
  }

  getDefaultContracts() {
    return [];
  }

  getDefaultDocuments() {
    return [];
  }

  initializeSeedData() {
    return {
      users: [...DEMO_USERS],
      departments: [...DEPARTMENTS],
      requestTypes: [
        { id: 'rt-1', name: 'Draft a Document', slaDays: 3 },
        { id: 'rt-2', name: 'Review a Document', slaDays: 3 },
        { id: 'rt-3', name: 'Verify a Document', slaDays: 2 },
        { id: 'rt-4', name: 'Legal Opinion', slaDays: 4 },
        { id: 'rt-5', name: 'Other', slaDays: 5 }
      ],
      expiryAlertDays: [90, 60, 30, 15, 7],
      requests: [],
      documents: [],
      contracts: [],
      access_requests: [],
      notifications: [],
      auditLogs: [],
      comments: [],
      draft_categories: [...DEFAULT_DRAFT_CATEGORIES],
      drafts: JSON.parse(JSON.stringify(DEFAULT_DRAFT_TEMPLATES))
    };
  }
}

export const db = new LegalDatabase();
