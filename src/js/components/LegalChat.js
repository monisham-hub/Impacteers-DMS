import { authService } from '../services/authService.js';
import { assistantPrompts, legalAssistantService } from '../services/legalAssistantService.js';

let owner = null;
let state = freshState();
let views = [];

function freshState() {
  return {
    messages: [], history: [], lastLookup: null, aiContext: '', pending: false, form: null, draft: null
  };
}

function releaseMessages() {
  for (const message of state.messages) {
    for (const source of message.sources || []) {
      if (source.url) URL.revokeObjectURL(source.url);
    }
  }
}

export function resetLegalChat() {
  releaseMessages();
  state = freshState();
  views = [];
  owner = null;
}

export function getRequestDraft() {
  return owner === authService.getCurrentUser()?.id ? state.draft : null;
}

export function clearRequestDraft() {
  state.draft = null;
}

export function legalChatMarkup() {
  return `
    <div class="legal-chat" data-legal-chat>
      <div class="legal-chat-toolbar">
        <label>Task
          <select class="form-select" data-chat-mode>
            <option value="lookup">Look up DMS records</option>
            <option value="review">Review a file</option>
            <option value="compare">Compare two files</option>
            <option value="draft">Draft a message or request</option>
          </select>
        </label>
        <button class="btn btn-secondary btn-sm" type="button" data-chat-clear>Clear chat</button>
      </div>
      <div class="legal-chat-files" data-chat-files hidden>
        <div class="legal-chat-file" data-chat-source>
          <label><span data-chat-file-label>Source file</span><select class="form-select" data-chat-selection></select></label>
          <label>Or attach a copy<input type="file" class="form-input" accept=".pdf,.docx,.txt" data-chat-upload /></label>
        </div>
        <div class="legal-chat-file" data-chat-source hidden>
          <label>Revised file<select class="form-select" data-chat-selection></select></label>
          <label>Or attach a copy<input type="file" class="form-input" accept=".pdf,.docx,.txt" data-chat-upload /></label>
        </div>
        <small>PDF, DOCX or TXT up to 2 MB each. Selected file contents are sent to Gemini when you send the question.</small>
      </div>
      <div class="legal-chat-messages" role="log" aria-label="Chat messages" aria-live="polite" data-chat-messages></div>
      <div class="legal-chat-prompts" data-chat-prompts>
        ${assistantPrompts.map(([label, prompt]) => `<button class="btn btn-secondary btn-sm" type="button" data-chat-prompt="${prompt}">${label}</button>`).join('')}
      </div>
      <form class="legal-chat-form" data-chat-form>
        <input class="form-input" type="text" name="question" placeholder="Ask about your DMS records" aria-label="Assistant message" maxlength="4000" autocomplete="off" required />
        <button class="btn btn-primary" type="submit">Send</button>
      </form>
    </div>
  `;
}

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function sourceLink(source, citation) {
  if (!source.url) source.url = URL.createObjectURL(source.blob);
  const label = [source.name, citation.page && `page ${citation.page}`, citation.section].filter(Boolean).join(' · ');
  const link = element('a', label);
  link.href = citation.page ? `${source.url}#page=${citation.page}` : source.url;
  if (source.mimeType === 'application/pdf') {
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  } else {
    link.download = source.name;
  }
  return link;
}

