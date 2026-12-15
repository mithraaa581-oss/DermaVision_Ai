/* DermaVisionAI floating assistant: appears on every signed-in dashboard. */
(function () {
  'use strict';

  const body = document.body;
  const isSignedIn = body && body.dataset.authenticated === 'true';
  if (!isSignedIn || !window.DG) return;

  const SUGGESTIONS = [
    'How do I build a simple routine?',
    'What helps oily skin?',
    'How much sunscreen should I use?',
  ];
  const MAX_MESSAGES = 12;
  const MAX_TOTAL_LENGTH = 8000;
  const AUTO_OPEN_KEY = `dermaVisionChatAutoOpened:${body.dataset.user || 'user'}`;

  const history = [];
  let pending = false;
  let scanContextPromise = null;

  const root = document.createElement('div');
  root.className = 'derma-chat';
  root.innerHTML = `
    <section class="derma-chat-panel" id="dermaChatPanel" role="dialog" aria-modal="false" aria-labelledby="dermaChatTitle" hidden>
      <header class="derma-chat-head">
        <span class="derma-chat-mark" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 2C9.5 7 9.2 11.5 12 21c2.8-9.5 2.5-14 0-19Z"></path>
            <path d="M12 21C6.5 17.5 3.5 13 4.5 7.5 8.5 9 11 13 12 21Z"></path>
            <path d="M12 21c5.5-3.5 8.5-8 7.5-13.5C15.5 9 13 13 12 21Z"></path>
          </svg>
        </span>
        <div class="derma-chat-head-copy">
          <strong id="dermaChatTitle">Derma Assistant</strong>
          <span>Skincare guidance, with care</span>
        </div>
        <button type="button" class="derma-chat-close" id="dermaChatClose" aria-label="Close the Derma assistant">&times;</button>
      </header>
      <div class="derma-chat-messages" id="dermaChatMessages" role="log" aria-live="polite"></div>
      <div class="derma-chat-suggestions" id="dermaChatSuggestions"></div>
      <form class="derma-chat-form" id="dermaChatForm">
        <label class="visually-hidden" for="dermaChatInput">Your skincare question</label>
        <textarea class="derma-chat-input" id="dermaChatInput" rows="1" maxlength="2000" placeholder="Ask about cleansers, breakouts, sunscreen…" required></textarea>
        <button type="submit" class="derma-chat-send" id="dermaChatSend">Send</button>
      </form>
      <p class="derma-chat-disclaimer">Educational information only — not a diagnosis or a substitute for a dermatologist. Chat text is processed by Groq.</p>
    </section>
    <button type="button" class="derma-chat-fab" id="dermaChatFab" aria-expanded="false" aria-controls="dermaChatPanel">
      <span class="derma-chat-fab-dot" aria-hidden="true"></span>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M21 11.5a8.4 8.4 0 0 1-8.5 8.5 8.8 8.8 0 0 1-3.8-.9L3 21l1.9-5.7A8.5 8.5 0 0 1 12.5 3 8.4 8.4 0 0 1 21 11.5Z"></path>
        <path d="M8.5 10.5h.01M12.5 10.5h.01M16.5 10.5h.01"></path>
      </svg>
      <span class="derma-chat-fab-label">Ask Derma</span>
    </button>
  `;
  body.append(root);

  const panel = root.querySelector('#dermaChatPanel');
  const fab = root.querySelector('#dermaChatFab');
  const closeButton = root.querySelector('#dermaChatClose');
  const messages = root.querySelector('#dermaChatMessages');
  const suggestions = root.querySelector('#dermaChatSuggestions');
  const form = root.querySelector('#dermaChatForm');
  const input = root.querySelector('#dermaChatInput');
  const sendButton = root.querySelector('#dermaChatSend');

  function addMessage(role, text, options) {
    const message = document.createElement('div');
    message.className = `derma-chat-message ${role}`;
    if (options && options.pending) message.classList.add('pending');
    if (role !== 'error') {
      const speaker = document.createElement('strong');
      speaker.textContent = role === 'user' ? 'You' : 'Derma Assistant';
      message.append(speaker);
    }
    const content = document.createElement('span');
    content.textContent = text;
    message.append(content);
    messages.append(message);
    messages.scrollTop = messages.scrollHeight;
    return message;
  }

  function setOpen(open) {
    panel.hidden = !open;
    fab.setAttribute('aria-expanded', String(open));
    if (open) {
      setTimeout(() => input.focus(), 80);
    }
  }

  function isOpen() {
    return !panel.hidden;
  }

  function renderSuggestions() {
    suggestions.replaceChildren();
    SUGGESTIONS.forEach((text) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'derma-chat-suggestion';
      button.textContent = text;
      button.addEventListener('click', () => {
        input.value = text;
        submitMessage();
      });
      suggestions.append(button);
    });
  }

  function recentHistory() {
    const recent = history.slice(-MAX_MESSAGES);
    while (recent.reduce((total, message) => total + message.text.length, 0) > MAX_TOTAL_LENGTH) {
      recent.shift();
    }
    return recent;
  }

  function loadScanContext() {
    if (!scanContextPromise) {
      scanContextPromise = window.DG.api('/api/summary')
        .then((summary) => {
          const scan = summary && summary.latest_scan;
          if (!scan) return undefined;
          const context = {};
          const levels = scan.levels || {};
          ['acne', 'pimples', 'white_heads', 'black_heads', 'pores', 'visual_texture', 'skin_type'].forEach((field) => {
            if (['low', 'medium', 'high'].includes(levels[field])) context[field] = levels[field];
          });
          if (['oily', 'dry', 'combination'].includes(scan.skin_texture)) {
            context.skin_texture = scan.skin_texture;
          }
          const findings = {};
          ['pimples', 'white_heads', 'black_heads', 'acne'].forEach((field) => {
            const finding = (scan.findings || {})[field];
            const confidence = Number(finding && finding.confidence);
            if (finding && typeof finding.detected === 'boolean' && Number.isFinite(confidence)) {
              findings[field] = { detected: finding.detected, confidence: Math.round(confidence) };
            }
          });
          if (Object.keys(findings).length) context.findings = findings;
          return Object.keys(context).length ? context : undefined;
        })
        .catch(() => undefined);
    }
    return scanContextPromise;
  }

  async function submitMessage() {
    if (pending) return;
    const text = input.value.trim();
    if (!text) return;

    if (!isOpen()) setOpen(true);
    suggestions.hidden = true;
    history.push({ role: 'user', text });
    addMessage('user', text);
    input.value = '';
    input.style.height = '';
    pending = true;
    sendButton.disabled = true;
    sendButton.textContent = '…';
    const pendingMessage = addMessage('model', 'Thinking…', { pending: true });

    try {
      const scanContext = await loadScanContext();
      const data = await window.DG.api('/chat', {
        method: 'POST',
        body: {
          messages: recentHistory(),
          scan_context: scanContext,
        },
      });
      if (!data || typeof data.reply !== 'string' || !data.reply.trim()) {
        throw new Error('The assistant returned an empty response.');
      }
      history.push({ role: 'model', text: data.reply });
      pendingMessage.remove();
      addMessage('model', data.reply);
    } catch (error) {
      pendingMessage.remove();
      const message = addMessage('error', error.message || 'The assistant is unavailable right now.');
      message.setAttribute('role', 'alert');
    } finally {
      pending = false;
      sendButton.disabled = false;
      sendButton.textContent = 'Send';
      input.focus();
    }
  }

  fab.addEventListener('click', () => setOpen(!isOpen()));
  closeButton.addEventListener('click', () => setOpen(false));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    submitMessage();
  });
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      submitMessage();
    }
  });
  input.addEventListener('input', () => {
    input.style.height = 'auto';
    input.style.height = `${Math.min(96, input.scrollHeight)}px`;
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && isOpen()) setOpen(false);
  });

  renderSuggestions();
  addMessage(
    'model',
    'Hello. Ask me a skincare question — I can keep your latest scan in mind and share gentle, non-medical guidance.'
  );

  if (!window.sessionStorage.getItem(AUTO_OPEN_KEY)) {
    window.sessionStorage.setItem(AUTO_OPEN_KEY, '1');
    window.setTimeout(() => setOpen(true), 1100);
  }
})();
