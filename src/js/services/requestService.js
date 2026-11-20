/**
 * Impacteers Legal docs
 * Complete Legal Contract Lifecycle Management (CLM) Service
 * Implements Stages 1 through 9 of the Enterprise Legal Contract Lifecycle
 */

import { db } from '../db.js';
import { authService } from './authService.js';
import { notificationService } from './notificationService.js';
import { auditService } from './auditService.js';
import { PERMISSIONS } from '../constants.js';

function dispatchEventSafe(eventName, detail) {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    try {
      window.dispatchEvent(new CustomEvent(eventName, { detail }));
    } catch (e) {}
  }
}

class RequestService {
  /**
   * Get requests accessible by current user
   */
  getRequests({ departmentId = '', status = '', search = '', myRequestsOnly = false } = {}) {
    const user = authService.getCurrentUser();
    if (!user) return [];

    let requests = [...db.data.requests];

    // RBAC check
    if (authService.isLegalManager() || authService.isChairman()) {
      // Sees all
    } else {
      // Business user sees only their department or their own requests
      requests = requests.filter(r => r.departmentId === user.departmentId || r.requestorId === user.id);
    }

    if (myRequestsOnly) {
      requests = requests.filter(r => r.requestorId === user.id);
    }

    if (departmentId) {
      requests = requests.filter(r => r.departmentId === departmentId);
    }

    if (status) {
      requests = requests.filter(r => r.status === status);
    }

    if (search) {
      const q = search.toLowerCase();
      requests = requests.filter(
        r =>
          r.requestId.toLowerCase().includes(q) ||
          r.title.toLowerCase().includes(q) ||
          r.requestorName.toLowerCase().includes(q) ||
          r.departmentName.toLowerCase().includes(q)
      );
    }

    return requests.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  }

  getRequestById(idOrReqId) {
    const req = db.data.requests.find(r => r.id === idOrReqId || r.requestId === idOrReqId);
    if (!req) return null;

    if (!authService.canAccessRequest(req)) {
      throw new Error(`Access Denied: You cannot access request ${req.requestId}.`);
    }

    this._ensureRequestEnriched(req);

    // Attach comments
    const comments = db.data.comments
      .filter(c => c.requestId === req.id)
      .filter(c => (c.isInternalLegalOnly ? authService.canViewInternalNotes() : true));

    return {
      ...req,
      comments
    };
  }

