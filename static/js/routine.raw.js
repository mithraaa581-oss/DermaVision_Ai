/* ==========================================================
       DERMAVISIONAI — DASHBOARD 4 LOGIC
       Synchronizes with Dashboard 3 localStorage & manages
       Rule-Based Visual Application Moments + Daily Checklist
    ========================================================== */

    const STORAGE_KEYS = {
      D3_SELECTION: 'dermaglow_selected_products',
      D3_CART_FALLBACK: 'dermaglowCart',
      D4_CUSTOM_ITEMS: 'dermaglow_d4_custom_products',
      D4_COMPLETED: 'dermaglow_d4_completed_map'
    };

    const CATEGORY_ORDER = {
      Cleanser: 1,
      Toner: 2,
      Serum: 3,
      'Treatment Serum': 3,
      Moisturizer: 4,
      Sunscreen: 5
    };

    // Rule-based skincare application knowledge (clearly labeled when general guidance)
    const CATEGORY_GUIDANCE = {
      Cleanser: {
        quantity: 'Dime-sized drop',
        waitTime: 'Rinse immediately',
        note: 'Use lukewarm water; avoid hot water',
        moments: ['Dispense & Lather', '5-Zone Glide', 'Circular Rinse'],
        momentDescriptions: [
          'Moment 1: Dispense a dime-sized amount onto damp palms and emulsify gently.',
          'Moment 2: Dot onto forehead, cheeks, nose, and chin on damp skin.',
          'Moment 3: Massage in slow outward circles for 30–45 seconds, then rinse.'
        ],
        defaultHowTo: 'Apply to damp skin using gentle circular fingertips for 30–45 seconds, then rinse thoroughly with lukewarm water and pat dry with a clean towel.'
      },
      Toner: {
        quantity: '3–4 drops in palms',
        waitTime: '15–20 seconds',
        note: 'Apply while skin is slightly damp',
        moments: ['Pour in Palms', 'Cheek & Forehead Press', 'Gentle Absorption'],
        momentDescriptions: [
          'Moment 1: Pour 3–4 drops into clean palms and warm lightly between hands.',
          'Moment 2: Press palms softly onto cheeks, forehead, and chin without tugging.',
          'Moment 3: Allow 15–20 seconds to absorb before layering serum.'
        ],
        defaultHowTo: 'Dispense a few drops into clean hands and press gently into skin across the face and neck until absorbed.'
      },
      Serum: {
        quantity: '2–3 dropper drops',
        waitTime: '30–60 seconds',
        note: 'Do not touch dropper tip to skin',
        moments: ['2–3 Dropper Drops', 'Targeted Dot Placement', 'Upward Press & Set'],
        momentDescriptions: [
          'Moment 1: Draw 2–3 drops into the pipette and dispense onto fingertips.',
          'Moment 2: Tap light dots across cheeks, forehead, and jawline.',
          'Moment 3: Press gently with flat fingers until tacky-dry (30–60 seconds).'
        ],
        defaultHowTo: 'Apply 2–3 drops onto clean, slightly damp skin. Pat gently across the face and allow 30–60 seconds to absorb before moisturizer.'
      },
      Moisturizer: {
        quantity: 'Pearl-sized scoop',
        waitTime: '1 minute',
        note: 'Seals hydration into skin barrier',
        moments: ['Pearl-Sized Scoop', '5-Point Facial Dots', 'Upward Barrier Sweep'],
        momentDescriptions: [
          'Moment 1: Scoop a pearl-sized amount and warm briefly between fingertips.',
          'Moment 2: Place five even dots on forehead, cheeks, nose, and chin.',
          'Moment 3: Smooth outward and upward along cheeks and neck to lock in moisture.'
        ],
        defaultHowTo: 'Dot evenly over face and neck after serum, then smooth outward and upward with gentle strokes until fully absorbed.'
      },
      Sunscreen: {
        quantity: 'Two-finger length',
        waitTime: '15 mins before sun',
        note: 'AM final step; reapply every 2 hrs',
        moments: ['Two-Finger Measure', 'Even Zone Coverage', 'Pat-In Sheer Finish'],
        momentDescriptions: [
          'Moment 1: Dispense two full strips along index and middle fingers.',
          'Moment 2: Distribute evenly across face, ears, and neck.',
          'Moment 3: Smooth and pat gently without over-rubbing to form an even film.'
        ],
        defaultHowTo: 'Apply generously as the final step of your morning routine 15 minutes before sun exposure. Reapply every 2 hours when outdoors.'
      }
    };

    // Sample Dashboard 3 products (matches Dashboard 3 aesthetics & local asset paths)
    const SAMPLE_D3_PRODUCTS = [
      {
        id: 'dg-cleanser-01',
        name: 'Velvet Oat Gentle Cleanser',
        brand: 'DermaVisionAI Botanicals',
        category: 'Cleanser',
        image: 'assets/product-premium.jpg',
        verifiedInstructions: 'Massage onto wet skin for 40 seconds morning and night, then rinse with lukewarm water.',
        isVerified: true,
        timing: ['AM', 'PM']
      },
      {
        id: 'dg-serum-02',
        name: 'Niacinamide 10% + Zinc Balancing Serum',
        brand: 'Minimalist',
        category: 'Serum',
        image: 'assets/product-affordable.jpg',
        verifiedInstructions: 'Apply 2–3 drops after cleansing. Spread evenly and allow to absorb before moisturizer.',
        isVerified: true,
        timing: ['AM', 'PM']
      },
      {
        id: 'dg-moisturizer-03',
        name: 'Vitamin C Barrier Cream',
        brand: 'Filgrim',
        category: 'Moisturizer',
        image: 'assets/product-moderate.jpg',
        verifiedInstructions: 'Take a pearl-sized amount and smooth gently over face and neck after serum.',
        isVerified: true,
        timing: ['AM', 'PM']
      },
      {
        id: 'dg-sunscreen-04',
        name: 'Ultra Sheer Daily Fluid SPF 50',
        brand: 'Neutrogena',
        category: 'Sunscreen',
        image: 'assets/hero-editorial.jpg',
        verifiedInstructions: 'Apply liberally 15 minutes before sun exposure as the final morning step.',
        isVerified: true,
        timing: ['AM']
      }
    ];

    let state = {
      mode: 'AM',
      selectedStepIndex: 0,
      activeMoment: 0,
      autoPlay: true,
      products: [],
      completedMap: {}
    };

    let autoPlayTimer = null;

    function normalizeCategory(rawCategory = '', name = '') {
      const text = `${rawCategory} ${name}`.toLowerCase();
      if (text.includes('cleans') || text.includes('wash')) return 'Cleanser';
      if (text.includes('toner') || text.includes('essence') || text.includes('mist')) return 'Toner';
      if (text.includes('sun') || text.includes('spf')) return 'Sunscreen';
      if (text.includes('moistur') || text.includes('cream') || text.includes('lotion') || text.includes('gel')) return 'Moisturizer';
      return 'Serum';
    }

    function loadProductsFromStorage() {
      let synced = [];
      try {
        const rawPrimary = localStorage.getItem(STORAGE_KEYS.D3_SELECTION);
        const rawCart = localStorage.getItem(STORAGE_KEYS.D3_CART_FALLBACK);
        const customRaw = localStorage.getItem(STORAGE_KEYS.D4_CUSTOM_ITEMS);

        if (rawPrimary) {
          const parsed = JSON.parse(rawPrimary);
          if (Array.isArray(parsed)) synced = synced.concat(parsed);
        } else if (rawCart) {
          const parsedCart = JSON.parse(rawCart);
          if (Array.isArray(parsedCart)) synced = synced.concat(parsedCart);
        }

        if (customRaw) {
          const parsedCustom = JSON.parse(customRaw);
          if (Array.isArray(parsedCustom)) synced = synced.concat(parsedCustom);
        }
      } catch (e) {
        console.warn('Could not read localStorage:', e);
      }

      // Normalize items so Dashboard 3 objects always map cleanly
      return synced.map((item, idx) => {
        const category = normalizeCategory(item.category, item.name || item.title);
        const defaultTiming = category === 'Sunscreen' ? ['AM'] : ['AM', 'PM'];
        return {
          id: item.id || `item-${idx}-${(item.name || 'product').replace(/\s+/g, '-').toLowerCase()}`,
          name: item.name || item.title || 'Selected Skincare Product',
          brand: item.brand || 'DermaVisionAI Curated',
          category,
          image: item.image || item.img || 'assets/product-premium.jpg',
          verifiedInstructions: item.verifiedInstructions || item.instructions || '',
          isVerified: Boolean(item.verifiedInstructions || item.instructions),
          timing: Array.isArray(item.timing) ? item.timing : defaultTiming
        };
      });
    }

    function loadCompletedMap() {
      try {
        const saved = localStorage.getItem(STORAGE_KEYS.D4_COMPLETED);
        return saved ? JSON.parse(saved) : {};
      } catch {
        return {};
      }
    }

    function saveCompletedMap() {
      localStorage.setItem(STORAGE_KEYS.D4_COMPLETED, JSON.stringify(state.completedMap));
    }

    function getRoutineStepsForMode(mode) {
      return state.products
        .filter((p) => {
          if (mode === 'PM' && p.category === 'Sunscreen') return false;
          return p.timing.includes(mode);
        })
        .sort((a, b) => (CATEGORY_ORDER[a.category] || 3) - (CATEGORY_ORDER[b.category] || 3));
    }

    function loadSampleFromDashboard3() {
      localStorage.setItem(STORAGE_KEYS.D3_SELECTION, JSON.stringify(SAMPLE_D3_PRODUCTS));
      state.products = loadProductsFromStorage();
      state.selectedStepIndex = 0;
      state.activeMoment = 0;
      renderAll();
    }

    function handleAddCustomStep(event) {
      event.preventDefault();
      const category = document.getElementById('customCategorySelect').value;
      const nameInput = document.getElementById('customProductNameInput');
      const name = nameInput.value.trim();
      if (!name) return;

      const newProduct = {
        id: `custom-${Date.now()}`,
        name,
        brand: 'Personal Addition',
        category,
        image: category === 'Moisturizer' ? 'assets/product-moderate.jpg' : 'assets/product-premium.jpg',
        verifiedInstructions: '',
        isVerified: false,
        timing: category === 'Sunscreen' ? ['AM'] : ['AM', 'PM']
      };

      let customList = [];
      try {
        customList = JSON.parse(localStorage.getItem(STORAGE_KEYS.D4_CUSTOM_ITEMS) || '[]');
      } catch {}
      customList.push(newProduct);
      localStorage.setItem(STORAGE_KEYS.D4_CUSTOM_ITEMS, JSON.stringify(customList));

      state.products = loadProductsFromStorage();
      nameInput.value = '';
      renderAll();
    }

    function removeProductStep(productId) {
      state.products = state.products.filter((p) => p.id !== productId);
      // Update stored arrays if present
      try {
        const d3 = JSON.parse(localStorage.getItem(STORAGE_KEYS.D3_SELECTION) || '[]');
        if (Array.isArray(d3) && d3.length) {
          localStorage.setItem(STORAGE_KEYS.D3_SELECTION, JSON.stringify(d3.filter((p) => p.id !== productId)));
        }
        const custom = JSON.parse(localStorage.getItem(STORAGE_KEYS.D4_CUSTOM_ITEMS) || '[]');
        if (Array.isArray(custom) && custom.length) {
          localStorage.setItem(STORAGE_KEYS.D4_CUSTOM_ITEMS, JSON.stringify(custom.filter((p) => p.id !== productId)));
        }
      } catch {}

      const steps = getRoutineStepsForMode(state.mode);
      if (state.selectedStepIndex >= steps.length) {
        state.selectedStepIndex = Math.max(0, steps.length - 1);
      }
      renderAll();
    }

    function switchRoutineMode(mode) {
      state.mode = mode;
      state.selectedStepIndex = 0;
      state.activeMoment = 0;

      document.getElementById('btnAM').classList.toggle('active', mode === 'AM');
      document.getElementById('btnPM').classList.toggle('active', mode === 'PM');
      document.getElementById('btnAM').setAttribute('aria-selected', mode === 'AM');
      document.getElementById('btnPM').setAttribute('aria-selected', mode === 'PM');

      document.getElementById('routineEyebrow').textContent =
        mode === 'AM' ? 'Morning Sequence' : 'Evening Recovery Sequence';
      document.getElementById('routineHeading').textContent =
        mode === 'AM' ? 'AM Skincare Order' : 'PM Skincare Order';

      renderAll();
    }

    function selectStep(index) {
      state.selectedStepIndex = index;
      state.activeMoment = 0;
      renderAll();
    }

    function navigateStep(delta) {
      const steps = getRoutineStepsForMode(state.mode);
      if (!steps.length) return;
      const next = state.selectedStepIndex + delta;
      if (next >= 0 && next < steps.length) {
        state.selectedStepIndex = next;
        state.activeMoment = 0;
        renderAll();
      }
    }

    function restartTutorial() {
      state.selectedStepIndex = 0;
      state.activeMoment = 0;
      state.autoPlay = true;
      updateAutoPlayButton();
      renderAll();
    }

    function selectMoment(momentIdx) {
      state.activeMoment = momentIdx;
      renderInstructor();
    }

    function cycleMoment() {
      state.activeMoment = (state.activeMoment + 1) % 3;
      renderInstructor();
    }

    function toggleAutoPlay() {
      state.autoPlay = !state.autoPlay;
      updateAutoPlayButton();
    }

    function updateAutoPlayButton() {
      const btn = document.getElementById('autoplayToggleBtn');
      btn.textContent = state.autoPlay ? '❚❚ Auto-Playing Moments' : '▶ Resume Moments';
    }

    function startAutoPlayLoop() {
      if (autoPlayTimer) clearInterval(autoPlayTimer);
      autoPlayTimer = setInterval(() => {
        if (!state.autoPlay) return;
        const steps = getRoutineStepsForMode(state.mode);
        if (!steps.length) return;
        state.activeMoment = (state.activeMoment + 1) % 3;
        renderInstructor();
      }, 3400);
    }

    function getCompletionKey(mode, productId) {
      return `${mode}_${productId}`;
    }

    function toggleStepCompleted(mode, productId) {
      const key = getCompletionKey(mode, productId);
      state.completedMap[key] = !state.completedMap[key];
      saveCompletedMap();
      renderAll();
    }

    function toggleCurrentStepCompleted() {
      const steps = getRoutineStepsForMode(state.mode);
      const current = steps[state.selectedStepIndex];
      if (!current) return;
      toggleStepCompleted(state.mode, current.id);
    }

    /* ==========================================================
       LUXURY EDITORIAL SVG MOMENT ILLUSTRATIONS
       Tailored per category & moment (0: Dispense, 1: Placement, 2: Motion)
    ========================================================== */
    function buildVisualMomentSVG(category, moment) {
      const baseFaceSilhouette = `
        <defs>
          <radialGradient id="skinGlow" cx="50%" cy="45%" r="55%">
            <stop offset="0%" stop-color="#FFFDF9"/>
            <stop offset="75%" stop-color="#F2E3D3"/>
            <stop offset="100%" stop-color="#E5D1BC"/>
          </radialGradient>
          <linearGradient id="goldStroke" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#B89B70"/>
            <stop offset="100%" stop-color="#7D6445"/>
          </linearGradient>
        </defs>
        <!-- Soft Editorial Halo -->
        <circle cx="220" cy="128" r="102" fill="none" stroke="#E5D9C9" stroke-width="1.2" stroke-dasharray="4 4"/>
        <circle cx="220" cy="128" r="88" fill="#FFFEFA" opacity="0.55"/>
      `;

      // Moment 0: Measure & Dispense
      if (moment === 0) {
        if (category === 'Serum' || category === 'Toner') {
          return `
            <svg viewBox="0 0 440 250" role="img" aria-label="Dispensing 2 to 3 drops onto fingertips">
              ${baseFaceSilhouette}
              <!-- Dropper Pipette -->
              <rect x="206" y="24" width="28" height="22" rx="8" fill="#382F29"/>
              <rect x="212" y="46" width="16" height="44" rx="4" fill="#FFFEFA" stroke="#B89B70" stroke-width="1.5"/>
              <path d="M216 90 L224 90 L221 106 L219 106 Z" fill="#FFFEFA" stroke="#B89B70" stroke-width="1.4"/>
              <!-- Animated Golden Drops -->
              <path class="anim-drop" d="M220 116 C220 116 227 126 227 131 C227 135 224 138 220 138 C216 138 213 135 213 131 C213 126 220 116 220 116 Z" fill="#B89B70"/>
              <!-- Receiving Palm / Fingertips -->
              <path class="anim-hand" d="M158 176 C178 164 205 162 225 164 C248 166 268 172 284 182 C266 196 238 202 208 200 C184 198 168 190 158 176 Z" fill="url(#skinGlow)" stroke="#382F29" stroke-width="1.5"/>
              <text x="220" y="226" text-anchor="middle" fill="#382F29" font-family="Inter, sans-serif" font-size="11" font-weight="500">
                ${category === 'Serum' ? '2–3 Drops onto Clean Fingertips' : '3–4 Drops Warmed Between Palms'}
              </text>
            </svg>
          `;
        }

        if (category === 'Sunscreen') {
          return `
            <svg viewBox="0 0 440 250" role="img" aria-label="Two-finger sunscreen measurement">
              ${baseFaceSilhouette}
              <!-- Two Fingers Silhouette -->
              <rect x="194" y="62" width="18" height="118" rx="9" fill="url(#skinGlow)" stroke="#382F29" stroke-width="1.5"/>
              <rect x="222" y="54" width="18" height="126" rx="9" fill="url(#skinGlow)" stroke="#382F29" stroke-width="1.5"/>
              <!-- Two Sunscreen Ribbons -->
              <rect class="anim-pulse" x="200" y="74" width="6" height="74" rx="3" fill="#B89B70"/>
              <rect class="anim-pulse" x="228" y="68" width="6" height="80" rx="3" fill="#B89B70"/>
              <text x="220" y="216" text-anchor="middle" fill="#382F29" font-family="Inter, sans-serif" font-size="11" font-weight="500">
                Two-Finger Length Rule for Full Face &amp; Neck
              </text>
            </svg>
          `;
        }

        // Cleanser / Moisturizer dollop
        return `
          <svg viewBox="0 0 440 250" role="img" aria-label="Dispensing a pearl or dime-sized dollop">
            ${baseFaceSilhouette}
            <!-- Stylized Hand Contour -->
            <path d="M148 164 C174 148 212 146 246 152 C268 156 286 164 296 174 C274 190 242 196 206 194 C178 192 158 182 148 164 Z" fill="url(#skinGlow)" stroke="#382F29" stroke-width="1.5"/>
            <!-- Cream / Gel Dollop -->
            <path class="anim-pulse" d="M220 116 C224 128 238 134 238 145 C238 153 230 158 220 158 C210 158 202 153 202 145 C202 134 216 128 220 116 Z" fill="#FFFEFA" stroke="#B89B70" stroke-width="1.8"/>
            <text x="220" y="220" text-anchor="middle" fill="#382F29" font-family="Inter, sans-serif" font-size="11" font-weight="500">
              ${category === 'Cleanser' ? 'Dime-Sized Amount + Lukewarm Water' : 'Pearl-Sized Scoop Warmed on Fingertips'}
            </text>
          </svg>
        `;
      }

      // Portrait Outline for Moments 1 & 2
      const portraitOutline = `
        <!-- Neck & Shoulders -->
        <path d="M196 168 L196 198 C172 204 156 214 148 226 L292 226 C284 214 268 204 244 198 L244 168" fill="url(#skinGlow)" stroke="#382F29" stroke-width="1.4"/>
        <!-- Face Oval -->
        <path d="M174 102 C174 66 194 46 220 46 C246 46 266 66 266 102 C266 142 246 174 220 174 C194 174 174 142 174 102 Z" fill="url(#skinGlow)" stroke="#382F29" stroke-width="1.5"/>
        <!-- Serene Closed Eyes & Brows -->
        <path d="M190 92 Q200 87 210 91" fill="none" stroke="#88796D" stroke-width="1.3" stroke-linecap="round"/>
        <path d="M230 91 Q240 87 250 92" fill="none" stroke="#88796D" stroke-width="1.3" stroke-linecap="round"/>
        <path d="M192 101 Q200 105 208 101" fill="none" stroke="#382F29" stroke-width="1.3" stroke-linecap="round"/>
        <path d="M232 101 Q240 105 248 101" fill="none" stroke="#382F29" stroke-width="1.3" stroke-linecap="round"/>
        <!-- Nose & Lips -->
        <path d="M220 102 L217 122 Q220 125 224 122" fill="none" stroke="#88796D" stroke-width="1.2" stroke-linecap="round"/>
        <path d="M209 142 Q220 146 231 142" fill="none" stroke="#382F29" stroke-width="1.4" stroke-linecap="round"/>
      `;

      // Moment 1: 5-Point Facial Placement Zones
      if (moment === 1) {
        return `
          <svg viewBox="0 0 440 250" role="img" aria-label="5-point facial placement zones">
            ${baseFaceSilhouette}
            ${portraitOutline}
            <!-- Illuminated 5 Placement Dots -->
            <circle class="anim-pulse" cx="220" cy="70" r="7" fill="#B89B70"/>
            <circle class="anim-pulse" cx="192" cy="122" r="7" fill="#B89B70"/>
            <circle class="anim-pulse" cx="248" cy="122" r="7" fill="#B89B70"/>
            <circle class="anim-pulse" cx="220" cy="115" r="5" fill="#B89B70"/>
            <circle class="anim-pulse" cx="220" cy="158" r="6" fill="#B89B70"/>

            <!-- Callout Labels -->
            <line x1="227" y1="70" x2="294" y2="62" stroke="#88796D" stroke-width="1"/>
            <text x="299" y="65" fill="#382F29" font-family="Inter, sans-serif" font-size="10.5" font-weight="500">Forehead</text>

            <line x1="255" y1="122" x2="298" y2="122" stroke="#88796D" stroke-width="1"/>
            <text x="303" y="125" fill="#382F29" font-family="Inter, sans-serif" font-size="10.5" font-weight="500">Both Cheeks</text>

            <line x1="226" y1="158" x2="294" y2="166" stroke="#88796D" stroke-width="1"/>
            <text x="299" y="169" fill="#382F29" font-family="Inter, sans-serif" font-size="10.5" font-weight="500">Chin &amp; Jaw</text>
          </svg>
        `;
      }

      // Moment 2: Directional Application & Massage Strokes
      if (category === 'Cleanser') {
        return `
          <svg viewBox="0 0 440 250" role="img" aria-label="Gentle circular cleansing massage motion">
            ${baseFaceSilhouette}
            ${portraitOutline}
            <!-- Circular Massage Loops on Cheeks & Forehead -->
            <circle class="anim-stroke" cx="193" cy="122" r="14" fill="none" stroke="#B89B70" stroke-width="2"/>
            <circle class="anim-stroke" cx="247" cy="122" r="14" fill="none" stroke="#B89B70" stroke-width="2"/>
            <ellipse class="anim-stroke" cx="220" cy="70" rx="22" ry="9" fill="none" stroke="#B89B70" stroke-width="2"/>
            <text x="220" y="242" text-anchor="middle" fill="#382F29" font-family="Inter, sans-serif" font-size="11" font-weight="500">
              Light Circular Fingertip Motion (30–45 Seconds)
            </text>
          </svg>
        `;
      }

      if (category === 'Serum' || category === 'Toner') {
        return `
          <svg viewBox="0 0 440 250" role="img" aria-label="Gentle pressing and tapping absorption">
            ${baseFaceSilhouette}
            ${portraitOutline}
            <!-- Soft Pressing Rings -->
            <circle class="anim-pulse" cx="192" cy="122" r="16" fill="none" stroke="#B89B70" stroke-width="1.8"/>
            <circle class="anim-pulse" cx="248" cy="122" r="16" fill="none" stroke="#B89B70" stroke-width="1.8"/>
            <path class="anim-stroke" d="M196 72 L244 72" stroke="#B89B70" stroke-width="2" stroke-linecap="round"/>
            <text x="220" y="242" text-anchor="middle" fill="#382F29" font-family="Inter, sans-serif" font-size="11" font-weight="500">
              Press &amp; Pat Gently — Never Pull or Rub Harshly
            </text>
          </svg>
        `;
      }

      // Moisturizer / Sunscreen upward outward sweep
      return `
        <svg viewBox="0 0 440 250" role="img" aria-label="Upward and outward smoothing strokes">
          ${baseFaceSilhouette}
          ${portraitOutline}
          <!-- Upward & Outward Sweep Arrows -->
          <path class="anim-stroke" d="M206 146 Q188 134 184 110" fill="none" stroke="#B89B70" stroke-width="2.2" stroke-linecap="round"/>
          <path class="anim-stroke" d="M234 146 Q252 134 256 110" fill="none" stroke="#B89B70" stroke-width="2.2" stroke-linecap="round"/>
          <path class="anim-stroke" d="M220 76 L190 66" fill="none" stroke="#B89B70" stroke-width="2" stroke-linecap="round"/>
          <path class="anim-stroke" d="M220 76 L250 66" fill="none" stroke="#B89B70" stroke-width="2" stroke-linecap="round"/>
          <path class="anim-stroke" d="M220 206 L220 182" fill="none" stroke="#B89B70" stroke-width="2" stroke-linecap="round"/>
          <text x="220" y="242" text-anchor="middle" fill="#382F29" font-family="Inter, sans-serif" font-size="11" font-weight="500">
            ${category === 'Sunscreen' ? 'Smooth Evenly Across Face, Ears & Neck' : 'Sweep Outward & Upward to Seal Hydration'}
          </text>
        </svg>
      `;
    }

    function renderRoutineList() {
      const container = document.getElementById('routineListContainer');
      const steps = getRoutineStepsForMode(state.mode);
      document.getElementById('stepCountBadge').textContent = `${steps.length} ${steps.length === 1 ? 'Step' : 'Steps'}`;

      if (!steps.length) {
        container.innerHTML = `
          <div class="empty-state-box">
            <h3>No ${state.mode === 'AM' ? 'Morning' : 'Night'} Products Selected Yet</h3>
            <p>
              Your personalized routine automatically pulls the products you select in Dashboard 3 (Product Recommendations). Select products there or load a sample ritual below to preview the instructor.
            </p>
            <div class="empty-actions">
              <a href="index.html" class="primary-button">Go to Dashboard 3 Recommendations →</a>
              <button type="button" class="secondary-button" onclick="loadSampleFromDashboard3()">
                Load Sample Selection
              </button>
            </div>
          </div>
        `;
        return;
      }

      container.innerHTML = steps
        .map((product, index) => {
          const isSelected = index === state.selectedStepIndex;
          const isDone = Boolean(state.completedMap[getCompletionKey(state.mode, product.id)]);
          const guide = CATEGORY_GUIDANCE[product.category] || CATEGORY_GUIDANCE.Serum;

          return `
            <article
              class="routine-card ${isSelected ? 'active-step' : ''} ${isDone ? 'completed-step' : ''}"
              onclick="selectStep(${index})"
            >
              <div class="product-thumb">
                <img
                  src="${product.image}"
                  alt="${product.name}"
                  onerror="this.src='data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2264%22 height=%2264%22><rect width=%2264%22 height=%2264%22 fill=%22%23EDE3D5%22/><text x=%2232%22 y=%2237%22 font-size=%2218%22 text-anchor=%22middle%22 fill=%22%23382F29%22 font-family=%22Georgia%22>✦</text></svg>'"
                />
              </div>

              <div>
                <div class="step-meta-top">
                  <span class="step-order-pill">Step 0${index + 1}</span>
                  <span class="step-category-tag">${product.category} • ${state.mode}</span>
                </div>
                <h3 class="product-title">${product.name}</h3>
                <p class="product-brand">${product.brand}</p>
                <span class="product-note">${guide.note}</span>
              </div>

              <div class="card-actions" onclick="event.stopPropagation()">
                <input
                  type="checkbox"
                  class="routine-checkbox"
                  ${isDone ? 'checked' : ''}
                  aria-label="Mark ${product.name} completed"
                  onchange="toggleStepCompleted('${state.mode}', '${product.id}')"
                />
                <button
                  type="button"
                  class="remove-step-btn"
                  title="Remove from routine"
                  onclick="removeProductStep('${product.id}')"
                >
                  Remove
                </button>
              </div>
            </article>
          `;
        })
        .join('');
    }

    function renderInstructor() {
      const steps = getRoutineStepsForMode(state.mode);
      const prevBtn = document.getElementById('prevStepBtn');
      const nextBtn = document.getElementById('nextStepBtn');
      const completeBtn = document.getElementById('markCompletedBtn');

      if (!steps.length) {
        document.getElementById('instructorStepCounter').textContent = '0 of 0';
        document.getElementById('instructorGreeting').textContent =
          'Select products in Dashboard 3 (or load the sample ritual) to unlock your interactive visual application guide.';
        document.getElementById('guideProductName').textContent = 'No Product Loaded';
        document.getElementById('guideSourceTag').textContent = 'Awaiting Selection';
        document.getElementById('guideInstructionText').textContent =
          'Once products are selected, each step will demonstrate dispensing, facial placement, and massage motions.';
        document.getElementById('guideQuantity').textContent = '—';
        document.getElementById('guideWaitTime').textContent = '—';
        document.getElementById('guideSafetyNote').textContent = '—';
        document.getElementById('illustrationCanvas').innerHTML = buildVisualMomentSVG('Moisturizer', 0);
        prevBtn.disabled = true;
        nextBtn.disabled = true;
        completeBtn.disabled = true;
        return;
      }

      const current = steps[state.selectedStepIndex] || steps[0];
      const guide = CATEGORY_GUIDANCE[current.category] || CATEGORY_GUIDANCE.Serum;
      const isDone = Boolean(state.completedMap[getCompletionKey(state.mode, current.id)]);

      document.getElementById('instructorStepCounter').textContent =
        `Step ${state.selectedStepIndex + 1} of ${steps.length}`;

      document.getElementById('instructorGreeting').textContent =
        state.mode === 'AM'
          ? `Welcome to your morning skincare lesson. Step ${state.selectedStepIndex + 1} focuses on ${current.name} (${current.category}) to prep and protect your skin.`
          : `Welcome to your evening skincare lesson. Step ${state.selectedStepIndex + 1} guides you through applying ${current.name} (${current.category}) for overnight recovery.`;

      // Update Moment Tabs & Caption
      for (let i = 0; i < 3; i++) {
        document.getElementById(`momentTab${i}`).classList.toggle('active', state.activeMoment === i);
        document.getElementById(`momentTabLabel${i}`).textContent = guide.moments[i];
      }

      document.getElementById('momentBadgeText').textContent =
        guide.momentDescriptions[state.activeMoment];

      document.getElementById('illustrationCanvas').innerHTML =
        buildVisualMomentSVG(current.category, state.activeMoment);

      // Product Instructions (Verified vs General Guidance)
      document.getElementById('guideProductName').textContent = current.name;
      document.getElementById('guideSourceTag').textContent =
        current.isVerified ? 'Verified Product Usage' : 'General Guidance';
      document.getElementById('guideInstructionText').textContent =
        current.isVerified ? current.verifiedInstructions : guide.defaultHowTo;

      document.getElementById('guideQuantity').textContent = guide.quantity;
      document.getElementById('guideWaitTime').textContent = guide.waitTime;
      document.getElementById('guideSafetyNote').textContent = guide.note;

      prevBtn.disabled = state.selectedStepIndex === 0;
      nextBtn.disabled = state.selectedStepIndex >= steps.length - 1;
      completeBtn.disabled = false;

      completeBtn.classList.toggle('is-done', isDone);
      completeBtn.textContent = isDone ? '✓ Completed Today' : '✓ Mark Step Completed';
    }

    function renderTracker() {
      const amSteps = getRoutineStepsForMode('AM');
      const pmSteps = getRoutineStepsForMode('PM');

      const amDone = amSteps.filter((p) => state.completedMap[getCompletionKey('AM', p.id)]).length;
      const pmDone = pmSteps.filter((p) => state.completedMap[getCompletionKey('PM', p.id)]).length;

      const totalSteps = amSteps.length + pmSteps.length;
      const totalDone = amDone + pmDone;
      const pct = totalSteps ? Math.round((totalDone / totalSteps) * 100) : 0;

      document.getElementById('dailyPctText').textContent = `${pct}%`;
      document.getElementById('dailyProgressBar').style.width = `${pct}%`;
      document.getElementById('amStatText').textContent = `${amDone} / ${amSteps.length} Done`;
      document.getElementById('pmStatText').textContent = `${pmDone} / ${pmSteps.length} Done`;
      document.getElementById('pendingStatText').textContent = `${Math.max(0, totalSteps - totalDone)} Steps`;

      const syncText = document.getElementById('syncStatusText');
      syncText.textContent = state.products.length
        ? `${state.products.length} Products Synced`
        : 'Awaiting Dashboard 3 Selection';
    }

    function renderAll() {
      renderRoutineList();
      renderInstructor();
      renderTracker();
    }

    // Initialize Dashboard 4
    (function init() {
      state.products = loadProductsFromStorage();
      state.completedMap = loadCompletedMap();
      renderAll();
      startAutoPlayLoop();
    })();
