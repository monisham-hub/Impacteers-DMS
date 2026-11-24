import { legalChatMarkup } from '../components/LegalChat.js';

export function renderLegalAssistantPage() {
  return `
    <div class="content-container" style="max-width: 1100px">
      <div class="page-header">
        <div>
          <h1 class="page-title">Legal Assistant</h1>
          <div class="page-subtitle">Find DMS records, review agreements and prepare drafts for legal review.</div>
        </div>
      </div>
      <div class="legal-chat-page enterprise-card">${legalChatMarkup()}</div>
    </div>
  `;
}
