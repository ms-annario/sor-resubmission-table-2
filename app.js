/**
 * Tender Comparison — Standalone Interactive Application
 */
(function () {
  const COMMENTS_STORAGE_KEY = 'sor_tender_comparison_comments_v1';
  const SETTINGS_STORAGE_KEY = 'sor_tender_comparison_settings_v1';

  const state = {
    selectedTenderers: TENDERERS.map((t) => t.id),
    crossBasis: 'median',                  // 'median' | 'mean' | 'min'
    threshold: 10,                         // Variance threshold (± %)
    splitTenderers: {},
    activeCommentItem: null,               // itemId | null
    tendererMenuOpen: false,               // tenderer dropdown open?
    viewMode: 'latest',                    // 'latest' (compare tenderers) | 'all' (one tenderer's history)
    savedSelection: null,                  // tenderer selection to restore when leaving 'all'
    comments: {}                           // itemId -> [{ id, text }]
  };

  try {
    const saved = JSON.parse(localStorage.getItem(COMMENTS_STORAGE_KEY) || '{}');
    if (saved && typeof saved === 'object') {
      state.comments = saved;
    }
  } catch (e) {}

  // Restore saved settings (view, variance basis, threshold, tenderer selection)
  try {
    const s = JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY) || 'null');
    if (s && typeof s === 'object') {
      const validIds = (ids) => Array.isArray(ids)
        ? ids.filter((id) => TENDERERS.some((t) => t.id === id))
        : [];
      if (['median', 'mean', 'min'].includes(s.crossBasis)) state.crossBasis = s.crossBasis;
      if (Number.isFinite(s.threshold) && s.threshold >= 1 && s.threshold <= 100) state.threshold = s.threshold;
      const sel = validIds(s.selectedTenderers);
      if (sel.length > 0) state.selectedTenderers = sel;
      if (s.viewMode === 'all') {
        const saved = validIds(s.savedSelection);
        state.viewMode = 'all';
        state.savedSelection = saved.length > 0 ? saved : TENDERERS.map((t) => t.id);
      }
    }
  } catch (e) {}

  /* ---- Save: settings + comments go to this browser's localStorage when the user clicks Save ---- */
  function getSettingsSnapshot() {
    return {
      crossBasis: state.crossBasis,
      threshold: state.threshold,
      viewMode: state.viewMode,
      selectedTenderers: state.selectedTenderers,
      savedSelection: state.savedSelection
    };
  }

  function getSaveJson() {
    return JSON.stringify({ settings: getSettingsSnapshot(), comments: state.comments });
  }

  let lastSavedJson = null;
  let lastSavedAt = null;
  let saveError = false;

  function hasUnsavedChanges() {
    return lastSavedJson !== null && getSaveJson() !== lastSavedJson;
  }

  function renderSaveStatus() {
    const el = document.getElementById('save-status');
    if (!el) return;
    const dirty = hasUnsavedChanges();
    const time = lastSavedAt
      ? lastSavedAt.toLocaleTimeString('en-SG', { hour: 'numeric', minute: '2-digit' })
      : '';
    let statusHtml;
    if (saveError) {
      statusHtml = `<span class="inline-flex items-center gap-1 text-rose-600" title="Changes could not be saved in this browser (storage may be full or blocked).">
        <svg class="w-3.5 h-3.5" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M10 6v5"/><path d="M10 14h.01"/><circle cx="10" cy="10" r="7"/></svg>Couldn’t save</span>`;
    } else if (dirty) {
      statusHtml = `<span class="inline-flex items-center gap-1.5 text-amber-700"><span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span>Unsaved changes</span>`;
    } else if (lastSavedAt) {
      statusHtml = `<span class="inline-flex items-center gap-1 text-emerald-700">
        <svg class="w-3.5 h-3.5" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 10.5 3 3 7-7"/></svg>Saved · ${time}</span>`;
    } else {
      statusHtml = `<span class="text-slate-400">No unsaved changes</span>`;
    }
    const btnCls = dirty
      ? 'bg-slate-900 text-white hover:bg-slate-700 border-slate-900'
      : 'bg-white text-slate-400 border-slate-200 cursor-default';
    el.innerHTML = `
      <span role="status" aria-live="polite">${statusHtml}</span>
      <button type="button" id="save-btn" ${dirty ? '' : 'disabled'}
        class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[12px] font-semibold transition-colors ${btnCls}"
        title="Save settings and comments (Ctrl/⌘+S)">
        <svg class="w-3.5 h-3.5" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 3.5h9l3 3v10h-12z"/><path d="M7 3.5v4h6v-4"/><path d="M7 16.5v-5h6v5"/></svg>
        Save
      </button>
    `;
  }

  function saveNow() {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(getSettingsSnapshot()));
      localStorage.setItem(COMMENTS_STORAGE_KEY, JSON.stringify(state.comments));
    } catch (e) {
      saveError = true;
      renderSaveStatus();
      return;
    }
    saveError = false;
    lastSavedJson = getSaveJson();
    lastSavedAt = new Date();
    renderSaveStatus();
  }

  function updateSaveState() {
    // First render: the loaded state is the saved baseline
    if (lastSavedJson === null) lastSavedJson = getSaveJson();
    renderSaveStatus();
  }

  document.addEventListener('click', e => {
    if (e.target.closest('#save-btn')) saveNow();
  });
  document.addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      if (hasUnsavedChanges()) saveNow();
    }
  });
  window.addEventListener('beforeunload', e => {
    if (hasUnsavedChanges()) {
      e.preventDefault();
      e.returnValue = '';
    }
  });

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* =========================================================================
   * Helpers & Analytics
   * ========================================================================= */
  function getAvailableSteps(tendererId) {
    return TENDERER_STEPS[tendererId] || STEPS;
  }

  function getLatestStep(tendererId) {
    const steps = getAvailableSteps(tendererId);
    return steps[steps.length - 1];
  }

  function getVisibleTenderers() {
    return TENDERERS.filter((t) => state.selectedTenderers.includes(t.id));
  }

  // Tenderers used for Median / Mean / Min Price. In All Submissions view, benchmark
  // against the Latest-view selection plus anyone added here, so a tenderer viewed
  // on its own is not compared only with itself.
  function getBenchmarkTenderers() {
    const ids = state.viewMode === 'all' && state.savedSelection
      ? [...new Set([...state.savedSelection, ...state.selectedTenderers])]
      : state.selectedTenderers;
    return TENDERERS.filter((t) => ids.includes(t.id));
  }

  // All Submissions view: every selected tenderer is shown with all its submissions expanded
  function expandSelectedTenderers() {
    const split = {};
    state.selectedTenderers.forEach((id) => {
      const avail = getAvailableSteps(id);
      if (avail.length > 1) split[id] = [...avail];
    });
    state.splitTenderers = split;
  }

  function enterAllSubmissionsView() {
    if (state.viewMode !== 'all') state.savedSelection = [...state.selectedTenderers];
    const pool = TENDERERS.filter((t) => state.selectedTenderers.includes(t.id));
    const pick = pool.find((t) => getAvailableSteps(t.id).length > 1) || pool[0] || TENDERERS[0];
    state.viewMode = 'all';
    state.selectedTenderers = [pick.id];
  }

  function enterLatestView() {
    state.viewMode = 'latest';
    if (state.savedSelection && state.savedSelection.length > 0) {
      state.selectedTenderers = [...state.savedSelection];
    }
    state.savedSelection = null;
    state.splitTenderers = {};
  }

  function isTendererSplit(tendererId) {
    const sel = state.splitTenderers[tendererId];
    return Array.isArray(sel) && sel.length > 0;
  }

  function getDisplayedSteps(tendererId) {
    const avail = getAvailableSteps(tendererId);
    if (isTendererSplit(tendererId)) {
      const sel = state.splitTenderers[tendererId];
      const filtered = avail.filter((s) => sel.includes(s));
      return filtered.length > 0 ? filtered : [avail[avail.length - 1]];
    }
    return [avail[avail.length - 1]];
  }

  // Data keys are R0..R4 with R0 = the original submission. Resubmissions are
  // numbered from 0 for display: R1 -> "Resubmission 0", R2 -> "Resubmission 1", ...
  function getResubNumber(step) {
    return Number(step.replace('R', '')) - 1;
  }

  function getStepDisplayName(step) {
    return step === 'R0' ? 'Original' : `Resubmission ${getResubNumber(step)}`;
  }

  function getStepShortName(step) {
    return step === 'R0' ? 'Orig' : `R${getResubNumber(step)}`;
  }

  // Raw value as submitted: a number, 'NA', or null/'' (blank)
  function getRawRate(tenderer, itemId, step, specKey) {
    return tenderer.rates[itemId][step][specKey];
  }

  function isValidRate(raw) {
    return typeof raw === 'number' && Number.isFinite(raw);
  }

  function getInvalidKind(raw) {
    if (isValidRate(raw)) return null;
    return typeof raw === 'string' && raw.trim().toUpperCase() === 'NA' ? 'NA' : 'Blank';
  }

  // Numeric rate, or null when the input is NA / blank.
  // BASKET sums the valid SPN/DP/TPN values only.
  function getRate(tenderer, itemId, step, specKey) {
    if (specKey === 'BASKET') {
      return SPECS.reduce((acc, sp) => {
        const v = getRawRate(tenderer, itemId, step, sp);
        return acc + (isValidRate(v) ? v : 0);
      }, 0);
    }
    const raw = getRawRate(tenderer, itemId, step, specKey);
    return isValidRate(raw) ? raw : null;
  }

  function getSubmissionEdit(tendererId, itemId, step, specKey) {
    const e = (typeof SUBMISSION_EDITS !== 'undefined' && SUBMISSION_EDITS[tendererId]) || {};
    return (((e[itemId] || {})[step] || {})[specKey]) || null;
  }

  function formatRate(val) {
    if (Math.abs(val - Math.round(val)) < 0.05) {
      return Math.round(val).toLocaleString('en-SG');
    }
    return val.toFixed(1);
  }

  function formatCurrency(val) {
    if (Math.abs(val - Math.round(val)) < 0.05) {
      return `S$${Math.round(val).toLocaleString('en-SG')}`;
    }
    return `S$${val.toLocaleString('en-SG', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`;
  }

  function formatBasisDiff(diff) {
    if (Math.abs(diff) < 0.05) return '$0';
    const sign = diff > 0 ? '+' : '-';
    const abs = Math.abs(diff);
    if (Math.abs(abs - Math.round(abs)) < 0.05) {
      return `${sign}$${Math.round(abs).toLocaleString('en-SG')}`;
    }
    return `${sign}$${abs.toLocaleString('en-SG', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`;
  }

  function formatBasisPct(pct) {
    const rounded = Math.round(pct * 10) / 10;
    if (Math.abs(rounded) < 0.05) return '0.0%';
    return rounded > 0 ? `+${rounded.toFixed(1)}%` : `${rounded.toFixed(1)}%`;
  }

  function getTendererStepSummary(tenderer) {
    const avail = getAvailableSteps(tenderer.id);
    const origTotal = BOQ_ITEMS.reduce((acc, it) => acc + getRate(tenderer, it.id, 'R0', 'BASKET'), 0);
    const totalsByStep = {};
    const deltasByStep = {};
    const missingByStep = {};
    const countMissing = (s) => BOQ_ITEMS.reduce((acc, it) => acc + SPECS.filter(
      (sp) => !isValidRate(getRawRate(tenderer, it.id, s, sp))
    ).length, 0);
    const origMissing = countMissing('R0');
    avail.forEach((s) => {
      const total = BOQ_ITEMS.reduce((acc, it) => acc + getRate(tenderer, it.id, s, 'BASKET'), 0);
      totalsByStep[s] = total;
      missingByStep[s] = countMissing(s);
      // A total with NA / Blank rates is incomplete, so its % change is not meaningful
      deltasByStep[s] = (missingByStep[s] > 0 || origMissing > 0 || origTotal <= 0)
        ? null
        : ((total - origTotal) / origTotal) * 100;
    });
    return { totalsByStep, deltasByStep, missingByStep };
  }

  function getCrossRef(itemId, specKey, visibleTenderers) {
    const vals = visibleTenderers
      .map((t) => getRate(t, itemId, getLatestStep(t.id), specKey))
      .filter((v) => v !== null);
    if (vals.length === 0) return { val: 0, label: 'Med', min: null };
    const min = Math.min(...vals);
    if (state.crossBasis === 'mean') {
      return { val: vals.reduce((a, b) => a + b, 0) / vals.length, label: 'Mean', min };
    }
    if (state.crossBasis === 'min') {
      return { val: min, label: 'Min', min };
    }
    const sorted = [...vals].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    const med = sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
    return { val: med, label: 'Med', min };
  }

  /**
   * Cell highlighting (mutually exclusive):
   *   red    = above threshold     green  = below threshold
   *   grey   = within threshold    yellow = invalid input (NA / Blank)
   * Symbols:
   *   star    = minimum value among the tenderers' latest submissions
   *   warning = NA | Blank | name edited | unit edited | unexpected decrease
   *     (unexpected decrease: the new value is below the threshold (green) AND
   *      lower than the tenderer's lowest previous acceptable value, i.e. a value
   *      within or below the threshold)
   * Comparison arrows are not shown.
   */
  const ZONE_STYLES = {
    red:    { cellBg: '#fee2e2', valueColor: '#7f1d1d', label: 'Above threshold' },
    green:  { cellBg: '#dcfce7', valueColor: '#14532d', label: 'Below threshold' },
    grey:   { cellBg: '#f1f5f9', valueColor: '#0f172a', label: 'Within threshold' },
    yellow: { cellBg: '#fef9c3', valueColor: '#854d0e', label: 'Invalid input (NA / Blank)' }
  };

  function getThresholdLimits(refVal) {
    const threshold = Math.max(1, Number(state.threshold) || 10);
    return {
      lowerLimit: refVal * (1 - threshold / 100),
      upperLimit: refVal * (1 + threshold / 100)
    };
  }

  function getCellAnalysis(tenderer, itemId, step, specKey, crossRef) {
    const raw = getRawRate(tenderer, itemId, step, specKey);
    const invalidKind = getInvalidKind(raw);
    const val = invalidKind ? null : raw;
    const { lowerLimit, upperLimit } = getThresholdLimits(crossRef.val);
    const warnings = [];

    let zone = 'grey';
    if (invalidKind) {
      zone = 'yellow';
      warnings.push(invalidKind);
    } else if (val < lowerLimit - 1e-6) {
      zone = 'green';
    } else if (val > upperLimit + 1e-6) {
      zone = 'red';
    }

    const edit = getSubmissionEdit(tenderer.id, itemId, step, specKey);
    if (edit && edit.name) warnings.push('name edited');
    if (edit && edit.unit) warnings.push('unit edited');

    // Unexpected decrease vs the lowest previous acceptable value
    let prevAcceptableMin = null;
    if (val !== null) {
      const steps = getAvailableSteps(tenderer.id);
      const idx = steps.indexOf(step);
      steps.slice(0, Math.max(0, idx)).forEach((s) => {
        const pv = getRate(tenderer, itemId, s, specKey);
        if (pv !== null && pv <= upperLimit + 1e-6) {
          prevAcceptableMin = prevAcceptableMin === null ? pv : Math.min(prevAcceptableMin, pv);
        }
      });
      if (zone === 'green' && prevAcceptableMin !== null && val < prevAcceptableMin - 1e-6) {
        warnings.push('unexpected decrease');
      }
    }

    const isMin = val !== null
      && step === getLatestStep(tenderer.id)
      && crossRef.min !== null
      && Math.abs(val - crossRef.min) < 1e-6;

    return {
      raw, val, invalidKind, zone, ...ZONE_STYLES[zone], originalName: getOriginalItemName(itemId, specKey),
      warnings, isMin, edit, prevAcceptableMin, lowerLimit, upperLimit
    };
  }

  // Original BOQ description / unit (what tenderers were asked to price)
  const ORIGINAL_UNIT = 'S$/Day';
  function getOriginalItemName(itemId, specKey) {
    const item = BOQ_ITEMS.find((i) => i.id === itemId);
    return item ? `${specKey} Isolator ${item.capacity}` : specKey;
  }

  function getWarningDetail(w, a) {
    if (w === 'NA') return 'Tenderer entered NA instead of a rate';
    if (w === 'Blank') return 'Rate left blank';
    if (w === 'name edited') return `Item name: "${a.originalName}" (original) → "${a.edit.name}"`;
    if (w === 'unit edited') return `Unit: ${ORIGINAL_UNIT} (original) → ${a.edit.unit}`;
    if (w === 'unexpected decrease') return `Dropped below the threshold (under S$${formatRate(a.lowerLimit)}) and below the previous acceptable minimum (S$${formatRate(a.prevAcceptableMin)})`;
    return w;
  }

  function buildWarningChips(a) {
    return a.warnings.map((w) => `
      <span class="inline-flex items-center gap-0.5 text-amber-700 text-[9.5px] font-semibold leading-tight whitespace-nowrap" title="${escapeHtml(getWarningDetail(w, a))}"><span aria-hidden="true">⚠</span>${w}</span>
    `).join('');
  }

  /* =========================================================================
   * 1. Render Toolbar Controls
   * ========================================================================= */
  function renderControls() {
    const filterBar = document.getElementById('tenderer-filter-bar');
    const allSelected = TENDERERS.every((t) => state.selectedTenderers.includes(t.id));
    const someSelected = !allSelected && state.selectedTenderers.length > 0;

    const selCount = state.selectedTenderers.length;
    const isAllView = state.viewMode === 'all';
    const summary = allSelected
      ? `All (${TENDERERS.length})`
      : (selCount === 1
          ? TENDERERS.find((t) => t.id === state.selectedTenderers[0]).shortName
          : `${selCount} of ${TENDERERS.length}`);
    const menuOpen = Boolean(state.tendererMenuOpen);

    const multiMenuHtml = `
        <label
          title="${allSelected ? 'Deselect down to 1 tenderer' : 'Select all tenderers'}"
          class="flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-slate-800 cursor-pointer select-none hover:bg-slate-50"
        >
          <input
            type="checkbox"
            data-select-all="true"
            ${allSelected ? 'checked' : ''}
            class="rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-3.5 h-3.5"
          />
          <span>Select All</span>
        </label>
        <div class="my-1 h-px bg-slate-100" aria-hidden="true"></div>
        <div class="max-h-72 overflow-y-auto">
          ${TENDERERS.map((t) => {
            const checked = state.selectedTenderers.includes(t.id);
            return `
              <label class="flex items-center gap-2 px-3 py-1.5 text-xs cursor-pointer select-none hover:bg-slate-50 ${
                checked ? 'text-slate-900 font-medium' : 'text-slate-500'
              }">
                <input
                  type="checkbox"
                  data-tenderer-chk="${t.id}"
                  ${checked ? 'checked' : ''}
                  class="rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-3.5 h-3.5"
                />
                <span class="flex-1">${t.shortName}</span>
                ${isAllView ? `<span class="text-[10px] font-normal text-slate-400 tabular-nums">${(() => { const n = getAvailableSteps(t.id).length; return n === 1 ? 'Original only' : (n === 2 ? 'Orig + R0' : `Orig + R0–R${n - 2}`); })()}</span>` : ''}
              </label>
            `;
          }).join('')}
        </div>
    `;
    filterBar.innerHTML = `
      <span class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Tenderers</span>
      <button
        type="button"
        id="tenderer-menu-btn"
        aria-label="Tenderers: ${summary}"
        aria-haspopup="listbox"
        aria-expanded="${menuOpen}"
        class="inline-flex items-center justify-between gap-2 min-w-[150px] px-2.5 py-1 rounded-lg border text-xs font-semibold bg-white shadow-2xs transition-colors cursor-pointer ${
          menuOpen ? 'border-blue-500 ring-2 ring-blue-100 text-slate-900' : 'border-slate-300 text-slate-700 hover:border-slate-400'
        }"
      >
        <span class="tabular-nums">${summary}</span>
        <svg class="w-3.5 h-3.5 text-slate-400 transition-transform ${menuOpen ? 'rotate-180' : ''}" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 8 4 4 4-4"/></svg>
      </button>
      <div
        id="tenderer-menu"
        role="listbox"
        aria-multiselectable="true"
        aria-label="Tenderers"
        class="${menuOpen ? '' : 'hidden'} absolute right-0 top-full mt-1.5 z-50 ${isAllView ? 'w-64' : 'w-56'} bg-white border border-slate-200 rounded-xl shadow-tooltip py-1.5"
      >
        ${multiMenuHtml}
      </div>
    `;

    const menuBtn = document.getElementById('tenderer-menu-btn');
    menuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      state.tendererMenuOpen = !state.tendererMenuOpen;
      renderControls();
    });

    const selectAllChk = filterBar.querySelector('[data-select-all]');
    if (selectAllChk) {
      selectAllChk.indeterminate = someSelected;
      selectAllChk.addEventListener('change', (e) => {
        state.selectedTenderers = e.target.checked
          ? TENDERERS.map((t) => t.id)
          : [TENDERERS[0].id];
        renderAll();
      });
    }

    filterBar.querySelectorAll('[data-tenderer-chk]').forEach((chk) => {
      chk.addEventListener('change', (e) => {
        const id = chk.getAttribute('data-tenderer-chk');
        if (e.target.checked) {
          if (!state.selectedTenderers.includes(id)) state.selectedTenderers.push(id);
        } else {
          if (state.selectedTenderers.length <= 1) {
            e.target.checked = true;
            return;
          }
          state.selectedTenderers = state.selectedTenderers.filter((x) => x !== id);
        }
        renderAll();
      });
    });

    // Row 2: Variance Basis & Threshold
    const varianceRow = document.getElementById('variance-toolbar-row');
    varianceRow.innerHTML = `
      <div class="flex flex-wrap items-center gap-4">
        <div class="inline-flex items-center gap-2">
          <span class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Variance Basis</span>
          <div class="inline-flex rounded-lg border border-slate-200 overflow-hidden bg-white shadow-2xs" role="group" aria-label="Variance basis">
            ${[
              { id: 'median', label: 'Median' },
              { id: 'mean', label: 'Mean' },
              { id: 'min', label: 'Min Price' }
            ].map((b, i) => `
              <button
                type="button"
                data-cross-basis="${b.id}"
                class="px-2.5 py-1 text-xs font-semibold ${i > 0 ? 'border-l border-slate-200' : ''} transition-colors cursor-pointer ${
                  state.crossBasis === b.id ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-50'
                }"
              >${b.label}</button>
            `).join('')}
          </div>
        </div>

        <div class="inline-flex items-center gap-2">
          <span class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Variance Threshold<span class="text-rose-500">*</span></span>
          <div class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg border border-slate-300 bg-white focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-100">
            <span class="text-xs font-medium text-slate-500 select-none">±</span>
            <input
              id="variance-threshold-input"
              type="number"
              min="1"
              max="100"
              step="1"
              value="${state.threshold}"
              aria-label="Variance threshold percentage"
              class="w-10 text-xs font-semibold text-slate-900 tabular-nums focus:outline-none bg-transparent"
            />
            <span class="text-xs font-semibold text-slate-500 select-none">%</span>
          </div>
        </div>
      </div>
    `;

    varianceRow.querySelectorAll('[data-cross-basis]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.crossBasis = btn.getAttribute('data-cross-basis');
        renderAll();
      });
    });

    const thrInput = document.getElementById('variance-threshold-input');
    if (thrInput) {
      const applyThr = () => {
        const val = parseFloat(thrInput.value);
        if (!Number.isFinite(val) || val < 1) return;
        state.threshold = Math.min(100, Math.round(val));
        renderAll();
      };
      thrInput.addEventListener('change', applyThr);
      thrInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          applyThr();
        }
      });
    }
  }

  /* =========================================================================
   * 2. Render Table & Header Controls
   * ========================================================================= */
  function buildCellHtml(tenderer, item, specKey, step, crossRef) {
    const a = getCellAnalysis(tenderer, item.id, step, specKey, crossRef);
    const origVal = getRate(tenderer, item.id, 'R0', specKey);
    const origRaw = getRawRate(tenderer, item.id, 'R0', specKey);
    const isOrig = step === 'R0';
    const hasVal = a.val !== null;
    const basisDiff = hasVal ? a.val - crossRef.val : 0;
    const basisPct = hasVal && crossRef.val > 0 ? (basisDiff / crossRef.val) * 100 : 0;
    const basisDiffStr = hasVal ? formatBasisDiff(basisDiff) : '—';
    const basisPctStr = hasVal ? formatBasisPct(basisPct) : '—';
    const basisTextColor = a.zone === 'grey' ? '#334155' : a.valueColor;
    const basisStripCls = {
      green: 'border-green-300/85 divide-green-300/85 bg-white/35',
      red: 'border-red-300/85 divide-red-300/85 bg-white/35',
      yellow: 'border-yellow-300/90 divide-yellow-300/90 bg-white/35',
      grey: 'border-slate-300/80 divide-slate-300/80 bg-white/50'
    }[a.zone];

    const baseChip = state.viewMode === 'all'
      ? ''
      : isOrig
      ? `<span class="text-[9.5px] font-semibold text-slate-500 bg-white/75 px-1 py-0 rounded border border-black/[0.06]">Base</span>`
      : `<span class="text-[9.5px] font-medium text-slate-600 bg-white/70 px-1 py-0 rounded tabular-nums">Orig ${origVal !== null ? formatRate(origVal) : getInvalidKind(origRaw)}</span>`;

    const minStar = a.isMin
      ? `<span class="text-[13px] leading-none text-blue-600" title="Minimum value among tenderers' latest submissions" aria-label="Minimum value">★</span>`
      : '';

    // NA / Blank is already shown as the cell value, so only list the other warnings below it
    const extraWarnings = a.warnings.filter((w) => w !== a.invalidKind);
    const warningChips = extraWarnings.length > 0
      ? `<div class="mt-1 flex flex-col items-center gap-0.5">${buildWarningChips({ ...a, warnings: extraWarnings })}</div>`
      : '';

    return `
      <td
        class="heat-cell p-0 min-w-[106px] tabular-nums align-top border-r border-slate-200/85"
        style="background-color: ${a.cellBg};"
        data-zone="${a.zone}"
        data-warnings="${a.warnings.join('|')}"
        data-min="${a.isMin}"
        data-tooltip-trigger="true"
        data-tenderer-id="${tenderer.id}"
        data-col-tenderer="${tenderer.id}"
        data-col-step="${step}"
        data-item-id="${item.id}"
        data-spec-key="${specKey}"
        data-hover-step="${step}"
      >
        <div class="relative flex flex-col justify-between h-full">
          <div class="flex-1 flex flex-col px-1.5 pt-2 pb-1.5">
            ${state.viewMode === 'all'
              ? (minStar ? `<div class="absolute top-1.5 right-1.5">${minStar}</div>` : '')
              : `<div class="flex items-center justify-between gap-1 mb-1 min-h-[16px]">
              ${baseChip}
              ${minStar}
            </div>`}
            <div class="flex-1 flex flex-col items-center justify-center text-center">
              <div class="text-[15px] font-bold tracking-tight leading-none" style="color: ${a.valueColor};">
                ${hasVal ? formatRate(a.val) : `<span class="inline-flex items-center gap-1" title="${escapeHtml(getWarningDetail(a.invalidKind, a))}"><span class="text-[12px]" aria-hidden="true">⚠</span>${a.invalidKind}</span>`}
              </div>
              ${warningChips}
            </div>
          </div>
          <div
            class="grid grid-cols-2 divide-x border-t ${basisStripCls} text-[10px] font-semibold leading-none"
            style="color: ${basisTextColor};"
            title="${hasVal ? `vs ${crossRef.label} (S$${crossRef.val.toFixed(1)}): ${basisDiffStr} (${basisPctStr})` : `${a.invalidKind}: not compared`}"
          >
            <div class="py-1.5 px-1 text-center whitespace-nowrap">${basisDiffStr}</div>
            <div class="py-1.5 px-1 text-center whitespace-nowrap">${basisPctStr}</div>
          </div>
        </div>
      </td>
    `;
  }

  function renderTable() {
    const table = document.getElementById('evaluation-table');
    const visibleTenderers = getVisibleTenderers();
    const eligible = visibleTenderers.filter((t) => getAvailableSteps(t.id).length > 1);
    const openIds = eligible.filter((t) => isTendererSplit(t.id)).map((t) => t.id);

    // Legend
    // Title: tenderer name in All Submissions view, otherwise "Tender Comparison"
    const titleEl = document.getElementById('table-main-title');
    if (titleEl) {
      const focused = state.viewMode === 'all' && visibleTenderers.length === 1 ? visibleTenderers[0] : null;
      titleEl.textContent = focused ? focused.name : 'Tender Comparison';
    }

    const legendEl = document.getElementById('color-legend');
    const thr = Math.max(1, Number(state.threshold) || 10);
    const basisLegendLabel = state.crossBasis === 'mean'
      ? 'Mean'
      : (state.crossBasis === 'min' ? 'Min Price' : 'Median');
    const legendRow = (swatch, label, desc) => `
      <div class="flex items-start gap-2.5 py-1">
        <span class="w-5 shrink-0 flex justify-center pt-px">${swatch}</span>
        <div class="min-w-0">
          <div class="text-[11px] font-semibold text-slate-800">${label}</div>
          ${desc ? `<div class="text-[10.5px] text-slate-500 leading-snug">${desc}</div>` : ''}
        </div>
      </div>
    `;
    const box = (bg, border) => `<span class="inline-block w-3 h-3 rounded-[3px] border ${border}" style="background:${bg}"></span>`;
    legendEl.innerHTML = `
      <button
        type="button"
        class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-slate-200 bg-white text-[11px] font-semibold text-slate-500 hover:text-slate-800 hover:border-slate-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-200 cursor-help"
        aria-describedby="legend-tooltip"
      >
        <svg class="w-3.5 h-3.5" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10" cy="10" r="7.25"/><path d="M10 9v4.5"/><path d="M10 6.5h.01"/></svg>
        <span>Legend</span>
      </button>
      <div
        id="legend-tooltip"
        role="tooltip"
        class="hidden group-hover:block group-focus-within:block absolute left-0 top-full pt-2 z-50"
      >
        <div class="w-72 bg-white border border-slate-200 rounded-xl shadow-tooltip p-3">
          <div class="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">Cell colour · vs ${basisLegendLabel}, ±${thr}%</div>
          ${legendRow(box('#fee2e2', 'border-red-300'), `Above threshold (&gt; +${thr}%)`, '')}
          ${legendRow(box('#dcfce7', 'border-green-300'), `Below threshold (&lt; -${thr}%)`, '')}
          ${legendRow(box('#f1f5f9', 'border-slate-300'), `Within threshold (±${thr}%)`, '')}
          ${legendRow(box('#fef9c3', 'border-yellow-300'), 'Invalid input', 'NA or Blank')}
          <div class="my-2 h-px bg-slate-100"></div>
          <div class="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">Symbols</div>
          ${legendRow('<span class="text-blue-600 text-[13px] leading-none">★</span>', 'Minimum value', "Lowest among tenderers' latest submissions")}
          ${legendRow('<span class="text-amber-700 text-[12px] font-bold leading-none">⚠</span>', 'Warning', 'NA · Blank · name edited · unit edited · unexpected decrease (dropped below the threshold, under a previous acceptable minimum)')}
          ${legendRow('<span class="inline-flex items-center border border-slate-300 rounded-[3px] bg-white divide-x divide-slate-300 text-[8.5px] font-semibold text-slate-600 overflow-hidden"><span class="px-0.5">$</span><span class="px-0.5">%</span></span>', `Difference vs ${basisLegendLabel}`, 'Bottom bar of each cell, in dollars and percent')}
        </div>
      </div>
    `;

    // Quick View Tabs: Latest Submission Only | All Submissions
    const viewTabsEl = document.getElementById('table-view-tabs');
    const isAllSubActive = state.viewMode === 'all';
    const isLatestOnlyActive = !isAllSubActive && openIds.length === 0;
    viewTabsEl.innerHTML = `
      <button
        type="button"
        role="tab"
        aria-selected="${isLatestOnlyActive}"
        data-table-view="latest"
        class="px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
          isLatestOnlyActive ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'
        }"
      >Latest Submission Only</button>
      <button
        type="button"
        role="tab"
        aria-selected="${isAllSubActive}"
        data-table-view="all"
        class="px-2.5 py-1 text-xs font-semibold border-l border-slate-200 transition-colors cursor-pointer ${
          isAllSubActive ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'
        }"
      >All Submissions</button>
    `;

    viewTabsEl.querySelectorAll('[data-table-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.getAttribute('data-table-view');
        if (mode === 'latest') {
          if (state.viewMode === 'latest' && openIds.length === 0) return;
          if (state.viewMode === 'all') {
            hideTooltip();
            enterLatestView();
            renderAll();
            return;
          }
          hideTooltip();
          openIds.forEach((tId) => {
            const keepStep = getLatestStep(tId);
            getDisplayedSteps(tId)
              .filter((s) => s !== keepStep)
              .forEach((st) => {
                table.querySelectorAll(`[data-col-tenderer="${tId}"][data-col-step="${st}"]`).forEach((el) => {
                  el.classList.add('c5-col-closing');
                });
              });
          });
          setTimeout(() => {
            state.splitTenderers = {};
            renderAll();
          }, 185);
        } else if (mode === 'all') {
          if (state.viewMode === 'all') return;
          hideTooltip();
          enterAllSubmissionsView();
          renderAll();
        }
      });
    });

    // Cross-tenderer Price Statistics
    const crossBasisTitle = state.crossBasis === 'mean'
      ? 'Mean'
      : (state.crossBasis === 'min' ? 'Min Price' : 'Median');
    const benchmarkTenderers = getBenchmarkTenderers();
    const crossRefMap = {};
    let statGrandTotal = 0;
    BOQ_ITEMS.forEach((item) => {
      crossRefMap[item.id] = {};
      SPECS.forEach((sp) => {
        const ref = getCrossRef(item.id, sp, benchmarkTenderers);
        crossRefMap[item.id][sp] = ref;
        statGrandTotal += ref.val;
      });
    });

    const companyMeta = visibleTenderers.map((t) => ({
      tenderer: t,
      stepInfo: getTendererStepSummary(t),
      availSteps: getAvailableSteps(t.id),
      steps: getDisplayedSteps(t.id),
      isSplit: isTendererSplit(t.id)
    }));

    let html = `
      <thead>
        <!-- Row 1: Company Group Headers -->
        <tr class="border-b border-slate-200 bg-slate-50">
          <th rowspan="3" class="sticky-col-sn bg-slate-50 w-[56px] min-w-[56px] py-3 px-2 border-r border-slate-200 text-xs font-semibold text-slate-500">S/N</th>
          <th rowspan="3" class="sticky-col-cap bg-slate-50 w-[166px] min-w-[166px] py-3 px-3 border-r border-slate-200 text-left text-xs font-semibold text-slate-700">
            Capacity<span class="block text-[10px] font-medium text-slate-400">(Ampere)</span>
          </th>
          ${companyMeta.map(({ tenderer: t, stepInfo, availSteps, steps, isSplit }) => {
            const headerBg = 'bg-slate-50';
            const resubCount = availSteps.length - 1;

            const controlsHtml = isSplit
              ? ''
              : (resubCount > 0
                  ? ''
                  : `<span class="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-medium bg-slate-100 text-slate-500 border border-slate-200">Original only</span>`);

            return `
              <th data-group-header="${t.id}" colspan="${steps.length * 3}" class="py-2.5 px-3 border-r-2 border-slate-300/90 ${headerBg}">
                <div class="flex flex-col items-center gap-1.5">
                  <span class="text-xs sm:text-[13px] font-bold text-slate-900 whitespace-nowrap">${t.name}</span>
                  ${controlsHtml}
                </div>
              </th>
            `;
          }).join('')}
          <th colspan="3" class="py-2.5 px-3 bg-slate-100/90 border-l-2 border-slate-300 text-center align-middle">
            <div class="flex flex-col items-center justify-center">
              <span class="text-xs sm:text-[13px] font-bold text-slate-900 whitespace-nowrap">Price Statistics: ${crossBasisTitle}</span>
            </div>
          </th>
        </tr>

        <!-- Row 2: Per-Round Subheaders -->
        <tr class="border-b border-slate-200 bg-slate-50/90 text-[10px] font-semibold text-slate-600">
          ${companyMeta.map(({ tenderer: t, stepInfo, availSteps, steps }) => {
            return steps.map((s, sIdx) => {
              const isLastStep = sIdx === steps.length - 1;
              const dPct = stepInfo.deltasByStep[s];
              const dCls = dPct === null
                ? 'text-amber-700'
                : (dPct < -0.05 ? 'text-emerald-700' : (dPct > 0.05 ? 'text-rose-700' : 'text-slate-400'));
              const dLabel = s === 'R0' && stepInfo.missingByStep[s] === 0
                ? '(Base)'
                : (dPct === null ? '(incomplete)' : `(${dPct > 0 ? '+' : ''}${dPct.toFixed(1)}%)`);
              return `
                <th data-col-tenderer="${t.id}" data-col-step="${s}" colspan="3" class="py-1.5 px-2 ${isLastStep ? 'border-r-2 border-slate-300/90' : 'border-r border-slate-200/90'} bg-white">
                  <div class="flex items-center justify-center gap-1 whitespace-nowrap">
                    <span class="font-bold text-slate-900">${getStepDisplayName(s)}</span>
                    <span class="text-[9.5px] font-semibold ${dCls}" ${dPct === null ? 'title="Contains NA / Blank rates, so the change cannot be calculated"' : ''}>${dLabel}</span>
                  </div>
                </th>
              `;
            }).join('');
          }).join('')}
          <th colspan="3" class="py-1.5 px-2 bg-slate-100/80 border-l-2 border-slate-300 text-center">
            <div class="flex items-center justify-center gap-1 whitespace-nowrap">
              <span class="font-bold text-slate-700">Rate ($)/unit</span>
              <span class="text-[9.5px] font-medium text-slate-400">· 10/15kA</span>
            </div>
          </th>
        </tr>

        <!-- Row 3: SPN / DP / TPN Subheaders -->
        <tr class="border-b border-slate-200 bg-slate-50/75 text-[10px]">
          ${companyMeta.map(({ tenderer: t, availSteps, steps }) => {
            return steps.map((s, sIdx) => {
              const isLastStep = sIdx === steps.length - 1;
              return SPECS.map((sp, spIdx) => `
                <th data-col-tenderer="${t.id}" data-col-step="${s}" class="py-1.5 px-1 font-semibold text-slate-600 bg-white/80 ${
                  spIdx === 2
                    ? (isLastStep ? 'border-r-2 border-slate-300/90' : 'border-r border-slate-200/90')
                    : 'border-r border-slate-200/80'
                }">${sp}</th>
              `).join('');
            }).join('');
          }).join('')}
          ${SPECS.map((sp, spIdx) => `
            <th class="py-1.5 px-1 font-semibold text-slate-700 bg-slate-100/65 ${spIdx === 0 ? 'border-l-2 border-slate-300' : ''} ${spIdx < 2 ? 'border-r border-slate-200/90' : ''}">${sp}</th>
          `).join('')}
        </tr>
      </thead>
      <tbody class="divide-y divide-slate-200">
    `;

    BOQ_ITEMS.forEach((item) => {
      const rowComments = state.comments[item.id] || [];
      const isCommentOpen = state.activeCommentItem === item.id;
      const stickyCellBg = 'bg-white';
      const chatBtnCls = isCommentOpen
        ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
        : (rowComments.length > 0
            ? 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100'
            : 'bg-white text-slate-400 border-slate-200 hover:text-slate-700 hover:border-slate-300 hover:bg-slate-50');

      html += `<tr data-row-item="${item.id}" class="bg-white">`;
      html += `
        <td class="sticky-col-sn ${stickyCellBg} py-3 px-2 border-r border-slate-200 text-xs font-semibold text-slate-500 tabular-nums align-middle">
          <span>${item.sn}</span>
        </td>
        <td class="sticky-col-cap ${stickyCellBg} py-2.5 px-3 border-r border-slate-200 text-left align-middle">
          <div class="text-xs sm:text-[13px] font-bold text-slate-900 tabular-nums">${item.capacity}</div>
          <div class="text-[10px] text-slate-400 mt-0.5">10/15kA</div>
          <div class="mt-2 flex items-center gap-1.5">
            <button
              type="button"
              data-comment-btn="${item.id}"
              aria-expanded="${isCommentOpen}"
              aria-label="Comment on ${item.capacity}"
              title="${rowComments.length > 0 ? `${rowComments.length} comment${rowComments.length > 1 ? 's' : ''} — click to view or add` : `Add comment on ${item.capacity}`}"
              class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full border text-[10px] font-semibold transition-colors cursor-pointer shrink-0 ${chatBtnCls}"
            >
              <svg class="w-3 h-3 shrink-0" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M3.5 5.5A2.5 2.5 0 0 1 6 3h8a2.5 2.5 0 0 1 2.5 2.5v6A2.5 2.5 0 0 1 14 14H8.5L5 17v-3H6a2.5 2.5 0 0 1-2.5-2.5v-6Z"/>
              </svg>
              ${rowComments.length > 0 ? `<span class="tabular-nums leading-none">${rowComments.length}</span>` : ''}
            </button>
          </div>
        </td>
      `;

      companyMeta.forEach(({ tenderer: t, availSteps, steps }) => {
        steps.forEach((s, sIdx) => {
          const isLastStep = sIdx === steps.length - 1;
          SPECS.forEach((sp, spIdx) => {
            let cellHtml = buildCellHtml(t, item, sp, s, crossRefMap[item.id][sp]);
            if (spIdx === 2) {
              cellHtml = cellHtml.replace(
                'border-r border-slate-200/85',
                isLastStep ? 'border-r-2 border-slate-300/90' : 'border-r border-slate-200/90'
              );
            }
            html += cellHtml;
          });
        });
      });

      SPECS.forEach((sp, spIdx) => {
        const statVal = crossRefMap[item.id][sp].val;
        const fmtStat = Math.abs(statVal - Math.round(statVal)) < 0.05
          ? String(Math.round(statVal))
          : statVal.toFixed(1);
        html += `
          <td
            class="py-3 px-2 min-w-[78px] bg-slate-50/75 tabular-nums text-center align-middle ${spIdx === 0 ? 'border-l-2 border-slate-300' : ''} ${spIdx < 2 ? 'border-r border-slate-200/85' : ''}"
            title="${crossBasisTitle} (${item.capacity} ${sp}): $${fmtStat}"
          >
            <div class="text-[15px] font-bold text-slate-900 tracking-tight leading-none">${fmtStat}</div>
          </td>
        `;
      });

      html += `</tr>`;
    });

    html += `</tbody>`;

    table.innerHTML = html;
    bindTableEvents(table);
  }

  /* =========================================================================
   * 3. Row Interactions
   * ========================================================================= */
  function bindTableEvents(table) {
    // Per-row chat comment icon buttons
    table.querySelectorAll('[data-comment-btn]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const itemId = btn.getAttribute('data-comment-btn');
        const opening = state.activeCommentItem !== itemId;
        state.activeCommentItem = opening ? itemId : null;
        renderAll();
        if (opening) {
          requestAnimationFrame(() => {
            const inp = document.getElementById('popover-comment-input');
            if (inp) inp.focus();
          });
        }
      });
    });

    // Hover progression tooltips
    table.querySelectorAll('[data-tooltip-trigger="true"]').forEach((el) => {
      el.addEventListener('mouseenter', (e) => {
        showTooltip(
          e,
          el.getAttribute('data-tenderer-id'),
          el.getAttribute('data-item-id'),
          el.getAttribute('data-spec-key'),
          el.getAttribute('data-hover-step')
        );
      });
      el.addEventListener('mousemove', (e) => positionTooltip(e));
      el.addEventListener('mouseleave', () => hideTooltip());
    });
  }

  /* =========================================================================
   * 4. Anchored Row Chat Comment Popover
   * ========================================================================= */
  const popoverEl = document.getElementById('row-comment-popover');

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && state.activeCommentItem) {
      state.activeCommentItem = null;
      renderAll();
    }
  });

  document.addEventListener('click', (e) => {
    if (!state.tendererMenuOpen) return;
    const bar = document.getElementById('tenderer-filter-bar');
    if (bar && bar.contains(e.target)) return;
    state.tendererMenuOpen = false;
    renderControls();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && state.tendererMenuOpen) {
      state.tendererMenuOpen = false;
      renderControls();
      const btn = document.getElementById('tenderer-menu-btn');
      if (btn) btn.focus();
    }
  });

  document.addEventListener('click', (e) => {
    if (!state.activeCommentItem || !popoverEl) return;
    if (popoverEl.contains(e.target)) return;
    if (e.target.closest('[data-comment-btn]')) return;
    state.activeCommentItem = null;
    renderAll();
  });

  function positionCommentPopover() {
    if (!popoverEl || !state.activeCommentItem || popoverEl.classList.contains('hidden')) return;
    const anchor = document.querySelector(`[data-comment-btn="${state.activeCommentItem}"]`);
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    const popW = popoverEl.offsetWidth || 288;
    const popH = popoverEl.offsetHeight || 200;
    const pad = 12;
    let left = rect.right + 10;
    if (left + popW > window.innerWidth - pad) {
      left = Math.max(pad, window.innerWidth - popW - pad);
    }
    let top = rect.top - 20;
    if (top + popH > window.innerHeight - pad) {
      top = window.innerHeight - popH - pad;
    }
    popoverEl.style.left = `${left}px`;
    popoverEl.style.top = `${Math.max(pad, top)}px`;
  }

  window.addEventListener('resize', positionCommentPopover);
  window.addEventListener('scroll', positionCommentPopover, true);

  function renderRowCommentPopover() {
    if (!popoverEl) return;
    const item = state.activeCommentItem ? BOQ_ITEMS.find((i) => i.id === state.activeCommentItem) : null;
    if (!item) {
      popoverEl.classList.add('hidden');
      return;
    }

    const comments = state.comments[item.id] || [];

    const commentsHtml = comments.length > 0
      ? comments.map((c) => `
          <div class="flex items-start justify-between gap-1.5 bg-slate-50 border border-slate-200/80 rounded-xl px-2.5 py-1.5 text-xs text-slate-700 leading-snug">
            <span class="break-words min-w-0 flex-1">${escapeHtml(c.text)}</span>
            <button
              type="button"
              data-pop-delete="${c.id}"
              title="Remove comment"
              class="text-slate-400 hover:text-rose-600 text-xs leading-none px-0.5 shrink-0 cursor-pointer"
            >&times;</button>
          </div>
        `).join('')
      : `<div class="py-3 text-center text-[11px] text-slate-400">No comments yet. Write a comment below.</div>`;

    popoverEl.innerHTML = `
      <div class="c5-modal-panel">
        <div class="px-3.5 py-2.5 border-b border-slate-200 bg-slate-50/90 flex items-center justify-between gap-2">
          <div class="flex items-center gap-1.5 min-w-0">
            <svg class="w-3.5 h-3.5 shrink-0 text-blue-600" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M3.5 5.5A2.5 2.5 0 0 1 6 3h8a2.5 2.5 0 0 1 2.5 2.5v6A2.5 2.5 0 0 1 14 14H8.5L5 17v-3H6a2.5 2.5 0 0 1-2.5-2.5v-6Z"/>
            </svg>
            <span class="text-xs font-bold text-slate-900 truncate">S/N ${item.sn} · ${item.capacity}</span>
            <span class="inline-flex items-center px-1.5 py-0 rounded-full text-[9px] font-semibold bg-slate-200/80 text-slate-600 shrink-0">Comment</span>
          </div>
          <button
            type="button"
            id="btn-close-comment-popover"
            aria-label="Close comments"
            title="Close"
            class="text-slate-400 hover:text-slate-700 hover:bg-black/5 rounded-md px-1 py-0.5 text-xs font-semibold leading-none cursor-pointer transition-colors shrink-0"
          >✕</button>
        </div>

        <div class="p-3 max-h-48 overflow-y-auto table-scroll space-y-1.5">
          ${commentsHtml}
        </div>

        <div class="px-3 py-2.5 border-t border-slate-100 bg-slate-50/60 flex items-center gap-1.5">
          <input
            id="popover-comment-input"
            type="text"
            placeholder="Write a comment..."
            class="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-200"
          />
          <button
            type="button"
            id="btn-popover-send"
            class="px-2.5 py-1.5 text-[11px] font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
          >Send</button>
        </div>
      </div>
    `;

    popoverEl.classList.remove('hidden');
    positionCommentPopover();

    document.getElementById('btn-close-comment-popover').addEventListener('click', (e) => {
      e.stopPropagation();
      state.activeCommentItem = null;
      renderAll();
    });

    const submitComment = () => {
      const inp = document.getElementById('popover-comment-input');
      if (!inp) return;
      const text = inp.value.trim();
      if (!text) return;
      if (!state.comments[item.id]) state.comments[item.id] = [];
      state.comments[item.id].push({
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        text
      });
      renderAll();
      requestAnimationFrame(() => {
        const nextInp = document.getElementById('popover-comment-input');
        if (nextInp) nextInp.focus();
      });
    };

    document.getElementById('btn-popover-send').addEventListener('click', (e) => {
      e.stopPropagation();
      submitComment();
    });

    document.getElementById('popover-comment-input').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        submitComment();
      }
    });

    popoverEl.querySelectorAll('[data-pop-delete]').forEach((delBtn) => {
      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const cId = delBtn.getAttribute('data-pop-delete');
        if (state.comments[item.id]) {
          state.comments[item.id] = state.comments[item.id].filter((c) => c.id !== cId);
              renderAll();
          requestAnimationFrame(() => {
            const nextInp = document.getElementById('popover-comment-input');
            if (nextInp) nextInp.focus();
          });
        }
      });
    });
  }

  /* =========================================================================
   * 5. Hover Progression Tooltip
   * ========================================================================= */
  const tooltipEl = document.getElementById('heatmap-tooltip');

  function showTooltip(event, tendererId, itemId, specKey, highlightStep) {
    const tenderer = TENDERERS.find((t) => t.id === tendererId);
    const item = BOQ_ITEMS.find((i) => i.id === itemId);
    if (!tenderer || !item) return;

    const crossRef = getCrossRef(item.id, specKey, getBenchmarkTenderers());
    const thr = Math.max(1, Number(state.threshold) || 10);

    const rowsHtml = getAvailableSteps(tenderer.id).map((s) => {
      const a = getCellAnalysis(tenderer, item.id, s, specKey, crossRef);
      const hasVal = a.val !== null;
      const basisDiff = hasVal ? a.val - crossRef.val : 0;
      const basisPct = hasVal && crossRef.val > 0 ? (basisDiff / crossRef.val) * 100 : 0;
      const isHi = s === highlightStep;
      const basisColor = a.zone === 'grey' ? '#475569' : a.valueColor;

      return `
        <div class="py-1 px-2 rounded-lg text-xs ${isHi ? 'bg-slate-100 font-semibold' : ''}">
          <div class="grid grid-cols-[1fr_auto_auto] items-center gap-2">
            <div class="flex items-center gap-1.5">
              <span class="w-2.5 h-2.5 rounded-[3px] border border-black/15 shrink-0" style="background-color: ${a.cellBg};"></span>
              <span class="text-slate-700">${getStepShortName(s)}</span>
              ${a.isMin ? '<span class="text-blue-600 text-[11px] leading-none" title="Minimum value">★</span>' : ''}
            </div>
            <span class="tabular-nums text-slate-900 font-medium text-right">${hasVal ? `S$${formatRate(a.val)}` : a.invalidKind}</span>
            <span class="tabular-nums w-24 text-right font-semibold text-[10.5px] whitespace-nowrap" style="color: ${basisColor};">
              ${hasVal ? `${formatBasisDiff(basisDiff)} (${formatBasisPct(basisPct)})` : '—'}
            </span>
          </div>
          ${a.warnings.length > 0 ? `<div class="mt-0.5 pl-4 flex flex-wrap gap-1">${buildWarningChips(a)}</div>` : ''}
          ${a.edit && a.edit.name ? `<div class="pl-4 mt-0.5 text-[10.5px] font-normal text-slate-600">Name: <span class="text-slate-400 line-through">${escapeHtml(a.originalName)}</span> → <span class="text-slate-900 font-medium">${escapeHtml(a.edit.name)}</span></div>` : ''}
          ${a.edit && a.edit.unit ? `<div class="pl-4 mt-0.5 text-[10.5px] font-normal text-slate-600">Unit: <span class="text-slate-400 line-through">${ORIGINAL_UNIT}</span> → <span class="text-slate-900 font-medium">${escapeHtml(a.edit.unit)}</span></div>` : ''}
        </div>
      `;
    }).join('');

    tooltipEl.innerHTML = `
      <div class="flex items-center justify-between pb-2 mb-1.5 border-b border-slate-100">
        <div class="min-w-0 pr-2">
          <div class="text-xs font-bold text-slate-900 truncate">${tenderer.name}</div>
          <div class="text-[11px] text-slate-500">S/N ${item.sn} · Original: <strong class="text-slate-700">${escapeHtml(getOriginalItemName(item.id, specKey))}</strong></div>
        </div>
        <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 shrink-0" title="Original unit">${ORIGINAL_UNIT}</span>
      </div>
      <div class="grid grid-cols-[1fr_auto_auto] gap-2 px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
        <span>Step</span>
        <span class="text-right">Rate</span>
        <span class="w-24 text-right">vs ${crossRef.label}</span>
      </div>
      <div class="space-y-0.5">${rowsHtml}</div>
      <div class="mt-2 pt-1.5 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-500 tabular-nums">
        <span>${crossRef.label}: <strong class="text-slate-700">S$${crossRef.val.toFixed(1)}</strong></span>
        <span>±${thr}%: <strong class="text-slate-700">${(crossRef.val * (1 - thr / 100)).toFixed(1)}–${(crossRef.val * (1 + thr / 100)).toFixed(1)}</strong></span>
      </div>
    `;

    positionTooltip(event);
    tooltipEl.classList.remove('opacity-0');
    tooltipEl.classList.add('opacity-100');
  }

  function positionTooltip(event) {
    const pad = 14;
    const rect = tooltipEl.getBoundingClientRect();
    let left = event.clientX + pad;
    let top = event.clientY + pad;
    if (left + rect.width > window.innerWidth - 10) {
      left = event.clientX - rect.width - pad;
    }
    if (top + rect.height > window.innerHeight - 10) {
      top = event.clientY - rect.height - pad;
    }
    tooltipEl.style.left = `${Math.max(10, left)}px`;
    tooltipEl.style.top = `${Math.max(10, top)}px`;
  }

  function hideTooltip() {
    tooltipEl.classList.remove('opacity-100');
    tooltipEl.classList.add('opacity-0');
  }

  /* =========================================================================
   * 6. Master Render
   * ========================================================================= */
  function renderAll() {
    hideTooltip();
    if (state.viewMode === 'all') expandSelectedTenderers();
    renderControls();
    renderTable();
    renderRowCommentPopover();
    updateSaveState();
  }

  renderAll();
})();
