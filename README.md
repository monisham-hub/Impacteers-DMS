# Impacteers DMS — Enterprise In-House Legal & Document Management System

> **A modern, secure, enterprise-grade In-House Legal Operations, Contract Lifecycle Management (CLM), Document Vault & AI Intelligence System for Impacteers.**

---

## 🌟 Executive Overview

**Impacteers DMS** (Document Management System) is built for modern corporate legal teams and cross-functional business departments to streamline the complete legal and document lifecycle:
1. **Legal Requests & Ticket Management**: Triage, assignment, acceptance, rejection, and timeline rescheduling with SLA tracking.
2. **Dedicated Clause Legal Remarks**: Granular clause-level review (`Clause 4 - Payment terms`, `Clause 7 - Liability cap`) with threaded business responses and resolution workflows (`Open`, `In Progress`, `Resolved`).
3. **Version-Controlled Document Review**: Immutable multi-version history (`v1 Original Draft`, `v2 Legal Redlines`, `vFinal Executed Agreement`).
4. **Centralized Legal Repository & Vault**: Global legal archive for counsel and strictly isolated department repositories for 11 business units.
5. **Contract Lifecycle Management (CLM)**: Active contract tracking, automatic expiry alerts (90d, 60d, 30d, 15d, 7d), notice period management, and execution workflow.
6. **Legal Assistant**: DMS record lookups, selected-file Q&A, version comparison, and drafts for review.
7. **Immutable Security Audit Trail**: Tamper-evident logging of all events with actor, diffs, timestamps, and IP/session metadata.

---

## 👥 Role-Based Access Control (RBAC) Matrix

| Feature / Resource | Legal Manager (Monisha) | Chairman | Business Head (e.g. Staffing) | Business User (e.g. HR / IT) |
| :--- | :---: | :---: | :---: | :---: |
| **All Company Departments** | ✅ Full Access | ✅ Executive Overview | ❌ Own Dept Only | ❌ Own Dept Only |
| **Accept / Reject / Reschedule Requests** | ✅ Yes | 👁️ View Only | ❌ No | ❌ No |
| **Add Clause Legal Remarks** | ✅ Yes | 👁️ View Only | 💬 Reply Only | 💬 Reply Only |
| **Internal Legal Notes** | 👁️ Visible | 👁️ Visible | 🚫 Hidden | 🚫 Hidden |
| **Legal Privileged Documents** | ✅ Full Access | ✅ Full Access | 🚫 Restricted | 🚫 Restricted |
| **CLM Contract Execution** | ✅ Yes | 👁️ Executive View | 👁️ Dept Contracts | 👁️ Authorized |
| **Audit Logs Inspection** | ✅ Full Access | ✅ Full Access | ❌ No | ❌ No |
| **Legal Assistant Scope** | Accessible DMS records | Accessible DMS records | Accessible department records | Accessible department records |

---

## 🏗️ Technical Architecture & Directory Layout

```
legal-management-system/
├── index.html                           # Modern HTML5 application entry point
├── server.ps1                           # Windows launcher for the Node DMS server
├── README.md                            # Comprehensive project documentation
├── .gitignore                           # Standard git exclusion rules
├── supabase/
│   ├── migrations/
│   │   └── 20260827_initial_schema.sql  # Complete PostgreSQL DDL with RLS policies, tables & indexes
│   └── seed/
│       └── seed_data.sql                # Production-grade seed data across all 11 departments
├── src/
│   ├── css/
│   │   └── app.css                      # Custom enterprise design system tokens & responsive styles
│   └── js/
│       ├── constants.js                 # Request types, priorities, roles, departments
│       ├── db.js                        # Relational database engine, schema migration & storage persistence
│       ├── bundle.js                    # Standalone zero-dependency distribution bundle
│       ├── app.js                       # Client router & application coordinator
│       ├── services/
│       │   ├── authService.js           # RBAC permission evaluator & persona switcher
│       │   ├── requestService.js        # Request state machine & rescheduling engine
│       │   ├── documentService.js       # Repository vault & immutable version control
│       │   ├── contractService.js       # CLM lifecycle & automated expiry alerts
│       │   ├── remarkService.js         # Dedicated clause legal remarks & thread replies
│       │   ├── commentService.js        # Comments & Internal Legal Notes filtering
│       │   ├── reportService.js         # Analytics, turnaround metrics & CSV exporter
│       │   ├── legalAssistantService.js # AI Legal Intelligence & RAG Grounding engine
│       │   ├── auditService.js          # Cryptographic immutable audit logging
│       │   └── notificationService.js   # Notification center & alerts
│       ├── components/
│       │   ├── Sidebar.js               # Collapsible enterprise navigation
│       │   ├── Topbar.js                # Top navigation with live persona switcher & global search
│       │   ├── Modal.js                 # Reusable modal controller
│       │   ├── Toast.js                 # Animated toast notifications
│       │   ├── GlobalSearchModal.js     # Ctrl+K global instant search
│       │   ├── FloatingLegalAssistant.js# Floating AI assistant widget
│       │   └── RequestModals.js         # Create, Accept, Reject, Reschedule & Execute dialogs
│       └── pages/
│           ├── DashboardPage.js         # Role-aware dashboard & request pipeline
│           ├── LegalRequestsPage.js     # Request queue & triage
│           ├── RequestDetailPage.js     # Detailed ticket view with remarks & versions
│           ├── DocumentsPage.js         # Document Vault & Department Repositories
│           ├── ContractsPage.js         # Contract Lifecycle Management (CLM)
│           ├── DepartmentsPage.js       # 11-Department Isolation Hub
│           ├── CalendarPage.js          # Deadlines, expiries & SLA calendar
│           ├── ReportsPage.js           # Analytics & turnaround time reports
│           ├── LegalAssistantPage.js    # Full-page AI Assistant interface
│           ├── NotificationsPage.js     # Notifications inbox
│           ├── AuditLogsPage.js         # Immutable security audit trail
│           └── AdminSettingsPage.js     # User, role, SLA & AI engine configuration
```

