import { auth } from '../firebaseConfig.js';
import { authService } from './authService.js';
import { documentService } from './documentService.js';
import { contractService } from './contractService.js';
import { requestService } from './requestService.js';
import { getDmsFile, REVIEW_LIMIT } from './dmsFileService.js';
import { assistantIntent, businessDate, contractResults, daysIn, documentResults, requestResults } from './assistantLookups.js';

const mimeTypes = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  txt: 'text/plain'
};
const versionFields = [
  ['attachedDocument', 'Original'],
  ['reviewedDocument', 'Legal-reviewed'],
  ['finalDocument', 'Final signed']
];

export const assistantPrompts = [
  ['Open requests', 'Show my open requests'],
  ['Contract expiries', 'Which contracts expire in the next 60 days?'],
  ['Find a template', 'Find the latest approved NDA template'],
  ['Draft a reminder', 'Draft a contract renewal reminder email']
];

function requestFileOptions(request) {
  return versionFields.filter(([field]) => request[field]).map(([field, version]) => ({
    value: `request:${request.id}:${field}`,
    label: `${request.requestId} · ${version} · ${request[field].name || 'attachment'}`
  }));
}

function requestById(id) {
  try {
    return requestService.getRequestById(id);
  } catch {
    return null;
  }
}

function vaultById(id) {
  try {
    return documentService.getDocumentById(id);
  } catch {
    return null;
  }
}

async function formatFile(file, blob) {
  const name = file.name || file.fileName || 'Document';
  const mimeType = mimeTypes[name.split('.').at(-1).toLowerCase()] ||
    (Object.values(mimeTypes).includes(blob.type) && blob.type);
  if (!mimeType) throw new Error('Choose a PDF, DOCX or TXT file for review.');
  if (blob.size > REVIEW_LIMIT) throw new Error('Each file must be 2 MB or smaller.');
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return { name, data: btoa(binary), mimeType, blob: blob.slice(0, blob.size, mimeType) };
}

class LegalAssistantService {
  model = 'Gemini (server configured)';

  getFileOptions(requestId) {
    const current = requestId ? requestById(requestId) : null;
    return [
      ...(current ? requestFileOptions(current) : []),
      ...documentService.getDocuments().map(doc => ({ value: `vault:${doc.id}`, label: doc.title })),
      ...requestService.getRequests()
        .filter(req => req.id !== current?.id && authService.canAccessRequest(req))
        .flatMap(requestFileOptions)
    ];
  }

  getContract(contractId) {
    return contractService.getContracts().find(contract => contract.id === contractId);
  }

  async openSource(selection, limit) {
    const [kind, id, field] = selection.split(':');
    let file;
    if (kind === 'request' && versionFields.some(([key]) => key === field)) {
      file = requestById(id)?.[field];
    } else if (kind === 'vault') {
      const doc = vaultById(id);
      if (doc?.storagePath || doc?.dataUrl) {
        file = { ...doc, name: doc.fileName || doc.title };
      } else if (doc?.linkedRequestId) {
        const final = requestById(doc.linkedRequestId)?.finalDocument;
        if (final && final.name === doc.fileName) file = final;
      }
    }
    if (!file) throw new Error('This record has no readable file. Attach a copy to continue.');
    return { file, blob: await getDmsFile(file, limit) };
  }

  async askQuestion({ question, mode, selections, uploads, session }) {
    if (!question.trim()) throw new Error('Enter a question.');
    if (!authService.isLoggedIn()) throw new Error('Sign in to use the assistant.');

    if (mode === 'lookup' || mode === 'draft') {
      let intent = mode === 'draft' ? {
        kind: 'draft',
        requestDraft: /\b(?:request|intake)\b/i.test(question) && !/\b(?:email|reply|reminder|letter)\b/i.test(question)
      } : assistantIntent(question);
      if (mode === 'lookup' && session.lastLookup?.kind === 'contracts' && /^\s*(?:and |what about |how about |which of)/i.test(question)) {
        const days = daysIn(question);
        if (/auto.?renew/i.test(question)) {
          intent = { ...session.lastLookup, ...(days !== undefined && { days }), autoRenewal: true };
        } else if (days !== undefined) {
          intent = { ...session.lastLookup, days };
        }
      }
      if (!intent) {
        return { text: 'Try “Show my open requests”, “Which contracts expire in the next 60 days?” or “Find the latest approved NDA”. For a clause question, choose Review a file.' };
      }
      if (intent.kind === 'draft') {
        const history = mode === 'lookup' && session.aiContext !== 'draft' ? [] : session.history;
        if (history !== session.history) session.history = [];
        return {
          ...await this.generate({ question, mode: 'draft', history }),
          aiContext: mode === 'lookup' ? 'draft' : session.aiContext,
          requestDraft: intent.requestDraft || (history.length > 0 && session.requestDraft)
        };
      }
      if (intent.kind === 'requests') {
        const detail = intent.detail ? requestById(intent.detail) || requestService.getRequests().find(
          record => record.requestId?.toLowerCase() === intent.detail && authService.canAccessRequest(record)
        ) : null;
        const records = intent.detail ? (detail ? [detail] : []) :
          requestService.getRequests({ myRequestsOnly: intent.mine }).filter(record => authService.canAccessRequest(record));
        return { ...requestResults(records, intent, businessDate()), lookup: intent };
      }
      if (intent.kind === 'contracts') {
        const records = contractService.getContracts();
        if (intent.autoRenewal && !records.some(record => typeof record.autoRenewal === 'boolean')) {
          return { text: 'The contract register does not record whether these agreements renew automatically. Review the renewal clause in the signed agreement.', lookup: intent };
        }
        return { ...contractResults(records.filter(record => !intent.autoRenewal || record.autoRenewal === true), intent, businessDate()), lookup: intent };
      }
      return { ...documentResults(documentService.getDocuments(), intent), lookup: intent };
    }

    const count = mode === 'compare' ? 2 : 1;
    const inputs = Array.from({ length: count }, (_, i) => uploads[i] || selections[i]);
    if (inputs.some(input => !input)) throw new Error(count === 2 ? 'Choose two different files to compare.' : 'Choose a stored document or attach a copy to review.');
    if (count === 2 && inputs[0] === inputs[1]) throw new Error('Choose two different files to compare.');
    const files = await Promise.all(inputs.map(async input => {
      if (typeof input !== 'string') return formatFile(input, input);
      const { file, blob } = await this.openSource(input, REVIEW_LIMIT);
      return formatFile(file, blob);
    }));
    if (count === 2 && files[0].data === files[1].data) {
      throw new Error('The two selected files contain the same bytes. Choose a different version to compare.');
    }
    return {
      ...await this.generate({ question, mode, history: session.history, files }),
      sources: files.map(({ name, blob, mimeType }) => ({ name, blob, mimeType }))
    };
  }

  async generate({ question, mode, history, files = [] }) {
    if (!auth.currentUser) throw new Error('Sign in again to use AI review and drafting.');
    const token = await auth.currentUser.getIdToken();
    const response = await fetch('/api/assistant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        question, mode, history: history.slice(-8), files: files.map(({ mimeType, data }) => ({ mimeType, data }))
      })
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result) throw new Error(result?.error || 'The assistant server is unavailable.');
    return result;
  }
}

export const legalAssistantService = new LegalAssistantService();
