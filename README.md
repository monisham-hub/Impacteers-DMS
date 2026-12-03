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

## Run the DMS with PostgreSQL

Use Node.js 22 or newer on a machine that can reach the private PostgreSQL server. Connect to the company network or VPN if needed.

Set the following in the local server `.env` file.

- `DATABASE_URL` is the PostgreSQL connection string.
- `DMS_ADMIN_EMAIL` is the first Legal Manager's exact sign-in email.
- `DMS_ADMIN_PASSWORD` is the initial DMS password, between 12 and 256 characters. It is used by `db:init` and can be removed from `.env` after initialization.
- `GEMINI_API_KEY` enables AI review, comparison, and drafting. `GEMINI_MODEL` is optional and defaults to `gemini-3.5-flash-lite`. A configured model that times out or returns a temporary service error falls back to Flash-Lite.

```bash
npm ci
npm run db:init
npm run dev
```

Run `db:init` once for a fresh database. It creates the `impacteers_app` schema and the first Legal Manager account. Rerunning preserves the existing password. The older `public` tables stay intact. Existing Firebase accounts, documents, and records require a separate import when needed.

Open `http://localhost:8080/` and sign in with the PostgreSQL DMS account. Other users can request access on the sign-in page and must be approved by Legal before signing in. The server enforces department access and stores uploaded file bytes in PostgreSQL.

### Test the Legal Assistant

1. Upload a PDF, DOCX, or TXT file in **Documents Vault**.
2. Open **Legal Assistant → Review a file → Choose a DMS file** and select the saved document.
3. Ask a question whose answer you can verify in the file. Review and comparison allow up to 2 MB per source. Record lookups work independently of Gemini.

The Node server serves both the web app and its API. In production, place it on a network that can reach PostgreSQL and use HTTPS. For HTTPS terminated by a reverse proxy, preserve the original Host header and set `DMS_HTTPS=true` on the Node server.

---

## 📄 License & Ownership
Copyright © 2026 Impacteers. All rights reserved.
