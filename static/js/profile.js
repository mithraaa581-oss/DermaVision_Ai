/* DERMAVISIONAI — Dashboard 1 · User Profile */
(function () {
  'use strict';

  const { api, toast, escapeHTML, refreshHeader, initials } = window.DG;

  const dom = {
    avatar: document.getElementById('profileAvatar'),
    heading: document.getElementById('profileNameHeading'),
    username: document.getElementById('profileUsername'),
    since: document.getElementById('profileSince'),
    scanCount: document.getElementById('statScanCount'),
    routineCount: document.getElementById('statRoutineCount'),
    streak: document.getElementById('statStreak'),
    form: document.getElementById('profileForm'),
    name: document.getElementById('profileName'),
    usernameInput: document.getElementById('profileUsernameInput'),
    skinType: document.getElementById('profileSkinType'),
    budget: document.getElementById('profileBudget'),
    concernChips: document.getElementById('concernChips'),
    preferenceChips: document.getElementById('preferenceChips'),
    status: document.getElementById('profileStatus'),
    saveButton: document.getElementById('saveProfileButton'),
    snapshotBadge: document.getElementById('snapshotBadge'),
    snapshotList: document.getElementById('snapshotList'),
  };

  let profile = null;

  function formatDate(value) {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value).slice(0, 10);
    return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function selectedValues(container, attribute) {
    return [...container.querySelectorAll('.chip.selected')].map((chip) => chip.getAttribute(attribute));
  }

  function setSelected(container, attribute, values) {
    const set = new Set(values || []);
    container.querySelectorAll('.chip').forEach((chip) => {
      chip.classList.toggle('selected', set.has(chip.getAttribute(attribute)));
    });
  }

  function renderProfile() {
    if (!profile) return;
    dom.avatar.textContent = initials(profile.name);
    dom.heading.textContent = profile.name || 'DermaVisionAI User';
    dom.username.textContent = profile.username ? '@' + profile.username : 'No username';
    dom.since.textContent = `MEMBER SINCE ${formatDate(profile.created_at).toUpperCase()}`;

    const stats = profile.stats || {};
    dom.scanCount.textContent = String(stats.scan_count || 0);
    dom.routineCount.textContent = String(stats.routine_count || 0);
    dom.streak.textContent = String(stats.streak_days || 0);

    dom.name.value = profile.name || '';
    dom.usernameInput.value = profile.username || '';
    dom.skinType.value = profile.skin_type || 'Normal to Dry';
    dom.budget.value = profile.budget || 'Moderate';
    setSelected(dom.concernChips, 'data-concern', profile.concerns);
    setSelected(dom.preferenceChips, 'data-preference', profile.preferences);
    renderSnapshot();
  }

  function renderSnapshot() {
    const latest = profile.latest_scan;
    if (!latest) {
      dom.snapshotBadge.className = 'analysis-badge pending';
      dom.snapshotBadge.innerHTML = '<span class="badge-dot" aria-hidden="true"></span><span>No scan yet</span>';
      dom.snapshotList.innerHTML = `
        <div class="snapshot-row"><span>Skin type</span><strong>${escapeHTML(profile.skin_type || 'Not set')}</strong></div>
        <div class="snapshot-row"><span>Clarity score</span><strong>—</strong></div>
        <div class="snapshot-row"><span>Last scan</span><strong>—</strong></div>
        <div class="snapshot-row"><span>Key concerns</span><strong>${escapeHTML((profile.concerns || []).join(', ') || '—')}</strong></div>
      `;
      return;
    }
    dom.snapshotBadge.className = 'analysis-badge';
    dom.snapshotBadge.innerHTML = '<span class="badge-dot" aria-hidden="true"></span><span>Analysis connected</span>';
    dom.snapshotList.innerHTML = `
      <div class="snapshot-row"><span>Skin type</span><strong>${escapeHTML(latest.skin_type)}</strong></div>
      <div class="snapshot-row"><span>Clarity score</span><strong>${latest.score} / 100</strong></div>
      <div class="snapshot-row"><span>Last scan</span><strong>${escapeHTML(formatDate(latest.created_at))}</strong></div>
      <div class="snapshot-row">
        <span>Key concerns</span>
        <div class="snapshot-concerns">
          ${(profile.concerns || []).map((concern) => `<span class="brand-cat">${escapeHTML(concern)}</span>`).join('') || '<span class="brand-cat">Skin maintenance</span>'}
        </div>
      </div>
    `;
  }

  function bindChips(container) {
    container.addEventListener('click', (event) => {
      const chip = event.target.closest('.chip');
      if (!chip) return;
      chip.classList.toggle('selected');
      dom.status.textContent = 'Unsaved changes';
    });
  }

  async function saveProfile(event) {
    event.preventDefault();
    const name = dom.name.value.trim();
    if (!name) {
      dom.status.textContent = 'Add your name before saving.';
      dom.name.focus();
      return;
    }
    dom.saveButton.disabled = true;
    dom.saveButton.textContent = 'Saving…';
    dom.status.textContent = '';
    try {
      const updated = await api('/api/profile', {
        method: 'PUT',
        body: {
          name,
          skin_type: dom.skinType.value,
          budget: dom.budget.value,
          concerns: selectedValues(dom.concernChips, 'data-concern'),
          preferences: selectedValues(dom.preferenceChips, 'data-preference'),
        },
      });
      profile = updated;
      renderProfile();
      dom.status.textContent = 'Saved ✓';
      toast('Profile saved. Recommendations and routines will use these details.');
      refreshHeader();
    } catch (error) {
      dom.status.textContent = error.message;
      toast(error.message, 'error');
    } finally {
      dom.saveButton.disabled = false;
      dom.saveButton.textContent = 'Save profile';
    }
  }

  async function init() {
    // Guests get the log-in prompt instead of the editable form, so there is
    // nothing to bind and no profile to fetch until they sign in.
    if (!dom.form || !dom.concernChips || !dom.preferenceChips) return;
    bindChips(dom.concernChips);
    bindChips(dom.preferenceChips);
    dom.form.addEventListener('submit', saveProfile);
    try {
      profile = await api('/api/profile');
      renderProfile();
    } catch (error) {
      dom.status.textContent = error.message;
      toast(error.message, 'error');
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
