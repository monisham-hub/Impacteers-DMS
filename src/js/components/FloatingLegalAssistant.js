import { legalChatMarkup } from './LegalChat.js';

let isOpen = false;

export function renderFloatingLegalAssistant() {
  return `
    <div id="floating-assistant-container">
      <button id="floating-assistant-fab" class="floating-fab" type="button"
        aria-label="Open Legal Assistant" aria-expanded="${isOpen}"
        aria-controls="floating-assistant-window">💬</button>
      <div id="floating-assistant-window" ${isOpen ? '' : 'inert'} class="floating-assistant-card ${isOpen ? 'open' : ''}">
        <div class="floating-assistant-header">
          <strong>Legal Assistant</strong>
          <a href="#/assistant">Full page</a>
          <button class="floating-close-btn" type="button" aria-label="Close Legal Assistant">✕</button>
        </div>
        ${legalChatMarkup()}
      </div>
    </div>
  `;
}

export function mountFloatingLegalAssistant() {
  const button = document.getElementById('floating-assistant-fab');
  const panel = document.getElementById('floating-assistant-window');
  if (!button || !panel) return;
  const setOpen = value => {
    isOpen = value;
    panel.classList.toggle('open', value);
    panel.inert = !value;
    button.setAttribute('aria-expanded', String(value));
    (value ? panel.querySelector('[name="question"]') : button).focus();
  };
  button.addEventListener('click', () => setOpen(!isOpen));
  panel.querySelector('.floating-close-btn').addEventListener('click', () => setOpen(false));
  panel.addEventListener('keydown', event => {
    if (event.key === 'Escape') setOpen(false);
  });
}