function renderMessage(message) {
  const bubble = element('article', '', `legal-chat-message legal-chat-${message.role}`);
  const hasSources = Boolean(message.sources?.length);
  const label = { user: 'You', error: 'Couldn’t complete the task', assistant: 'DMS Assistant' }[message.role];
  if (!hasSources) bubble.append(element('strong', label));
  bubble.append(element('div', message.text, 'legal-chat-text'));
  if (message.records?.length) {
    const list = element('ul', '', 'legal-chat-results');
    for (const record of message.records) {
      const item = element('li');
      const link = element('a', record.label);
      link.href = record.href;
      item.append(link, element('div', record.detail));
      list.append(item);
    }
    bubble.append(list);
  }
  let sourceDetails;
  if (hasSources) {
    sourceDetails = element('details', '', 'legal-chat-sources');
    sourceDetails.append(element('summary', message.citations?.length ? 'Sources' : 'Files reviewed'));
    const list = element('ul', '', 'legal-chat-results');
    const citations = message.citations?.length ? message.citations : message.sources.map((_, i) => ({ source: i + 1 }));
    if (!message.citations?.length) sourceDetails.append(element('small', 'No supporting excerpt was returned. Check the source before relying on this answer.'));
    for (const citation of citations) {
      const item = element('li');
      item.append(sourceLink(message.sources[citation.source - 1], citation));
      if (citation.quote) item.append(element('blockquote', citation.quote));
      list.append(item);
    }
    sourceDetails.append(list);
    bubble.append(sourceDetails);
  }
  if (message.model) {
    const copy = element('button', 'Copy response', 'btn btn-secondary btn-sm');
    copy.type = 'button';
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(message.text);
        copy.textContent = 'Copied';
      } catch {
        copy.textContent = 'Select the response to copy it';
      }
    });
    if (sourceDetails) sourceDetails.append(copy);
    else bubble.append(copy);
  }
  if (message.requestDraft && authService.canMutate()) {
    const link = element('a', 'Review in request form', 'btn btn-secondary btn-sm');
    link.href = '#/create-request?draft=assistant';
    link.addEventListener('click', () => { state.draft = message.text; });
    bubble.append(link);
  }
  return bubble;
}

function updateViews() {
  for (const { root, log, input, mode } of views) {
    if (!root.isConnected) continue;
    const messages = state.messages.map(renderMessage);
    if (!messages.length) messages.push(element('p', 'Ask about your requests, contract expiries or documents. Choose a file task to review actual clauses.', 'legal-chat-intro'));
    if (state.pending) messages.push(element('p', 'Working on your request…', 'legal-chat-intro'));
    log.replaceChildren(...messages);
    log.scrollTop = log.scrollHeight;
    root.querySelector('[type="submit"]').disabled = state.pending;
    input.disabled = state.pending;
    mode.disabled = state.pending;
    root.querySelectorAll('[data-chat-prompt], [data-chat-selection], [data-chat-upload]').forEach(control => {
      control.disabled = state.pending;
    });
  }
}

