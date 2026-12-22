/**
 * app.js
 * Main UI state controller for the Annamalai University Smart GPA & OGPA Calculator.
 */
(function (window, document) {
  'use strict';

  const STORAGE_KEY = 'au_smart_gpa_profile_v2';
  const THEME_KEY = 'au_smart_gpa_theme';

  let state = loadSavedState();
  let activeSemNum = state.semesters.length > 0 ? state.semesters[0].semester_number : null;

  // Active OCR session state
  let lastUploadedFile = null;
  let quarterTurns = 0;
  let lastPipelineResult = null;
  let activePreviewMode = 'preprocessed';
  let pendingDetectedMetadata = null;

  function defaultState() {
    return {
      name: '',
      roll: '',
      deptId: 'dept-cse',
      student_type: 'Regular',
      semesters: []
    };
  }

  function loadSavedState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('au_gpa_student');
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      return window.AUEngine.validateImportedPayload({
        name: parsed.name || '',
        roll: parsed.roll || '',
        deptId: parsed.deptId || 'dept-cse',
        student_type: parsed.student_type || 'Regular',
        semesters: Array.isArray(parsed.semesters) ? parsed.semesters : []
      });
    } catch (e) {
      console.warn('Could not parse saved localStorage state, starting clean:', e);
      return defaultState();
    }
  }

  function persistState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('Failed to persist state to localStorage:', e);
    }
  }

  function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    const icon = type === 'success' ? 'fa-circle-check' : type === 'danger' ? 'fa-circle-xmark' : type === 'warning' ? 'fa-triangle-exclamation' : 'fa-circle-info';
    toast.innerHTML = `<i class="fa-solid ${icon}"></i><span>${escapeHtml(message)}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(8px)';
      toast.style.transition = 'all 0.2s ease';
      setTimeout(() => toast.remove(), 220);
    }, 3600);
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // ==================== THEME ====================
  function initTheme() {
    const saved = localStorage.getItem(THEME_KEY) || 'light';
    applyTheme(saved);
    document.getElementById('btn-theme-toggle').addEventListener('click', () => {
      const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      localStorage.setItem(THEME_KEY, next);
      renderCharts();
    });
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    const icon = document.querySelector('#btn-theme-toggle i');
    if (icon) {
      icon.className = theme === 'dark' ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
    }
  }

  // ==================== PROFILE ====================
  function populateDepartmentSelect() {
    const select = document.getElementById('select-student-dept');
    select.innerHTML = window.AUEngine.AU_DEPARTMENTS
      .map(d => `<option value="${d.id}">${escapeHtml(d.name)}</option>`)
      .join('');
  }

  function syncProfileUI() {
    document.getElementById('input-student-name').value = state.name;
    document.getElementById('input-student-roll').value = state.roll;
    document.getElementById('select-student-dept').value = state.deptId;
    document.getElementById('select-student-type').value = state.student_type;
    renderProfileHeader();
  }

  function renderProfileHeader() {
    const name = (state.name || '').trim() || 'Engineering Student';
    const initials = name
      .split(/\s+/)
      .filter(Boolean)
      .map(w => w[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'AU';

    document.getElementById('profile-avatar').textContent = initials;
    document.getElementById('profile-display-name').textContent = name;
    const deptObj = window.AUEngine.AU_DEPARTMENTS.find(d => d.id === state.deptId);
    const deptShort = deptObj ? deptObj.aliases[1] || deptObj.name : 'Engineering';
    const rollText = state.roll ? `Reg: ${state.roll}` : 'Reg No: Not set';
    document.getElementById('profile-display-meta').textContent = `${rollText} • ${deptShort} • ${state.student_type}`;
  }

  // ==================== DASHBOARD RENDERING ====================
  function renderDashboard() {
    const engine = window.AUEngine;
    state.semesters.sort((a, b) => a.semester_number - b.semester_number);
    state.semesters.forEach(s => {
      const recomputed = engine.computeGPA(s.courses);
      s.gpa = recomputed.gpa;
      s.total_credits = recomputed.totalCredits;
    });

    if (state.semesters.length > 0 && !state.semesters.some(s => s.semester_number === activeSemNum)) {
      activeSemNum = state.semesters[0].semester_number;
    } else if (state.semesters.length === 0) {
      activeSemNum = null;
    }

    const activeSem = state.semesters.find(s => s.semester_number === activeSemNum) || null;
    const semStats = activeSem
      ? engine.computeGPA(activeSem.courses)
      : { gpa: 0, totalCredits: 0, passedCredits: 0, registeredCredits: 0, excludedCredits: 0, excludedCount: 0, totalPoints: 0 };
    const ogpaStats = engine.computeOGPA(state.semesters, state.student_type);
    const pct = engine.computePercentage(ogpaStats.ogpa);
    const honours = engine.computeHonoursEligibility(state.student_type, state.semesters);

    // KPI Updates
    document.getElementById('kpi-sem-title').textContent = activeSem
      ? `Semester ${activeSem.semester_number} GPA`
      : 'Active Semester GPA';
    document.getElementById('kpi-sem-val').textContent = semStats.gpa.toFixed(2);
    document.getElementById('kpi-sem-sub').textContent = activeSem
      ? `${semStats.totalCredits.toFixed(1)} Calc. Credits • ${semStats.totalPoints.toFixed(1)} Points${semStats.excludedCount > 0 ? ` • ${semStats.excludedCount} RA/W (${semStats.excludedCredits.toFixed(1)} cr) excl.` : ''}`
      : 'No semester selected';

    document.getElementById('kpi-ogpa-val').textContent = ogpaStats.ogpa.toFixed(2);
    document.getElementById('kpi-ogpa-sub').textContent =
      `${ogpaStats.semesterCount} Semesters • ${ogpaStats.credits.toFixed(1)} Calc. Credits${ogpaStats.excludedCount > 0 ? ` • ${ogpaStats.excludedCount} RA/W excl.` : ''}`;
    document.getElementById('kpi-pct-val').textContent = `${pct.toFixed(1)}%`;

    document.getElementById('kpi-sem-math-step').innerHTML = `
      GPA = &Sigma;(C<sub>i</sub> &times; GP<sub>i</sub>) &divide; &Sigma;C<sub>i</sub>${semStats.excludedCount > 0 ? ` (excludes ${semStats.excludedCount} RA/W course(s), ${semStats.excludedCredits.toFixed(1)} cr)` : ' (excl. RA / W)'}<br>
      GPA = ${semStats.totalPoints.toFixed(1)} &divide; ${semStats.totalCredits.toFixed(1)} = <strong>${semStats.gpa.toFixed(2)}</strong>
    `;
    document.getElementById('kpi-ogpa-math-step').innerHTML = `
      OGPA/CGPA = &Sigma;(Unique C<sub>i</sub> &times; GP<sub>i</sub>) &divide; &Sigma;Unique C<sub>i</sub>${ogpaStats.excludedCount > 0 ? ` (excludes ${ogpaStats.excludedCredits.toFixed(1)} cr RA/W)` : ' (excl. RA / W)'}<br>
      OGPA/CGPA = ${ogpaStats.points.toFixed(1)} &divide; ${ogpaStats.credits.toFixed(1)} = <strong>${ogpaStats.ogpa.toFixed(2)}</strong>
    `;
    document.getElementById('kpi-pct-math-step').innerHTML = `
      Percentage = (OGPA/CGPA &minus; 0.25) &times; 10<br>
      Percentage = (${ogpaStats.ogpa.toFixed(2)} &minus; 0.25) &times; 10 = <strong>${pct.toFixed(1)}%</strong>
    `;

    // Honours Banner
    const hBanner = document.getElementById('honours-banner');
    const hIcon = document.getElementById('honours-icon');
    const hTitle = document.getElementById('honours-title');
    const hDesc = document.getElementById('honours-desc');

    hBanner.classList.remove('eligible', 'ineligible');
    if (honours.state === 'eligible') {
      hBanner.classList.add('eligible');
      hIcon.innerHTML = '<i class="fa-solid fa-award" style="color: var(--success);"></i>';
      hTitle.textContent = 'Eligible for B.E. (Honours) Degree';
      hTitle.style.color = 'var(--success)';
    } else if (honours.state === 'empty') {
      hIcon.innerHTML = '<i class="fa-solid fa-shield-halved" style="color: var(--text-muted);"></i>';
      hTitle.textContent = 'Honours & Distinction Standing';
      hTitle.style.color = 'var(--text-main)';
    } else {
      hBanner.classList.add('ineligible');
      hIcon.innerHTML = '<i class="fa-solid fa-circle-exclamation" style="color: var(--danger);"></i>';
      hTitle.textContent = 'Not Eligible for B.E. (Honours)';
      hTitle.style.color = 'var(--danger)';
    }
    hDesc.textContent = honours.reason;

    // Print buttons availability
    document.getElementById('btn-print-summary').disabled = state.semesters.length === 0;
    document.getElementById('btn-print-cert').disabled = !honours.eligible;

    // Semester Records Section
    const emptyEl = document.getElementById('records-empty-state');
    const activeEl = document.getElementById('records-active-content');

    if (!activeSem) {
      emptyEl.classList.remove('hidden');
      activeEl.classList.add('hidden');
      document.getElementById('analytics-charts-section').classList.add('hidden');
      window.AUCharts.destroyAll();
      return;
    }

    emptyEl.classList.add('hidden');
    activeEl.classList.remove('hidden');

    // Render Semester Tabs
    const tabsBar = document.getElementById('sem-tabs-bar');
    tabsBar.innerHTML = '';
    state.semesters.forEach(sem => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `sem-tab-btn ${sem.semester_number === activeSemNum ? 'active' : ''}`;
      btn.textContent = `Sem ${sem.semester_number} (${sem.gpa.toFixed(2)})`;
      btn.addEventListener('click', () => {
        activeSemNum = sem.semester_number;
        renderDashboard();
      });
      tabsBar.appendChild(btn);
    });

    // Active Semester Header & Courses Table
    document.getElementById('active-sem-heading').textContent = `Semester ${activeSem.semester_number} Statement of Marks`;
    document.getElementById('active-sem-meta').textContent =
      `Exam: ${activeSem.exam_month_year || 'Not specified'} • GPA: ${semStats.gpa.toFixed(2)} • Calc. Credits: ${semStats.totalCredits.toFixed(1)}${semStats.excludedCount > 0 ? ` (${semStats.excludedCount} RA/W · ${semStats.excludedCredits.toFixed(1)} cr excluded)` : ''}`;

    const regularCourses = activeSem.courses.filter(c => !c.is_supplementary);
    const suppCourses = activeSem.courses.filter(c => c.is_supplementary);

    document.getElementById('active-sem-supp-warning').classList.toggle('hidden', suppCourses.length === 0);
    document.getElementById('active-sem-supp-block').classList.toggle('hidden', suppCourses.length === 0);

    fillTranscriptTable(document.querySelector('#active-sem-table tbody'), regularCourses);
    if (suppCourses.length > 0) {
      fillTranscriptTable(document.querySelector('#active-sem-supp-table tbody'), suppCourses);
    }

    renderCharts();
    populatePrintAreas(ogpaStats, pct, honours);
  }

  function fillTranscriptTable(tbody, courses) {
    tbody.innerHTML = '';
    if (courses.length === 0) {
      const tr = document.createElement('tr');
      tr.innerHTML = '<td colspan="7" style="text-align:center; color:var(--text-muted);">No regular subjects in this section.</td>';
      tbody.appendChild(tr);
      return;
    }

    courses.forEach(c => {
      const grade = String(c.letter_grade || '').toUpperCase();
      const isFail = window.AUEngine.isFailGrade(grade);
      const badgeClass = grade === 'W' ? 'badge-warning' : isFail ? 'badge-danger' : 'badge-success';
      const statusText = grade === 'W' ? 'WITHDRAWN' : grade === 'AB' ? 'ABSENT' : isFail ? 'REAPPEAR (RA)' : 'PASS';
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><code>${escapeHtml(c.course_code)}</code></td>
        <td><strong>${escapeHtml(c.course_name)}</strong></td>
        <td style="text-align: center;">${Number(c.credit_hours).toFixed(1)}</td>
        <td style="text-align: center; font-weight: 800; color: var(--primary);">${escapeHtml(c.letter_grade)}</td>
        <td style="text-align: center; color: var(--text-muted);">${Number(c.grade_point).toFixed(1)}</td>
        <td style="text-align: center; font-weight: 700;">${Number(c.credits_earned).toFixed(1)}</td>
        <td style="text-align: center;"><span class="badge ${badgeClass}">${statusText}</span></td>
      `;
      tbody.appendChild(tr);
    });
  }

  function renderCharts() {
    const section = document.getElementById('analytics-charts-section');
    if (state.semesters.length === 0) {
      section.classList.add('hidden');
      window.AUCharts.destroyAll();
      return;
    }
    section.classList.remove('hidden');

    const sorted = [...state.semesters].sort((a, b) => a.semester_number - b.semester_number);
    const labels = sorted.map(s => `Sem ${s.semester_number}`);
    const gpas = sorted.map(s => s.gpa);
    const credits = sorted.map(s => s.total_credits);

    // Progressive cumulative OGPA across uploaded semesters
    const ogpas = [];
    for (let i = 0; i < sorted.length; i++) {
      const sub = sorted.slice(0, i + 1);
      ogpas.push(window.AUEngine.computeOGPA(sub, state.student_type).ogpa);
    }

    window.AUCharts.renderGPALines('gpaTrendLineChart', labels, gpas, ogpas);
    window.AUCharts.renderCreditBars('gpaCreditsBarChart', labels, credits);
  }

  // ==================== OCR PREPROCESSING + PARSING WORKFLOW ====================
  function getOcrPipelineOptions() {
    return {
      quarterTurns,
      mode: document.getElementById('select-ocr-mode').value,
      smartCrop: document.getElementById('chk-smart-crop').checked,
      deskew: document.getElementById('chk-deskew').checked,
      suppressGrid: document.getElementById('chk-grid-remove').checked
    };
  }

  async function processUploadedMarksheet(file) {
    if (!file) return;
    lastUploadedFile = file;

    const dropzone = document.getElementById('ocr-dropzone');
    const progressBox = document.getElementById('ocr-progress-box');
    const progressBar = document.getElementById('ocr-progress-bar');
    const progressStep = document.getElementById('ocr-progress-step');

    dropzone.classList.add('hidden');
    progressBox.classList.remove('hidden');
    progressBar.style.width = '4%';
    progressStep.textContent = 'Starting Computer Vision preprocessing...';

    const onProgress = (text, pct) => {
      progressStep.textContent = text;
      if (typeof pct === 'number') {
        progressBar.style.width = `${Math.min(100, Math.max(4, pct))}%`;
      }
    };

    try {
      const options = getOcrPipelineOptions();
      const pipelineRes = await window.AUOcrPipeline.preprocessMarksheet(file, options, onProgress);
      lastPipelineResult = pipelineRes;
      updatePreviewInspector(pipelineRes);

      if (typeof window.Tesseract === 'undefined') {
        throw new Error('Tesseract.js library is unavailable offline. Check internet connection or edit manually.');
      }

      const targetSemVal = document.getElementById('select-scan-semester').value;
      const targetSemOverride = targetSemVal === 'auto' ? null : Number(targetSemVal);

      const ocrResult = await window.AUOcrParser.runMarksheetOcr(pipelineRes, targetSemOverride, onProgress);
      openReviewEditorFromOcr(ocrResult);
    } catch (err) {
      console.error('OCR Processing Error:', err);
      const targetSemVal = document.getElementById('select-scan-semester').value;
      const fallbackSem = targetSemVal === 'auto' ? 1 : Number(targetSemVal);

      openReviewEditorFromOcr({
        status: 'failed',
        overallConfidence: 0,
        semesterNumber: fallbackSem,
        metadata: {},
        courses: [],
        rawText: err && err.message ? err.message : String(err)
      });
      showToast('OCR encountered an error — loaded blank editable template.', 'warning');
    } finally {
      progressBox.classList.add('hidden');
      dropzone.classList.remove('hidden');
    }
  }

  function updatePreviewInspector(pipelineRes) {
    const inspector = document.getElementById('ocr-preview-inspector');
    inspector.classList.remove('hidden');
    renderActivePreviewCanvas();

    const m = pipelineRes.metrics;
    const strip = document.getElementById('ocr-telemetry-strip');
    strip.innerHTML = `
      <span class="telemetry-pill">Mode: ${m.activeMode}</span>
      <span class="telemetry-pill">Upscale: ${m.scaleFactor}x (${m.processedSize})</span>
      <span class="telemetry-pill">Skew: ${m.skewAngle === 0 ? '0°' : m.skewAngle + '°'}</span>
      <span class="telemetry-pill">Grid: ${m.gridRows} rows × ${m.gridCols} cols</span>
      <span class="telemetry-pill">Auto-Crop: ${m.smartCropApplied ? 'Yes' : 'Full'}</span>
    `;
  }

  function renderActivePreviewCanvas() {
    if (!lastPipelineResult) return;
    const img = document.getElementById('ocr-preview-img');
    let canvas = lastPipelineResult.preprocessedCanvas;
    if (activePreviewMode === 'overlay') {
      canvas = lastPipelineResult.overlayCanvas;
    } else if (activePreviewMode === 'original') {
      canvas = lastPipelineResult.originalCanvas;
    }
    img.src = canvas.toDataURL('image/png');
  }

  // ==================== REVIEW / CORRECTION TABLE ====================
  function openReviewEditorFromOcr(ocrResult) {
    const card = document.getElementById('ocr-review-card');
    card.classList.remove('hidden');

    const badge = document.getElementById('review-confidence-badge');
    const pct = Math.round((ocrResult.overallConfidence || 0) * 100);
    badge.className = 'badge ' + (
      ocrResult.status === 'ok' ? 'badge-success' :
      ocrResult.status === 'partial' ? 'badge-warning' : 'badge-danger'
    );
    badge.textContent = ocrResult.status === 'failed'
      ? 'Low Confidence — Manual Entry'
      : `OCR Confidence: ${pct}% (${ocrResult.courses.length} courses)`;

    const statusBanner = document.getElementById('review-status-banner');
    statusBanner.classList.add('hidden');
    statusBanner.className = 'alert-box hidden';

    if (ocrResult.status === 'failed') {
      statusBanner.className = 'alert-box danger';
      statusBanner.innerHTML = `
        <strong><i class="fa-solid fa-triangle-exclamation"></i> OCR Could Not Reliably Parse This Image</strong><br>
        Rather than filling fake or corrupted data, a blank editable template for Semester ${ocrResult.semesterNumber} has been opened below.
        If the marksheet was sideways, click the Rotate button on the preview and press <strong>Re-scan</strong>, or type your courses directly.
      `;
    } else if (ocrResult.status === 'partial') {
      statusBanner.className = 'alert-box warning';
      statusBanner.innerHTML = `
        <strong><i class="fa-solid fa-circle-info"></i> Partial Extraction — Quick Check Recommended</strong><br>
        Uncertain fields are highlighted in amber below. Please review highlighted cells before saving.
      `;
    }

    // Detected Metadata Suggestion
    const profSuggest = document.getElementById('review-profile-suggestion');
    const meta = ocrResult.metadata || {};
    pendingDetectedMetadata = meta;

    if (meta.studentName || meta.registerNumber || meta.deptId) {
      const parts = [];
      if (meta.studentName) parts.push(`Name: <strong>${escapeHtml(meta.studentName)}</strong>`);
      if (meta.registerNumber) parts.push(`Reg No: <strong>${escapeHtml(meta.registerNumber)}</strong>`);
      if (meta.deptId) {
        const d = window.AUEngine.AU_DEPARTMENTS.find(x => x.id === meta.deptId);
        if (d) parts.push(`Dept: <strong>${escapeHtml(d.name)}</strong>`);
      }
      document.getElementById('review-profile-suggestion-text').innerHTML =
        `<i class="fa-solid fa-id-card"></i> Detected from marksheet: ${parts.join(' &bull; ')}`;
      profSuggest.classList.remove('hidden');
    } else {
      profSuggest.classList.add('hidden');
    }

    // Populate Semester & Exam Period
    document.getElementById('review-sem-select').value = String(ocrResult.semesterNumber || 1);
    document.getElementById('review-exam-period').value = meta.examYear || '';

    // Populate Editable Table (Blank rows if failed)
    const rowsToRender = ocrResult.courses.length > 0
      ? ocrResult.courses
      : [createBlankRow(), createBlankRow(), createBlankRow()];

    populateReviewTable(rowsToRender);

    // Raw OCR Text drawer
    const rawDetails = document.getElementById('raw-ocr-details');
    if (ocrResult.rawText) {
      document.getElementById('raw-ocr-text').textContent = ocrResult.rawText;
      rawDetails.classList.remove('hidden');
    } else {
      rawDetails.classList.add('hidden');
    }

    card.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function openManualSemesterEditor(semesterNumber = null, existingSemester = null) {
    const card = document.getElementById('ocr-review-card');
    card.classList.remove('hidden');

    const badge = document.getElementById('review-confidence-badge');
    badge.className = 'badge badge-info';
    badge.textContent = existingSemester ? `Editing Semester ${existingSemester.semester_number}` : 'Manual Semester Entry';

    document.getElementById('review-status-banner').classList.add('hidden');
    document.getElementById('review-profile-suggestion').classList.add('hidden');
    document.getElementById('raw-ocr-details').classList.add('hidden');

    let nextSem = semesterNumber || 1;
    if (!existingSemester && !semesterNumber) {
      for (let s = 1; s <= 8; s++) {
        if (!state.semesters.some(x => x.semester_number === s)) {
          nextSem = s;
          break;
        }
      }
    }

    document.getElementById('review-sem-select').value = String(existingSemester ? existingSemester.semester_number : nextSem);
    document.getElementById('review-exam-period').value = existingSemester ? (existingSemester.exam_month_year || '') : '';

    const rows = existingSemester && existingSemester.courses.length > 0
      ? existingSemester.courses
      : [createBlankRow(), createBlankRow()];

    populateReviewTable(rows);
    card.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function createBlankRow() {
    return {
      course_code: '',
      course_name: '',
      credit_hours: 3.0,
      letter_grade: 'A',
      grade_point: 9.0,
      credits_earned: 27.0,
      is_supplementary: false,
      uncertain: {},
      notes: []
    };
  }

  function populateReviewTable(courses) {
    const tbody = document.querySelector('#review-courses-table tbody');
    tbody.innerHTML = '';
    courses.forEach(c => appendReviewRow(tbody, c));
    refreshReviewNotes();
  }

  function appendReviewRow(tbody, course) {
    const tr = document.createElement('tr');
    const unc = course.uncertain || {};
    const anyUncertain = unc.code || unc.name || unc.credits || unc.grade;
    if (anyUncertain) tr.classList.add('row-uncertain');
    tr.dataset.notes = JSON.stringify(course.notes || []);

    const grade = window.AUEngine.VALID_GRADES.includes(String(course.letter_grade || '').toUpperCase())
      ? String(course.letter_grade).toUpperCase()
      : 'A';
    const ch = Number(course.credit_hours) || 0;
    const gp = window.AUEngine.getGradePoint(grade);
    const earned = Math.round(ch * gp * 100) / 100;

    tr.innerHTML = `
      <td>
        <input type="text" class="cell-input mono rv-code ${unc.code ? 'field-uncertain' : ''}"
               value="${escapeHtml(course.course_code || '')}" placeholder="e.g. 22CSPC403">
      </td>
      <td>
        <input type="text" class="cell-input rv-name ${unc.name ? 'field-uncertain' : ''}"
               value="${escapeHtml(course.course_name || '')}" placeholder="Course Name">
      </td>
      <td>
        <input type="number" step="0.5" min="0" max="15" class="cell-input center rv-credits ${unc.credits ? 'field-uncertain' : ''}"
               value="${ch}">
      </td>
      <td>
        <select class="cell-input center rv-grade ${unc.grade ? 'field-uncertain' : ''}">
          ${window.AUEngine.VALID_GRADES.map(g => `<option value="${g}" ${g === grade ? 'selected' : ''}>${g}</option>`).join('')}
        </select>
      </td>
      <td class="rv-gp" style="text-align: center; font-weight: 700; color: var(--text-muted);">${gp.toFixed(1)}</td>
      <td class="rv-earned" style="text-align: center; font-weight: 700;">${earned.toFixed(1)}</td>
      <td style="text-align: center;">
        <input type="checkbox" class="rv-supp" ${course.is_supplementary ? 'checked' : ''} title="Check if this course is an arrear/supplementary attempt">
      </td>
      <td style="text-align: center;">
        <button type="button" class="btn btn-danger-outline btn-xs rv-del" title="Remove row">
          <i class="fa-solid fa-trash"></i>
        </button>
      </td>
    `;

    const codeInp = tr.querySelector('.rv-code');
    const nameInp = tr.querySelector('.rv-name');
    const credInp = tr.querySelector('.rv-credits');
    const gradeSel = tr.querySelector('.rv-grade');
    const suppChk = tr.querySelector('.rv-supp');
    const gpCell = tr.querySelector('.rv-gp');
    const earnedCell = tr.querySelector('.rv-earned');

    function updateRowDerived() {
      const g = gradeSel.value;
      const c = parseFloat(credInp.value) || 0;
      const newGP = window.AUEngine.getGradePoint(g);
      gpCell.textContent = newGP.toFixed(1);
      earnedCell.textContent = (c * newGP).toFixed(1);
    }

    [codeInp, nameInp, credInp, gradeSel].forEach(el => {
      el.addEventListener('input', () => {
        el.classList.remove('field-uncertain');
        updateRowDerived();
      });
      el.addEventListener('change', () => {
        el.classList.remove('field-uncertain');
        updateRowDerived();
      });
    });

    suppChk.addEventListener('change', refreshReviewNotes);
    tr.querySelector('.rv-del').addEventListener('click', () => {
      tr.remove();
      refreshReviewNotes();
    });

    tbody.appendChild(tr);
  }

  function refreshReviewNotes() {
    const rows = document.querySelectorAll('#review-courses-table tbody tr');
    const semNum = Number(document.getElementById('review-sem-select').value);
    const notes = [];

    rows.forEach((tr, idx) => {
      const code = tr.querySelector('.rv-code').value.trim().toUpperCase();
      const supp = tr.querySelector('.rv-supp').checked;
      let rowNotes = [];
      try {
        rowNotes = JSON.parse(tr.dataset.notes || '[]');
      } catch (_) {}

      rowNotes.forEach(n => {
        notes.push(`<strong>${escapeHtml(code || 'Row ' + (idx + 1))}:</strong> ${escapeHtml(n)}`);
      });

      const match = code.match(/([1-8])[0-9]{2}[A-Z]?$/);
      if (match) {
        const nomSem = parseInt(match[1], 10);
        if (nomSem < semNum && !supp) {
          notes.push(`<strong>${escapeHtml(code)}:</strong> Course code indicates Semester ${nomSem} on a Semester ${semNum} sheet — consider checking "Arrear?".`);
        }
      }
    });

    const box = document.getElementById('review-notes-box');
    const list = document.getElementById('review-notes-list');
    if (notes.length > 0) {
      list.innerHTML = notes.map(n => `<li>${n}</li>`).join('');
      box.classList.remove('hidden');
    } else {
      list.innerHTML = '';
      box.classList.add('hidden');
    }
  }

  function reVerifyCurrentReviewRows() {
    const rows = document.querySelectorAll('#review-courses-table tbody tr');
    const semNum = Number(document.getElementById('review-sem-select').value);
    const verified = [];

    rows.forEach(tr => {
      const codeRaw = tr.querySelector('.rv-code').value.trim();
      const nameRaw = tr.querySelector('.rv-name').value.trim();
      const creditsRaw = tr.querySelector('.rv-credits').value;
      const gradeRaw = tr.querySelector('.rv-grade').value;
      const isSupp = tr.querySelector('.rv-supp').checked;

      if (!codeRaw && !nameRaw) return;
      const checked = window.AUOcrParser.parseAndValidateRow({
        codeRaw,
        nameRaw,
        creditsRaw,
        gpRaw: String(window.AUEngine.getGradePoint(gradeRaw)),
        earnedRaw: '',
        gradeRaw,
        resultRaw: ''
      }, semNum, 100);
      if (isSupp) checked.is_supplementary = true;
      verified.push(checked);
    });

    populateReviewTable(verified.length > 0 ? verified : [createBlankRow()]);
    showToast('Verified codes, course titles & grade math.', 'success');
  }

  function saveReviewedSemester() {
    const rows = document.querySelectorAll('#review-courses-table tbody tr');
    const courses = [];

    rows.forEach(tr => {
      const code = tr.querySelector('.rv-code').value.trim().toUpperCase();
      const name = tr.querySelector('.rv-name').value.trim();
      const hours = parseFloat(tr.querySelector('.rv-credits').value);
      const grade = tr.querySelector('.rv-grade').value;
      const isSupp = tr.querySelector('.rv-supp').checked;

      if (code || name) {
        courses.push({
          course_code: code || 'COURSE',
          course_name: name || 'Untitled Subject',
          credit_hours: isNaN(hours) ? 0 : hours,
          letter_grade: grade,
          is_supplementary: isSupp
        });
      }
    });

    if (courses.length === 0) {
      showToast('Please enter at least one valid course before saving.', 'warning');
      return;
    }

    const semNum = Number(document.getElementById('review-sem-select').value);
    const period = document.getElementById('review-exam-period').value.trim();
    const semRecord = window.AUEngine.buildSemesterRecord(semNum, period, courses, 1.0);

    state.semesters = state.semesters.filter(s => s.semester_number !== semNum);
    state.semesters.push(semRecord);
    activeSemNum = semNum;
    persistState();

    document.getElementById('ocr-review-card').classList.add('hidden');
    renderDashboard();
    showToast(`Saved Semester ${semNum} (GPA ${semRecord.gpa.toFixed(2)})!`, 'success');
  }

  // ==================== PRINTING ====================
  function populatePrintAreas(ogpaStats, pct, honours) {
    const deptObj = window.AUEngine.AU_DEPARTMENTS.find(d => d.id === state.deptId);
    const branch = deptObj ? deptObj.name : 'Engineering & Technology';
    const studentName = (state.name || 'Student').toUpperCase();
    const rollNo = state.roll || 'Not specified';

    // 1. Transcript Summary HTML
    const sorted = [...state.semesters].sort((a, b) => a.semester_number - b.semester_number);
    const semBlocks = sorted.map(s => {
      const semStat = window.AUEngine.computeGPA(s.courses);
      const exclNote = semStat.excludedCount > 0 ? ` (${semStat.excludedCredits.toFixed(1)} cr RA/W excluded)` : '';
      const rowsHtml = s.courses.map(c => `
        <tr>
          <td style="padding:5px 8px; border-bottom:1px solid #e2e8f0; font-family:monospace;">${escapeHtml(c.course_code)}</td>
          <td style="padding:5px 8px; border-bottom:1px solid #e2e8f0;">${escapeHtml(c.course_name)}${c.is_supplementary ? ' <em>(Supp)</em>' : ''}</td>
          <td style="padding:5px 8px; border-bottom:1px solid #e2e8f0; text-align:center;">${Number(c.credit_hours).toFixed(1)}</td>
          <td style="padding:5px 8px; border-bottom:1px solid #e2e8f0; text-align:center; font-weight:700;">${escapeHtml(c.letter_grade)}</td>
          <td style="padding:5px 8px; border-bottom:1px solid #e2e8f0; text-align:center;">${Number(c.grade_point).toFixed(1)}</td>
          <td style="padding:5px 8px; border-bottom:1px solid #e2e8f0; text-align:center;">${Number(c.credits_earned).toFixed(1)}</td>
        </tr>
      `).join('');

      return `
        <div style="margin-bottom:20px; page-break-inside:avoid;">
          <h4 style="color:#800020; border-bottom:1.5px solid #800020; padding-bottom:4px; margin-bottom:8px; font-size:0.9rem;">
            Semester ${s.semester_number} (${escapeHtml(s.exam_month_year)}) &mdash; GPA: ${semStat.gpa.toFixed(2)} | Calc. Credits: ${semStat.totalCredits.toFixed(1)}${exclNote}
          </h4>
          <table style="width:100%; border-collapse:collapse; font-size:0.78rem;">
            <thead>
              <tr style="background:#f1f5f9; text-align:left;">
                <th style="padding:5px 8px;">Code</th>
                <th style="padding:5px 8px;">Course Title</th>
                <th style="padding:5px 8px; text-align:center;">Credits</th>
                <th style="padding:5px 8px; text-align:center;">Grade</th>
                <th style="padding:5px 8px; text-align:center;">GP</th>
                <th style="padding:5px 8px; text-align:center;">Points</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      `;
    }).join('');

    document.getElementById('print-summary-area').innerHTML = `
      <div style="text-align:center; border-bottom:2px solid #800020; padding-bottom:12px; margin-bottom:18px;">
        <h2 style="color:#800020; margin:0; text-transform:uppercase;">Annamalai University</h2>
        <p style="margin:2px 0 0; font-size:0.8rem; color:#475569; text-transform:uppercase; font-weight:700;">
          Faculty of Engineering and Technology &bull; Cumulative GPA / OGPA Statement
        </p>
      </div>
      <div style="display:flex; justify-content:space-between; font-size:0.8rem; margin-bottom:18px; border-bottom:1px solid #cbd5e1; padding-bottom:10px;">
        <div>
          <p><strong>Name:</strong> ${escapeHtml(studentName)}</p>
          <p><strong>Register No:</strong> ${escapeHtml(rollNo)}</p>
        </div>
        <div style="text-align:right;">
          <p><strong>Programme:</strong> B.E. ${escapeHtml(branch)}</p>
          <p><strong>Entry Mode:</strong> ${escapeHtml(state.student_type)}</p>
        </div>
      </div>
      ${semBlocks}
      <div style="margin-top:24px; border:2px solid #800020; border-radius:6px; padding:14px 18px; background:#f8fafc; page-break-inside:avoid;">
        <div style="display:grid; grid-template-columns:1fr 1fr; row-gap:6px; font-size:0.85rem; font-weight:700;">
          <span>Cumulative OGPA / CGPA:</span><span style="text-align:right;">${ogpaStats.ogpa.toFixed(2)} / 10.00</span>
          <span>Equivalent Percentage ((OGPA/CGPA - 0.25) &times; 10):</span><span style="text-align:right;">${pct.toFixed(1)}%</span>
          <span>Credits Evaluated (Excl. RA / W):</span><span style="text-align:right;">${ogpaStats.credits.toFixed(1)}${ogpaStats.excludedCount > 0 ? ` (${ogpaStats.excludedCredits.toFixed(1)} cr RA/W excl.)` : ''}</span>
          <span>Honours Eligibility Status:</span>
          <span style="text-align:right; color:${honours.eligible ? '#10b981' : '#ef4444'};">${honours.eligible ? 'ELIGIBLE' : 'NOT ELIGIBLE'}</span>
        </div>
      </div>
    `;

    // 2. Honours Certificate HTML
    if (!honours.eligible) {
      document.getElementById('print-cert-area').innerHTML = '';
    } else {
      const semRangeLabel = state.student_type === 'Lateral' ? 'III–VIII' : 'I–VIII';
      document.getElementById('print-cert-area').innerHTML = `
        <div style="text-align:center; border-bottom:2px solid #800020; padding-bottom:14px; margin-bottom:24px;">
          <h1 style="color:#800020; margin:0; text-transform:uppercase; font-size:1.75rem;">Annamalai University</h1>
          <p style="margin:4px 0 0; font-size:0.8rem; letter-spacing:0.1em; color:#475569; text-transform:uppercase; font-weight:700;">
            Faculty of Engineering and Technology
          </p>
        </div>
        <h2 style="text-align:center; text-transform:uppercase; font-size:1.25rem; margin-bottom:24px; text-decoration:underline; text-underline-offset:6px;">
          B.E. Honours Eligibility Summary Certificate
        </h2>
        <p style="font-size:0.95rem; line-height:2; text-align:center; max-width:600px; margin:0 auto 24px;">
          This certifies that <strong>${escapeHtml(studentName)}</strong>
          (Register No: <strong style="font-family:monospace;">${escapeHtml(rollNo)}</strong>),
          enrolled in <strong>B.E. ${escapeHtml(branch)}</strong> (${escapeHtml(state.student_type)} Entry, Semesters ${semRangeLabel}),
          has passed all recorded courses on first appearance with zero RA/W/supplementary attempts
          across ${ogpaStats.semesterCount} recorded semester(s).
        </p>
        <p style="text-align:center; font-size:1.1rem; font-weight:800; color:#800020; margin-bottom:28px;">
          &#9733; HONOURS STANDING: ELIGIBLE &#9733;
        </p>
        <div style="max-width:380px; margin:0 auto; border:1px solid #cbd5e1; border-radius:6px; padding:14px 18px; background:#f8fafc; font-size:0.82rem;">
          <div style="display:grid; grid-template-columns:1fr 1fr; row-gap:6px; font-weight:600;">
            <span>Cumulative OGPA / CGPA:</span><span style="text-align:right; font-family:monospace;">${ogpaStats.ogpa.toFixed(2)} / 10.00</span>
            <span>Equivalent Percentage:</span><span style="text-align:right; font-family:monospace;">${pct.toFixed(1)}%</span>
            <span>Total Credits Earned:</span><span style="text-align:right; font-family:monospace;">${ogpaStats.credits.toFixed(1)}</span>
          </div>
        </div>
      `;
    }
  }

  function triggerPrint(modeClass) {
    document.body.classList.remove('print-mode-summary', 'print-mode-cert');
    document.body.classList.add(modeClass);
    window.print();
  }

  // ==================== EVENT BINDING ====================
  function bindEvents() {
    // Profile inputs
    document.getElementById('input-student-name').addEventListener('input', e => {
      state.name = e.target.value;
      persistState();
      renderProfileHeader();
      if (state.semesters.length) renderDashboard();
    });

    document.getElementById('input-student-roll').addEventListener('input', e => {
      state.roll = e.target.value;
      persistState();
      renderProfileHeader();
      if (state.semesters.length) renderDashboard();
    });

    document.getElementById('select-student-dept').addEventListener('change', e => {
      state.deptId = e.target.value;
      persistState();
      renderProfileHeader();
      if (state.semesters.length) renderDashboard();
    });

    document.getElementById('select-student-type').addEventListener('change', e => {
      state.student_type = e.target.value;
      persistState();
      renderProfileHeader();
      renderDashboard();
    });

    // Math Formula Toggle Buttons
    [
      { btn: 'btn-toggle-sem-math', box: 'kpi-sem-math-step' },
      { btn: 'btn-toggle-ogpa-math', box: 'kpi-ogpa-math-step' },
      { btn: 'btn-toggle-pct-math', box: 'kpi-pct-math-step' }
    ].forEach(pair => {
      document.getElementById(pair.btn).addEventListener('click', () => {
        const box = document.getElementById(pair.box);
        const icon = document.querySelector(`#${pair.btn} i`);
        box.classList.toggle('hidden');
        if (icon) icon.className = box.classList.contains('hidden') ? 'fa-solid fa-chevron-down' : 'fa-solid fa-chevron-up';
      });
    });

    // OCR Dropzone
    const dropzone = document.getElementById('ocr-dropzone');
    const fileInput = document.getElementById('ocr-file-input');

    dropzone.addEventListener('click', () => fileInput.click());
    dropzone.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        fileInput.click();
      }
    });
    fileInput.addEventListener('change', e => {
      if (e.target.files && e.target.files[0]) {
        quarterTurns = 0;
        processUploadedMarksheet(e.target.files[0]);
        e.target.value = '';
      }
    });

    dropzone.addEventListener('dragover', e => {
      e.preventDefault();
      dropzone.classList.add('drag-active');
    });
    dropzone.addEventListener('dragleave', () => dropzone.classList.remove('drag-active'));
    dropzone.addEventListener('drop', e => {
      e.preventDefault();
      dropzone.classList.remove('drag-active');
      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
        quarterTurns = 0;
        processUploadedMarksheet(e.dataTransfer.files[0]);
      }
    });

    // Preview tabs & rotate/rescan
    document.querySelectorAll('.preview-tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.preview-tab-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        activePreviewMode = btn.dataset.preview;
        renderActivePreviewCanvas();
      });
    });

    document.getElementById('btn-rotate-left').addEventListener('click', () => {
      if (!lastUploadedFile) return;
      quarterTurns = (quarterTurns + 3) % 4;
      processUploadedMarksheet(lastUploadedFile);
    });
    document.getElementById('btn-rotate-right').addEventListener('click', () => {
      if (!lastUploadedFile) return;
      quarterTurns = (quarterTurns + 1) % 4;
      processUploadedMarksheet(lastUploadedFile);
    });
    document.getElementById('btn-rescan-image').addEventListener('click', () => {
      if (!lastUploadedFile) return;
      processUploadedMarksheet(lastUploadedFile);
    });

    // Apply Detected Profile
    document.getElementById('btn-apply-detected-profile').addEventListener('click', () => {
      if (!pendingDetectedMetadata) return;
      if (pendingDetectedMetadata.studentName) state.name = pendingDetectedMetadata.studentName;
      if (pendingDetectedMetadata.registerNumber) state.roll = pendingDetectedMetadata.registerNumber;
      if (pendingDetectedMetadata.deptId) state.deptId = pendingDetectedMetadata.deptId;
      persistState();
      syncProfileUI();
      renderDashboard();
      document.getElementById('review-profile-suggestion').classList.add('hidden');
      showToast('Student profile updated from marksheet!', 'success');
    });

    // Review Table Controls
    document.getElementById('btn-review-add-row').addEventListener('click', () => {
      const tbody = document.querySelector('#review-courses-table tbody');
      appendReviewRow(tbody, createBlankRow());
    });
    document.getElementById('btn-review-recheck').addEventListener('click', reVerifyCurrentReviewRows);
    document.getElementById('review-sem-select').addEventListener('change', refreshReviewNotes);
    document.getElementById('btn-review-cancel').addEventListener('click', () => {
      document.getElementById('ocr-review-card').classList.add('hidden');
    });
    document.getElementById('btn-review-save').addEventListener('click', saveReviewedSemester);

    // Manual Semester CRUD
    document.getElementById('btn-add-manual-sem').addEventListener('click', () => openManualSemesterEditor());
    document.getElementById('btn-edit-active-sem').addEventListener('click', () => {
      const activeSem = state.semesters.find(s => s.semester_number === activeSemNum);
      if (activeSem) openManualSemesterEditor(activeSem.semester_number, activeSem);
    });
    document.getElementById('btn-delete-active-sem').addEventListener('click', () => {
      if (activeSemNum === null) return;
      if (!confirm(`Delete Semester ${activeSemNum} and all its courses?`)) return;
      state.semesters = state.semesters.filter(s => s.semester_number !== activeSemNum);
      persistState();
      renderDashboard();
      showToast(`Deleted Semester ${activeSemNum}.`, 'info');
    });

    // Sample Data & Clear All
    document.getElementById('btn-load-sample').addEventListener('click', () => {
      if (state.semesters.length > 0 && !confirm('Replace current semesters with sample AU data?')) return;
      state.name = state.name || 'SREEMAN C';
      state.roll = state.roll || '24131041100821096';
      state.deptId = 'dept-cse';
      state.student_type = 'Regular';
      state.semesters = window.AUEngine.createSampleData();
      activeSemNum = 1;
      persistState();
      syncProfileUI();
      renderDashboard();
      showToast('Loaded sample Annamalai University records.', 'success');
    });

    document.getElementById('btn-clear-all').addEventListener('click', () => {
      if (!confirm('Clear all saved semesters and reset student records?')) return;
      state.semesters = [];
      activeSemNum = null;
      persistState();
      document.getElementById('ocr-review-card').classList.add('hidden');
      renderDashboard();
      showToast('All semester records cleared.', 'info');
    });

    // JSON Export / Import
    document.getElementById('btn-export-json').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `AU_GPA_Backup_${(state.roll || 'student').replace(/[^a-zA-Z0-9]/g, '')}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Exported academic record JSON.', 'success');
    });

    const importInput = document.getElementById('import-json-input');
    document.getElementById('btn-import-json').addEventListener('click', () => importInput.click());
    importInput.addEventListener('change', e => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          state = window.AUEngine.validateImportedPayload(parsed);
          activeSemNum = state.semesters.length > 0 ? state.semesters[0].semester_number : null;
          persistState();
          syncProfileUI();
          renderDashboard();
          showToast(`Imported ${state.semesters.length} semester(s) successfully.`, 'success');
        } catch (err) {
          showToast(`Import failed: ${err.message}`, 'danger');
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    // Print Controls
    document.getElementById('btn-print-summary').addEventListener('click', () => triggerPrint('print-mode-summary'));
    document.getElementById('btn-print-cert').addEventListener('click', () => triggerPrint('print-mode-cert'));
    window.addEventListener('afterprint', () => {
      document.body.classList.remove('print-mode-summary', 'print-mode-cert');
    });

    // Official AU Regulation Guide & Marks-to-Grade Estimator
    document.getElementById('btn-toggle-reg-guide').addEventListener('click', () => {
      const body = document.getElementById('au-reg-guide-body');
      const btn = document.getElementById('btn-toggle-reg-guide');
      const willShow = body.classList.contains('hidden');
      body.classList.toggle('hidden', !willShow);
      btn.innerHTML = willShow
        ? '<i class="fa-solid fa-book-open"></i> Hide Grade Scale &amp; Rules'
        : '<i class="fa-solid fa-book-open"></i> Show Grade Scale &amp; Rules';
    });

    ['est-total-marks', 'est-course-kind', 'est-endsem-marks', 'est-absent', 'est-withdrawn'].forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('input', updateMarksEstimator);
        el.addEventListener('change', updateMarksEstimator);
      }
    });
  }

  function populateRegulationGuideTable() {
    const tbody = document.getElementById('au-reg-scale-tbody');
    if (!tbody || !window.AUEngine.AU_GRADE_SCALE) return;
    tbody.innerHTML = window.AUEngine.AU_GRADE_SCALE.map(row => {
      const badgeCls = row.grade === 'W' ? 'badge-warning' : row.points === 0 ? 'badge-danger' : 'badge-success';
      return `
        <tr>
          <td>${escapeHtml(row.range)}</td>
          <td style="text-align: center; font-weight: 800; color: var(--primary);">${escapeHtml(row.grade)}</td>
          <td style="text-align: center; font-family: monospace; font-weight: 700;">${Number(row.points).toFixed(1)}</td>
          <td><span class="badge ${badgeCls}">${escapeHtml(row.status)}</span></td>
        </tr>
      `;
    }).join('');
  }

  function updateMarksEstimator() {
    const totalEl = document.getElementById('est-total-marks');
    const kindEl = document.getElementById('est-course-kind');
    const endsemEl = document.getElementById('est-endsem-marks');
    const endsemLabel = document.getElementById('est-endsem-label');
    const absentEl = document.getElementById('est-absent');
    const withdrawnEl = document.getElementById('est-withdrawn');
    if (!totalEl || !kindEl || !endsemEl) return;

    const kind = kindEl.value === 'practical' ? 'practical' : 'theory';
    if (kind === 'practical') {
      endsemEl.max = '60';
      endsemEl.placeholder = 'e.g. 42 (optional)';
      if (endsemLabel) endsemLabel.textContent = 'End-Sem Exam Marks (out of 60, optional)';
    } else {
      endsemEl.max = '75';
      endsemEl.placeholder = 'e.g. 52 (optional)';
      if (endsemLabel) endsemLabel.textContent = 'End-Sem Exam Marks (out of 75, optional)';
    }

    const res = window.AUEngine.marksToGrade(totalEl.value, {
      kind,
      endSemMarks: endsemEl.value,
      absent: Boolean(absentEl && absentEl.checked),
      withdrawn: Boolean(withdrawnEl && withdrawnEl.checked)
    });

    const gradeBadge = document.getElementById('est-grade-badge');
    const gpBadge = document.getElementById('est-gp-badge');
    const statusBadge = document.getElementById('est-status-badge');
    const reasonText = document.getElementById('est-reason-text');

    gradeBadge.textContent = `Grade: ${res.grade}`;
    gradeBadge.className = `badge ${res.grade === 'W' ? 'badge-warning' : res.grade === 'RA' ? 'badge-danger' : 'badge-info'}`;

    gpBadge.textContent = `GP: ${Number(res.points).toFixed(1)}`;
    gpBadge.className = `badge ${res.points > 0 ? 'badge-success' : 'badge-danger'}`;

    statusBadge.textContent = res.status;
    statusBadge.className = `badge ${res.status === 'PASS' ? 'badge-success' : res.status === 'WITHDRAWN' ? 'badge-warning' : 'badge-danger'}`;

    reasonText.textContent = res.reason;
  }

  // ==================== INIT ====================
  document.addEventListener('DOMContentLoaded', () => {
    populateDepartmentSelect();
    populateRegulationGuideTable();
    initTheme();
    syncProfileUI();
    bindEvents();
    updateMarksEstimator();
    renderDashboard();
  });
})(window, document);
