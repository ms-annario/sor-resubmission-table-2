# Tender Comparison (Standalone Export)

Standalone, concept-tab-free implementation of the Tender Comparison table.

## Files

- `index.html` — Page shell and table layout (open directly in any modern browser, or serve via any static HTTP server).
- `styles.css` — Sticky columns and the column fade when switching back to Latest view.
- `data.js` — BOQ tiers (`10-20A`, `25-30A`, `40-60A`), 12 tenderers, per-tenderer submission histories (rates may be a number, `'NA'` or `null` for blank), and `SUBMISSION_EDITS` for edited item names / units.
- `app.js` — Evaluation logic, cell highlighting (red above / green below / grey within threshold, yellow for NA or Blank), ★ minimum value and ⚠ warnings (NA, Blank, name edited, unit edited, unexpected decrease = dropped below the threshold and under a previous acceptable minimum), `Price Statistics` column group (`Median` / `Mean` / `Min Price`), per-row inline chat comments, hover progression tooltips, and a Save button (or Ctrl/⌘+S) at the right of the toolbar that stores settings + comments in the browser's `localStorage`; it shows "Unsaved changes" until you save and warns before leaving with unsaved changes.

## Quick Start

Double-click `index.html` in your browser, or run:

```bash
python3 -m http.server 8000
```
and visit `http://localhost:8000`.