export function mountLegalChats({ requestId, vaultId } = {}) {
  const activeOwner = authService.getCurrentUser()?.id;
  if (owner !== activeOwner) resetLegalChat();
  owner = activeOwner;
  views = [];
  const options = legalAssistantService.getFileOptions(requestId);
  const roots = [...document.querySelectorAll('[data-legal-chat]')];
  if (!roots.length) return;
  const scope = vaultId ? `vault:${vaultId}` : requestId ? `request:${requestId}` : '';
  const requestOptions = requestId ? options.filter(option => option.value.startsWith(scope + ':')) : [];
  if (!state.form || state.form.scope !== scope) {
    const vaultOption = options.find(option => option.value === scope);
    const current = vaultOption || requestOptions.at(-1);
    state.form = {
      scope, mode: current ? 'review' : 'lookup',
      selections: [current?.value || '', ''], uploads: [null, null]
    };
  }

  const updateControls = () => {
    const { form } = state;
    for (const view of views) {
      const { root, input, mode, selections, uploads } = view;
      mode.value = form.mode;
      root.querySelector('[data-chat-files]').hidden = !['review', 'compare'].includes(form.mode);
      root.querySelectorAll('[data-chat-source]')[1].hidden = form.mode !== 'compare';
      root.querySelector('[data-chat-file-label]').textContent = form.mode === 'compare' ? 'Original file' : 'Source file';
      root.querySelector('[data-chat-prompts]').hidden = form.mode !== 'lookup';
      input.placeholder = ({
        lookup: 'Ask about your DMS records',
        review: 'Ask a question about this file',
        compare: 'What would you like to compare?',
        draft: 'Describe the message or request to draft'
      })[form.mode];
      for (let i = 0; i < 2; i++) {
        selections[i].value = form.selections[i];
        if (uploads[i].files[0] !== form.uploads[i]) uploads[i].value = '';
        const note = uploads[i].nextElementSibling;
        note.textContent = form.uploads[i] ? `Selected: ${form.uploads[i].name}` : '';
        note.hidden = !form.uploads[i];
      }
    }
  };

  async function send(view, question) {
    const session = state;
    const form = session.form;
    if (session.pending || !question.trim()) return;
    const key = form.mode === 'lookup' ? '' : JSON.stringify([
      form.mode, form.selections, form.uploads.map(file => file && [file.name, file.lastModified, file.size])
    ]);
    if (key && key !== session.aiContext) session.history = [];
    if (key) session.aiContext = key;
    const mode = form.mode;
    session.pending = true;
    session.messages.push({ role: 'user', text: question });
    view.input.value = '';
    updateViews();
    try {
      const result = await legalAssistantService.askQuestion({
        question, mode, selections: form.selections.slice(), uploads: form.uploads.slice(), session
      });
      if (state !== session || owner !== authService.getCurrentUser()?.id) return;
      session.messages.push({ role: 'assistant', ...result });
      if (session.messages.length > 30) {
        for (const message of session.messages.splice(0, 2)) {
          for (const source of message.sources || []) if (source.url) URL.revokeObjectURL(source.url);
        }
      }
      if (result.lookup) session.lastLookup = result.lookup;
      if (result.model) {
        if (result.aiContext) session.aiContext = result.aiContext;
        session.requestDraft = Boolean(result.requestDraft);
        session.history.push({ role: 'user', content: question }, { role: 'assistant', content: result.text });
        session.history = session.history.slice(-8);
      }
    } catch (error) {
      if (state === session) session.messages.push({ role: 'error', text: error.message });
    } finally {
      if (state === session) {
        session.pending = false;
        updateViews();
        if (view.input.isConnected) view.input.focus();
      }
    }
  }

  for (const root of roots) {
    const mode = root.querySelector('[data-chat-mode]');
    const log = root.querySelector('[data-chat-messages]');
    const input = root.querySelector('[name="question"]');
    const selections = [...root.querySelectorAll('[data-chat-selection]')];
    const uploads = [...root.querySelectorAll('[data-chat-upload]')];
    const view = { root, mode, log, input, selections, uploads };
    views.push(view);
    mode.addEventListener('change', () => {
      const form = state.form;
      form.mode = mode.value;
      if (form.mode === 'compare' && requestOptions.length > 1 &&
          form.selections[0] === requestOptions.at(-1).value && !form.selections[1] && !form.uploads.some(Boolean)) {
        form.selections = [requestOptions[0].value, requestOptions.at(-1).value];
      }
      state.history = [];
      state.aiContext = '';
      updateControls();
    });
    for (let i = 0; i < 2; i++) {
      selections[i].replaceChildren(new Option('Choose a DMS file', ''), ...options.map(option => new Option(option.label, option.value)));
      selections[i].addEventListener('change', () => {
        state.form.selections[i] = selections[i].value;
        state.form.uploads[i] = null;
        state.history = [];
        updateControls();
      });
      uploads[i].after(element('small'));
      uploads[i].addEventListener('change', () => {
        state.form.uploads[i] = uploads[i].files[0] || null;
        if (state.form.uploads[i]) state.form.selections[i] = '';
        state.history = [];
        updateControls();
      });
    }
    root.querySelector('[data-chat-clear]').addEventListener('click', () => {
      const form = state.form;
      releaseMessages();
      state = freshState();
      state.form = { ...form, uploads: [null, null] };
      views.forEach(view => { view.input.value = ''; });
      updateControls();
      updateViews();
    });
    root.querySelector('[data-chat-form]').addEventListener('submit', event => {
      event.preventDefault();
      send(view, input.value.trim());
    });
    root.querySelectorAll('[data-chat-prompt]').forEach(button => {
      button.addEventListener('click', () => send(view, button.dataset.chatPrompt));
    });
  }
  updateControls();
  updateViews();
}
