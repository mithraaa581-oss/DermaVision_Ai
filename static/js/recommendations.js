/* DERMAVISIONAI — Dashboard 3 · Product Recommendations */
(function () {
  'use strict';

  const { api, toast, formatINR, escapeHTML } = window.DG;

  const ASSETS = {
    hero: '/static/img/hero.jpg',
    affordable: '/static/img/prod-affordable.jpg',
    moderate: '/static/img/prod-moderate.jpg',
    premium: '/static/img/prod-premium.jpg',
    portrait: '/static/img/portrait.jpg',
    blossom: '/static/img/blossom.jpg',
  };

  const HERO_SLIDES = [
    { src: ASSETS.hero, quote: 'Measured in moments,<br />not steps.' },
    { src: ASSETS.affordable, quote: 'Guided by skin,<br />verified by science.' },
    { src: ASSETS.premium, quote: 'Curated rituals,<br />tailored to you.' },
  ];

  const state = {
    slideIndex: 0,
    profile: null,
    products: [],
    brands: [],
    shelfTypes: {},
    selectedIds: [],
    persistTimer: null,
    interacted: false,
    brandCategory: 'all',
    brandsVisible: 24,
    filters: { budget: 'all', productType: 'all', search: '' },
  };

  const dom = {
    heroBgImage: document.getElementById('heroBgImage'),
    heroArtQuote: document.getElementById('heroArtQuote'),
    heroSlideCounter: document.getElementById('heroSlideCounter'),
    prevSlideBtn: document.getElementById('prevSlideBtn'),
    nextSlideBtn: document.getElementById('nextSlideBtn'),
    skinAnalysisContainer: document.getElementById('skinAnalysisContainer'),
    productSearchInput: document.getElementById('productSearchInput'),
    categoryFilterSelect: document.getElementById('categoryFilterSelect'),
    resultsMeta: document.getElementById('resultsMeta'),
    filterPills: document.querySelectorAll('[data-budget]'),
    brandFilterPills: document.querySelectorAll('[data-brand-category]'),
    productGrid: document.getElementById('productGrid'),
    emptyStateContainer: document.getElementById('emptyStateContainer'),
    brandGrid: document.getElementById('brandGrid'),
    brandResultsMeta: document.getElementById('brandResultsMeta'),
    showMoreBrandsBtn: document.getElementById('showMoreBrandsBtn'),
    selectionCount: document.getElementById('selectionCount'),
    routineDrawerToggle: document.getElementById('routineDrawerToggle'),
    routineDrawer: document.getElementById('routineDrawer'),
    drawerBackdrop: document.getElementById('drawerBackdrop'),
    closeDrawerBtn: document.getElementById('closeDrawerBtn'),
    routineDrawerItems: document.getElementById('routineDrawerItems'),
    drawerTotalCount: document.getElementById('drawerTotalCount'),
    sendToRoutineBtn: document.getElementById('sendToRoutineBtn'),
    handoffStatusMsg: document.getElementById('handoffStatusMsg'),
    productModalBackdrop: document.getElementById('productModalBackdrop'),
    closeProductModalBtn: document.getElementById('closeProductModalBtn'),
    productModalBody: document.getElementById('productModalBody'),
  };

  function productImage(product) {
    if (product.tier === 'Premium') return ASSETS.premium;
    if (product.tier === 'Moderate') return ASSETS.moderate;
    return ASSETS.affordable;
  }

  function matchesQuery(product, query) {
    if (!query) return true;
    const haystack = [
      product.brand,
      product.name,
      ...(product.ingredients || []),
      ...(product.suitableConcerns || []),
      ...(product.suitableSkinTypes || []),
      product.category,
    ].join(' ').toLowerCase();
    return haystack.includes(query);
  }

  function setHeroSlide(index) {
    const total = HERO_SLIDES.length;
    state.slideIndex = ((index % total) + total) % total;
    const slide = HERO_SLIDES[state.slideIndex];
    dom.heroBgImage.src = slide.src;
    dom.heroArtQuote.innerHTML = slide.quote;
    dom.heroSlideCounter.textContent = `0${state.slideIndex + 1} / 0${total}`;
  }

  function renderProfile() {
    const profile = state.profile;
    if (!profile) {
      dom.skinAnalysisContainer.innerHTML = '<p class="soft-note">Your skin profile will appear here after your first scan.</p>';
      return;
    }
    const latest = profile.latest_scan;
    const concerns = (latest && latest.levels)
      ? deriveConcerns(latest)
      : (profile.concerns || []);
    const skinType = latest ? latest.skin_type : profile.skin_type;
    const firstName = (profile.name || '').split(' ')[0] || 'there';
    const connected = Boolean(latest);

    dom.skinAnalysisContainer.innerHTML = `
      <img src="${ASSETS.blossom}" alt="" class="profile-blossom-bg" aria-hidden="true" />
      <div class="profile-header-row">
        <div>
          <span class="eyebrow-text">YOUR SKIN PROFILE</span>
          <h2 class="profile-title">A little more about your skin.</h2>
        </div>
        <span class="analysis-badge ${connected ? '' : 'pending'}">
          <span class="badge-dot" aria-hidden="true"></span>
          <span>${connected ? 'Analysis Connected' : 'Scan pending'}</span>
        </span>
      </div>

      <div class="profile-body-split">
        <div class="portrait-frame">
          <img src="${ASSETS.portrait}" alt="Botanical skin profile illustration" />
        </div>
        <div class="profile-facts">
          <div>
            <span class="fact-label">HELLO</span>
            <span class="fact-value">${escapeHTML(firstName)}</span>
          </div>
          <div>
            <span class="fact-label">SKIN TYPE</span>
            <span class="fact-value">${escapeHTML(skinType || 'Not set')}</span>
          </div>
          <div>
            <span class="fact-label">SKIN CONCERNS</span>
            <span class="fact-value">${escapeHTML(concerns.slice(0, 4).join(', ') || 'None logged')}</span>
          </div>
          <div>
            <span class="fact-label">ANALYSIS STATUS</span>
            <span class="fact-value">${connected ? 'Complete ✓' : 'Not scanned yet'}</span>
          </div>
          <a href="/analysis" class="view-analysis-link">
            <span>${connected ? 'View skin analysis' : 'Run my first scan'}</span>
            <span aria-hidden="true">&rarr;</span>
          </a>
        </div>
      </div>
    `;
  }

  function deriveConcerns(scan) {
    const levels = scan.levels || {};
    const findings = scan.findings || {};
    const concerns = [];
    if (findings.acne && findings.acne.detected) concerns.push('Acne');
    if (findings.pimples && findings.pimples.detected && !concerns.includes('Acne')) concerns.push('Acne');
    if (findings.white_heads && findings.white_heads.detected) concerns.push('Whiteheads');
    if (findings.black_heads && findings.black_heads.detected) concerns.push('Blackheads');
    if (levels.pores === 'high') concerns.push('Enlarged Pores');
    if (levels.visual_texture === 'high') concerns.push('Texture');
    if (scan.skin_texture === 'dry') concerns.push('Dryness');
    if (scan.skin_texture === 'oily') concerns.push('Oiliness');
    if (!concerns.length) concerns.push('Skin Maintenance');
    return concerns;
  }

  function renderProducts() {
    const query = state.filters.search.trim().toLowerCase();
    const filtered = state.products.filter((product) => {
      if (state.filters.budget !== 'all' && product.tier !== state.filters.budget) return false;
      if (state.filters.productType !== 'all' && product.category !== state.filters.productType) return false;
      return matchesQuery(product, query);
    });

    const brandMatches = filteredBrands().length;
    dom.resultsMeta.textContent = `${filtered.length} product${filtered.length === 1 ? '' : 's'} · ${brandMatches} brand${brandMatches === 1 ? '' : 's'}`;

    if (!filtered.length) {
      dom.productGrid.classList.add('hidden');
      dom.emptyStateContainer.classList.remove('hidden');
      dom.emptyStateContainer.innerHTML = `
        <p style="margin-bottom:12px;color:var(--text-taupe);">
          ${query ? `No curated product matches “${escapeHTML(state.filters.search)}”.` : 'No curated products match this filter.'}
          ${brandMatches ? ' Scroll to the brand directory below to find the matching brand.' : ''}
        </p>
        <button type="button" class="filter-pill active" id="resetFilterBtn">Show all recommendations</button>
      `;
      const reset = document.getElementById('resetFilterBtn');
      if (reset) {
        reset.addEventListener('click', () => {
          state.filters = { budget: 'all', productType: 'all', search: '' };
          dom.productSearchInput.value = '';
          dom.categoryFilterSelect.value = 'all';
          dom.filterPills.forEach((pill) => pill.classList.toggle('active', pill.dataset.budget === 'all'));
          renderProducts();
          renderBrands();
        });
      }
      return;
    }

    dom.emptyStateContainer.classList.add('hidden');
    dom.productGrid.classList.remove('hidden');
    dom.productGrid.innerHTML = filtered.map((product) => {
      const added = state.selectedIds.includes(product.id);
      const tierSymbol = product.tier === 'Affordable' ? '✦' : product.tier === 'Moderate' ? '❖' : '✧';
      return `
        <article class="product-card" data-id="${escapeHTML(product.id)}">
          <div class="card-media">
            <img src="${productImage(product)}" alt="${escapeHTML(product.brand)} ${escapeHTML(product.name)}" loading="lazy" />
            <span class="tier-pill">${tierSymbol} ${escapeHTML(product.tier)}</span>
          </div>
          <div class="card-content">
            <div class="card-title-row">
              <div>
                <span class="card-brand">${escapeHTML(product.brand)}</span>
                <h3 class="card-name">${escapeHTML(product.name)}</h3>
                <span class="card-category">${escapeHTML(product.category)}</span>
              </div>
              <button type="button" class="bookmark-btn" data-action="details" data-id="${escapeHTML(product.id)}" aria-label="View product details" title="View product details">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                  <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path>
                </svg>
              </button>
            </div>

            <div class="card-price-row">
              <span class="card-price">${formatINR(product.priceINR)}</span>
              ${product.mrpINR ? `<span class="card-mrp">${formatINR(product.mrpINR)}</span>` : ''}
            </div>

            <p class="card-actives">${escapeHTML((product.ingredients || []).join(' • '))}</p>

            <button type="button" class="btn-add-cart ${added ? 'added' : ''}" data-action="toggle" data-id="${escapeHTML(product.id)}">
              ${added ? 'Added to Routine ✓' : 'Add to Routine  +'}
            </button>
          </div>
        </article>
      `;
    }).join('');
  }

  function filteredBrands() {
    const query = state.filters.search.trim().toLowerCase();
    return state.brands.filter((brand) => {
      if (state.brandCategory !== 'all' && !brand.categories.includes(state.brandCategory)) return false;
      if (!query) return true;
      const haystack = [
        brand.name,
        brand.collection,
        brand.focus,
        ...brand.categories,
      ].join(' ').toLowerCase();
      return haystack.includes(query);
    });
  }

  function renderBrands() {
    const matches = filteredBrands();
    const hasActiveFilter = Boolean(state.filters.search.trim()) || state.brandCategory !== 'all';
    const visible = hasActiveFilter ? matches : matches.slice(0, state.brandsVisible);

    dom.brandResultsMeta.textContent = `${matches.length} brand${matches.length === 1 ? '' : 's'} found`;
    dom.showMoreBrandsBtn.classList.toggle('hidden', hasActiveFilter || matches.length <= state.brandsVisible);
    dom.showMoreBrandsBtn.textContent = `Show all ${matches.length} brands`;

    if (!matches.length) {
      dom.brandGrid.innerHTML = `<p class="brand-empty">No brand in the Top 100 edit matches “${escapeHTML(state.filters.search || state.brandCategory)}”. Try another name.</p>`;
      return;
    }

    dom.brandGrid.innerHTML = visible.map((brand) => `
      <button type="button" class="brand-card" data-brand-slug="${escapeHTML(brand.slug)}" data-collection="${escapeHTML(brand.collection)}" aria-label="Open ${escapeHTML(brand.name)}">
        <span class="brand-monogram" aria-hidden="true">${escapeHTML(brand.name[0])}</span>
        <span class="brand-name">${escapeHTML(brand.name)}</span>
        <span class="brand-collection">${escapeHTML(brand.collection)}</span>
        <span class="brand-cats">
          ${brand.categories.map((category) => `<span class="brand-cat">${escapeHTML(category)}</span>`).join('')}
        </span>
      </button>
    `).join('');
  }

  function openBrandModal(slug) {
    const brand = state.brands.find((item) => item.slug === slug);
    if (!brand) return;
    const curated = state.products.filter((product) => product.brand === brand.name);
    const types = state.shelfTypes[brand.categories[0]] || ['Cleanser', 'Moisturiser', 'Sunscreen'];

    dom.productModalBody.innerHTML = `
      <div class="brand-modal-head">
        <span class="brand-monogram" aria-hidden="true">${escapeHTML(brand.name[0])}</span>
        <div>
          <h2 id="modalProductTitle" class="brand-modal-title">${escapeHTML(brand.name)}</h2>
          <span class="section-kicker">${escapeHTML(brand.collection)}</span>
        </div>
      </div>
      <p class="soft-note" style="margin-bottom:6px;">${escapeHTML(brand.focus)}</p>
      <div class="brand-modal-meta">
        ${brand.categories.map((category) => `<span class="brand-cat">${escapeHTML(category)}</span>`).join('')}
      </div>
      ${curated.length ? `
        <span class="section-kicker">CURATED IN THIS DEMO</span>
        <div class="brand-shelf">
          ${curated.map((product) => {
            const added = state.selectedIds.includes(product.id);
            return `
              <div class="shelf-option">
                <div>
                  <strong>${escapeHTML(product.name)}</strong>
                  <span>${escapeHTML(product.category)} · ${formatINR(product.priceINR)}</span>
                </div>
                <button type="button" class="filter-pill ${added ? 'active' : ''}" data-brand-curated="${escapeHTML(product.id)}">
                  ${added ? 'In bag ✓' : 'Add +'}
                </button>
              </div>
            `;
          }).join('')}
        </div>
      ` : ''}
      <span class="section-kicker" style="display:block;margin-top:16px;">BUILD A ${escapeHTML(brand.categories[0]).toUpperCase()} STEP</span>
      <div class="brand-shelf">
        ${types.map((type) => `
          <div class="shelf-option">
            <div>
              <strong>Signature ${escapeHTML(type)}</strong>
              <span>Add a ${escapeHTML(type.toLowerCase())} from ${escapeHTML(brand.name)} to your routine</span>
            </div>
            <button type="button" class="filter-pill" data-brand-generic="${escapeHTML(type)}">Add +</button>
          </div>
        `).join('')}
      </div>
      <p class="soft-note" style="margin-top:14px;">This directory stores brand categories and a suggested shelf type. It does not claim a specific SKU, price, or ingredient list for every brand — confirm on the brand's own site.</p>
    `;

    dom.productModalBody.querySelectorAll('[data-brand-curated]').forEach((button) => {
      button.addEventListener('click', () => {
        toggleProduct(button.getAttribute('data-brand-curated'));
        openBrandModal(slug);
      });
    });
    dom.productModalBody.querySelectorAll('[data-brand-generic]').forEach((button) => {
      button.addEventListener('click', () => addGenericStep(brand, button.getAttribute('data-brand-generic'), button));
    });

    dom.productModalBackdrop.classList.remove('hidden');
  }

  async function addGenericStep(brand, category, button) {
    if (button) button.disabled = true;
    try {
      await api('/api/routine/items', {
        method: 'POST',
        body: {
          brand: brand.name,
          name: `Signature ${category}`,
          category: category,
          priceINR: 0,
          ingredients: [],
          tier: 'Curated shelf',
        },
      });
      toast(`${brand.name} ${category.toLowerCase()} added to your routine.`);
      window.DG.refreshHeader();
      if (button) button.textContent = 'Added ✓';
    } catch (error) {
      toast(error.message, 'error');
      if (button) button.disabled = false;
    }
  }

  function toggleProduct(id) {
    state.interacted = true;
    const index = state.selectedIds.indexOf(id);
    if (index === -1) state.selectedIds.push(id);
    else state.selectedIds.splice(index, 1);
    renderProducts();
    renderDrawer();
    scheduleSelectionSave();
  }

  function scheduleSelectionSave() {
    clearTimeout(state.persistTimer);
    state.persistTimer = setTimeout(persistSelection, 220);
  }

  async function persistSelection() {
    try {
      const data = await api('/api/routine/select', {
        method: 'POST',
        body: { product_ids: state.selectedIds },
      });
      dom.handoffStatusMsg.textContent = state.selectedIds.length
        ? `${data.count} routine step${data.count === 1 ? '' : 's'} saved.`
        : 'Routine bag cleared. Custom steps are kept.';
      window.DG.refreshHeader();
    } catch (error) {
      toast(error.message, 'error');
    }
  }

  function selectedProducts() {
    return state.products.filter((product) => state.selectedIds.includes(product.id));
  }

  function renderDrawer() {
    const items = selectedProducts();
    dom.selectionCount.textContent = String(items.length);
    dom.drawerTotalCount.textContent = `${items.length} item${items.length === 1 ? '' : 's'}`;
    dom.sendToRoutineBtn.disabled = items.length === 0;

    if (!items.length) {
      dom.routineDrawerItems.innerHTML =
        '<p style="text-align:center;padding:24px 8px;color:var(--text-taupe);font-size:0.84rem;">Your selected routine bag is empty. click <strong>Add to Routine +</strong> on any product, or add a brand shelf step from the directory.</p>';
      return;
    }

    const total = items.reduce((sum, item) => sum + Number(item.priceINR || 0), 0);
    dom.routineDrawerItems.innerHTML = items.map((item) => `
      <div class="drawer-item">
        <div>
          <strong>${escapeHTML(item.brand)} — ${escapeHTML(item.name)}</strong>
          <span style="font-size:0.76rem;color:var(--text-taupe);">${formatINR(item.priceINR)}</span>
        </div>
        <button type="button" class="remove-link" data-remove="${escapeHTML(item.id)}">Remove</button>
      </div>
    `).join('') + `
      <div class="drawer-total" style="margin-top:6px;padding-top:10px;border-top:1px solid var(--border-sand);">
        <span>Indicative shelf total</span>
        <strong>${formatINR(total)}</strong>
      </div>
    `;
  }

  function openProductModal(id) {
    const product = state.products.find((item) => item.id === id);
    if (!product) return;
    const added = state.selectedIds.includes(product.id);
    dom.productModalBody.innerHTML = `
      <div style="display:grid;grid-template-columns:1fr 1.2fr;gap:20px;align-items:center;" class="product-modal-grid">
        <img src="${productImage(product)}" alt="${escapeHTML(product.name)}" style="border-radius:14px;border:1px solid var(--border-sand);" />
        <div>
          <span class="eyebrow-text">${escapeHTML(product.brand)}</span>
          <h2 id="modalProductTitle" style="font-family:var(--font-serif);font-size:1.8rem;margin:4px 0 8px;">${escapeHTML(product.name)}</h2>
          <p style="font-weight:600;margin-bottom:10px;">${formatINR(product.priceINR)} &middot; ${escapeHTML(product.tier)}</p>
          <p style="font-size:0.85rem;color:var(--text-taupe);margin-bottom:8px;"><strong>Category:</strong> ${escapeHTML(product.category)}</p>
          <p style="font-size:0.85rem;color:var(--text-taupe);margin-bottom:8px;"><strong>Key ingredients:</strong> ${escapeHTML((product.ingredients || []).join(', '))}</p>
          <p style="font-size:0.85rem;color:var(--text-taupe);margin-bottom:16px;"><strong>Suitable concerns:</strong> ${escapeHTML((product.suitableConcerns || []).join(', '))}</p>
          <button type="button" class="btn btn-espresso btn-full" id="modalAddBtn">${added ? 'Remove from Routine' : 'Add to Routine +'}</button>
        </div>
      </div>
    `;
    dom.productModalBackdrop.classList.remove('hidden');
    document.getElementById('modalAddBtn').addEventListener('click', () => {
      toggleProduct(product.id);
      openProductModal(product.id);
    });
  }

  async function sendSelection() {
    const items = selectedProducts();
    if (!items.length) return;
    dom.sendToRoutineBtn.disabled = true;
    dom.handoffStatusMsg.textContent = 'Saving your selection…';
    try {
      const data = await api('/api/routine/select', {
        method: 'POST',
        body: { product_ids: items.map((item) => item.id) },
      });
      dom.handoffStatusMsg.innerHTML = `Saved ${data.count} routine step${data.count === 1 ? '' : 's'}. <a class="gold-link" href="${'/routine'}">Open Dashboard 4 &rarr;</a>`;
      toast('Selection saved to your skincare routine.');
      window.DG.refreshHeader();
    } catch (error) {
      dom.handoffStatusMsg.textContent = error.message;
      toast(error.message, 'error');
    } finally {
      dom.sendToRoutineBtn.disabled = false;
    }
  }

  function bindEvents() {
    dom.prevSlideBtn.addEventListener('click', () => setHeroSlide(state.slideIndex - 1));
    dom.nextSlideBtn.addEventListener('click', () => setHeroSlide(state.slideIndex + 1));

    dom.productSearchInput.addEventListener('input', (event) => {
      const value = event.target.value;
      state.filters.search = value;
      state.brandsVisible = 24;
      // A search should always surface its match, even if a budget, type or
      // brand-category chip was left active from earlier browsing.
      if (value.trim()) {
        state.filters.budget = 'all';
        state.filters.productType = 'all';
        dom.categoryFilterSelect.value = 'all';
        dom.filterPills.forEach((pill) => pill.classList.toggle('active', pill.dataset.budget === 'all'));
        state.brandCategory = 'all';
        dom.brandFilterPills.forEach((pill) => pill.classList.toggle('active', pill.dataset.brandCategory === 'all'));
      }
      renderProducts();
      renderBrands();
    });

    dom.categoryFilterSelect.addEventListener('change', (event) => {
      state.filters.productType = event.target.value;
      renderProducts();
    });

    dom.filterPills.forEach((pill) => {
      pill.addEventListener('click', () => {
        dom.filterPills.forEach((item) => item.classList.remove('active'));
        pill.classList.add('active');
        state.filters.budget = pill.dataset.budget || 'all';
        renderProducts();
      });
    });

    dom.brandFilterPills.forEach((pill) => {
      pill.addEventListener('click', () => {
        dom.brandFilterPills.forEach((item) => item.classList.remove('active'));
        pill.classList.add('active');
        state.brandCategory = pill.dataset.brandCategory || 'all';
        state.brandsVisible = 24;
        renderBrands();
      });
    });

    dom.showMoreBrandsBtn.addEventListener('click', () => {
      state.brandsVisible = state.brands.length;
      renderBrands();
    });

    dom.productGrid.addEventListener('click', (event) => {
      const button = event.target.closest('[data-action]');
      if (!button) return;
      const action = button.getAttribute('data-action');
      const id = button.getAttribute('data-id');
      if (action === 'toggle') toggleProduct(id);
      else if (action === 'details') openProductModal(id);
    });

    dom.brandGrid.addEventListener('click', (event) => {
      const card = event.target.closest('[data-brand-slug]');
      if (card) openBrandModal(card.getAttribute('data-brand-slug'));
    });

    dom.routineDrawerToggle.addEventListener('click', () => {
      dom.handoffStatusMsg.textContent = '';
      dom.routineDrawer.classList.remove('hidden');
    });
    dom.closeDrawerBtn.addEventListener('click', () => dom.routineDrawer.classList.add('hidden'));
    dom.drawerBackdrop.addEventListener('click', () => dom.routineDrawer.classList.add('hidden'));

    dom.routineDrawerItems.addEventListener('click', (event) => {
      const remove = event.target.closest('[data-remove]');
      if (remove) toggleProduct(remove.getAttribute('data-remove'));
    });

    dom.sendToRoutineBtn.addEventListener('click', sendSelection);

    dom.closeProductModalBtn.addEventListener('click', () => dom.productModalBackdrop.classList.add('hidden'));
    dom.productModalBackdrop.addEventListener('click', (event) => {
      if (event.target === dom.productModalBackdrop) dom.productModalBackdrop.classList.add('hidden');
    });

    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      dom.productModalBackdrop.classList.add('hidden');
      dom.routineDrawer.classList.add('hidden');
    });
  }

  async function init() {
    setHeroSlide(0);
    bindEvents();

    try {
      const [productsData, brandsData, summaryData, routineData] = await Promise.all([
        api('/api/products'),
        api('/api/brands'),
        api('/api/summary'),
        api('/api/routine'),
      ]);
      state.products = productsData.products || [];
      state.brands = brandsData.brands || [];
      state.shelfTypes = brandsData.shelf_types || {};
      state.profile = (summaryData && summaryData.profile) || {};
      const selected = (routineData.items || [])
        .filter((item) => item.source === 'selection')
        .map((item) => item.product_id);
      if (!state.interacted) {
        state.selectedIds = selected.filter((id) => state.products.some((product) => product.id === id));
      }
      renderProfile();
      renderProducts();
      renderBrands();
      renderDrawer();
    } catch (error) {
      dom.resultsMeta.textContent = 'Could not load the catalogue.';
      dom.brandResultsMeta.textContent = 'Could not load brands.';
      toast(error.message, 'error');
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