  /**
   * Guarantees request has full enterprise document versions, clause observations, and workflow stages
   */
  _ensureRequestEnriched(req) {
    if (!req) return;

    // 0. Ensure Contract ID exists
    if (!req.contractId) {
      req.contractId = req.requestId.replace('LEG-', 'CNT-');
    }

    // 0a. Ensure Collaborators & Participants list exists (Stage 4)
    if (!Array.isArray(req.participants) || req.participants.length === 0) {
      req.participants = [
        {
          id: `part-${req.requestorId || 'req'}`,
          name: req.requestorName || 'Business Requester',
          email: req.requestorEmail || 'edwin@impacteers.club',
          role: req.requestorRole || 'Business Requester',
          departmentName: req.departmentName || 'Business Unit',
          accessScope: 'Shared Discussion & Revision Drafting',
          isPrimary: true,
          addedAt: req.createdAt || new Date().toISOString(),
          addedBy: req.requestorName || 'System'
        },
        {
          id: 'part-counsel-primary',
          name: req.assignedLegalName || 'Monisha',
          email: 'monisha.m@impacteers.com',
          role: 'Assigned Legal Counsel',
          departmentName: 'Legal Team',
          accessScope: 'Full Legal Review & Sign-Off',
          isPrimary: true,
          addedAt: req.createdAt || new Date().toISOString(),
          addedBy: 'System'
        }
      ];
    }

    // 0b. Ensure Acceptance Details exist (Stage 2)
    if (req.acceptanceDetails === undefined) {
      const isPostAcceptance = !['SUBMITTED', 'PENDING_ACCEPTANCE'].includes(req.status);
      req.acceptanceDetails = isPostAcceptance ? {
        acceptedBy: req.assignedLegalName || 'Monisha',
        acceptedAt: req.createdAt || new Date().toISOString(),
        committedCompletionDate: req.currentDueDate || req.requiredByDate || new Date().toISOString().split('T')[0],
        remarks: 'Request accepted for substantive Legal Review.',
        reviewPriority: req.priority || 'MEDIUM',
        messageToRequester: 'Accepted for review. Review in progress.'
      } : null;
    }

    // 0c. Ensure Rejection Details exist
    if (req.rejectionDetails === undefined) {
      req.rejectionDetails = req.status === 'REJECTED' ? {
        rejectedBy: req.assignedLegalName || 'Monisha',
        rejectedAt: req.updatedAt || new Date().toISOString(),
        reason: 'Requirements outside current contracting scope.',
        remarks: 'Please review documentation or contact legal manager.'
      } : null;
    }

    // 0d. Ensure Substantive Review record exists (Stage 3)
    if (req.substantiveReview === undefined) {
      const isUnderReview = ['UNDER_LEGAL_REVIEW', 'ACCEPTED', 'LEGAL_REVIEW_IN_PROGRESS', 'CHANGES_REQUESTED', 'PENDING_BUSINESS_CLARIFICATION', 'RESUBMITTED', 'FINAL_DRAFT_CONFIRMED', 'FINAL_LEGAL_APPROVED', 'APPROVED', 'LEGAL_APPROVED', 'AWAITING_CLIENT_SIGNATURE', 'AWAITING_COMPANY_SIGNATURE', 'SIGNATURES_IN_PROGRESS', 'COMPLETED', 'FULLY_EXECUTED'].includes(req.status);
      req.substantiveReview = isUnderReview ? {
        startedBy: req.assignedLegalName || 'Monisha',
        startedAt: req.createdAt || new Date().toISOString(),
        isReviewStarted: true,
        notes: 'Substantive contract review and critical clause analysis underway.'
      } : null;
    }

    // 0e. Ensure 8 Critical Clauses Checklist exists (Stage 3)
    if (!Array.isArray(req.criticalClauses) || req.criticalClauses.length === 0) {
      req.criticalClauses = [
        { id: 'clause-term', name: 'Term & Termination', standardRequirement: '12-month initial term with 30-day written termination for convenience.', status: 'ACCEPTABLE', riskLevel: 'LOW', notes: 'Mutual termination convenience clause verified.' },
        { id: 'clause-payment', name: 'Payment Terms', standardRequirement: 'Standard Net 30 days invoice payment terms with withholding rights on disputed amounts.', status: req.status === 'CHANGES_REQUESTED' ? 'NEEDS_MODIFICATION' : 'ACCEPTABLE', riskLevel: req.status === 'CHANGES_REQUESTED' ? 'MODERATE' : 'LOW', notes: 'Payment milestone structure complies with company treasury guidelines.' },
        { id: 'clause-liability', name: 'Indemnity & Liability', standardRequirement: 'Mutual aggregate liability capped at 1x contract value. Indirect/consequential damages strictly excluded.', status: req.status === 'CHANGES_REQUESTED' ? 'NEEDS_MODIFICATION' : 'ACCEPTABLE', riskLevel: req.status === 'CHANGES_REQUESTED' ? 'HIGH' : 'LOW', notes: 'Liability aggregate cap and consequential exclusions aligned.' },
        { id: 'clause-confidentiality', name: 'Confidentiality & Non-Disclosure', standardRequirement: '3-year survival for general confidentiality; indefinite for trade secrets and proprietary code.', status: 'ACCEPTABLE', riskLevel: 'LOW', notes: 'Protects proprietary IP, source code, and institutional data.' },
        { id: 'clause-ip', name: 'Intellectual Property', standardRequirement: 'Impacteers retains all pre-existing IP and background frameworks; deliverable assignment conditioned on full payment.', status: 'ACCEPTABLE', riskLevel: 'LOW', notes: 'Work product transfer subject to payment satisfaction.' },
        { id: 'clause-law', name: 'Governing Law & Dispute Resolution', standardRequirement: 'Governing laws of India; exclusive jurisdiction courts of Bangalore; expedited arbitration seat.', status: 'ACCEPTABLE', riskLevel: 'LOW', notes: 'Arbitration seat Bangalore under Arbitration & Conciliation Act.' },
        { id: 'clause-noncompete', name: 'Non-Compete / Non-Solicitation', standardRequirement: '12-month mutual non-solicitation of active personnel; no unreasonable non-compete restraint of trade.', status: 'ACCEPTABLE', riskLevel: 'LOW', notes: 'Enforceable under Section 27 of Indian Contract Act.' },
        { id: 'clause-warranties', name: 'Warranties & Representations', standardRequirement: 'Standard express commercial warranties with 90-day defect remediation SLA.', status: 'ACCEPTABLE', riskLevel: 'LOW', notes: 'Remedy capped to re-performance or credit.' }
      ];
    }

    // 0f. Ensure Business Confirmation & Legal Verification exist (Stages 6 & 7)
    if (req.businessConfirmation === undefined) {
      const isConfirmed = ['FINAL_DRAFT_CONFIRMED', 'FINAL_LEGAL_APPROVED', 'AWAITING_CLIENT_SIGNATURE', 'AWAITING_COMPANY_SIGNATURE', 'SIGNATURES_IN_PROGRESS', 'FULLY_EXECUTED', 'COMPLETED', 'APPROVED', 'LEGAL_APPROVED'].includes(req.status);
      req.businessConfirmation = isConfirmed ? {
        confirmedVersion: req.documentVersions?.slice(-1)[0]?.version || 'v2.0',
        confirmedBy: req.requestorName,
        confirmedAt: req.updatedAt || req.createdAt,
        remarks: 'Business stakeholder confirmed commercial terms and clause redlines.',
        isValid: true
      } : null;
    }

    if (req.legalVerification === undefined) {
      const isVerified = ['FINAL_LEGAL_APPROVED', 'AWAITING_CLIENT_SIGNATURE', 'AWAITING_COMPANY_SIGNATURE', 'SIGNATURES_IN_PROGRESS', 'FULLY_EXECUTED', 'COMPLETED', 'APPROVED', 'LEGAL_APPROVED'].includes(req.status);
      req.legalVerification = isVerified ? {
        verifiedBy: req.assignedLegalName || 'Monisha',
        verifiedAt: req.updatedAt || req.createdAt,
        notes: 'Final legal verification completed: contracting entity verified, schedules verified, signature blocks approved.',
        isApproved: true
      } : null;
    }

    // 0g. Ensure Dual Signature Collection Tracking exists (Stage 8)
    if (!req.signatures) {
      const isCompleted = req.status === 'COMPLETED' || req.status === 'FULLY_EXECUTED';
      req.signatures = {
        client: {
          counterpartyName: `${req.title} Counterparty`,
          signatoryName: 'Authorized Client Signatory',
          signatoryEmail: 'signatory@counterparty.com',
          status: isCompleted ? 'SIGNED' : 'AWAITING',
          signedAt: isCompleted ? req.updatedAt : null,
          signedDocumentName: isCompleted ? (req.finalDocument?.name || `${req.title}_Client_Signed.pdf`) : null
        },
        company: {
          companyName: 'Impacteers Club Private Limited',
          signatoryName: 'Authorized Company Signatory',
          signatoryEmail: 'signatory@impacteers.club',
          status: isCompleted ? 'SIGNED' : 'AWAITING',
          signedAt: isCompleted ? req.updatedAt : null,
          signedDocumentName: isCompleted ? (req.finalDocument?.name || `${req.title}_Company_Signed.pdf`) : null
        },
        isFullyExecuted: isCompleted,
        effectiveDate: req.effectiveDate || new Date().toISOString().split('T')[0],
        expiryDate: req.expiryDate || new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
      };
    }

    // 1. Ensure Document Versions array exists and is populated
    if (!Array.isArray(req.documentVersions) || req.documentVersions.length === 0) {
      req.documentVersions = [];

      // Initial Original Document
      if (req.attachedDocument || req.createdAt) {
        req.documentVersions.push({
          id: `ver-${req.id}-1`,
          version: 'v1.0',
          category: 'ORIGINAL',
          categoryLabel: 'Original Document',
          name: req.attachedDocument?.name || `${req.title.replace(/\s+/g, '_')}_Original.docx`,
          size: req.attachedDocument?.size || '1.8 MB',
          mimeType: req.attachedDocument?.mimeType || 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          dataUrl: req.attachedDocument?.dataUrl || null,
          uploadedBy: req.requestorName,
          uploadedByRole: req.requestorRole || 'Business Requestor',
          uploadedAt: req.createdAt,
          precedingVersion: null,
          status: 'Original Intake',
          notes: 'Original agreement draft submitted by business unit for initial legal review.',
          isLatest: !req.reviewedDocument && !req.finalDocument
        });
      }

      // Legal Review Draft (if any)
      if (req.reviewedDocument) {
        req.documentVersions.push({
          id: `ver-${req.id}-2`,
          version: 'v1.1',
          category: 'LEGAL_DRAFT',
          categoryLabel: 'Legal Review Draft',
          name: req.reviewedDocument.name,
          size: req.reviewedDocument.size || '2.1 MB',
          mimeType: req.reviewedDocument.mimeType || 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          dataUrl: req.reviewedDocument.dataUrl || null,
          uploadedBy: req.reviewedDocument.uploadedBy || 'Monisha',
          uploadedByRole: 'Legal Manager',
          uploadedAt: req.reviewedDocument.uploadedAt || req.updatedAt,
          precedingVersion: 'v1.0',
          status: 'Legal Redlines Applied',
          notes: 'Marked-up draft with clause comments, indemnification guardrails, and compliance notes.',
          isLatest: !req.finalDocument
        });
      }

      // Final Executed Document (if any)
      if (req.finalDocument) {
        req.documentVersions.push({
          id: `ver-${req.id}-final`,
          version: 'Final Executed',
          category: 'FINAL_SIGNED',
          categoryLabel: 'Final Signed Document',
          name: req.finalDocument.name,
          size: req.finalDocument.size || '2.4 MB',
          mimeType: req.finalDocument.mimeType || 'application/pdf',
          dataUrl: req.finalDocument.dataUrl || null,
          uploadedBy: req.finalDocument.uploadedBy || 'Monisha',
          uploadedByRole: req.finalDocument.uploadedBy === req.requestorName ? (req.requestorRole || 'Business User') : 'Legal Manager',
          uploadedAt: req.finalDocument.uploadedAt || req.updatedAt,
          precedingVersion: req.reviewedDocument ? 'v1.1' : 'v1.0',
          status: 'Fully Executed',
          notes: 'Executed legal instrument with bilateral authorized signatory stamps.',
          isLatest: true
        });
      }
    }

    // Ensure latest flag is strictly on the last item
    if (req.documentVersions.length > 0) {
      req.documentVersions.forEach((v, idx) => {
        v.isLatest = (idx === req.documentVersions.length - 1);
      });
    }

    // 2. Ensure Clause Observations exist
    if (!Array.isArray(req.clauseObservations)) {
      req.clauseObservations = [];
      if (Array.isArray(req.legalRemarks) && req.legalRemarks.length > 0) {
        req.legalRemarks.forEach((rem, idx) => {
          req.clauseObservations.push({
            id: `obs-${req.id}-${idx + 1}`,
            clauseReference: `Clause ${idx + 2}.1 - Legal Compliance`,
            issueIdentified: 'Standard Contracting Alignment',
            legalObservation: rem.text,
            requiredModification: 'Revise language to reflect Impacteers institutional policy and mutual indemnity.',
            severity: idx === 0 ? 'HIGH' : 'MEDIUM',
            status: req.status === 'COMPLETED' || req.status === 'APPROVED' ? 'RESOLVED' : (req.status === 'RESUBMITTED' ? 'ADDRESSED' : 'OPEN'),
            createdBy: 'Monisha',
            createdByRole: 'Legal Manager',
            createdAt: rem.createdAt || req.createdAt,
            businessResponse: req.status === 'RESUBMITTED' ? {
              text: 'Addressed in revised document version. Mutual limitations and governance clauses included.',
              respondedBy: req.requestorName,
              respondedAt: req.updatedAt
            } : null,
            resolutionNotes: req.status === 'COMPLETED' || req.status === 'APPROVED' ? {
              text: 'Satisfactory modification verified by Legal Counsel.',
              resolvedBy: 'Monisha',
              resolvedAt: req.updatedAt
            } : null
          });
        });
      }
    }

    // 3. Dynamic Jira-Style Workflow Progress Tracker Stages (9 Canonical Stages)
    const st = req.status;
    const isCompleted = st === 'COMPLETED' || st === 'FULLY_EXECUTED';
    const isRejected = st === 'REJECTED';
    const isApproved = ['APPROVED', 'LEGAL_APPROVED', 'FINAL_LEGAL_APPROVED', 'PENDING_SIGNATURE', 'AWAITING_CLIENT_SIGNATURE', 'AWAITING_COMPANY_SIGNATURE', 'SIGNATURES_IN_PROGRESS', 'COMPLETED', 'FULLY_EXECUTED'].includes(st);
    const isUnderReview = ['UNDER_LEGAL_REVIEW', 'ACCEPTED', 'LEGAL_REVIEW_IN_PROGRESS', 'CHANGES_REQUESTED', 'PENDING_BUSINESS_CLARIFICATION', 'RESUBMITTED'].includes(st);
    const isClarificationOrChanges = ['CHANGES_REQUESTED', 'BUSINESS_ACTION_REQUIRED', 'PENDING_CLARIFICATION', 'PENDING_BUSINESS_CLARIFICATION'].includes(st);
    const isResubmitted = st === 'RESUBMITTED';
    const isPendingAcceptance = st === 'PENDING_ACCEPTANCE' || st === 'PENDING_LEGAL_REVIEW' || st === 'SUBMITTED';
    const isDraftConfirmed = Boolean(req.businessConfirmation?.isValid);
    const isLegalVerified = Boolean(req.legalVerification?.isApproved) || isApproved;
    const isSignaturesActive = ['AWAITING_CLIENT_SIGNATURE', 'AWAITING_COMPANY_SIGNATURE', 'SIGNATURES_IN_PROGRESS', 'PENDING_SIGNATURE'].includes(st) || (isApproved && !isCompleted);

    req.workflowStages = [
      {
        id: 'SUBMITTED',
        clmStageId: 'STAGE_1_NEW_REQUEST',
        step: 1,
        title: 'Request Submitted',
        role: 'Business Requester',
        state: 'COMPLETED',
        completedAt: req.createdAt,
        actor: req.requestorName,
        details: `${req.requestorName} submitted request ${req.requestId}.`
      },
      {
        id: 'DOC_UPLOADED',
        clmStageId: 'STAGE_2_LEGAL_ACCEPTANCE',
        step: 2,
        title: 'Original Doc Uploaded',
        role: 'Business User',
        state: 'COMPLETED',
        completedAt: req.createdAt,
        actor: req.requestorName,
        details: req.attachedDocument ? `Uploaded "${req.attachedDocument.name}" (${req.attachedDocument.size}).` : 'Initial draft provided.'
      },
      {
        id: 'LEGAL_REVIEW',
        clmStageId: 'STAGE_3_LEGAL_REVIEW',
        step: 3,
        title: 'Legal Review',
        role: 'Legal Counsel',
        state: isPendingAcceptance
          ? 'ACTIVE'
          : (st === 'UNDER_LEGAL_REVIEW' || st === 'ACCEPTED' || st === 'LEGAL_REVIEW_IN_PROGRESS' || st === 'ACCEPTED_PENDING_REVIEW'
            ? 'ACTIVE'
            : 'COMPLETED'),
        completedAt: isPendingAcceptance ? null : (req.legalRemarks?.length ? req.updatedAt : req.createdAt),
        actor: req.assignedLegalName || 'Monisha',
        details: isPendingAcceptance ? 'Awaiting Legal Counsel intake and preliminary review.' : 'Legal review underway / complete.'
      },
      {
        id: 'CLARIFICATION_REVISION',
        clmStageId: 'STAGE_4_BUSINESS_DISCUSSION',
        step: 4,
        title: 'Clarification / Revision',
        role: 'Business Team',
        isConditional: true,
        state: isClarificationOrChanges
          ? 'ACTIVE'
          : ((isResubmitted || isApproved || isCompleted) ? 'COMPLETED' : 'PENDING'),
        completedAt: (isResubmitted || isApproved || isCompleted) ? req.updatedAt : null,
        actor: req.requestorName,
        details: isClarificationOrChanges
          ? 'Business team addressing legal clause observations.'
          : (isResubmitted ? 'Revised document resubmitted by business team.' : 'Optional revision stage.')
      },
      {
        id: 'LEGAL_APPROVAL',
        clmStageId: 'STAGE_5_REVISION_NEGOTIATION',
        step: 5,
        title: 'Legal Approval',
        role: 'Legal Counsel',
        state: isApproved
          ? 'COMPLETED'
          : (isUnderReview || isResubmitted ? 'ACTIVE' : 'PENDING'),
        completedAt: isApproved ? req.updatedAt : null,
        actor: req.assignedLegalName || 'Monisha',
        details: isApproved ? 'Approved by Legal Counsel.' : 'Legal Counsel approval required.'
      },
      {
        id: 'MANAGEMENT_APPROVAL',
        clmStageId: 'STAGE_6_FINAL_DRAFT_CONFIRMATION',
        step: 6,
        title: 'Management Approval',
        role: 'Department Head',
        isConditional: true,
        state: (isApproved || isDraftConfirmed) ? 'COMPLETED' : 'PENDING',
        completedAt: isApproved ? req.updatedAt : null,
        actor: 'Department Head',
        details: isApproved ? 'Executive concurrence recorded.' : 'Department sign-off.'
      },
      {
        id: 'SIGNATURE_PROCESS',
        clmStageId: 'STAGE_7_FINAL_LEGAL_VERIFICATION',
        step: 7,
        title: 'Signature Process',
        role: 'Signatories',
        state: isCompleted
          ? 'COMPLETED'
          : (st === 'PENDING_SIGNATURE' || isSignaturesActive || isApproved ? 'ACTIVE' : 'PENDING'),
        completedAt: isCompleted ? req.updatedAt : null,
        actor: 'Authorized Signatories',
        details: isCompleted ? 'Signatures gathered.' : 'Execution & wet/digital signing.'
      },
      {
        id: 'FINAL_DOC_UPLOADED',
        clmStageId: 'STAGE_8_SIGNATURE_COLLECTION',
        step: 8,
        title: 'Final Signed Doc Uploaded',
        role: 'Business / Legal',
        state: isCompleted || req.finalDocument ? 'COMPLETED' : 'PENDING',
        completedAt: isCompleted || req.finalDocument ? (req.finalDocument?.uploadedAt || req.updatedAt) : null,
        actor: req.finalDocument?.uploadedBy || req.requestorName,
        details: isCompleted || req.finalDocument ? `Final signed copy "${req.finalDocument?.name || 'Executed.pdf'}" uploaded.` : 'Upload bilateral signed copy.'
      },
      {
        id: 'COMPLETED',
        clmStageId: 'STAGE_9_DOCUMENT_VAULT',
        step: 9,
        title: 'Completed',
        role: 'System Vault',
        state: isCompleted ? 'COMPLETED' : 'PENDING',
        completedAt: isCompleted ? req.updatedAt : null,
        actor: 'System',
        details: isCompleted ? 'Document verified and stored in Central Department Documents Vault.' : 'Final archiving.'
      }
    ];

    // 4. Derive Next Required Action
    if (isCompleted) {
      req.nextAction = {
        ownerRole: 'All Parties',
        ownerName: 'System Complete',
        actionText: 'Workflow complete. Agreement is executed and archived in Central Repository Vault.',
        statusClass: 'badge-green',
        urgency: 'Completed'
      };
    } else if (isRejected) {
      req.nextAction = {
        ownerRole: 'Business Requester',
        ownerName: req.requestorName,
        actionText: 'Request was rejected by Legal. Please review notes or submit a new inquiry.',
        statusClass: 'badge-rose',
        urgency: 'Closed'
      };
    } else if (isPendingAcceptance) {
      req.nextAction = {
        ownerRole: 'Legal Counsel',
        ownerName: req.assignedLegalName || 'Monisha',
        actionText: 'Review intake request, check initial document, and start legal review or reschedule.',
        statusClass: 'badge-blue',
        urgency: 'Action Required'
      };
    } else if (st === 'ACCEPTED_PENDING_REVIEW') {
      req.nextAction = {
        ownerRole: 'Legal Counsel',
        ownerName: req.assignedLegalName || 'Monisha',
        actionText: "Request accepted. Click 'Start Legal Review' to begin substantive clause analysis.",
        statusClass: 'badge-purple',
        urgency: 'Action Required'
      };
    } else if (isClarificationOrChanges) {
      req.nextAction = {
        ownerRole: 'Business Stakeholder',
        ownerName: req.requestorName,
        actionText: 'Review legal observations, update contract clauses, and upload revised draft.',
        statusClass: 'badge-orange',
        urgency: 'Immediate Action Required'
      };
    } else if (isResubmitted) {
      req.nextAction = {
        ownerRole: 'Legal Counsel',
        ownerName: req.assignedLegalName || 'Monisha',
        actionText: 'Review resubmitted draft and verify that clause observations have been resolved.',
        statusClass: 'badge-blue',
        urgency: 'Action Required'
      };
    } else if (st === 'UNDER_LEGAL_REVIEW' || st === 'ACCEPTED' || st === 'LEGAL_REVIEW_IN_PROGRESS') {
      req.nextAction = {
        ownerRole: 'Legal Counsel',
        ownerName: req.assignedLegalName || 'Monisha',
        actionText: 'Perform clause review, record observations, and approve or request changes.',
        statusClass: 'badge-purple',
        urgency: 'In Review'
      };
    } else if (st === 'FINAL_DRAFT_CONFIRMED') {
      req.nextAction = {
        ownerRole: 'Legal Counsel',
        ownerName: req.assignedLegalName || 'Monisha',
        actionText: 'Business confirmed final draft. Perform final verification and approve for signature.',
        statusClass: 'badge-blue',
        urgency: 'Action Required'
      };
    } else if (st === 'FINAL_LEGAL_APPROVED' || isApproved) {
      req.nextAction = {
        ownerRole: 'Business Team / Signatory',
        ownerName: req.requestorName,
        actionText: 'Execute approved agreement with client/vendor and upload final signed document.',
        statusClass: 'badge-amber',
        urgency: 'Awaiting Execution'
      };
    } else if (st === 'AWAITING_CLIENT_SIGNATURE') {
      req.nextAction = {
        ownerRole: 'Client Counterparty',
        ownerName: req.signatures?.client?.counterpartyName || 'Client Signatory',
        actionText: 'Company has signed. Awaiting counterparty client authorized signature.',
        statusClass: 'badge-amber',
        urgency: 'Awaiting Client Signature'
      };
    } else if (st === 'AWAITING_COMPANY_SIGNATURE') {
      req.nextAction = {
        ownerRole: 'Company Signatory',
        ownerName: 'Impacteers Signatory',
        actionText: 'Client has signed. Awaiting Impacteers company authorized signature.',
        statusClass: 'badge-amber',
        urgency: 'Awaiting Company Signature'
      };
    } else {
      req.nextAction = {
        ownerRole: 'Legal Counsel',
        ownerName: req.assignedLegalName || 'Monisha',
        actionText: 'Proceed with next review stage.',
        statusClass: 'badge-slate',
        urgency: 'Standard'
      };
    }
  }