---

## 🚀 Quick Start & Local Execution

Run with Node.js 22 or newer.

```bash
npm run dev
```

Open `http://localhost:8080/#/assistant` and sign in. The same assistant is available from the sidebar and the floating chat.

### Legal Assistant setup

- **Record lookups** use the DMS request, contract, and vault lists. Try “Show my overdue requests,” “Which contracts expire in the next 60 days?” or “Find the latest approved NDA.”
- **AI review, comparison, and drafting** use `/api/assistant`. Set `GEMINI_API_KEY` and `FIREBASE_WEB_API_KEY` in a local `.env` file or in the Netlify Functions environment. The Firebase key is the public web API key for the same project as the app. `FIREBASE_PROJECT_ID` defaults to `impacteers-dms`, and `GEMINI_MODEL` defaults to `gemini-3.8-flash`. Rotate any Gemini key previously published in `env-config.json`.
- **Firebase access** uses administrator-assigned [custom claims](https://firebase.google.com/docs/auth/admin/custom-claims). Set `dmsChat: true` for approved AI users. For stored-file access, set `dmsDepartment` to the account's DMS department ID and use `dmsRole` for trusted Legal or Chairman roles. Preserve other custom claims when assigning these. Users should sign out and back in after changes.
- **Stored documents** require the rules in [firebase/assistant-storage.rules](firebase/assistant-storage.rules) to be merged into the bucket rules before rollout. Preserve rules for other paths and ensure no broader rule grants access to `dms-files/`. Enable the cross-service Firestore check when Firebase prompts for it, and configure [Storage CORS](https://firebase.google.com/docs/storage/web/download-files#cors_configuration) for your app origins. Verify the Firestore rules for request and vault records before rollout, including access from a different department.
- **File formats** for Gemini review are PDF, DOCX, and UTF-8 TXT, up to 2 MB per file. Pick one file to ask questions, or two to compare versions. If an older document record has no stored file, attach an original copy in chat. Selected file contents go to Gemini when sent for review. Use a provider project approved for your internal legal documents.
- **Drafts** can be copied or opened in the existing legal request form. Filling the form from chat is a preview. Submission still uses the form's normal controls.

The Netlify build publishes `dist/` and deploys the assistant function from `netlify/functions/`. The local Node server serves the same assistant endpoint.

---

## 🎭 Active Personas for Demo Testing

Switch personas dynamically using the top-bar **🎭 Persona Selector**:
- **Monisha** (`Legal Manager`) — Full global control over requests, contracts, legal remarks, vault documents, and audit logs.
- **Edwin** (`HR Team`) — Submits HR vendor and employment agreements.
- **Musthafa** (`IT Team`) — Manages cloud infrastructure agreements (AWS MSA).
- **Bala** (`Staffing Lead`) — Manages staffing framework contracts.
- **Prem** (`Finance`) — Handles payment processing and gateway agreements.
- **Vinoth** (`Engineering`) — Manages vendor NDAs and open-source compliance.

---

## 📄 License & Ownership
Copyright © 2026 Impacteers. All rights reserved.
