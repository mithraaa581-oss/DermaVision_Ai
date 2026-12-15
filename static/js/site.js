/* Shared DermaVisionAI behaviours: header state, toast, API helpers. */
(function () {
  'use strict';

  const toastElement = document.getElementById('toast');
  let toastTimer = null;

  function toast(message, type) {
    if (!toastElement) return;
    toastElement.textContent = message;
    toastElement.classList.toggle('error', type === 'error');
    toastElement.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastElement.classList.remove('show'), 3600);
  }

  async function api(url, options) {
    const config = { ...(options || {}) };
    config.headers = { ...(config.headers || {}) };
    if (config.body && typeof config.body !== 'string') {
      config.headers['Content-Type'] = 'application/json';
      config.body = JSON.stringify(config.body);
    }
    const response = await fetch(url, config);
    const contentType = response.headers.get('content-type') || '';
    let data = null;
    if (contentType.includes('application/json')) {
      data = await response.json().catch(() => null);
    }
    if (!response.ok) {
      const message = (data && (data.error || data.message)) || `Request failed (${response.status}).`;
      throw new Error(message);
    }
    return data;
  }

  function formatINR(value) {
    const number = Number(value);
    if (!Number.isFinite(number) || number <= 0) return 'Price on brand site';
    return '\u20b9 ' + number.toLocaleString('en-IN');
  }

  function escapeHTML(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function initials(name) {
    return String(name || 'DV')
      .split(/\s+/)
      .filter(Boolean)
      .map((part) => part[0].toUpperCase())
      .slice(0, 2)
      .join('') || 'DV';
  }

  async function refreshHeader() {
    try {
      const data = await api('/api/summary');
      const badge = document.getElementById('routineCountBadge');
      const avatar = document.getElementById('headerAvatarInitials');
      const avatarLink = document.getElementById('headerAvatarLink');
      const loginLink = document.getElementById('headerLoginLink');
      const routineLink = document.getElementById('headerRoutineLink');

      if (data && data.mode === 'user') {
        // User is logged in
        if (badge) {
          const count = Number(data.routine_count || 0);
          badge.textContent = String(count);
          badge.classList.toggle('is-empty', count === 0);
        }
        if (avatar) {
          avatar.textContent = initials(data.profile && data.profile.name);
        }
        if (avatarLink) avatarLink.style.display = 'block';
        if (loginLink) loginLink.style.display = 'none';
        if (routineLink) routineLink.style.display = 'block';
      } else {
        // Guest user
        if (badge) badge.classList.add('is-empty');
        if (avatarLink) avatarLink.style.display = 'none';
        if (loginLink) loginLink.style.display = 'block';
        if (routineLink) routineLink.style.display = 'none';
      }
      return data;
    } catch (error) {
      const badge = document.getElementById('routineCountBadge');
      if (badge) badge.classList.add('is-empty');
      return null;
    }
  }

  function bindMobileMenu() {
    const button = document.getElementById('mobileMenuBtn');
    const nav = document.getElementById('primaryNav');
    if (!button || !nav) return;
    button.addEventListener('click', () => {
      const open = nav.classList.toggle('open');
      button.setAttribute('aria-expanded', String(open));
    });
    nav.addEventListener('click', (event) => {
      if (event.target.closest('a')) {
        nav.classList.remove('open');
        button.setAttribute('aria-expanded', 'false');
      }
    });
  }

  function imageToThumbnail(dataUrl, width = 260) {
    return new Promise((resolve) => {
      if (!dataUrl) return resolve('');
      const image = new Image();
      image.onload = () => {
        try {
          const ratio = image.height / image.width || 1.25;
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = Math.round(width * ratio);
          canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', 0.72));
        } catch (_) {
          resolve('');
        }
      };
      image.onerror = () => resolve('');
      image.src = dataUrl;
    });
  }

  window.DG = {
    api,
    toast,
    formatINR,
    escapeHTML,
    initials,
    refreshHeader,
    imageToThumbnail,
  };

  document.addEventListener('DOMContentLoaded', () => {
    bindMobileMenu();
    refreshHeader();
    const loginNotice = window.sessionStorage.getItem('dermaVisionLoginNotice');
    if (loginNotice) {
      window.sessionStorage.removeItem('dermaVisionLoginNotice');
      setTimeout(() => toast(loginNotice), 450);
    }
  });
})();