  /**
   * Create a new simple legal request
   */
  createRequest({ title, requestType, priority = 'MEDIUM', requiredByDate, description, attachedDocument = null, comment = '' }) {
    if (!authService.hasPermission(PERMISSIONS.CREATE_REQUESTS)) {
      throw new Error('Unauthorized: You do not have permission to create legal requests.');
    }

    const user = authService.getCurrentUser();
    if (!user) throw new Error('User not logged in.');

    if (!title || !requestType || !requiredByDate || !description) {
      throw new Error('Please fill in all mandatory fields.');
    }

    const dept = db.data.departments.find(d => d.id === user.departmentId) || db.data.departments[0];
    const currentYear = new Date().getFullYear();
    const count = db.data.requests.length + 1;
    const formattedNum = String(count).padStart(4, '0');
    const newRequestId = `LEG-${currentYear}-${formattedNum}`;
    const newId = `req-${Date.now()}`;

    const newRequest = {
      id: newId,
      requestId: newRequestId,
      title: title.trim(),
      requestType,
      priority: priority || 'MEDIUM',
      departmentId: dept.id,
      departmentName: dept.name,
      requestorId: user.id,
      requestorName: user.name,
      requestorRole: user.tagline || user.roleLabel || 'Employee',
      assignedLegalId: 'usr-monisha',
      assignedLegalName: 'Monisha',
      status: 'PENDING_ACCEPTANCE',
      requiredByDate,
      currentDueDate: requiredByDate,
      description: description.trim(),
      attachedDocument: attachedDocument ? JSON.parse(JSON.stringify(attachedDocument)) : null,
      documentVersions: [],
      clauseObservations: [],
      workflowHistory: [],
      rescheduleProposal: null,
      rescheduleHistory: [],
      legalRemarks: [],
      reviewedDocument: null,
      finalDocument: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    this._ensureRequestEnriched(newRequest);

    const safeRequest = JSON.parse(JSON.stringify(newRequest)); // Ensure no undefined values which crash Firestore
    db.data.requests.unshift(safeRequest);

    // Initial conversation message
    db.data.comments.push({
      id: `comm-${Date.now()}`,
      requestId: newId,
      authorId: user.id,
      authorName: user.name,
      authorRole: user.tagline || user.roleLabel || 'Employee',
      text: comment ? `${description.trim()}\n\nAdditional Note: ${comment.trim()}` : description.trim(),
      isInternalLegalOnly: false,
      createdAt: new Date().toISOString()
    });

    db.saveToStorage();
    db.syncToFirestore('requests', safeRequest.id, safeRequest);

    // Notify Monisha
    notificationService.send({
      userId: 'usr-monisha',
      title: 'New Legal Request Received',
      message: `${user.name} (${dept.name}) submitted ${newRequestId}: "${title}".`,
      linkUrl: `#/requests/${newId}`
    });

    auditService.log({
      actorName: user.name,
      actorRole: user.roleLabel,
      action: 'CREATE_REQUEST',
      target: newRequestId
    });

    dispatchEventSafe('request:created', newRequest);
    return newRequest;
  }

  /**
   * Accept request (Monisha)
   */
  acceptRequest(requestId, comment = '') {
    if (!authService.hasPermission(PERMISSIONS.ASSIGN_REQUESTS) && !authService.isLegalManager()) {
      throw new Error('Unauthorized: Only Legal Managers can accept requests.');
    }

    const req = db.data.requests.find(r => r.id === requestId);
    if (!req) throw new Error('Request not found.');

    const user = authService.getCurrentUser() || { id: 'usr-monisha', name: 'Monisha', roleLabel: 'Legal Manager' };
    this._ensureRequestEnriched(req);

    req.status = 'UNDER_LEGAL_REVIEW';
    req.updatedAt = new Date().toISOString();

    db.data.comments.push({
      id: `comm-${Date.now()}`,
      requestId: req.id,
      authorId: 'usr-monisha',
      authorName: 'Monisha',
      authorRole: 'Legal Manager',
      text: comment ? `Accepted request for review. Target completion date: ${req.currentDueDate}.\n\nNote: ${comment}` : `Accepted request for review. Target completion date: ${req.currentDueDate}.`,
      isInternalLegalOnly: false,
      createdAt: new Date().toISOString()
    });

    db.saveToStorage();
    if (typeof req !== 'undefined') db.syncToFirestore('requests', req.id, req);

    notificationService.send({
      userId: req.requestorId,
      title: 'Legal Request Accepted',
      message: `Monisha accepted your request ${req.requestId}. Review in progress.`,
      linkUrl: `#/requests/${req.id}`
    });

    auditService.log({
      actorName: 'Monisha',
      actorRole: 'Legal Manager',
      action: 'ACCEPT_REQUEST',
      target: req.requestId
    });

    dispatchEventSafe('request:updated', req);
    return req;
  }

  /**
   * Reject request (Monisha)
   */
  rejectRequest(requestId, reason) {
    if (!authService.hasPermission(PERMISSIONS.ASSIGN_REQUESTS) && !authService.isLegalManager()) {
      throw new Error('Unauthorized: Only Legal Managers can reject requests.');
    }
    if (!reason || !reason.trim()) {
      throw new Error('Please provide a mandatory rejection reason.');
    }

    const req = db.data.requests.find(r => r.id === requestId);
    if (!req) throw new Error('Request not found.');

    const user = authService.getCurrentUser() || { id: 'usr-monisha', name: 'Monisha', roleLabel: 'Legal Manager' };
    this._ensureRequestEnriched(req);

    req.status = 'REJECTED';
    req.updatedAt = new Date().toISOString();

    db.data.comments.push({
      id: `comm-${Date.now()}`,
      requestId: req.id,
      authorId: 'usr-monisha',
      authorName: 'Monisha',
      authorRole: 'Legal Manager',
      text: `REQUEST REJECTED: ${reason.trim()}`,
      isInternalLegalOnly: false,
      createdAt: new Date().toISOString()
    });

    db.saveToStorage();
    if (typeof req !== 'undefined') db.syncToFirestore('requests', req.id, req);

    notificationService.send({
      userId: req.requestorId,
      title: 'Legal Request Rejected',
      message: `Your request ${req.requestId} was rejected. Reason: "${reason.trim()}"`,
      linkUrl: `#/requests/${req.id}`
    });

    auditService.log({
      actorName: 'Monisha',
      actorRole: 'Legal Manager',
      action: 'REJECT_REQUEST',
      target: req.requestId
    });

    dispatchEventSafe('request:updated', req);
    return req;
  }

  /**
   * Stage 2: Mandatory Legal Intake & Acceptance
   * Note: Accepting a request is NOT contract approval.
   */
  acceptLegalRequest(requestId, { committedDate = '', remarks = '', reviewPriority = 'MEDIUM', messageToRequester = '' } = {}) {
    if (!authService.hasPermission(PERMISSIONS.ASSIGN_REQUESTS) && !authService.isLegalManager()) {
      throw new Error('Unauthorized: Only Legal Counsel can accept incoming requests.');
    }

    const req = db.data.requests.find(r => r.id === requestId);
    if (!req) throw new Error('Request not found.');

    const user = authService.getCurrentUser() || { id: 'usr-monisha', name: 'Monisha', roleLabel: 'Legal Manager' };
    this._ensureRequestEnriched(req);

    req.status = 'ACCEPTED_PENDING_REVIEW';
    if (committedDate) req.currentDueDate = committedDate;
    if (reviewPriority) req.priority = reviewPriority;

    req.acceptanceDetails = {
      acceptedBy: user.name,
      acceptedAt: new Date().toISOString(),
      committedCompletionDate: committedDate || req.currentDueDate,
      remarks: remarks?.trim() || 'Request accepted for substantive Legal Review.',
      reviewPriority: reviewPriority || req.priority,
      messageToRequester: messageToRequester?.trim() || 'Request accepted for substantive Legal Review.'
    };
    req.updatedAt = new Date().toISOString();

    const commentText = `📥 REQUEST ACCEPTED FOR LEGAL REVIEW\nCommitted Target Date: ${req.currentDueDate}\nPriority: ${req.priority}\n${remarks ? `Acceptance Remarks: ${remarks.trim()}\n` : ''}${messageToRequester ? `Message to Requester: ${messageToRequester.trim()}\n` : ''}Important: Acceptance confirms intake scheduling and is distinct from contract terms approval.`;

    db.data.comments.push({
      id: `comm-${Date.now()}`,
      requestId: req.id,
      authorId: user.id || 'usr-monisha',
      authorName: user.name,
      authorRole: 'Legal Manager',
      text: commentText,
      isInternalLegalOnly: false,
      createdAt: new Date().toISOString()
    });

    db.saveToStorage();
    if (typeof req !== 'undefined') db.syncToFirestore('requests', req.id, req);

    notificationService.send({
      userId: req.requestorId,
      title: '📥 Legal Request Accepted',
      message: `${user.name} accepted ${req.requestId}. Committed SLA: ${req.currentDueDate}.`,
      linkUrl: `#/requests/${req.id}`
    });

    auditService.log({
      actorName: user.name,
      actorRole: user.roleLabel || 'Legal Manager',
      action: 'ACCEPT_LEGAL_REQUEST',
      target: `${req.requestId} (Committed: ${req.currentDueDate})`
    });

    dispatchEventSafe('request:updated', req);
    return req;
  }

  /**
   * Stage 2: Legal Intake Rejection
   */
  rejectLegalRequest(requestId, { reason = '', remarks = '', supportingInfo = '' } = {}) {
    if (!authService.hasPermission(PERMISSIONS.ASSIGN_REQUESTS) && !authService.isLegalManager()) {
      throw new Error('Unauthorized: Only Legal Counsel can reject requests.');
    }
    if (!reason || !reason.trim()) {
      throw new Error('Please provide a mandatory rejection reason.');
    }

    const req = db.data.requests.find(r => r.id === requestId);
    if (!req) throw new Error('Request not found.');

    const user = authService.getCurrentUser() || { id: 'usr-monisha', name: 'Monisha', roleLabel: 'Legal Manager' };
    this._ensureRequestEnriched(req);

    req.status = 'REJECTED';
    req.rejectionDetails = {
      rejectedBy: user.name,
      rejectedAt: new Date().toISOString(),
      reason: reason.trim(),
      remarks: remarks?.trim() || '',
      supportingInfo: supportingInfo?.trim() || ''
    };
    req.updatedAt = new Date().toISOString();

    const rejectComment = `🚫 REQUEST REJECTED BY LEGAL\nReason: ${reason.trim()}${remarks ? `\nRemarks: ${remarks.trim()}` : ''}${supportingInfo ? `\nSupporting Info: ${supportingInfo.trim()}` : ''}`;

    db.data.comments.push({
      id: `comm-${Date.now()}`,
      requestId: req.id,
      authorId: user.id || 'usr-monisha',
      authorName: user.name,
      authorRole: 'Legal Manager',
      text: rejectComment,
      isInternalLegalOnly: false,
      createdAt: new Date().toISOString()
    });

    db.saveToStorage();
    if (typeof req !== 'undefined') db.syncToFirestore('requests', req.id, req);

    notificationService.send({
      userId: req.requestorId,
      title: '🚫 Request Rejected by Legal',
      message: `Your request ${req.requestId} was rejected. Reason: "${reason.trim()}"`,
      linkUrl: `#/requests/${req.id}`
    });

    auditService.log({
      actorName: user.name,
      actorRole: user.roleLabel || 'Legal Manager',
      action: 'REJECT_LEGAL_REQUEST',
      target: req.requestId
    });

    dispatchEventSafe('request:updated', req);
    return req;
  }

  /**
   * Stage 3: Start Legal Review (Compatible with earlier caller)
   */
  startLegalReview(requestId, comment = '') {
    if (!authService.hasPermission(PERMISSIONS.ASSIGN_REQUESTS) && !authService.isLegalManager()) {
      throw new Error('Unauthorized: Only Legal Managers can start legal review.');
    }
    return this.acceptRequest(requestId, comment);
  }

  /**
   * Stage 3: Start Substantive Legal Review
   */
  startSubstantiveLegalReview(requestId, { notes = '' } = {}) {
    if (!authService.hasPermission(PERMISSIONS.EDIT_REQUESTS) && !authService.isLegalManager()) {
      throw new Error('Unauthorized: Only Legal Counsel can start substantive review.');
    }

    const req = db.data.requests.find(r => r.id === requestId);
    if (!req) throw new Error('Request not found.');

    const user = authService.getCurrentUser() || { id: 'usr-monisha', name: 'Monisha', roleLabel: 'Legal Manager' };
    this._ensureRequestEnriched(req);

    req.status = 'UNDER_LEGAL_REVIEW';
    req.substantiveReview = {
      startedBy: user.name,
      startedAt: new Date().toISOString(),
      isReviewStarted: true,
      notes: notes?.trim() || 'Substantive contract review and critical clause analysis underway.'
    };
    req.updatedAt = new Date().toISOString();

    db.data.comments.push({
      id: `comm-${Date.now()}`,
      requestId: req.id,
      authorId: user.id || 'usr-monisha',
      authorName: user.name,
      authorRole: 'Legal Manager',
      text: `⚖️ SUBSTANTIVE LEGAL REVIEW COMMENCED: Legal counsel has initiated in-depth clause examination and risk audit.${notes ? `\nReview Focus: ${notes.trim()}` : ''}`,
      isInternalLegalOnly: false,
      createdAt: new Date().toISOString()
    });

    db.saveToStorage();
    if (typeof req !== 'undefined') db.syncToFirestore('requests', req.id, req);

    notificationService.send({
      userId: req.requestorId,
      title: '⚖️ Legal Review Commenced',
      message: `${user.name} has started in-depth review on ${req.requestId}.`,
      linkUrl: `#/requests/${req.id}`
    });

    auditService.log({
      actorName: user.name,
      actorRole: user.roleLabel || 'Legal Manager',
      action: 'START_LEGAL_REVIEW',
      target: req.requestId
    });

    dispatchEventSafe('request:updated', req);
    return req;
  }

  /**
   * Reschedule request (Monisha proposes new date)
   */
  rescheduleRequest(requestId, { proposedDate, reason }) {
    if (!authService.hasPermission(PERMISSIONS.ASSIGN_REQUESTS) && !authService.isLegalManager()) {
      throw new Error('Unauthorized: Only Legal Managers can reschedule requests.');
    }
    if (!proposedDate || !reason) {
      throw new Error('Proposed date and reason are required.');
    }

    const req = db.data.requests.find(r => r.id === requestId);
    if (!req) throw new Error('Request not found.');

    this._ensureRequestEnriched(req);

    req.status = 'RESCHEDULED';
    req.rescheduleProposal = {
      originalDate: req.currentDueDate,
      proposedDate,
      reason: reason.trim(),
      proposedBy: 'Monisha',
      proposedAt: new Date().toISOString(),
      status: 'PENDING_BUSINESS_RESPONSE'
    };
    req.updatedAt = new Date().toISOString();

    db.data.comments.push({
      id: `comm-${Date.now()}`,
      requestId: req.id,
      authorId: 'usr-monisha',
      authorName: 'Monisha',
      authorRole: 'Legal Manager',
      text: `RESCHEDULE PROPOSED: New target date of ${proposedDate}.\nReason: ${reason.trim()}`,
      isInternalLegalOnly: false,
      createdAt: new Date().toISOString()
    });

    db.saveToStorage();
    if (typeof req !== 'undefined') db.syncToFirestore('requests', req.id, req);

    notificationService.send({
      userId: req.requestorId,
      title: '⏱️ Legal Reschedule Proposal',
      message: `Monisha proposed a new completion date (${proposedDate}) for ${req.requestId} ("${req.title}"). Reason: "${reason.trim()}"`,
      category: 'RESCHEDULE',
      linkUrl: `#/requests/${req.id}`
    });

    auditService.log({
      actorName: 'Monisha',
      actorRole: 'Legal Manager',
      action: 'PROPOSE_RESCHEDULE',
      target: req.requestId
    });

    dispatchEventSafe('request:updated', req);
    return req;
  }

  /**
   * Business response to reschedule (Accept or Decline/Counter-Proposal)
   */
  respondToReschedule(requestId, { action, counterDate = null, comment = '' }) {
    const req = db.data.requests.find(r => r.id === requestId);
    if (!req || !req.rescheduleProposal) throw new Error('No active reschedule proposal.');

    if (!authService.canAccessRequest(req)) {
      throw new Error(`Access Denied: You cannot respond to reschedule for request ${req.requestId}.`);
    }

    this._ensureRequestEnriched(req);
    const user = authService.getCurrentUser();

    if (action === 'ACCEPT') {
      req.rescheduleHistory.push({
        ...req.rescheduleProposal,
        status: 'ACCEPTED_BY_BUSINESS',
        resolvedAt: new Date().toISOString()
      });
      req.currentDueDate = req.rescheduleProposal.proposedDate;
      req.status = 'UNDER_LEGAL_REVIEW';
      req.rescheduleProposal = null;

      db.data.comments.push({
        id: `comm-${Date.now()}`,
        requestId: req.id,
        authorId: user.id,
        authorName: user.name,
        authorRole: user.tagline || user.roleLabel,
        text: `Proposed completion date (${req.currentDueDate}) accepted by ${user.name}. Task is assigned to Monisha.${comment ? ` Note: ${comment}` : ''}`,
        isInternalLegalOnly: false,
        createdAt: new Date().toISOString()
      });

      notificationService.send({
        userId: 'usr-monisha',
        title: '✓ Reschedule Accepted & Task Assigned',
        message: `${user.name} accepted the new date (${req.currentDueDate}) for ${req.requestId}. Task is now assigned and in review.`,
        category: 'RESCHEDULE',
        linkUrl: `#/requests/${req.id}`
      });
    } else {
      // Decline & Counter-Propose Alternate Date
      const targetDate = counterDate || req.rescheduleProposal.originalDate;
      req.rescheduleProposal.status = 'COUNTER_PROPOSED_BY_BUSINESS';
      req.rescheduleProposal.counterDate = targetDate;
      req.rescheduleProposal.counterReason = comment.trim();

      db.data.comments.push({
        id: `comm-${Date.now()}`,
        requestId: req.id,
        authorId: user.id,
        authorName: user.name,
        authorRole: user.tagline || user.roleLabel,
        text: `DECLINED RESCHEDULE • Requested Date: ${targetDate}\nJustification: ${comment.trim() || 'Urgent business priority, need to close as soon as possible.'}`,
        isInternalLegalOnly: false,
        createdAt: new Date().toISOString()
      });

      notificationService.send({
        userId: 'usr-monisha',
        title: '⚠️ Reschedule Declined / Counter-Proposal',
        message: `${user.name} (${req.departmentName}) declined the reschedule for ${req.requestId}. Requested Date: ${targetDate}. Reason: "${comment.trim()}"`,
        category: 'RESCHEDULE',
        linkUrl: `#/requests/${req.id}`
      });
    }

    req.updatedAt = new Date().toISOString();
    db.saveToStorage();
    if (typeof req !== 'undefined') db.syncToFirestore('requests', req.id, req);

    dispatchEventSafe('request:updated', req);
    return req;
  }

  /**
   * Legal Manager accepts business counter date
   */
  acceptBusinessCounterDate(requestId) {
    if (!authService.hasPermission(PERMISSIONS.ASSIGN_REQUESTS) && !authService.isLegalManager()) {
      throw new Error('Unauthorized: Only Legal Managers can accept timeline counter dates.');
    }
    const req = db.data.requests.find(r => r.id === requestId);
    if (!req || !req.rescheduleProposal) throw new Error('No active reschedule proposal.');

    this._ensureRequestEnriched(req);
    const targetDate = req.rescheduleProposal.counterDate || req.rescheduleProposal.originalDate;
    req.currentDueDate = targetDate;
    req.status = 'UNDER_LEGAL_REVIEW';
    req.rescheduleHistory.push({
      ...req.rescheduleProposal,
      status: 'COUNTER_ACCEPTED_BY_LEGAL',
      resolvedAt: new Date().toISOString()
    });
    req.rescheduleProposal = null;
    req.updatedAt = new Date().toISOString();

    db.data.comments.push({
      id: `comm-${Date.now()}`,
      requestId: req.id,
      authorId: 'usr-monisha',
      authorName: 'Monisha',
      authorRole: 'Legal Manager',
      text: `Accepted business requested completion date (${targetDate}). Task is now in active review.`,
      isInternalLegalOnly: false,
      createdAt: new Date().toISOString()
    });

    db.saveToStorage();
    if (typeof req !== 'undefined') db.syncToFirestore('requests', req.id, req);

    notificationService.send({
      userId: req.requestorId,
      title: '✓ Legal Accepted Requested Date',
      message: `Monisha accepted your requested completion date (${targetDate}) for ${req.requestId}. Review in active progress.`,
      category: 'RESCHEDULE',
      linkUrl: `#/requests/${req.id}`
    });

    dispatchEventSafe('request:updated', req);
    return req;
  }

  /**
   * Add remark (Monisha)
   */
  addRemark(requestId, text) {
    if (!authService.hasPermission(PERMISSIONS.EDIT_REQUESTS) && !authService.isLegalManager()) {
      throw new Error('Unauthorized: Only Legal Managers can add legal remarks.');
    }
    const req = db.data.requests.find(r => r.id === requestId);
    if (!req) throw new Error('Request not found.');

    this._ensureRequestEnriched(req);
    const remark = {
      id: `rem-${Date.now()}`,
      text: text.trim(),
      createdAt: new Date().toISOString()
    };
    req.legalRemarks = req.legalRemarks || [];
    req.legalRemarks.push(remark);
    req.updatedAt = new Date().toISOString();

    db.saveToStorage();
    if (typeof req !== 'undefined') db.syncToFirestore('requests', req.id, req);
    dispatchEventSafe('request:updated', req);
    return remark;
  }

  /**
   * Add structured clause observation (Monisha)
   */
  addClauseObservation(requestId, { clauseReference, issueIdentified, legalObservation, requiredModification, severity = 'MEDIUM' }) {
    if (!authService.hasPermission(PERMISSIONS.EDIT_REQUESTS) && !authService.isLegalManager()) {
      throw new Error('Unauthorized: Only Legal Managers can add clause observations.');
    }
    const user = authService.getCurrentUser();
    const req = db.data.requests.find(r => r.id === requestId);
    if (!req) throw new Error('Request not found.');

    this._ensureRequestEnriched(req);

    const observation = {
      id: `obs-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      clauseReference: (clauseReference || 'General Clause').trim(),
      issueIdentified: (issueIdentified || 'Legal Finding').trim(),
      legalObservation: (legalObservation || '').trim(),
      requiredModification: (requiredModification || 'Revise to standard terms').trim(),
      severity: severity || 'MEDIUM',
      status: 'OPEN',
      createdBy: user.name,
      createdByRole: 'Legal Manager',
      createdAt: new Date().toISOString(),
      businessResponse: null,
      resolutionNotes: null
    };

    req.clauseObservations.push(observation);
    req.updatedAt = new Date().toISOString();

    db.saveToStorage();
    if (typeof req !== 'undefined') db.syncToFirestore('requests', req.id, req);

    auditService.log({
      actorName: user.name,
      actorRole: user.roleLabel,
      action: 'ADD_CLAUSE_OBSERVATION',
      target: `${req.requestId} (${observation.clauseReference})`
    });

    dispatchEventSafe('request:updated', req);
    return observation;
  }

  /**
   * Update critical clause assessment in checklist (Stage 3)
   */
  updateCriticalClause(requestId, { clauseId, status, riskLevel, notes }) {
    if (!authService.hasPermission(PERMISSIONS.EDIT_REQUESTS) && !authService.isLegalManager()) {
      throw new Error('Unauthorized: Only Legal Counsel can assess critical clauses.');
    }
    const req = db.data.requests.find(r => r.id === requestId);
    if (!req) throw new Error('Request not found.');

    this._ensureRequestEnriched(req);
    const clause = (req.criticalClauses || []).find(c => c.id === clauseId);
    if (!clause) throw new Error('Critical clause not found in checklist.');

    if (status) clause.status = status;
    if (riskLevel) clause.riskLevel = riskLevel;
    if (notes !== undefined) clause.notes = notes;
    req.updatedAt = new Date().toISOString();

    db.saveToStorage();
    if (typeof req !== 'undefined') db.syncToFirestore('requests', req.id, req);
    dispatchEventSafe('request:updated', req);
    return clause;
  }

  /**
   * Add Collaborator / Participant to request discussion (Stage 4)
   */
  addCollaboratorParticipant(requestId, { name, email, role, departmentName, accessScope = 'Shared Discussion & Review' } = {}) {
    const user = authService.getCurrentUser();
    if (!user) throw new Error('User not logged in.');

    const req = db.data.requests.find(r => r.id === requestId);
    if (!req) throw new Error('Request not found.');
    if (!authService.canAccessRequest(req)) {
      throw new Error('Access Denied: You cannot manage collaborators for this request.');
    }
    if (!name || !name.trim() || !email || !email.trim()) {
      throw new Error('Name and email are required for adding a collaborator.');
    }

    this._ensureRequestEnriched(req);

    const participant = {
      id: `part-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      name: name.trim(),
      email: email.trim(),
      role: role?.trim() || 'Cross-Functional Collaborator',
      departmentName: departmentName?.trim() || req.departmentName,
      accessScope: accessScope?.trim() || 'Shared Discussion & Review',
      isPrimary: false,
      addedAt: new Date().toISOString(),
      addedBy: user.name
    };

    req.participants.push(participant);
    req.updatedAt = new Date().toISOString();

    db.data.comments.push({
      id: `comm-${Date.now()}`,
      requestId: req.id,
      authorId: user.id,
      authorName: user.name,
      authorRole: user.tagline || user.roleLabel,
      text: `👥 COLLABORATOR ADDED: ${participant.name} (${participant.role} - ${participant.departmentName}) was invited to collaborate on this agreement by ${user.name}.`,
      isInternalLegalOnly: false,
      createdAt: new Date().toISOString()
    });

    db.saveToStorage();
    if (typeof req !== 'undefined') db.syncToFirestore('requests', req.id, req);

    auditService.log({
      actorName: user.name,
      actorRole: user.roleLabel,
      action: 'ADD_COLLABORATOR',
      target: `${req.requestId} (${participant.name} - ${participant.email})`
    });

    dispatchEventSafe('request:updated', req);
    return participant;
  }

  /**
   * Remove Collaborator / Participant
   */
  removeCollaboratorParticipant(requestId, participantId) {
    const user = authService.getCurrentUser();
    const req = db.data.requests.find(r => r.id === requestId);
    if (!req) throw new Error('Request not found.');
    if (!authService.canAccessRequest(req)) {
      throw new Error('Access Denied: You cannot remove collaborators from this request.');
    }

    this._ensureRequestEnriched(req);
    const target = (req.participants || []).find(p => p.id === participantId);
    if (!target) throw new Error('Collaborator not found.');
    if (target.isPrimary) {
      throw new Error('Cannot remove primary requester or primary legal counsel.');
    }

    req.participants = req.participants.filter(p => p.id !== participantId);
    req.updatedAt = new Date().toISOString();

    db.saveToStorage();
    if (typeof req !== 'undefined') db.syncToFirestore('requests', req.id, req);

    auditService.log({
      actorName: user.name,
      actorRole: user.roleLabel,
      action: 'REMOVE_COLLABORATOR',
      target: `${req.requestId} (${target.name})`
    });

    dispatchEventSafe('request:updated', req);
    return true;
  }

  /**
   * Business Stakeholder responds to specific clause observation
   */
  respondToClauseObservation(requestId, observationId, responseText) {
    const user = authService.getCurrentUser();
    const req = db.data.requests.find(r => r.id === requestId);
    if (!req) throw new Error('Request not found.');
    if (!authService.canAccessRequest(req)) {
      throw new Error(`Access Denied: You cannot respond on request ${req.requestId}.`);
    }
    if (!responseText || !responseText.trim()) throw new Error('Response text cannot be empty.');

    this._ensureRequestEnriched(req);

    const obs = req.clauseObservations.find(o => o.id === observationId);
    if (!obs) throw new Error('Clause observation not found.');

    obs.businessResponse = {
      text: responseText.trim(),
      respondedBy: user.name,
      respondedAt: new Date().toISOString()
    };
    obs.status = 'ADDRESSED';
    req.updatedAt = new Date().toISOString();

    db.data.comments.push({
      id: `comm-${Date.now()}`,
      requestId: req.id,
      authorId: user.id,
      authorName: user.name,
      authorRole: user.tagline || user.roleLabel,
      text: `💬 Response to ${obs.clauseReference}: "${responseText.trim()}"`,
      isInternalLegalOnly: false,
      createdAt: new Date().toISOString()
    });

    db.saveToStorage();
    if (typeof req !== 'undefined') db.syncToFirestore('requests', req.id, req);

    notificationService.send({
      userId: 'usr-monisha',
      title: '💬 Response to Clause Observation',
      message: `${user.name} responded to ${obs.clauseReference} on ${req.requestId}.`,
      linkUrl: `#/requests/${req.id}`
    });

    dispatchEventSafe('request:updated', req);
    return obs;
  }

  /**
   * Legal Manager resolves clause observation
   */
  resolveClauseObservation(requestId, observationId, resolutionNotes = '') {
    if (!authService.hasPermission(PERMISSIONS.EDIT_REQUESTS) && !authService.isLegalManager()) {
      throw new Error('Unauthorized: Only Legal Managers can resolve clause observations.');
    }
    const user = authService.getCurrentUser();
    const req = db.data.requests.find(r => r.id === requestId);
    if (!req) throw new Error('Request not found.');

    this._ensureRequestEnriched(req);

    const obs = req.clauseObservations.find(o => o.id === observationId);
    if (!obs) throw new Error('Clause observation not found.');

    obs.status = 'RESOLVED';
    obs.resolutionNotes = {
      text: resolutionNotes ? resolutionNotes.trim() : 'Observation marked as resolved by Legal Counsel.',
      resolvedBy: user.name,
      resolvedAt: new Date().toISOString()
    };
    req.updatedAt = new Date().toISOString();

    db.saveToStorage();
    if (typeof req !== 'undefined') db.syncToFirestore('requests', req.id, req);

    auditService.log({
      actorName: user.name,
      actorRole: user.roleLabel,
      action: 'RESOLVE_CLAUSE_OBSERVATION',
      target: `${req.requestId} (${obs.clauseReference})`
    });

    dispatchEventSafe('request:updated', req);
    return obs;
  }

  /**
   * Request Changes from Business User (Legal Manager)
   */
  requestChanges(requestId, { remarks = '', clauseObservations = [], comment = '' } = {}) {
    if (!authService.hasPermission(PERMISSIONS.EDIT_REQUESTS) && !authService.isLegalManager()) {
      throw new Error('Unauthorized: Only Legal Managers can request changes.');
    }
    const user = authService.getCurrentUser();
    const req = db.data.requests.find(r => r.id === requestId);
    if (!req) throw new Error('Request not found.');

    this._ensureRequestEnriched(req);

    if (remarks && remarks.trim()) {
      req.legalRemarks = req.legalRemarks || [];
      req.legalRemarks.push({
        id: `rem-${Date.now()}`,
        text: remarks.trim(),
        createdAt: new Date().toISOString()
      });
    }

    if (Array.isArray(clauseObservations) && clauseObservations.length > 0) {
      clauseObservations.forEach(obs => {
        req.clauseObservations.push({
          id: `obs-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          clauseReference: obs.clauseReference || 'General Clause',
          issueIdentified: obs.issueIdentified || 'Modification Required',
          legalObservation: obs.legalObservation || obs.text || 'Revision requested.',
          requiredModification: obs.requiredModification || 'Update to standard terms.',
          severity: obs.severity || 'MEDIUM',
          status: 'OPEN',
          createdBy: user.name,
          createdByRole: 'Legal Manager',
          createdAt: new Date().toISOString(),
          businessResponse: null,
          resolutionNotes: null
        });
      });
    }

    req.status = 'CHANGES_REQUESTED';
    req.updatedAt = new Date().toISOString();

    db.data.comments.push({
      id: `comm-${Date.now()}`,
      requestId: req.id,
      authorId: user.id,
      authorName: user.name,
      authorRole: 'Legal Manager',
      text: `⚠️ CHANGES REQUESTED BY LEGAL\n${remarks ? `Remarks: ${remarks.trim()}\n` : ''}${comment ? `Details: ${comment.trim()}\n` : ''}Please review the structured clause observations, revise the document, and resubmit for legal approval.`,
      isInternalLegalOnly: false,
      createdAt: new Date().toISOString()
    });

    db.saveToStorage();
    if (typeof req !== 'undefined') db.syncToFirestore('requests', req.id, req);

    notificationService.send({
      userId: req.requestorId,
      title: '⚠️ Legal Changes Requested',
      message: `Monisha requested changes for ${req.requestId}. Please review observations and upload revised document.`,
      category: 'DOCUMENT',
      linkUrl: `#/requests/${req.id}`
    });

    auditService.log({
      actorName: user.name,
      actorRole: user.roleLabel,
      action: 'REQUEST_CHANGES',
      target: req.requestId
    });

    dispatchEventSafe('request:updated', req);
    return req;
  }

  /**
   * Request Clarification from Business User (Legal Manager)
   */
  requestClarification(requestId, { question, clauseReference = '' }) {
    if (!authService.hasPermission(PERMISSIONS.EDIT_REQUESTS) && !authService.isLegalManager()) {
      throw new Error('Unauthorized: Only Legal Managers can request clarification.');
    }
    const user = authService.getCurrentUser();
    const req = db.data.requests.find(r => r.id === requestId);
    if (!req) throw new Error('Request not found.');
    if (!question || !question.trim()) throw new Error('Question / Clarification request cannot be empty.');

    this._ensureRequestEnriched(req);

    req.status = 'PENDING_BUSINESS_CLARIFICATION';
    req.updatedAt = new Date().toISOString();

    if (clauseReference) {
      req.clauseObservations.push({
        id: `obs-${Date.now()}`,
        clauseReference: clauseReference.trim(),
        issueIdentified: 'Clarification Needed',
        legalObservation: question.trim(),
        requiredModification: 'Provide business justification / scope definition.',
        severity: 'MEDIUM',
        status: 'OPEN',
        createdBy: user.name,
        createdByRole: 'Legal Manager',
        createdAt: new Date().toISOString(),
        businessResponse: null,
        resolutionNotes: null
      });
    }

    db.data.comments.push({
      id: `comm-${Date.now()}`,
      requestId: req.id,
      authorId: user.id,
      authorName: user.name,
      authorRole: 'Legal Manager',
      text: `❓ BUSINESS CLARIFICATION REQUESTED${clauseReference ? ` [${clauseReference}]` : ''}:\n${question.trim()}`,
      isInternalLegalOnly: false,
      createdAt: new Date().toISOString()
    });

    db.saveToStorage();
    if (typeof req !== 'undefined') db.syncToFirestore('requests', req.id, req);

    notificationService.send({
      userId: req.requestorId,
      title: '❓ Clarification Needed on Legal Request',
      message: `Monisha requested clarification on ${req.requestId}: "${question.trim()}".`,
      category: 'DOCUMENT',
      linkUrl: `#/requests/${req.id}`
    });

    auditService.log({
      actorName: user.name,
      actorRole: user.roleLabel,
      action: 'REQUEST_CLARIFICATION',
      target: req.requestId
    });

    dispatchEventSafe('request:updated', req);
    return req;
  }

  /**
   * Business Stakeholder Resubmits Request with Revised Document
   */
  resubmitRequest(requestId, { name, size = '2.1 MB', dataUrl = null, mimeType = null, responseNotes = '' }) {
    const user = authService.getCurrentUser();
    const req = db.data.requests.find(r => r.id === requestId);
    if (!req) throw new Error('Request not found.');
    if (!authService.canAccessRequest(req)) {
      throw new Error(`Access Denied: You cannot resubmit request ${req.requestId}.`);
    }

    this._ensureRequestEnriched(req);

    // Invalidate prior business confirmation if any
    if (req.businessConfirmation) {
      req.businessConfirmation.isValid = false;
    }

    // Calculate new version number: v2.0, v3.0, etc.
    const prevRevCount = req.documentVersions.filter(v => v.category === 'REVISED').length;
    const newVerNum = `v${prevRevCount + 2}.0`;

    // Unset latest on all
    req.documentVersions.forEach(v => { v.isLatest = false; });

    const newVersion = {
      id: `ver-${req.id}-${Date.now()}`,
      version: newVerNum,
      category: 'REVISED',
      categoryLabel: 'Revised Document',
      name: name || `${req.title.replace(/\s+/g, '_')}_Revised_${newVerNum}.docx`,
      size: size || '2.1 MB',
      mimeType: mimeType || 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      dataUrl: dataUrl || null,
      uploadedBy: user.name,
      uploadedByRole: user.tagline || user.roleLabel || 'Business Stakeholder',
      uploadedAt: new Date().toISOString(),
      precedingVersion: req.documentVersions[req.documentVersions.length - 1]?.version || 'v1.0',
      status: 'Resubmitted for Legal Review',
      notes: responseNotes || 'Revised document addressing legal counsel observations.',
      isLatest: true
    };

    req.documentVersions.push(newVersion);
    req.status = 'RESUBMITTED';
    req.updatedAt = new Date().toISOString();

    // Mark any open observations as ADDRESSED
    if (Array.isArray(req.clauseObservations)) {
      req.clauseObservations.forEach(obs => {
        if (obs.status === 'OPEN') {
          obs.status = 'ADDRESSED';
          obs.businessResponse = {
            text: responseNotes || 'Addressed in revised document upload.',
            respondedBy: user.name,
            respondedAt: new Date().toISOString()
          };
        }
      });
    }

    db.data.comments.push({
      id: `comm-${Date.now()}`,
      requestId: req.id,
      authorId: user.id,
      authorName: user.name,
      authorRole: user.tagline || user.roleLabel || 'Business Stakeholder',
      text: `🔄 RESUBMITTED WITH REVISED DOCUMENT: ${newVersion.name} (${newVerNum})\n${responseNotes ? `Notes: ${responseNotes}` : ''}`,
      isInternalLegalOnly: false,
      createdAt: new Date().toISOString()
    });

    db.saveToStorage();
    if (typeof req !== 'undefined') db.syncToFirestore('requests', req.id, req);

    notificationService.send({
      userId: 'usr-monisha',
      title: '🔄 Request Resubmitted with Revisions',
      message: `${user.name} uploaded revised document (${newVersion.name}) for ${req.requestId}. Ready for legal re-review.`,
      category: 'DOCUMENT',
      linkUrl: `#/requests/${req.id}`
    });

    auditService.log({
      actorName: user.name,
      actorRole: user.roleLabel,
      action: 'RESUBMIT_REQUEST',
      target: `${req.requestId} (${newVerNum})`
    });

    dispatchEventSafe('request:updated', req);
    return req;
  }

  /**
   * Stage 5: Upload Revision Draft (Legal or Business)
   * INVARIANT: Invalidates any prior Business Confirmation!
   */
  uploadRevisionDraft(requestId, { name, size = '2.1 MB', revisionNotes = '', isLegalDraft = false, dataUrl = null, mimeType = null } = {}) {
    const user = authService.getCurrentUser();
    if (!user) throw new Error('User not logged in.');

    const req = db.data.requests.find(r => r.id === requestId);
    if (!req) throw new Error('Request not found.');
    if (!authService.canAccessRequest(req)) {
      throw new Error(`Access Denied: You cannot upload revisions for ${req.requestId}.`);
    }

    this._ensureRequestEnriched(req);

    // Invalidate any prior business confirmation
    if (req.businessConfirmation) {
      req.businessConfirmation.isValid = false;
      req.businessConfirmation.invalidatedAt = new Date().toISOString();
      req.businessConfirmation.invalidationReason = `New revision draft uploaded by ${user.name}.`;
    }

    // Determine version sequence: v1.0, v2.0, v3.0, etc.
    const verCount = (req.documentVersions || []).length;
    const versionLabel = `v${verCount + 1}.0`;

    (req.documentVersions || []).forEach(v => { v.isLatest = false; });

    const newVersion = {
      id: `ver-${req.id}-${Date.now()}`,
      version: versionLabel,
      category: isLegalDraft ? 'LEGAL_DRAFT' : 'REVISED',
      categoryLabel: isLegalDraft ? 'Legal Review Draft' : 'Revised Document',
      name: name || `${req.title.replace(/\s+/g, '_')}_${isLegalDraft ? 'Legal_Draft' : 'Revised'}_${versionLabel}.docx`,
      size: size || '2.1 MB',
      mimeType: mimeType || 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      dataUrl: dataUrl || null,
      uploadedBy: user.name,
      uploadedByRole: isLegalDraft ? 'Legal Manager' : (user.tagline || user.roleLabel || 'Business Stakeholder'),
      uploadedAt: new Date().toISOString(),
      precedingVersion: req.documentVersions[req.documentVersions.length - 1]?.version || 'v1.0',
      status: isLegalDraft ? 'Legal Redlines Applied' : 'Revised Draft Resubmitted',
      notes: revisionNotes || (isLegalDraft ? 'Marked-up draft with clause redlines.' : 'Revised document addressing review feedback.'),
      isLatest: true
    };

    req.documentVersions.push(newVersion);
    req.status = isLegalDraft ? 'CHANGES_REQUESTED' : 'RESUBMITTED';
    req.updatedAt = new Date().toISOString();

    if (!isLegalDraft && Array.isArray(req.clauseObservations)) {
      req.clauseObservations.forEach(obs => {
        if (obs.status === 'OPEN') {
          obs.status = 'ADDRESSED';
          obs.businessResponse = {
            text: revisionNotes || 'Addressed in revised document upload.',
            respondedBy: user.name,
            respondedAt: new Date().toISOString()
          };
        }
      });
    }

    db.data.comments.push({
      id: `comm-${Date.now()}`,
      requestId: req.id,
      authorId: user.id,
      authorName: user.name,
      authorRole: user.tagline || user.roleLabel,
      text: `🔄 NEW REVISION UPLOADED (${versionLabel}): ${newVersion.name}\n${revisionNotes ? `Revision Notes: ${revisionNotes}\n` : ''}${req.businessConfirmation ? '⚠️ Note: Prior Business Draft Confirmation has been invalidated and must be re-confirmed.' : ''}`,
      isInternalLegalOnly: false,
      createdAt: new Date().toISOString()
    });

    db.saveToStorage();
    if (typeof req !== 'undefined') db.syncToFirestore('requests', req.id, req);

    notificationService.send({
      userId: isLegalDraft ? req.requestorId : (req.assignedLegalId || 'usr-monisha'),
      title: isLegalDraft ? '📝 Legal Revision Draft Uploaded' : '🔄 Revised Draft Resubmitted',
      message: `${user.name} uploaded ${newVersion.name} (${versionLabel}) for ${req.requestId}.`,
      linkUrl: `#/requests/${req.id}`
    });

    auditService.log({
      actorName: user.name,
      actorRole: user.roleLabel,
      action: isLegalDraft ? 'UPLOAD_LEGAL_DRAFT' : 'RESUBMIT_REVISION',
      target: `${req.requestId} (${versionLabel})`
    });

    dispatchEventSafe('request:updated', req);
    return newVersion;
  }

  /**
   * Stage 6: Business Final Draft Confirmation
   */
  confirmFinalDraft(requestId, { confirmedVersion = '', confirmationRemarks = '' } = {}) {
    const user = authService.getCurrentUser();
    if (!user) throw new Error('User not logged in.');

    const req = db.data.requests.find(r => r.id === requestId);
    if (!req) throw new Error('Request not found.');
    if (!authService.canAccessRequest(req)) {
      throw new Error(`Access Denied: You cannot confirm the final draft for ${req.requestId}.`);
    }

    this._ensureRequestEnriched(req);

    const latestVer = req.documentVersions?.slice(-1)[0];
    const targetVersion = confirmedVersion || latestVer?.version || 'v2.0';

    req.businessConfirmation = {
      confirmedVersion: targetVersion,
      confirmedBy: user.name,
      confirmedAt: new Date().toISOString(),
      remarks: confirmationRemarks?.trim() || 'Business stakeholder confirmed commercial terms and clause redlines as the agreed final draft.',
      isValid: true
    };

    req.status = 'FINAL_DRAFT_CONFIRMED';
    req.updatedAt = new Date().toISOString();

    db.data.comments.push({
      id: `comm-${Date.now()}`,
      requestId: req.id,
      authorId: user.id,
      authorName: user.name,
      authorRole: user.tagline || user.roleLabel,
      text: `📋 FINAL DRAFT CONFIRMED BY BUSINESS: ${user.name} verified and locked agreed draft (${targetVersion}).\nRemarks: ${req.businessConfirmation.remarks}\nStatus moved to Final Legal Verification.`,
      isInternalLegalOnly: false,
      createdAt: new Date().toISOString()
    });

    db.saveToStorage();
    if (typeof req !== 'undefined') db.syncToFirestore('requests', req.id, req);

    notificationService.send({
      userId: req.assignedLegalId || 'usr-monisha',
      title: '📋 Business Confirmed Final Draft',
      message: `${user.name} confirmed final draft (${targetVersion}) on ${req.requestId}. Ready for final legal verification.`,
      linkUrl: `#/requests/${req.id}`
    });

    auditService.log({
      actorName: user.name,
      actorRole: user.roleLabel,
      action: 'CONFIRM_FINAL_DRAFT',
      target: `${req.requestId} (${targetVersion})`
    });

    dispatchEventSafe('request:updated', req);
    return req;
  }

  /**
   * Stage 7: Final Legal Verification & Approval for Signature
   */
  verifyAndApproveFinalDraft(requestId, { approvalNotes = '', finalDraftName = '' } = {}) {
    if (!authService.hasPermission(PERMISSIONS.APPROVE_DOCUMENTS) && !authService.isLegalManager()) {
      throw new Error('Unauthorized: Only Legal Counsel can grant final verification and approval for signature.');
    }

    const user = authService.getCurrentUser() || { id: 'usr-monisha', name: 'Monisha', roleLabel: 'Legal Manager' };
    const req = db.data.requests.find(r => r.id === requestId);
    if (!req) throw new Error('Request not found.');

    this._ensureRequestEnriched(req);

    req.legalVerification = {
      verifiedBy: user.name,
      verifiedAt: new Date().toISOString(),
      notes: approvalNotes?.trim() || 'Final legal verification completed: contracting entities verified, schedules checked, signature blocks approved.',
      isApproved: true
    };

    // Unset latest on all
    req.documentVersions.forEach(v => { v.isLatest = false; });
    const latestDoc = req.documentVersions[req.documentVersions.length - 1];

    const approvedDoc = {
      id: `ver-${req.id}-approved-${Date.now()}`,
      version: 'Final Approved Draft',
      category: 'FINAL_APPROVED',
      categoryLabel: 'Final Approved Document',
      name: finalDraftName?.trim() || (latestDoc ? latestDoc.name.replace(/(\.[^.]+)$/, '_Approved$1') : `${req.title.replace(/\s+/g, '_')}_Final_Approved.pdf`),
      size: latestDoc ? latestDoc.size : '2.2 MB',
      mimeType: 'application/pdf',
      dataUrl: null,
      uploadedBy: user.name,
      uploadedByRole: 'Legal Manager',
      uploadedAt: new Date().toISOString(),
      precedingVersion: latestDoc ? latestDoc.version : 'v1.0',
      status: 'Approved for Signature Execution',
      notes: approvalNotes || 'Legal verification verified. Cleared for authorized signature collection.',
      isLatest: true
    };

    req.documentVersions.push(approvedDoc);
    req.status = 'FINAL_LEGAL_APPROVED';
    req.updatedAt = new Date().toISOString();

    // Mark all clause observations as RESOLVED
    if (Array.isArray(req.clauseObservations)) {
      req.clauseObservations.forEach(obs => {
        obs.status = 'RESOLVED';
        if (!obs.resolutionNotes) {
          obs.resolutionNotes = {
            text: approvalNotes || 'Verified and resolved by Legal Counsel.',
            resolvedBy: user.name,
            resolvedAt: new Date().toISOString()
          };
        }
      });
    }

    db.data.comments.push({
      id: `comm-${Date.now()}`,
      requestId: req.id,
      authorId: user.id,
      authorName: user.name,
      authorRole: 'Legal Manager',
      text: `✅ FINAL LEGAL VERIFICATION & SIGN-OFF GRANTED\nApproved Instrument: ${approvedDoc.name}\nVerification Notes: ${req.legalVerification.notes}\nAuthorized signature collection for Client and Company is now open.`,
      isInternalLegalOnly: false,
      createdAt: new Date().toISOString()
    });

    db.saveToStorage();
    if (typeof req !== 'undefined') db.syncToFirestore('requests', req.id, req);

    notificationService.send({
      userId: req.requestorId,
      title: '✅ Cleared for Signature Execution',
      message: `${user.name} approved ${req.requestId}. You may now collect Client and Company signatures.`,
      linkUrl: `#/requests/${req.id}`
    });

    auditService.log({
      actorName: user.name,
      actorRole: user.roleLabel,
      action: 'FINAL_LEGAL_VERIFICATION_APPROVAL',
      target: req.requestId
    });

    dispatchEventSafe('request:updated', req);
    return req;
  }

  /**
   * Stage 7: Return Draft for Further Changes
   */
  returnDraftForModifications(requestId, { remarks = '', clauseObservations = [] } = {}) {
    return this.requestChanges(requestId, { remarks, clauseObservations, comment: 'Draft returned during final verification for mandatory modifications.' });
  }

  /**
   * Stage 8: Record Individual Signatory Signature (Client or Company)
   */
  recordSignatorySignature(requestId, { partyType = 'client', signatoryName, signatoryEmail, signedDate, signedFileName, signedFileSize = '2.2 MB', dataUrl = null } = {}) {
    const user = authService.getCurrentUser();
    if (!user) throw new Error('User not logged in.');

    const req = db.data.requests.find(r => r.id === requestId);
    if (!req) throw new Error('Request not found.');
    if (!authService.canAccessRequest(req)) {
      throw new Error(`Access Denied: You cannot record signatures for ${req.requestId}.`);
    }

    if (!signatoryName || !signatoryName.trim()) {
      throw new Error('Signatory name is required.');
    }

    this._ensureRequestEnriched(req);

    const safeParty = partyType === 'company' ? 'company' : 'client';
    const partyLabel = safeParty === 'company' ? 'Company (Impacteers)' : 'Client / Counterparty';

    req.signatures[safeParty] = {
      ...(req.signatures[safeParty] || {}),
      signatoryName: signatoryName.trim(),
      signatoryEmail: signatoryEmail?.trim() || `${safeParty}@impacteers.club`,
      status: 'SIGNED',
      signedAt: signedDate || new Date().toISOString().split('T')[0],
      signedDocumentName: signedFileName || `${req.title.replace(/\s+/g, '_')}_${safeParty}_signed.pdf`,
      signedFileSize: signedFileSize || '2.2 MB',
      dataUrl: dataUrl || null
    };

    req.updatedAt = new Date().toISOString();

    const clientSigned = req.signatures.client?.status === 'SIGNED';
    const companySigned = req.signatures.company?.status === 'SIGNED';

    db.data.comments.push({
      id: `comm-${Date.now()}`,
      requestId: req.id,
      authorId: user.id,
      authorName: user.name,
      authorRole: user.tagline || user.roleLabel,
      text: `✍️ SIGNATURE RECORDED: ${partyLabel} executed by ${signatoryName.trim()}.${signedFileName ? ` Document: ${signedFileName}` : ''}`,
      isInternalLegalOnly: false,
      createdAt: new Date().toISOString()
    });

    auditService.log({
      actorName: user.name,
      actorRole: user.roleLabel,
      action: 'RECORD_SIGNATURE',
      target: `${req.requestId} (${partyLabel}: ${signatoryName.trim()})`
    });

    // Check if bilateral execution is complete
    if (clientSigned && companySigned) {
      req.signatures.isFullyExecuted = true;
      return this.completeAndVaultAgreement(requestId, {
        fileName: `${req.title.replace(/\s+/g, '_')}_Fully_Executed_Bilateral.pdf`,
        fileSize: '2.8 MB',
        executionNotes: 'Bilateral execution complete: Both Client and Company signatures recorded.',
        effectiveDate: req.signatures.effectiveDate,
        expiryDate: req.signatures.expiryDate
      });
    } else if (clientSigned) {
      req.status = 'AWAITING_COMPANY_SIGNATURE';
    } else if (companySigned) {
      req.status = 'AWAITING_CLIENT_SIGNATURE';
    } else {
      req.status = 'SIGNATURES_IN_PROGRESS';
    }

    db.saveToStorage();
    if (typeof req !== 'undefined') db.syncToFirestore('requests', req.id, req);
    dispatchEventSafe('request:updated', req);
    return req;
  }

  /**
   * Stage 8 & 9: Upload Bilateral Executed Agreement -> Completes Request & Vaults
   */
  uploadBilateralExecutedCopy(requestId, { fileName, fileSize = '2.8 MB', effectiveDate, expiryDate, executionNotes = '', dataUrl = null } = {}) {
    return this.completeAndVaultAgreement(requestId, {
      fileName: fileName || 'Executed_Agreement_Bilateral.pdf',
      fileSize: fileSize || '2.8 MB',
      effectiveDate,
      expiryDate,
      executionNotes: executionNotes || 'Bilateral executed copy uploaded with authentic authorized signatures.',
      dataUrl
    });
  }

  /**
   * Stage 9: Auto-Archive to Central Vault (db.data.documents & db.data.contracts)
   */
  completeAndVaultAgreement(requestId, { fileName, fileSize = '2.8 MB', executionNotes = '', effectiveDate = null, expiryDate = null, dataUrl = null } = {}) {
    const user = authService.getCurrentUser() || { name: 'System Auto-Vault', roleLabel: 'System' };
    const req = db.data.requests.find(r => r.id === requestId);
    if (!req) throw new Error('Request not found.');

    this._ensureRequestEnriched(req);

    const safeFileName = fileName || req.finalDocument?.name || `${req.title.replace(/\s+/g, '_')}_Fully_Executed.pdf`;
    const effDate = effectiveDate || req.signatures?.effectiveDate || new Date().toISOString().split('T')[0];
    const expDate = expiryDate || req.signatures?.expiryDate || new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    req.signatures.client.status = 'SIGNED';
    req.signatures.company.status = 'SIGNED';
    req.signatures.isFullyExecuted = true;
    req.signatures.effectiveDate = effDate;
    req.signatures.expiryDate = expDate;

    req.finalDocument = {
      name: safeFileName,
      size: fileSize,
      dataUrl,
      mimeType: 'application/pdf',
      uploadedBy: user.name,
      uploadedAt: new Date().toISOString(),
      isExecuted: true
    };

    req.documentVersions.forEach(v => { v.isLatest = false; });
    req.documentVersions.push({
      id: `ver-${req.id}-executed-${Date.now()}`,
      version: 'Final Executed Copy',
      category: 'FINAL_SIGNED',
      categoryLabel: 'Final Executed Document',
      name: safeFileName,
      size: fileSize,
      mimeType: 'application/pdf',
      dataUrl: dataUrl || null,
      uploadedBy: user.name,
      uploadedByRole: user.roleLabel || 'Authorized Signatory',
      uploadedAt: new Date().toISOString(),
      precedingVersion: req.documentVersions[req.documentVersions.length - 1]?.version || 'v2.0',
      status: 'Fully Executed & Archived in Vault',
      notes: executionNotes || 'Bilateral authorized signatory instrument archived in Central Document Vault.',
      isLatest: true
    });

    req.status = 'COMPLETED';
    req.updatedAt = new Date().toISOString();

    // 1. Vault to db.data.documents
    const docId = `doc-${Date.now()}`;
    const docExists = db.data.documents.some(d => d.linkedRequestId === req.id && d.fileName === safeFileName);
    if (!docExists) {
      const newDoc = {
        id: docId,
        title: req.title,
        documentType: req.requestType.includes('MOU') ? 'MOU' : req.requestType.includes('NDA') ? 'NDA' : 'Agreement',
        departmentId: req.departmentId,
        departmentName: req.departmentName,
        status: 'Executed',
        fileName: safeFileName,
        fileSize: fileSize,
        uploadedBy: user.name,
        updatedAt: effDate,
        linkedRequestId: req.id,
        isFinal: true
      };
      db.data.documents.unshift(newDoc);
      db.syncToFirestore('documents', newDoc.id, newDoc);
    }

    // 2. Vault to db.data.contracts
    const contractId = req.contractId || req.requestId.replace('LEG-', 'CNT-');
    if (!Array.isArray(db.data.contracts)) db.data.contracts = [];
    const contractExists = db.data.contracts.some(c => c.linkedRequestId === req.id || c.contractId === contractId);
    if (!contractExists) {
      const newContract = {
        id: `cnt-${Date.now()}`,
        contractId: contractId,
        name: req.title,
        contractType: req.requestType.includes('MOU') ? 'MOU' : req.requestType.includes('NDA') ? 'NDA' : 'Master Services Agreement',
        departmentId: req.departmentId,
        departmentName: req.departmentName,
        counterparty: req.signatures.client.counterpartyName || `${req.title} Counterparty`,
        companyEntity: req.signatures.company.companyName || 'Impacteers Club Private Limited',
        effectiveDate: effDate,
        expiryDate: expDate,
        renewalDate: null,
        contractValue: 0,
        currency: 'USD',
        status: 'ACTIVE',
        isArchived: false,
        linkedRequestId: req.id,
        executedDocumentId: docId,
        notes: `Executed via CLM Request ${req.requestId}. Archived automatically in Document Vault.`
      };
      db.data.contracts.unshift(newContract);
      db.syncToFirestore('contracts', newContract.id, newContract);
    }

    db.data.comments.push({
      id: `comm-${Date.now()}`,
      requestId: req.id,
      authorId: user.id || 'usr-system',
      authorName: user.name,
      authorRole: user.roleLabel || 'System Vault',
      text: `🏛️ CONTRACT EXECUTED & VAULTED (Stage 9 Complete):\nContract ID: ${contractId}\nInstrument: ${safeFileName}\nEffective Date: ${effDate} • Expiry: ${expDate}\nArchived permanently in Central Department Documents & Contracts Vault.`,
      isInternalLegalOnly: false,
      createdAt: new Date().toISOString()
    });

    db.saveToStorage();
    if (typeof req !== 'undefined') db.syncToFirestore('requests', req.id, req);

    notificationService.send({
      userId: req.requestorId,
      title: '🎉 Contract Executed & Vaulted',
      message: `Agreement ${req.requestId} (${contractId}) is fully executed and stored in ${req.departmentName} Vault.`,
      category: 'DOCUMENT',
      linkUrl: `#/contracts`
    });

    auditService.log({
      actorName: user.name,
      actorRole: user.roleLabel,
      action: 'COMPLETE_AND_VAULT_CONTRACT',
      target: `${req.requestId} -> ${contractId}`
    });

    dispatchEventSafe('request:updated', req);
    return req;
  }

  /**
   * Approve Document (Monisha - Legal Counsel)
   */
  approveDocument(requestId, { approvalNotes = '', finalDraftName = '' } = {}) {
    if (!authService.hasPermission(PERMISSIONS.APPROVE_DOCUMENTS) && !authService.isLegalManager()) {
      throw new Error('Unauthorized: Only Legal Managers can grant legal approval.');
    }
    const user = authService.getCurrentUser();
    const req = db.data.requests.find(r => r.id === requestId);
    if (!req) throw new Error('Request not found.');

    this._ensureRequestEnriched(req);

    // Unset latest on all
    req.documentVersions.forEach(v => { v.isLatest = false; });

    const latestDoc = req.documentVersions[req.documentVersions.length - 1];
    const approvedDoc = {
      id: `ver-${req.id}-approved-${Date.now()}`,
      version: 'Final Approved Draft',
      category: 'FINAL_APPROVED',
      categoryLabel: 'Final Approved Document',
      name: finalDraftName || (latestDoc ? latestDoc.name.replace(/(\.[^.]+)$/, '_Approved$1') : `${req.title.replace(/\s+/g, '_')}_Final_Approved.pdf`),
      size: latestDoc ? latestDoc.size : '2.2 MB',
      mimeType: 'application/pdf',
      dataUrl: null,
      uploadedBy: user.name,
      uploadedByRole: 'Legal Manager',
      uploadedAt: new Date().toISOString(),
      precedingVersion: latestDoc ? latestDoc.version : 'v1.0',
      status: 'Approved for Execution',
      notes: approvalNotes || 'All legal observations resolved. Approved for client execution and bilateral signing.',
      isLatest: true
    };

    req.documentVersions.push(approvedDoc);
    req.status = 'APPROVED';
    req.legalVerification = {
      verifiedBy: user.name,
      verifiedAt: new Date().toISOString(),
      notes: approvalNotes || 'Approved by Legal Counsel.',
      isApproved: true
    };
    req.updatedAt = new Date().toISOString();

    // Mark all clause observations as RESOLVED
    if (Array.isArray(req.clauseObservations)) {
      req.clauseObservations.forEach(obs => {
        obs.status = 'RESOLVED';
        if (!obs.resolutionNotes) {
          obs.resolutionNotes = {
            text: approvalNotes || 'Approved by Legal Counsel.',
            resolvedBy: user.name,
            resolvedAt: new Date().toISOString()
          };
        }
      });
    }

    db.data.comments.push({
      id: `comm-${Date.now()}`,
      requestId: req.id,
      authorId: user.id,
      authorName: user.name,
      authorRole: 'Legal Manager',
      text: `✅ LEGAL APPROVAL GRANTED\nApproved Draft: ${approvedDoc.name}\n${approvalNotes ? `Approval Notes: ${approvalNotes}\n` : ''}The agreement is cleared for client execution. Please download the approved draft, collect authorized signatures, and upload the final signed document.`,
      isInternalLegalOnly: false,
      createdAt: new Date().toISOString()
    });

    db.saveToStorage();
    if (typeof req !== 'undefined') db.syncToFirestore('requests', req.id, req);

    notificationService.send({
      userId: req.requestorId,
      title: '✅ Legal Approval Granted',
      message: `Monisha approved ${req.requestId} ("${req.title}"). You may now proceed with final signature execution.`,
      category: 'DOCUMENT',
      linkUrl: `#/requests/${req.id}`
    });

    auditService.log({
      actorName: user.name,
      actorRole: user.roleLabel,
      action: 'APPROVE_DOCUMENT',
      target: req.requestId
    });

    dispatchEventSafe('request:updated', req);
    return req;
  }

  /**
   * Upload Legal Draft (Monisha)
   */
  uploadLegalDraft(requestId, { name, size = '2.0 MB', remarkText = '', commentText = '', dataUrl = null, mimeType = null }) {
    return this.uploadReviewedDocument(requestId, { name, size, remarkText, commentText, dataUrl, mimeType });
  }

  /**
   * Upload reviewed document with optional legal remarks & comments (Monisha)
   */
  uploadReviewedDocument(requestId, { name, size = '2.0 MB', remarkText = '', commentText = '', dataUrl = null, mimeType = null }) {
    if (!authService.hasPermission(PERMISSIONS.EDIT_REQUESTS) && !authService.isLegalManager()) {
      throw new Error('Unauthorized: Only Legal Managers can upload reviewed documents.');
    }
    const req = db.data.requests.find(r => r.id === requestId);
    if (!req) throw new Error('Request not found.');

    this._ensureRequestEnriched(req);

    req.reviewedDocument = {
      name,
      size,
      dataUrl,
      mimeType: mimeType || 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      uploadedBy: 'Monisha',
      uploadedAt: new Date().toISOString()
    };

    // Calculate version number: e.g. v1.1, v1.2
    const draftCount = req.documentVersions.filter(v => v.category === 'LEGAL_DRAFT').length;
    const verNumber = `v1.${draftCount + 1}`;

    req.documentVersions.forEach(v => { v.isLatest = false; });
    req.documentVersions.push({
      id: `ver-${req.id}-${Date.now()}`,
      version: verNumber,
      category: 'LEGAL_DRAFT',
      categoryLabel: 'Legal Review Draft',
      name,
      size,
      mimeType: mimeType || 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      dataUrl: dataUrl || null,
      uploadedBy: 'Monisha',
      uploadedByRole: 'Legal Manager',
      uploadedAt: new Date().toISOString(),
      precedingVersion: req.documentVersions[req.documentVersions.length - 1]?.version || 'v1.0',
      status: 'Reviewed with Redlines',
      notes: remarkText || 'Legal review draft with redline modifications.',
      isLatest: true
    });

    if (remarkText && remarkText.trim()) {
      req.legalRemarks = req.legalRemarks || [];
      req.legalRemarks.push({
        id: `rem-${Date.now()}`,
        text: remarkText.trim(),
        createdAt: new Date().toISOString()
      });
    }

    req.status = 'CHANGES_REQUESTED';
    req.updatedAt = new Date().toISOString();

    const fullComment = commentText && commentText.trim()
      ? `Uploaded reviewed version: ${name}\n\nReview Notes: ${remarkText.trim() ? remarkText.trim() + '\n\n' : ''}${commentText.trim()}`
      : `Uploaded reviewed version: ${name}${remarkText.trim() ? `\n\nReview Remarks: ${remarkText.trim()}` : ''}`;

    db.data.comments.push({
      id: `comm-${Date.now()}`,
      requestId: req.id,
      authorId: 'usr-monisha',
      authorName: 'Monisha',
      authorRole: 'Legal Manager',
      text: fullComment,
      isInternalLegalOnly: false,
      createdAt: new Date().toISOString()
    });

    db.saveToStorage();
    if (typeof req !== 'undefined') db.syncToFirestore('requests', req.id, req);

    notificationService.send({
      userId: req.requestorId,
      title: '📝 Legal Review Draft Uploaded',
      message: `Monisha uploaded reviewed draft (${name}) for ${req.requestId}. Please review clause redlines.`,
      category: 'DOCUMENT',
      linkUrl: `#/requests/${req.id}`
    });

    auditService.log({
      actorName: 'Monisha',
      actorRole: 'Legal Manager',
      action: 'UPLOAD_REVIEWED_DOCUMENT',
      target: req.requestId
    });

    dispatchEventSafe('request:updated', req);
    return req;
  }

  /**
   * Submit Legal Work to Business (Monisha)
   */
  submitToBusiness(requestId) {
    if (!authService.hasPermission(PERMISSIONS.EDIT_REQUESTS) && !authService.isLegalManager()) {
      throw new Error('Unauthorized: Only Legal Managers can submit review.');
    }
    const req = db.data.requests.find(r => r.id === requestId);
    if (!req) throw new Error('Request not found.');

    req.status = 'BUSINESS_ACTION_REQUIRED';
    req.updatedAt = new Date().toISOString();

    db.data.comments.push({
      id: `comm-${Date.now()}`,
      requestId: req.id,
      authorId: 'usr-monisha',
      authorName: 'Monisha',
      authorRole: 'Legal Manager',
      text: 'Legal review completed and submitted to business stakeholder for client execution and signing.',
      isInternalLegalOnly: false,
      createdAt: new Date().toISOString()
    });

    db.saveToStorage();
    if (typeof req !== 'undefined') db.syncToFirestore('requests', req.id, req);

    notificationService.send({
      userId: req.requestorId,
      title: 'Legal Review Completed',
      message: `Monisha completed legal review for ${req.requestId}. Please download the reviewed draft and proceed with client signing.`,
      category: 'DOCUMENT',
      linkUrl: `#/requests/${req.id}`
    });

    dispatchEventSafe('request:updated', req);
    return req;
  }

  /**
   * Upload Final Signed Document (Business or Legal) -> Automatically Completes Request and Publishes to Department Documents
   */
  uploadFinalSignedDocument(requestId, { name, size = '3.0 MB', commentText = '', dataUrl = null, mimeType = null }) {
    return this.completeAndVaultAgreement(requestId, {
      fileName: name,
      fileSize: size,
      executionNotes: commentText,
      dataUrl
    });
  }

  /**
   * Mark Request Completed (Monisha) -> Automatically publishes final document into department repository!
   */
  markCompleted(requestId) {
    if (!authService.hasPermission(PERMISSIONS.EDIT_REQUESTS) && !authService.isLegalManager()) {
      throw new Error('Unauthorized: Only Legal Managers can mark requests completed.');
    }
    const req = db.data.requests.find(r => r.id === requestId);
    if (!req) throw new Error('Request not found.');

    return this.completeAndVaultAgreement(requestId, {
      fileName: req.finalDocument ? req.finalDocument.name : `${req.title}_Final_Executed.pdf`,
      fileSize: req.finalDocument ? req.finalDocument.size : '2.5 MB',
      executionNotes: 'Request marked as completed by Legal Counsel.'
    });
  }

  /**
   * Add comment to request
   */
  addComment(requestId, text, isInternalLegalOnly = false) {
    const user = authService.getCurrentUser();
    if (!user) throw new Error('Not logged in.');
    if (!text || !text.trim()) throw new Error('Comment cannot be empty.');

    const req = db.data.requests.find(r => r.id === requestId);
    if (!req) throw new Error('Request not found.');

    if (!authService.canAccessRequest(req)) {
      throw new Error(`Access Denied: You cannot comment on request ${req.requestId}.`);
    }

    const comment = {
      id: `comm-${Date.now()}`,
      requestId: req.id,
      authorId: user.id,
      authorName: user.name,
      authorRole: user.tagline || user.roleLabel,
      text: text.trim(),
      isInternalLegalOnly: isInternalLegalOnly && authService.isLegalManager(),
      createdAt: new Date().toISOString()
    };

    db.data.comments.push(comment);
    req.updatedAt = new Date().toISOString();
    db.saveToStorage();
    if (typeof req !== 'undefined') db.syncToFirestore('requests', req.id, req);

    if (!comment.isInternalLegalOnly) {
      if (authService.isLegalManager()) {
        notificationService.send({
          userId: req.requestorId,
          title: 'Legal Comment',
          message: `Monisha commented on ${req.requestId}.`,
          linkUrl: `#/requests/${req.id}`
        });
      } else {
        notificationService.send({
          userId: 'usr-monisha',
          title: 'New Comment',
          message: `${user.name} commented on ${req.requestId}.`,
          linkUrl: `#/requests/${req.id}`
        });
      }
    }

    dispatchEventSafe('request:updated', req);
    return comment;
  }
}

export const requestService = new RequestService();
