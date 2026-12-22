# Annamalai University — Smart Marksheet OCR & GPA / OGPA Calculator

A production-grade, 100% client-side web application built for **Annamalai University (Faculty of Engineering & Technology)** B.E. students. Features a custom computer-vision preprocessing pipeline + multi-pass **Tesseract.js** OCR engine with mathematical self-verification, Honours eligibility analysis, analytics charts, JSON backup, and print-ready transcripts.

---

## Core Architecture (Modular Vanilla HTML / CSS / JS)

| File | Purpose |
| :--- | :--- |
| [index.html](index.html) | Responsive UI layout, OCR preview inspector, verification table, and print layouts |
| [style.css](style.css) | Annamalai University Crimson & Gold theme, dark mode, mobile grid, uncertain field styles, isolated `@media print` |
| [ocr-pipeline.js](ocr-pipeline.js) | Client-side Canvas CV pipeline: smart chrome/margin crop, dynamic bicubic upscaling (~2100px), Rec.709 grayscale, projection-profile deskewing, edge-preserving denoise, table grid detection & stroke-safe border removal, unsharp masking, integral-image Sauvola normalization |
| [ocr-parser.js](ocr-parser.js) | Multi-pass Tesseract.js v5 (`4.0.0_best_int` + fallback) with `PSM 6` + `PSM 11` merging, cell-level whitelisted re-OCR, multi-line wrapped cell reconstruction, AU post-OCR error correction (`O↔0`, `S↔5`, `B↔8`, Absent→`RA`), and mathematical triangulation (`Credit Hours × GP == Earned Credits`) |
| [gpa-engine.js](gpa-engine.js) | Official AU regulation engine (`90–100 S=10` .. `50–54 E=5`, `<50` / `<30/75` Theory / `<24/60` Practical / Absent → `RA=0`, Withdrawn → `W=0`), excludes `RA/W` from GPA/OGPA numerator & denominator, `(OGPA/CGPA - 0.25) × 10` percentage, Regular (`I–VIII`) vs. Lateral Entry (`III–VIII`) Honours checks, and JSON import/export validator |
| [charts.js](charts.js) | Chart.js v4 GPA/OGPA trend line and per-semester credits bar charts |
| [app.js](app.js) | Profile sync, localStorage persistence, OCR review workflow, AU Marks-to-Grade Estimator, manual semester CRUD, and print controllers |

---

## Official Annamalai University Rules Implemented

- **Absolute Grading Scale**: `90–100 → S (10)`, `80–89 → A (9)`, `70–79 → B (8)`, `60–69 → C (7)`, `55–59 → D (6)`, `50–54 → E (5)`, `< 50` total OR `< 30/75` (Theory end-sem) OR `< 24/60` (Practical end-sem) OR Absent → `RA (0)`, Withdrawn → `W (0)`.
- **RA / W Exclusion**: Courses with grade `RA` or `W` are **not considered** (excluded from both numerator and denominator) when calculating semester GPA and cumulative OGPA/CGPA, and require reappearance (except Honours courses for `RA`).
- **Percentage Conversion**: `Percentage = (OGPA/CGPA - 0.25) × 10`.
- **Degree Classification Scope**: Honours, First Class with Distinction, and First Class rankings apply branch-wise across Semesters **I–VIII** (Regular) or **III–VIII** (Lateral Entry).

---

## Running Locally & Testing OCR

### Quick Start
- **Option 1 (Local Server — Recommended for OCR)**:
  Run a lightweight static server so Web Workers run smoothly without `file://` origin restrictions:
  ```bash
  python -m http.server 8000
  ```
  Then open [http://localhost:8000](http://localhost:8000).
- **Option 2 (Double-Click)**:
  Open `index.html` directly in Chrome/Edge (note: browser security on `file://` may block remote Tesseract Web Worker scripts depending on browser version; use Option 1 or GitHub Pages for full OCR).

### How to Test the OCR Engine on Marksheets
1. Open the app via `http://localhost:8000` (or GitHub Pages).
2. Keep **Target Semester** on **Auto-detect** (or pick `Semester 1..8`).
3. Upload or drag-and-drop an AU `Results On-Campus` screenshot or camera photo of a marksheet.
4. Inspect the **Preprocessed** and **Grid Detection** preview tabs to see cropped borders, deskew angle, upscale resolution, and green/blue table grid lines.
5. Review any amber-highlighted uncertain cells in the **Verify & Edit Semester Courses** table, click **Update Profile** if offered, and click **Confirm & Save Semester**.
6. Use **Export JSON** / **Import JSON**, **Print Transcript**, and **Honours Certificate** as needed.

---

## GitHub Pages Deployment

Since everything runs purely in the browser:
1. Push the repository to GitHub (`main` branch).
2. Enable **Settings → Pages → Deploy from a branch (`main` / root)**.
3. Access directly from desktop or mobile phones!
