import { REQUEST_STATUSES } from '../constants.js';

const LIMIT = 8;
const DAY = 86_400_000;
const TERMINAL = new Set(['COMPLETED', 'REJECTED']);
const dateFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit'
});

export function businessDate(now = new Date()) {
  const parts = Object.fromEntries(dateFormat.formatToParts(now).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function addCalendarDays(date, days) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const timestamp = Date.parse(`${date}T00:00:00Z`);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === date
    ? new Date(timestamp + days * DAY).toISOString().slice(0, 10)
    : null;
}

export function assistantIntent(question) {
  const text = question.toLowerCase();
  if (/\b(draft|compose|write|prepare)\b/.test(text) && /\b(request|email|note|reminder|message|letter|reply)\b/.test(text)) {
    return { kind: 'draft', requestDraft: /\b(?:request|intake)\b/.test(text) && !/\b(email|reply|reminder|letter)\b/.test(text) };
  }
  const detail = text.match(/\b(?:leg-\d{4}-\d+|req-[\w-]+)\b/i)?.[0];
  if (detail) return { kind: 'requests', detail };
  if (/\b(contracts?|agreements?|renewals?)\b/.test(text) &&
      /\b(expir\w*|renew\w*|notice deadlines?)\b/.test(text)) {
    const event = /\bnotice deadlines?\b/.test(text) ? 'notice' :
      /\bexpir\w*\b/.test(text) ? 'expiry' : 'renewal';
    return { kind: 'contracts', event, days: daysIn(text) ?? 60 };
  }
  const review = text.match(/\b(?:my|our)\s+(.+?)\s+(?:review|request|ticket)\b/);
  if (review && /\b(status|holding|update|progress|where|how|when)\b/.test(text)) {
    return { kind: 'requests', mine: /\bmy\b/.test(text), query: review[1] };
  }
  if (/\b(?:requests?|tickets?)\b/.test(text) && /\b(status|due|overdue|pending|open|my|all|assigned|show|list|next)\b/.test(text)) {
    return {
      kind: 'requests', mine: /\bmy\b/.test(text), overdue: /\boverdue\b/.test(text),
      open: /\b(open|due|overdue)\b/.test(text), pending: /\bpending\b/.test(text),
      days: /\bdue\b/.test(text) ? daysIn(text) : undefined,
      query: text.match(/\b(?:for|about|involving)\s+(.+?)[?.!]*$/)?.[1]
    };
  }
  if (/^(?:find|search(?: for)?|locate|show me|where (?:is|are))\s+/i.test(text)) {
    return {
      kind: 'documents',
      approved: /\b(approved|executed|signed)\b/.test(text),
      latest: /\b(latest|newest|most recent)\b/.test(text),
      template: /\btemplates?\b/.test(text),
      query: text.replace(/^(?:find|search(?: for)?|locate|show me|where (?:is|are))\s+/i, '')
        .replace(/\b(the|a|an|latest|newest|most recent|approved|executed|signed|please)\b/g, '')
        .replace(/[?.!]+$/, '').trim()
    };
  }
  return null;
}

export function daysIn(text) {
  const value = text.match(/\b(\d{1,6})\s*(?:day|week|month)s?\b/i);
  if (!value) {
    if (/\b(today|this day)\b/i.test(text)) return 0;
    if (/\btomorrow\b/i.test(text)) return 1;
    if (/\bnext week\b/i.test(text)) return 7;
    if (/\bnext month\b/i.test(text)) return 30;
    return undefined;
  }
  const multiplier = /week/i.test(value[0]) ? 7 : /month/i.test(value[0]) ? 30 : 1;
  return Math.min(Number(value[1]) * multiplier, 366);
}

function wordsMatch(values, query = '', ignore = []) {
  const input = values.filter(Boolean).join(' ').toLowerCase();
  return (query.toLowerCase().match(/[a-z0-9]+/g) || []).every(word =>
    ignore.includes(word) || input.includes(word) || (word.endsWith('s') && input.includes(word.slice(0, -1)))
  );
}

function results(records, description, present, limit = LIMIT) {
  return {
    text: records.length
      ? `Found ${records.length} ${description}.${records.length > limit && limit > 1 ? ` Showing the first ${limit}.` : ''}`
      : `No ${description} found in records you can access.`,
    records: records.slice(0, limit).map(present)
  };
}

const nextSteps = {
  PENDING_ACCEPTANCE: 'Awaiting Legal acceptance.',
  ACCEPTED: 'Legal can begin review.',
  UNDER_LEGAL_REVIEW: 'Awaiting Legal review.',
  RESCHEDULED: 'Check the proposed date on the request.',
  BUSINESS_ACTION_REQUIRED: 'Business team needs to review or arrange signing.',
  FINAL_DOCUMENT_REQUIRED: 'Upload the signed final copy.',
  COMPLETED: 'The request is closed.',
  REJECTED: 'Open the request for the decision.'
};

export function requestResults(records, intent, today) {
  const visible = records.filter(record => {
    const deadline = addCalendarDays(record.currentDueDate || record.requiredByDate, 0);
    if (intent.open && TERMINAL.has(record.status)) return false;
    if (intent.pending && record.status !== 'PENDING_ACCEPTANCE') return false;
    if (intent.overdue && (!deadline || deadline >= today)) return false;
    if (intent.days !== undefined && (!deadline || deadline < today || deadline > addCalendarDays(today, intent.days))) return false;
    return wordsMatch([record.title, record.requestType, record.requestId, record.departmentName], intent.query);
  });
  return results(visible, 'matching legal requests', record => ({
    label: `${record.requestId} · ${record.title}`,
    href: `#/requests/${encodeURIComponent(record.id)}`,
    detail: [
      REQUEST_STATUSES[record.status]?.label || record.status,
      `Assigned to ${record.assignedLegalName || 'unassigned'}`,
      `Due ${record.currentDueDate || record.requiredByDate || 'date unavailable'}`,
      nextSteps[record.status]
    ].filter(Boolean).join(' · ')
  }));
}

export function contractResults(records, intent, today) {
  const end = addCalendarDays(today, intent.days);
  const event = intent.event || 'expiry';
  const times = {
    expiry: 'contracts expiring',
    renewal: 'contracts with recorded renewals',
    notice: 'contracts with estimated notice deadlines'
  };
  const visible = records.map(record => {
    const notice = Number(record.noticePeriodDays);
    const deadline = Number.isInteger(notice) && notice > 0 && notice <= 3660 ? addCalendarDays(record.expiryDate, -notice) : null;
    const date = addCalendarDays(({ expiry: record.expiryDate, renewal: record.renewalDate, notice: deadline })[event], 0);
    return { record, notice, deadline, date };
  }).filter(({ record, date }) => {
    return !['TERMINATED', 'RENEWED'].includes(record.status) && date && date >= today && date <= end;
  }).sort((a, b) => a.date.localeCompare(b.date));
  return results(visible, `${times[event]} in the next ${intent.days} days (${today} to ${end})`, ({ record, notice, deadline }) => ({
    label: `${record.contractId || 'Contract'} · ${record.name}`,
    href: `#/assistant/contract/${encodeURIComponent(record.id)}`,
    detail: [record.counterparty, record.expiryDate && `Expires ${record.expiryDate}`,
      record.renewalDate && `Recorded renewal date ${record.renewalDate}`,
      deadline && `Estimated notice deadline ${deadline} (${notice} days before expiry)`,
      typeof record.autoRenewal === 'boolean' && (record.autoRenewal ? 'Automatic renewal recorded' : 'Manual renewal recorded')
    ].filter(Boolean).join(' · ')
  }));
}

export function documentResults(records, intent) {
  const visible = records.filter(record => {
    const status = (record.status || '').toLowerCase();
    if (intent.approved && !/^(executed|approved|active|signed)$/.test(status) && !record.isExecuted) return false;
    if (intent.template && !wordsMatch([record.title, record.fileName, record.category, record.documentType], 'template')) return false;
    const names = [record.title, record.fileName, record.category, record.documentType, record.counterparty, record.departmentName];
    if (names.some(value => /non[\s-]?disclosure/i.test(value || ''))) names.push('NDA');
    return wordsMatch(names, intent.query, ['file', 'files', 'document', 'documents', 'template', 'templates']);
  });
  const result = results(visible, 'matching vault documents', record => ({
    label: record.title,
    href: `#/assistant/vault/${encodeURIComponent(record.id)}`,
    detail: [record.departmentName, record.status, record.currentVersion && `Version ${record.currentVersion}`].filter(Boolean).join(' · ')
  }), intent.latest ? 1 : LIMIT);
  if (intent.latest && visible.length) result.text = 'Most recently updated matching document.';
  return result;
}
