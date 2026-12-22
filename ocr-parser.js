/**
 * ocr-parser.js
 * High-accuracy multi-pass Tesseract.js engine & spatial Annamalai University marksheet parser.
 * Combines PSM 6 primary pass, PSM 11 / Binary secondary pass, cell-level whitelisted re-OCR,
 * spatial grid clustering (handling multi-line wrapped cell text), metadata extraction,
 * post-OCR character error correction, and mathematical triangulation.
 */
(function (window) {
  'use strict';

  const TESS_BEST_CDN = 'https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng@1.0.0/4.0.0_best_int';
  let workerInstance = null;
  let workerLangMode = 'best';
  let activeLogger = null;

  async function ensureWorker(onProgress) {
    activeLogger = onProgress || null;
    if (workerInstance) return workerInstance;

    const loggerProxy = (m) => {
      if (typeof activeLogger === 'function' && m) {
        if (m.status === 'recognizing text') {
          activeLogger(`Recognizing text (${Math.round((m.progress || 0) * 100)}%)...`, 65 + Math.round((m.progress || 0) * 20));
        } else if (m.status === 'loading language traineddata') {
          activeLogger('Downloading high-accuracy English OCR model (cached after 1st use)...', 62);
        } else if (m.status) {
          activeLogger(`OCR Engine: ${m.status}...`, 64);
        }
      }
    };

    try {
      workerLangMode = 'best_int';
      workerInstance = await window.Tesseract.createWorker('eng', 1, {
        langPath: TESS_BEST_CDN,
        logger: loggerProxy
      });
    } catch (bestErr) {
      console.warn('Best traineddata CDN failed, falling back to default Tesseract CDN:', bestErr);
      workerLangMode = 'default';
      workerInstance = await window.Tesseract.createWorker('eng', 1, {
        logger: loggerProxy
      });
    }
    return workerInstance;
  }

  async function recognizeWithParams(worker, sourceCanvas, params) {
    await worker.setParameters({
      tessedit_pageseg_mode: String(params.psm || '6'),
      preserve_interword_spaces: params.preserveSpaces !== undefined ? String(params.preserveSpaces) : '1',
      tessedit_char_whitelist: params.whitelist || ''
    });
    const res = await worker.recognize(sourceCanvas);
    return res.data;
  }

  function cleanNoiseEdges(token) {
    return String(token || '')
      .replace(/^[|[\](){}<>.,:;=_'"`~\\/]+/, '')
      .replace(/[|[\](){}<>.,:;=_'"`~\\/]+$/, '')
      .trim();
  }

  /**
   * Normalizes & repairs AU Course Codes such as 22ETHS201, 22CSPC406, 18BSMC101.
   * Requires >= 2 genuine digits before lookalike mapping so plain words ("DATABASE") never false-match.
   */
  function repairCourseCode(raw) {
    const pre = String(raw || '').toUpperCase().replace(/¢/g, '6').replace(/\$/g, '5');
    const cleaned = pre.replace(/[^A-Z0-9]/g, '');
    if (cleaned.length < 7 || cleaned.length > 11) {
      return { code: cleaned, valid: false, repaired: false };
    }

    const rawDigits = (cleaned.match(/[0-9]/g) || []).length;
    if (rawDigits < 3) {
      return { code: cleaned, valid: false, repaired: false };
    }

    const chars = cleaned.split('');
    let repaired = pre !== String(raw || '').toUpperCase();

    // Conservative digit lookalike map (excludes common vowel/consonant false positives like A/D/E on words)
    const mapToDigit = { O: '0', Q: '0', I: '1', L: '1', Z: '2', S: '5', G: '6', T: '7', B: '8' };
    const mapToLetter = { '0': 'O', '1': 'I', '2': 'Z', '4': 'A', '5': 'S', '6': 'G', '8': 'B' };

    for (let i = 0; i < 2 && i < chars.length; i++) {
      if (!/[0-9]/.test(chars[i]) && mapToDigit[chars[i]]) {
        chars[i] = mapToDigit[chars[i]];
        repaired = true;
      }
    }

    // Only treat trailing letter as optional elective suffix when length >= 10 (2 reg + 4 dept + 3 digits + 1 letter).
    // On 8-9 char codes like 22ETHS105 misread as 22ETHS10S, the last char is digit 3 of the course number!
    const len = chars.length;
    const tailOffset = len >= 10 && /[A-Z]$/.test(cleaned) && /[0-9OIZSB]/.test(chars[len - 2]) ? 4 : 3;
    const digitStart = len - tailOffset;

    if (digitStart >= 4) {
      for (let i = 2; i < digitStart; i++) {
        if (/[0-9]/.test(chars[i]) && mapToLetter[chars[i]]) {
          chars[i] = mapToLetter[chars[i]];
          repaired = true;
        }
      }
      for (let i = digitStart; i < digitStart + 3 && i < len; i++) {
        if (!/[0-9]/.test(chars[i]) && mapToDigit[chars[i]]) {
          chars[i] = mapToDigit[chars[i]];
          repaired = true;
        }
      }
    }

    const candidate = chars.join('');
    const regYear = parseInt(candidate.slice(0, 2), 10);
    const validPattern = /^[0-9]{2}[A-Z]{2,5}[0-9]{3}[A-Z]?$/.test(candidate);
    const valid = validPattern && regYear >= 14 && regYear <= 35;
    return { code: candidate, valid, repaired };
  }

  /**
   * Parses numeric values from noisy OCR tokens (fixes O->0, l->1, S->5, missing dots like 15->1.5).
   */
  function repairDecimal(raw, kind) {
    if (raw === null || raw === undefined) return { value: null, repaired: false };
    let s = String(raw).trim().replace(/,/g, '.').replace(/\s+/g, '');
    if (!s) return { value: null, repaired: false };

    const orig = s;
    s = s.replace(/[OoDdQq]/g, '0')
      .replace(/[Il|!]/g, '1')
      .replace(/[Zz]/g, '2')
      .replace(/[Ss$]/g, '5')
      .replace(/[Gg]/g, '6')
      .replace(/[Bb]/g, '8')
      .replace(/[^0-9.]/g, '');

    // Collapse multiple dots keeping first/last sensible decimal
    const dotParts = s.split('.');
    if (dotParts.length > 2) {
      s = dotParts[0] + '.' + dotParts.slice(1).join('');
    }
    if (!s || s === '.') return { value: null, repaired: false };

    let num = parseFloat(s);
    if (isNaN(num)) return { value: null, repaired: false };

    let repaired = s !== orig;

    if (kind === 'credits') {
      if (num >= 10 && num <= 60 && num % 5 === 0) {
        num = num / 10;
        repaired = true;
      } else if (num > 6 && num <= 10 && s.indexOf('.') === -1) {
        // Rare single credit typo? Leave >= 1..6 valid, snap unusual if needed later
      }
    } else if (kind === 'gp') {
      if (num >= 50 && num <= 100 && num % 10 === 0) {
        num = num / 10;
        repaired = true;
      }
    } else if (kind === 'earned') {
      if (num >= 60 && num <= 600 && !s.includes('.') && num % 5 === 0) {
        // Only normalize by /10 if >= 65 (max 6*10=60 in normal 1 sem subject)
        if (num >= 65 || num === 15 || num === 35 || num === 45 || num === 55) {
          num = num / 10;
          repaired = true;
        }
      }
    }

    return { value: Math.round(num * 100) / 100, repaired };
  }

  /**
   * Repairs OCR misreads on AU Letter Grades: S, A, B, C, D, E, RA, AB, W.
   */
  function repairLetterGrade(raw, resultHint = '') {
    const cleaned = String(raw || '').toUpperCase().replace(/[^A-Z0-9$]/g, '');
    const hintUpper = String(resultHint || '').toUpperCase();
    const validSet = new Set(window.AUEngine.VALID_GRADES);

    if (validSet.has(cleaned)) {
      return { grade: cleaned, valid: true, repaired: false };
    }

    const fixMap = {
      '5': 'S',
      '$': 'S',
      '8': 'B',
      '3': 'B',
      'R': hintUpper.includes('PASS') ? 'B' : 'RA',
      '4': 'A',
      '6': 'C',
      'G': 'C',
      '0': 'D',
      'O': 'D',
      'Q': 'D',
      'F': 'RA',
      'FAIL': 'RA',
      'REAPPEAR': 'RA',
      'ABS': 'RA',
      'ABSENT': 'RA',
      'WITHDRAWN': 'W'
    };

    if (Object.prototype.hasOwnProperty.call(fixMap, cleaned)) {
      return { grade: fixMap[cleaned], valid: true, repaired: true };
    }

    // Handle 2-char artifacts like "B1", "A1", "|B" that slipped edge trim
    if (cleaned.length === 2) {
      const c0 = cleaned[0];
      const c1 = cleaned[1];
      if (validSet.has(c0) && /[0-9IL]/.test(c1)) {
        return { grade: c0, valid: true, repaired: true };
      }
      if (validSet.has(c1) && /[0-9IL]/.test(c0)) {
        return { grade: c1, valid: true, repaired: true };
      }
    }

    if (hintUpper.includes('FAIL') || hintUpper.includes('RA') || hintUpper.includes('AB')) {
      return { grade: 'RA', valid: false, repaired: true };
    }

    return { grade: cleaned || '', valid: false, repaired: false };
  }

  function levenshteinRatio(a, b) {
    const s1 = a.toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
    const s2 = b.toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!s1 || !s2) return 0;
    if (s1 === s2) return 1;

    const m = s1.length;
    const n = s2.length;
    const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;

    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        const cost = s1[i - 1] === s2[j - 1] ? 0 : 1;
        dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      }
    }
    return 1 - dp[m][n] / Math.max(m, n);
  }

  /**
   * Cleans OCR artifacts in Course Names (roman numerals, border bars, AU spacing quirks, catalog assist).
   */
  function repairCourseName(rawName, courseCode) {
    let name = String(rawName || '')
      .replace(/[|[\]{}_~]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toUpperCase();

    // Common portal typos & OCR numeral confusions
    name = name
      .replace(/\bANDLANGUAGE\b/g, 'AND LANGUAGE')
      .replace(/\bANDEARTHING\b/g, 'AND EARTHING')
      .replace(/-\s*(111|LIL|LLL|IlI|III)\b/g, '- III')
      .replace(/-\s*(11|IL|LI|LL|II)\b/g, '- II')
      .replace(/-\s*(1|I|L)\s*$/g, '- I')
      .replace(/^[-.,:;\s]+|[-.,:;\s]+$/g, '')
      .trim();

    let fixedByCatalog = false;
    const catalog = window.AUEngine.AU_KNOWN_COURSES;
    if (courseCode && catalog && catalog[courseCode]) {
      const refName = catalog[courseCode].name;
      const sim = levenshteinRatio(name, refName);
      if (!name || name.length < 4 || sim >= 0.45) {
        if (name !== refName) fixedByCatalog = true;
        name = refName;
      }
    }

    return { name, fixedByCatalog };
  }

  /**
   * Extracts Student Metadata (Name, Register No, Programme, Faculty, Semester, Exam Year)
   * from recognized spatial lines and full text.
   */
  function extractMetadata(fullText, words) {
    const text = String(fullText || '');
    const lines = text.split('\n').map(l => l.trim()).filter(Boolean);

    let studentName = null;
    let registerNumber = null;
    let programme = null;
    let deptId = null;
    let examYear = null;

    // Build visual lines from words for accurate horizontal key:value lookup
    const visualLines = clusterWordsIntoVisualLines(words || []);

    for (const vLine of visualLines) {
      const lineStr = vLine.words.map(w => cleanNoiseEdges(w.text)).filter(Boolean).join(' ');
      const upper = lineStr.toUpperCase();

      if (!studentName && !/COURSE\s+NAME/i.test(upper)) {
        const m = lineStr.match(/(?:Student\s*)?Name\s*[:|]\s*([A-Z][A-Z.\s]{1,45})$/i) || lineStr.match(/^\s*Name\s+([A-Z][A-Z.\s]{1,45})$/i);
        if (m && !/REGISTER|PROGRAMME|FACULTY|CREDIT|GRADE|HOURS|RESULT|SEMESTER|MARKS/i.test(m[1])) {
          studentName = m[1].replace(/[|]/g, '').trim();
        }
      }

      if (!registerNumber) {
        const m = lineStr.match(/Reg(?:ister)?\s*(?:Number|No\.?)?\s*[:|]?\s*([A-Z0-9OoIl]{8,22})/i);
        if (m) {
          let reg = m[1].toUpperCase().replace(/[Oo]/g, '0').replace(/[Il]/g, '1');
          registerNumber = reg;
        }
      }

      if (!programme && /PROGRAMME|DEGREE|BRANCH/i.test(upper)) {
        const m = lineStr.match(/(?:Programme|Degree|Branch)\s*[:|]?\s*(.+)$/i);
        if (m) {
          programme = m[1].trim();
          deptId = window.AUEngine.matchDepartmentFromText(programme);
        }
      }

      if (!examYear) {
        const ym = lineStr.match(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z./\-\s]*(20[1-3][0-9])\b/i);
        if (ym) {
          examYear = `${ym[1].slice(0, 3).toUpperCase()} ${ym[2]}`;
        }
      }
    }

    // Regex fallbacks on full text
    if (!registerNumber) {
      const regFallback = text.match(/\b(2[0-9]{12,18}|1[0-9]{8,16})\b/);
      if (regFallback) registerNumber = regFallback[1];
    }
    if (!deptId) {
      deptId = window.AUEngine.matchDepartmentFromText(text);
    }
    if (!examYear) {
      // Handle wrapped "May" ... "2025" in same document
      const monthMatch = text.match(/\b(May|Nov|Apr|Dec|Jun)\b/i);
      const yearMatch = text.match(/\b(202[0-9]|201[8-9])\b/);
      if (monthMatch && yearMatch) {
        examYear = `${monthMatch[1].slice(0, 3).toUpperCase()} ${yearMatch[1]}`;
      }
    }

    return { studentName, registerNumber, programme, deptId, examYear };
  }

  /**
   * Clusters Tesseract words into horizontal visual lines using word yCenter overlap.
   */
  function clusterWordsIntoVisualLines(words) {
    if (!words || words.length === 0) return [];
    const sorted = [...words].filter(w => w.text && w.text.trim()).sort((a, b) => {
      const ay = (a.bbox.y0 + a.bbox.y1) / 2;
      const by = (b.bbox.y0 + b.bbox.y1) / 2;
      return ay - by;
    });

    const heights = sorted.map(w => w.bbox.y1 - w.bbox.y0).filter(h => h > 4).sort((a, b) => a - b);
    const medianH = heights.length ? heights[Math.floor(heights.length / 2)] : 24;
    const tol = Math.max(8, medianH * 0.6);

    const lines = [];
    for (const w of sorted) {
      const yc = (w.bbox.y0 + w.bbox.y1) / 2;
      const last = lines[lines.length - 1];
      if (last && Math.abs(yc - last.yCenter) <= tol) {
        last.words.push(w);
        last.y0 = Math.min(last.y0, w.bbox.y0);
        last.y1 = Math.max(last.y1, w.bbox.y1);
        last.yCenter = (last.y0 + last.y1) / 2;
      } else {
        lines.push({
          y0: w.bbox.y0,
          y1: w.bbox.y1,
          yCenter: yc,
          words: [w]
        });
      }
    }

    lines.forEach(line => {
      line.words.sort((a, b) => a.bbox.x0 - b.bbox.x0);
    });
    return lines;
  }

  /**
   * Infers the X-boundaries of the 9 Annamalai University table columns
   * by matching header row labels per column box and backfilling consecutive indices.
   */
  function inferColumnLayout(words, grid) {
    if (!grid || !grid.cols || grid.cols.length < 6) {
      return { source: 'anchor-heuristic', cols: null };
    }

    const cols = grid.cols;
    const visualLines = clusterWordsIntoVisualLines(words);

    // Find vertical Y band of the table column header row
    let headerYMin = 0;
    let headerYMax = Infinity;
    for (let li = 0; li < visualLines.length; li++) {
      const joined = visualLines[li].words.map(w => w.text.toUpperCase()).join(' ');
      if (/COURSE/.test(joined) && /CODE|NAME/.test(joined) && /CREDIT|HOURS|GRADE|SEMESTER|RESULT/.test(joined)) {
        headerYMin = visualLines[li].y0 - 15;
        headerYMax = visualLines[li].y1 + 55; // includes wrapped 2nd line of headers ("Hours", "Point", "Mark")
        break;
      }
    }

    const headerBandWords = (words || []).filter(w => {
      const yc = (w.bbox.y0 + w.bbox.y1) / 2;
      return yc >= headerYMin && yc <= headerYMax;
    });

    const colTexts = cols.map(c => {
      return headerBandWords
        .filter(w => {
          const xc = (w.bbox.x0 + w.bbox.x1) / 2;
          return xc >= c.x0 - 8 && xc <= c.x1 + 8;
        })
        .map(w => w.text.toUpperCase().replace(/[^A-Z/]/g, ''))
        .join(' ');
    });

    let codeIdx = colTexts.findIndex(t => /\bCODE\b|COURSECODE/.test(t));
    let nameIdx = colTexts.findIndex(t => /\bNAME\b|COURSENAME/.test(t));

    // Heuristic fallback: widest column is always Course Name, column right before it is Course Code
    if (nameIdx === -1 && cols.length >= 9) {
      let maxW = 0;
      cols.forEach((c, idx) => {
        if (idx >= 1 && idx <= cols.length - 6 && (c.x1 - c.x0) > maxW) {
          maxW = c.x1 - c.x0;
          nameIdx = idx;
        }
      });
    }
    if (codeIdx === -1 && nameIdx >= 1) {
      codeIdx = nameIdx - 1;
    }
    if (nameIdx === -1 && codeIdx >= 0 && codeIdx + 1 < cols.length) {
      nameIdx = codeIdx + 1;
    }

    if (codeIdx !== -1 && nameIdx === codeIdx + 1 && codeIdx + 5 < cols.length) {
      const mapped = {
        semester: codeIdx - 1 >= 0 ? cols[codeIdx - 1] : null,
        code: cols[codeIdx],
        name: cols[nameIdx],
        credits: cols[codeIdx + 2] || null,
        gp: cols[codeIdx + 3] || null,
        earned: cols[codeIdx + 4] || null,
        grade: cols[codeIdx + 5] || null,
        result: cols[codeIdx + 6] || null,
        year: cols[codeIdx + 7] || null
      };
      return {
        source: cols.length === 9 ? 'grid-exact-9' : 'grid-header-indexed',
        cols: mapped
      };
    }

    if (cols.length === 9) {
      return {
        source: 'grid-exact-9',
        cols: {
          semester: cols[0],
          code: cols[1],
          name: cols[2],
          credits: cols[3],
          gp: cols[4],
          earned: cols[5],
          grade: cols[6],
          result: cols[7],
          year: cols[8]
        }
      };
    }

    return { source: 'anchor-heuristic', cols: null };
  }

  /**
   * Mathematically triangulates and validates an extracted row across:
   * (creditHours, gradePoint, earnedCredits, letterGrade, resultHint, courseCode, sheetSemester).
   */
  function parseAndValidateRow(rawCells, sheetSemester, avgWordConf) {
    const engine = window.AUEngine;
    const notes = [];

    const codeRes = repairCourseCode(rawCells.codeRaw);
    let code = codeRes.code;
    let codeValid = codeRes.valid;
    if (codeRes.repaired) {
      notes.push(`Course code auto-repaired ("${rawCells.codeRaw}" → "${code}")`);
    }

    // Clean raw course title early so catalog suffix/title verification can assist ambiguous codes
    const preNameRes = repairCourseName(rawCells.nameRaw, code);
    if (!engine.AU_KNOWN_COURSES[code] && preNameRes.name.length >= 5) {
      const codeDigits = code.match(/([0-9]{3})[A-Z]?$/);
      if (codeDigits) {
        const suffix = codeDigits[1];
        for (const [catCode, catEntry] of Object.entries(engine.AU_KNOWN_COURSES)) {
          if (catCode.endsWith(suffix) && levenshteinRatio(preNameRes.name, catEntry.name) >= 0.72) {
            notes.push(`Course code refined ("${code}" → "${catCode}") via AU catalog title match`);
            code = catCode;
            codeValid = true;
            break;
          }
        }
      }
    }

    const chRes = repairDecimal(rawCells.creditsRaw, 'credits');
    const gpRes = repairDecimal(rawCells.gpRaw, 'gp');
    const earnedRes = repairDecimal(rawCells.earnedRaw, 'earned');
    const gradeRes = repairLetterGrade(rawCells.gradeRaw, rawCells.resultRaw);

    let ch = chRes.value;
    let gp = gpRes.value;
    let earned = earnedRes.value;
    let grade = gradeRes.grade;
    const resultHint = String(rawCells.resultRaw || '').toUpperCase();

    let creditsUncertain = false;
    let gradeUncertain = false;

    const validGPGrade = gp !== null && Object.prototype.hasOwnProperty.call(engine.GP_TO_PASS_GRADE, Math.round(gp))
      ? engine.GP_TO_PASS_GRADE[Math.round(gp)]
      : null;
    const gpFromLetter = grade && engine.VALID_GRADES.includes(grade) ? engine.getGradePoint(grade) : null;

    // Mathematical Triangulation across CH, GP, Earned, Letter Grade!
    if (ch !== null && gp !== null && earned !== null && Math.abs(ch * gp - earned) <= 0.2) {
      // Numbers CH * GP = Earned are mathematically locked!
      if (gp === 0) {
        if (!engine.isFailGrade(grade)) {
          grade = resultHint.includes('AB') ? 'AB' : resultHint.includes('W') ? 'W' : 'RA';
          notes.push(`Fail grade inferred ("${grade}") from GP 0.0`);
        }
      } else if (validGPGrade && grade !== validGPGrade) {
        notes.push(`Grade repaired ("${rawCells.gradeRaw || '?'}" → "${validGPGrade}") from verified GP ${gp.toFixed(1)}`);
        grade = validGPGrade;
      }
    } else if (gradeRes.valid && gpFromLetter !== null && earned !== null && gpFromLetter > 0) {
      // Letter Grade + Earned Credits are known: check/recover CH & GP
      const impliedCH = Math.round((earned / gpFromLetter) * 2) / 2;
      if (impliedCH >= 0.5 && impliedCH <= 10.0 && Math.abs(impliedCH * gpFromLetter - earned) <= 0.15) {
        if (ch === null || Math.abs(ch - impliedCH) > 0.1) {
          notes.push(`Credit Hours corrected (${ch ?? '?'} → ${impliedCH.toFixed(1)}) using ${earned} ÷ ${gpFromLetter}`);
          ch = impliedCH;
        }
        if (gp === null || Math.abs(gp - gpFromLetter) > 0.1) {
          gp = gpFromLetter;
        }
      }
    } else if (ch !== null && gp !== null && validGPGrade && ch >= 0.5 && ch <= 6.0) {
      // CH and GP are plausible; verify against grade or recover earned
      if (grade !== validGPGrade && !gradeRes.valid) {
        grade = validGPGrade;
        notes.push(`Grade inferred ("${grade}") from GP ${gp.toFixed(1)}`);
      }
      if (grade === validGPGrade) {
        earned = Math.round(ch * gp * 100) / 100;
      } else {
        // Conflict between GP letter and recognized Grade letter! Flag both for review
        gradeUncertain = true;
        creditsUncertain = true;
        notes.push(`Conflict: OCR read Grade "${grade}" vs GP ${gp.toFixed(1)} — please verify`);
      }
    } else if (gradeRes.valid && ch !== null && ch >= 0.5 && ch <= 6.0) {
      // Grade + CH valid; GP/Earned possibly garbled
      gp = gpFromLetter;
      earned = Math.round(ch * gp * 100) / 100;
      notes.push(`Points computed (${ch.toFixed(1)} × ${gp.toFixed(1)} = ${earned.toFixed(1)})`);
    } else if (ch !== null && ch >= 0.5 && ch <= 6.0 && earned !== null && earned > 0) {
      // Credit Hours + Earned Credits valid; recover implied GP & Grade (e.g. 1.5 * 10.0 = 15.0 -> S)
      const impliedGP = earned / ch;
      const roundedGP = Math.round(impliedGP);
      if (Math.abs(impliedGP - roundedGP) <= 0.15 && engine.GP_TO_PASS_GRADE[roundedGP]) {
        gp = roundedGP;
        grade = engine.GP_TO_PASS_GRADE[roundedGP];
        notes.push(`Grade & GP recovered ("${grade}" / ${gp.toFixed(1)}) from ${earned.toFixed(1)} ÷ ${ch.toFixed(1)}`);
      }
    }

    // Final safety fallbacks & catalog check
    const nameRes = repairCourseName(rawCells.nameRaw, code);
    const catalogEntry = engine.AU_KNOWN_COURSES[code];

    if ((ch === null || ch === 0) && catalogEntry) {
      ch = catalogEntry.credits;
      creditsUncertain = true;
      notes.push(`Credit Hours filled from AU catalog (${ch.toFixed(1)}) — verify`);
    } else if (ch !== null && catalogEntry && Math.abs(ch - catalogEntry.credits) > 0.1) {
      // If OCR missed decimal or misread (e.g. 1.5 read as 4.5), trust math if CH*GP==Earned else warn
      if (earned !== null && gp !== null && gp > 0 && Math.abs(ch * gp - earned) <= 0.15) {
        notes.push(`Catalog typically lists ${catalogEntry.credits.toFixed(1)} cr (sheet reads ${ch.toFixed(1)})`);
      } else {
        notes.push(`Fixed Credit Hours (${ch} → ${catalogEntry.credits.toFixed(1)}) from AU catalog`);
        ch = catalogEntry.credits;
        creditsUncertain = true;
      }
    }

    if (ch === null) {
      ch = 3.0;
      creditsUncertain = true;
      notes.push('Credit Hours could not be read — defaulted to 3.0');
    }

    // Snap credits cleanly to nearest 0.5 step if very close (e.g. 1.49 -> 1.5)
    const snappedCH = Math.round(ch * 2) / 2;
    if (Math.abs(ch - snappedCH) < 0.12) ch = snappedCH;
    if (ch < 0.5 || ch > 10.0) creditsUncertain = true;

    if (!engine.VALID_GRADES.includes(grade)) {
      if (validGPGrade) {
        grade = validGPGrade;
        notes.push(`Grade derived from GP ${gp.toFixed(1)}`);
      } else {
        grade = 'RA';
        gradeUncertain = true;
        notes.push('Grade unclear — defaulted to RA for review');
      }
    }

    const finalGP = engine.getGradePoint(grade);
    const finalEarned = Math.round(ch * finalGP * 100) / 100;

    // Arrear / Supplementary detection (e.g. Sem 4 sheet contains ...203 code, or REAPPEAR note)
    let isSupplementary = false;
    const semCodeMatch = code.match(/([1-8])[0-9]{2}[A-Z]?$/);
    if (semCodeMatch && sheetSemester) {
      const nominalSem = parseInt(semCodeMatch[1], 10);
      if (nominalSem < Number(sheetSemester)) {
        isSupplementary = true;
        notes.push(`Detected earlier-semester paper (Sem ${nominalSem}) on Sem ${sheetSemester} sheet → marked Arrear/Supp`);
      }
    }

    const codeUncertain = !codeValid || (rawCells.codeConf !== undefined && rawCells.codeConf < 70);
    const nameUncertain = !nameRes.name || nameRes.name.length < 3 || (!nameRes.fixedByCatalog && rawCells.nameConf !== undefined && rawCells.nameConf < 65);
    if (rawCells.creditsConf !== undefined && rawCells.creditsConf < 65) creditsUncertain = true;
    if (rawCells.gradeConf !== undefined && rawCells.gradeConf < 68 && !(ch * finalGP === earned)) gradeUncertain = true;

    // If math check locked Grade + CH + GP + Earned cleanly, trust grade & credits!
    if (earned !== null && gp !== null && Math.abs(ch * finalGP - earned) <= 0.15 && grade === (validGPGrade || grade)) {
      gradeUncertain = false;
      creditsUncertain = false;
    }

    return {
      course_code: code || 'UNKNOWN',
      course_name: nameRes.name || 'Verify Course Name',
      credit_hours: ch,
      grade_point: finalGP,
      credits_earned: finalEarned,
      letter_grade: grade,
      result_status: engine.isFailGrade(grade) ? 'FAIL' : 'PASS',
      is_supplementary: isSupplementary,
      row_semester: rawCells.semNum || null,
      confidence: avgWordConf,
      uncertain: {
        code: codeUncertain,
        name: nameUncertain,
        credits: creditsUncertain,
        grade: gradeUncertain
      },
      notes
    };
  }

  /**
   * Parses words from a single grid row interval [row.y0, row.y1] using mapped column X-bounds.
   */
  function extractRowFromColumns(rowWords, colMap) {
    function wordsInCol(colBox) {
      if (!colBox) return [];
      const pad = 6;
      return rowWords
        .filter(w => {
          const xc = (w.bbox.x0 + w.bbox.x1) / 2;
          return xc >= colBox.x0 - pad && xc <= colBox.x1 + pad;
        })
        .sort((a, b) => {
          // Reading order inside wrapped cells: top-to-bottom line groups, then left-to-right
          const ay = Math.round((a.bbox.y0 + a.bbox.y1) / 2 / 14);
          const by = Math.round((b.bbox.y0 + b.bbox.y1) / 2 / 14);
          return ay !== by ? ay - by : a.bbox.x0 - b.bbox.x0;
        });
    }

    function joinCol(arr) {
      return arr.map(w => cleanNoiseEdges(w.text)).filter(Boolean).join(' ').trim();
    }

    function avgConf(arr) {
      if (!arr.length) return 0;
      return arr.reduce((s, w) => s + (w.confidence || 0), 0) / arr.length;
    }

    const semW = wordsInCol(colMap.semester);
    const codeW = wordsInCol(colMap.code);
    const nameW = wordsInCol(colMap.name);
    const chW = wordsInCol(colMap.credits);
    const gpW = wordsInCol(colMap.gp);
    const earnedW = wordsInCol(colMap.earned);
    const gradeW = wordsInCol(colMap.grade);
    const resW = wordsInCol(colMap.result);

    const semText = joinCol(semW).replace(/[^0-9]/g, '');
    const semNum = semText && parseInt(semText, 10) >= 1 && parseInt(semText, 10) <= 8 ? parseInt(semText, 10) : null;

    const codeRaw = joinCol(codeW).replace(/\s+/g, '');
    const nameRaw = joinCol(nameW);
    const creditsRaw = joinCol(chW);
    const gpRaw = joinCol(gpW);
    const earnedRaw = joinCol(earnedW);
    const gradeRaw = joinCol(gradeW);
    const resultRaw = joinCol(resW);

    return {
      semNum,
      codeRaw,
      nameRaw,
      creditsRaw,
      gpRaw,
      earnedRaw,
      gradeRaw,
      resultRaw,
      codeConf: avgConf(codeW),
      nameConf: avgConf(nameW),
      creditsConf: avgConf(chW),
      gradeConf: avgConf(gradeW),
      avgConf: avgConf([...codeW, ...nameW, ...chW, ...gpW, ...gradeW]),
      boxes: {
        code: colMap.code,
        credits: colMap.credits,
        gp: colMap.gp,
        earned: colMap.earned,
        grade: colMap.grade
      }
    };
  }

  /**
   * Parses a marksheet when explicit 9-column grid geometry is unavailable,
   * using Course Code anchors + midpoint vertical row slicing (handles wrapped middle-aligned cells!).
   */
  function extractRowsByAnchorClustering(words) {
    const visualLines = clusterWordsIntoVisualLines(words);
    const anchors = [];

    // Locate words that look like AU course codes
    for (let li = 0; li < visualLines.length; li++) {
      const vl = visualLines[li];
      for (const w of vl.words) {
        const cleaned = cleanNoiseEdges(w.text).toUpperCase().replace(/[^A-Z0-9]/g, '');
        const candidate = repairCourseCode(cleaned);
        if (candidate.valid || (/^[0-9OIZSB]{2}[A-Z0-9]{2,5}[0-9OIZSB]{3}$/.test(cleaned) && cleaned.length >= 7 && cleaned.length <= 10)) {
          anchors.push({
            word: w,
            yCenter: (w.bbox.y0 + w.bbox.y1) / 2,
            x0: w.bbox.x0,
            x1: w.bbox.x1,
            code: candidate.code
          });
          break;
        }
      }
    }

    if (anchors.length === 0) return [];

    // Deduplicate anchors that are almost on the same Y
    const uniqueAnchors = [];
    for (const a of anchors.sort((u, v) => u.yCenter - v.yCenter)) {
      const prev = uniqueAnchors[uniqueAnchors.length - 1];
      if (!prev || Math.abs(a.yCenter - prev.yCenter) > 18) {
        uniqueAnchors.push(a);
      }
    }

    // Estimate median row height from consecutive anchors
    const gaps = [];
    for (let i = 1; i < uniqueAnchors.length; i++) {
      gaps.push(uniqueAnchors[i].yCenter - uniqueAnchors[i - 1].yCenter);
    }
    gaps.sort((a, b) => a - b);
    const estRowH = gaps.length ? gaps[Math.floor(gaps.length / 2)] : 55;

    // Infer xStart of right-hand numeric columns from anchor words' right neighbors
    const rawRows = [];
    for (let i = 0; i < uniqueAnchors.length; i++) {
      const cur = uniqueAnchors[i];
      const yTop = i === 0 ? cur.yCenter - estRowH * 0.52 : (uniqueAnchors[i - 1].yCenter + cur.yCenter) / 2;
      const yBot = i === uniqueAnchors.length - 1 ? cur.yCenter + estRowH * 0.52 : (cur.yCenter + uniqueAnchors[i + 1].yCenter) / 2;

      const slice = words
        .filter(w => {
          const yc = (w.bbox.y0 + w.bbox.y1) / 2;
          return yc >= yTop && yc <= yBot;
        })
        .sort((a, b) => a.bbox.x0 - b.bbox.x0);

      // Words left of course code = Semester number
      const semWords = slice.filter(w => w.bbox.x1 <= cur.x0 + 8);
      const rightWords = slice.filter(w => w.bbox.x0 >= cur.x1 - 8);

      // Scan rightWords horizontally to split Name tokens vs trailing (Credits, GP, Earned, Grade, Result, Year)
      const tokens = rightWords.map(w => ({
        raw: cleanNoiseEdges(w.text),
        conf: w.confidence || 0,
        x0: w.bbox.x0,
        yCenter: (w.bbox.y0 + w.bbox.y1) / 2
      })).filter(t => t.raw);

      // Identify the right-hand metrics cluster: [Credit Hours, Grade Point, Credits, Grade, Result]
      const middleLineTol = estRowH * 0.4;
      const middleTokens = tokens.filter(t => Math.abs(t.yCenter - cur.yCenter) <= middleLineTol);

      let resultIdx = middleTokens.findIndex((t, idx) => idx > 0 && /^(PASS|FAIL|RA|AB|REAPPEAR)$/i.test(t.raw));
      const searchEnd = resultIdx !== -1 ? resultIdx : middleTokens.length;

      // Walk backwards from before Result (or end) to collect Grade + up to 3 numeric columns
      const trailingNums = [];
      let gradeToken = '';
      const resultToken = resultIdx !== -1 ? middleTokens[resultIdx].raw : '';
      let firstMetricX = resultIdx !== -1 ? middleTokens[resultIdx].x0 : Infinity;

      for (let k = searchEnd - 1; k >= 0; k--) {
        const tok = middleTokens[k];
        if (tok.x0 <= cur.x1 + 30) break;
        if (/^(MAY|NOV|JAN|FEB|MAR|APR|JUN|JUL|AUG|SEP|OCT|DEC|20[0-9]{2})$/i.test(tok.raw)) {
          firstMetricX = Math.min(firstMetricX, tok.x0);
          continue;
        }

        const normNum = tok.raw.replace(/[OoDd]/g, '0').replace(/[Il|]/g, '1').replace(/,/g, '.');
        const isNumLike = /^[0-9]{1,3}(\.[0-9]{1,2})?$/.test(normNum);

        if (!gradeToken && trailingNums.length === 0 && !isNumLike && tok.raw.length <= 3) {
          gradeToken = tok.raw;
          firstMetricX = Math.min(firstMetricX, tok.x0);
          continue;
        }

        if (isNumLike && trailingNums.length < 3) {
          trailingNums.unshift(tok);
          firstMetricX = Math.min(firstMetricX, tok.x0);
          continue;
        }

        if (trailingNums.length >= 2) break;
      }

      const nameTokens = tokens
        .filter(t => t.x0 < firstMetricX - 6 && !/^(PASS|FAIL|MAY|NOV|JAN|FEB|MAR|APR|JUN|JUL|AUG|SEP|OCT|DEC|20[1-3][0-9])$/i.test(t.raw))
        .sort((a, b) => {
          const ay = Math.round(a.yCenter / 14);
          const by = Math.round(b.yCenter / 14);
          return ay !== by ? ay - by : a.x0 - b.x0;
        });

      const semStr = semWords.map(w => w.text).join('').replace(/[^0-9]/g, '');
      const semNum = semStr && parseInt(semStr, 10) >= 1 && parseInt(semStr, 10) <= 8 ? parseInt(semStr, 10) : null;

      // Mathematical 2-number disambiguation: if only 2 numbers extracted (e.g. "1.5" missed so GP + Earned read),
      // check if trailingNums[0] matches GP of gradeToken and trailingNums[1] / trailingNums[0] yields valid credits!
      let creditsStr = trailingNums[0] ? trailingNums[0].raw : '';
      let gpStr = trailingNums[1] ? trailingNums[1].raw : '';
      let earnedStr = trailingNums[2] ? trailingNums[2].raw : '';

      if (trailingNums.length === 2 && gradeToken) {
        const gCheck = repairLetterGrade(gradeToken, resultToken);
        const n0 = repairDecimal(trailingNums[0].raw, 'gp').value;
        const n1 = repairDecimal(trailingNums[1].raw, 'earned').value;
        if (gCheck.valid && n0 !== null && n1 !== null && n0 > 0) {
          const expectedGP = window.AUEngine.getGradePoint(gCheck.grade);
          const ratioCH = n1 / expectedGP;
          if (Math.abs(n0 - expectedGP) < 0.2 && ratioCH >= 0.5 && ratioCH <= 6.0 && Math.abs(Math.round(ratioCH * 2) / 2 - ratioCH) < 0.1) {
            creditsStr = String(Math.round(ratioCH * 2) / 2);
            gpStr = trailingNums[0].raw;
            earnedStr = trailingNums[1].raw;
          }
        }
      }

      rawRows.push({
        semNum,
        codeRaw: cur.code,
        nameRaw: nameTokens.map(t => t.raw).join(' '),
        creditsRaw: creditsStr,
        gpRaw: gpStr,
        earnedRaw: earnedStr,
        gradeRaw: gradeToken,
        resultRaw: resultToken,
        codeConf: cur.word.confidence || 0,
        nameConf: nameTokens.length ? nameTokens.reduce((s, t) => s + t.conf, 0) / nameTokens.length : 0,
        creditsConf: trailingNums[0] ? trailingNums[0].conf : 0,
        gradeConf: 70,
        avgConf: slice.length ? slice.reduce((s, w) => s + (w.confidence || 0), 0) / slice.length : 0,
        rowBand: { y0: yTop, y1: yBot }
      });
    }

    return rawRows;
  }

  /**
   * Targeted high-resolution cell crop re-OCR with strict Tesseract character whitelist
   * for ambiguous Course Code, Credit Hours, Grade Point, or Grade cells.
   */
  async function recoverUncertainCells(worker, canvas, rawRows, colMap) {
    if (!colMap) return rawRows;

    function cropCell(x0, y0, x1, y1, scale = 1.6) {
      const cw = Math.max(8, Math.round(x1 - x0));
      const ch = Math.max(8, Math.round(y1 - y0));
      const pad = 18;
      const out = document.createElement('canvas');
      out.width = Math.round(cw * scale) + pad * 2;
      out.height = Math.round(ch * scale) + pad * 2;
      const ctx = out.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, out.width, out.height);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(
        canvas,
        Math.max(0, x0 + 2),
        Math.max(0, y0 + 2),
        Math.max(4, cw - 4),
        Math.max(4, ch - 4),
        pad,
        pad,
        Math.round(cw * scale),
        Math.round(ch * scale)
      );
      return out;
    }

    let recoveries = 0;
    for (const row of rawRows) {
      if (!row.rowBox || recoveries >= 12) break; // Cap targeted passes for snappy speed

      const codeCheck = repairCourseCode(row.codeRaw);
      if (!codeCheck.valid && colMap.code) {
        recoveries++;
        const cell = cropCell(colMap.code.x0, row.rowBox.y0, colMap.code.x1, row.rowBox.y1);
        const data = await recognizeWithParams(worker, cell, {
          psm: '7',
          whitelist: '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'
        });
        const retry = repairCourseCode(data.text);
        if (retry.valid || retry.code.length >= 7) {
          row.codeRaw = retry.code;
          row.codeConf = Math.max(row.codeConf, data.confidence || 0);
        }
      }

      const gradeCheck = repairLetterGrade(row.gradeRaw, row.resultRaw);
      const chVal = repairDecimal(row.creditsRaw, 'credits').value;
      const gpVal = repairDecimal(row.gpRaw, 'gp').value;
      const gradeFromGP = gpVal !== null ? window.AUEngine.GP_TO_PASS_GRADE[Math.round(gpVal)] : null;

      if ((!gradeCheck.valid || (gradeFromGP && gradeCheck.grade !== gradeFromGP)) && colMap.grade) {
        recoveries++;
        const cell = cropCell(colMap.grade.x0, row.rowBox.y0, colMap.grade.x1, row.rowBox.y1, 2.0);
        const data = await recognizeWithParams(worker, cell, {
          psm: '8',
          whitelist: 'SABCDERAW'
        });
        const retryGrade = repairLetterGrade(data.text, row.resultRaw);
        if (retryGrade.valid) {
          row.gradeRaw = retryGrade.grade;
          row.gradeConf = Math.max(row.gradeConf, data.confidence || 0);
        }
      }

      if ((chVal === null || gpVal === null) && colMap.credits && colMap.gp && colMap.earned) {
        recoveries++;
        const stripX0 = Math.min(colMap.credits.x0, colMap.gp.x0);
        const stripX1 = Math.max(colMap.credits.x1, colMap.earned.x1);
        const strip = cropCell(stripX0, row.rowBox.y0, stripX1, row.rowBox.y1, 1.8);
        const data = await recognizeWithParams(worker, strip, {
          psm: '7',
          whitelist: '0123456789. '
        });
        const nums = (data.text || '').trim().split(/\s+/).filter(Boolean);
        if (nums.length >= 2) {
          if (!chVal && nums[0]) row.creditsRaw = nums[0];
          if (!gpVal && nums[1]) row.gpRaw = nums[1];
          if (!row.earnedRaw && nums[2]) row.earnedRaw = nums[2];
        }
      }
    }

    // Always clear whitelist after targeted cell passes
    await worker.setParameters({ tessedit_pageseg_mode: '6', tessedit_char_whitelist: '', preserve_interword_spaces: '1' });
    return rawRows;
  }

  /**
   * Scores raw pass extraction quality so Pass 2 merges cleanly if Pass 1 drops cells.
   */
  function extractCandidateRows(tesseractData, grid) {
    const words = tesseractData.words || [];
    const layout = inferColumnLayout(words, grid);
    let rawRows = [];

    if (layout.cols && grid && grid.rows && grid.rows.length >= 2) {
      for (const rowBox of grid.rows) {
        const yPad = 4;
        const rowWords = words.filter(w => {
          const yc = (w.bbox.y0 + w.bbox.y1) / 2;
          return yc >= rowBox.y0 - yPad && yc <= rowBox.y1 + yPad;
        });
        if (rowWords.length === 0) continue;

        const rowText = rowWords.map(w => w.text.toUpperCase()).join(' ');
        // Skip header rows
        if (/STATEMENT\s+OF\s+MARKS|COURSE\s+CODE|CREDIT\s+HOURS|GRADE\/MARK/.test(rowText)) {
          continue;
        }

        const extracted = extractRowFromColumns(rowWords, layout.cols);
        extracted.rowBox = rowBox;

        // Keep row if it has either a plausible code OR credits + grade
        const codeLen = (extracted.codeRaw || '').length;
        const hasMetrics = /\d/.test(extracted.creditsRaw) || /\d/.test(extracted.gpRaw) || extracted.gradeRaw;
        if (codeLen >= 5 || (extracted.nameRaw.length >= 4 && hasMetrics)) {
          rawRows.push(extracted);
        }
      }
    }

    // Fallback to spatial anchor clustering if grid rows missed anything
    if (rawRows.length === 0) {
      rawRows = extractRowsByAnchorClustering(words);
    }

    return { rawRows, layout };
  }

  /**
   * Grid-Segmented Multi-Strip OCR Engine:
   * When table row and column boundaries are detected, isolates Metadata, Course Codes, Course Names,
   * and Metrics/Grades into separate generously padded single-role strip canvases so wrapped names
   * and adjacent columns NEVER interfere or get sliced vertically across baselines.
   */
  async function runGridSegmentedOcr(worker, pipelineResult, onProgress) {
    const srcCanvas = pipelineResult.preprocessedCanvas;
    const grid = pipelineResult.grid;
    const scaleBoost = 1.25;

    function createWhiteCanvas(w, h) {
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(w));
      c.height = Math.max(1, Math.round(h));
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      return { canvas: c, ctx };
    }

    function drawInsetCell(dstCtx, src, sx0, sy0, sx1, sy1, dx, dy, drawW, drawH) {
      const inset = 2;
      const rx0 = Math.max(0, sx0 + inset);
      const ry0 = Math.max(0, sy0 + inset);
      const rx1 = Math.min(src.width, sx1 - inset);
      const ry1 = Math.min(src.height, sy1 - inset);
      const rw = Math.max(2, rx1 - rx0);
      const rh = Math.max(2, ry1 - ry0);
      dstCtx.drawImage(src, rx0, ry0, rw, rh, dx, dy, drawW, drawH);
    }

    // 1. Metadata + Table Header Strip (cover enough top grid rows to include the Column Header row)
    onProgress('Grid OCR 1/4: Reading student header & column mapping...', 68);
    const metaEndRowIdx = Math.min(grid.rows.length - 1, Math.max(2, Math.floor(grid.rows.length * 0.45)));
    const metaBotY = Math.min(srcCanvas.height, grid.rows[metaEndRowIdx].y1 + 6);
    const metaStrip = createWhiteCanvas(srcCanvas.width, metaBotY + 20);
    metaStrip.ctx.drawImage(srcCanvas, 0, 0, srcCanvas.width, metaBotY, 0, 10, srcCanvas.width, metaBotY);

    const headerData = await recognizeWithParams(worker, metaStrip.canvas, { psm: '6' });
    const metadata = extractMetadata(headerData.text, headerData.words);
    const layout = inferColumnLayout(headerData.words || [], grid);

    // Fallback to exact 9-col layout if grid found 9 cols cleanly
    let colMap = layout.cols;
    if (!colMap && grid.cols.length === 9) {
      colMap = {
        semester: grid.cols[0],
        code: grid.cols[1],
        name: grid.cols[2],
        credits: grid.cols[3],
        gp: grid.cols[4],
        earned: grid.cols[5],
        grade: grid.cols[6],
        result: grid.cols[7],
        year: grid.cols[8]
      };
    }

    if (!colMap || !colMap.code || !colMap.name) {
      return null; // Caller will smoothly run full-page anchor fallback
    }

    // Determine which top grid.rows are header rows vs actual course rows
    const headerRowThresholdY = (() => {
      const hWords = (headerData.words || []).filter(w =>
        /^(SEMESTER|COURSE|CODE|NAME|HOURS|POINT|CREDITS|GRADE\/MARK|MARK|RESULT|YEAR)$/i.test(cleanNoiseEdges(w.text))
      );
      if (hWords.length >= 2) {
        const maxHeaderY = Math.max(...hWords.map(w => w.bbox.y1 - 10));
        // Find the first grid row boundary below header words
        const hdrRow = grid.rows.find(r => maxHeaderY >= r.y0 - 4 && maxHeaderY <= r.y1 + 4);
        if (hdrRow) return hdrRow.y1;
      }
      // Also check if row 0 says "Statement of Marks" and row 1 is column header
      const r0Text = (headerData.words || [])
        .filter(w => (w.bbox.y0 + w.bbox.y1) / 2 - 10 <= grid.rows[0].y1)
        .map(w => w.text.toUpperCase()).join(' ');
      if (/STATEMENT|MARKS\/GRADES/.test(r0Text) && grid.rows.length > 2) {
        return grid.rows[1].y1;
      }
      return grid.rows[0].y1;
    })();

    const bodyRows = grid.rows.filter(r => r.y0 >= headerRowThresholdY - 4);
    if (bodyRows.length === 0) return null;

    // 2. Strip A: Isolated Semester & Course Codes
    onProgress('Grid OCR 2/4: Extracting isolated course codes...', 74);
    const padX = 28;
    const padY = 18;
    const gapBetween = 34;

    const semW = colMap.semester ? Math.round((colMap.semester.x1 - colMap.semester.x0) * scaleBoost) : 0;
    const codeW = Math.round((colMap.code.x1 - colMap.code.x0) * scaleBoost);
    const stripAW = padX * 2 + (semW > 0 ? semW + gapBetween : 0) + codeW;

    const stripASlots = [];
    let curY = padY;
    bodyRows.forEach(r => {
      const rh = Math.round((r.y1 - r.y0) * scaleBoost);
      stripASlots.push({ row: r, y0: curY - 12, y1: curY + rh + 12, drawY: curY, drawH: rh });
      curY += rh + gapBetween;
    });

    const stripA = createWhiteCanvas(stripAW, curY);
    const codeSlotStartX = padX + (semW > 0 ? semW + gapBetween : 0);
    stripASlots.forEach(slot => {
      if (colMap.semester && semW > 0) {
        drawInsetCell(stripA.ctx, srcCanvas, colMap.semester.x0, slot.row.y0, colMap.semester.x1, slot.row.y1, padX, slot.drawY, semW, slot.drawH);
      }
      drawInsetCell(stripA.ctx, srcCanvas, colMap.code.x0, slot.row.y0, colMap.code.x1, slot.row.y1, codeSlotStartX, slot.drawY, codeW, slot.drawH);
    });

    const stripAData = await recognizeWithParams(worker, stripA.canvas, {
      psm: '6',
      whitelist: '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'
    });

    // 3. Strip B: Isolated Course Names (zero baseline slicing from centered neighbors!)
    onProgress('Grid OCR 3/4: Reading wrapped course titles...', 82);
    const nameW = Math.round((colMap.name.x1 - colMap.name.x0) * scaleBoost);
    const stripB = createWhiteCanvas(nameW + padX * 2, curY);
    stripASlots.forEach(slot => {
      drawInsetCell(stripB.ctx, srcCanvas, colMap.name.x0, slot.row.y0, colMap.name.x1, slot.row.y1, padX, slot.drawY, nameW, slot.drawH);
    });

    const stripBData = await recognizeWithParams(worker, stripB.canvas, { psm: '6', whitelist: '' });

    // 4. Strip C: Isolated Metrics + Grade + Result (+ Year) with 36px gaps between every column
    onProgress('Grid OCR 4/4: Reading credits, grade points & grades...', 89);
    const metricKeys = ['credits', 'gp', 'earned', 'grade', 'result', 'year'].filter(k => Boolean(colMap[k]));
    const metricGap = 36;
    const metricCols = [];
    let mx = padX;
    metricKeys.forEach(k => {
      const mw = Math.round((colMap[k].x1 - colMap[k].x0) * scaleBoost);
      metricCols.push({ key: k, srcCol: colMap[k], x0: mx - 14, x1: mx + mw + 14, drawX: mx, drawW: mw });
      mx += mw + metricGap;
    });

    const stripC = createWhiteCanvas(mx + padX, curY);
    stripASlots.forEach(slot => {
      metricCols.forEach(mc => {
        drawInsetCell(stripC.ctx, srcCanvas, mc.srcCol.x0, slot.row.y0, mc.srcCol.x1, slot.row.y1, mc.drawX, slot.drawY, mc.drawW, slot.drawH);
      });
    });

    const stripCData = await recognizeWithParams(worker, stripC.canvas, { psm: '6', whitelist: '' });

    // Assemble rows from known slot geometry!
    const rawRows = [];
    const stripAWords = stripAData.words || [];
    const stripBWords = stripBData.words || [];
    const stripCWords = stripCData.words || [];
    const yearFragments = [];

    stripASlots.forEach((slot) => {
      const inSlotY = (w) => {
        const yc = (w.bbox.y0 + w.bbox.y1) / 2;
        return yc >= slot.y0 && yc <= slot.y1;
      };

      const aWords = stripAWords.filter(inSlotY);
      const semWList = semW > 0 ? aWords.filter(w => (w.bbox.x0 + w.bbox.x1) / 2 < codeSlotStartX - 10) : [];
      const codeWList = aWords.filter(w => (w.bbox.x0 + w.bbox.x1) / 2 >= codeSlotStartX - 10);

      const bWords = stripBWords.filter(inSlotY).sort((a, b) => {
        const ay = Math.round((a.bbox.y0 + a.bbox.y1) / 2 / 18);
        const by = Math.round((b.bbox.y0 + b.bbox.y1) / 2 / 18);
        return ay !== by ? ay - by : a.bbox.x0 - b.bbox.x0;
      });

      const cWords = stripCWords.filter(inSlotY);
      const byMetric = {};
      metricCols.forEach(mc => {
        byMetric[mc.key] = cWords
          .filter(w => {
            const xc = (w.bbox.x0 + w.bbox.x1) / 2;
            return xc >= mc.x0 && xc <= mc.x1;
          })
          .sort((a, b) => a.bbox.x0 - b.bbox.x0);
      });

      const joinTxt = (arr) => arr.map(w => cleanNoiseEdges(w.text)).filter(Boolean).join(' ').trim();
      const avgConf = (arr) => arr.length ? arr.reduce((s, w) => s + (w.confidence || 0), 0) / arr.length : 0;

      const semStr = joinTxt(semWList).replace(/[^0-9]/g, '');
      const semNum = semStr && parseInt(semStr, 10) >= 1 && parseInt(semStr, 10) <= 8 ? parseInt(semStr, 10) : null;

      if (byMetric.year) {
        const yt = joinTxt(byMetric.year);
        if (yt) yearFragments.push(yt);
      }

      const codeRaw = joinTxt(codeWList).replace(/\s+/g, '');
      const nameRaw = joinTxt(bWords);
      const creditsRaw = joinTxt(byMetric.credits || []);
      const gpRaw = joinTxt(byMetric.gp || []);
      const earnedRaw = joinTxt(byMetric.earned || []);
      const gradeRaw = joinTxt(byMetric.grade || []);
      const resultRaw = joinTxt(byMetric.result || []);

      // Never treat column header, title, or metadata rows as student courses
      const isHeaderOrMeta =
        /^(COURSECODE|CODE|SEMESTER|STATEMENT|CREDITHOURS|NAME|REGISTERNUMBER|PROGRAMME|FACULTY)$/i.test(codeRaw) ||
        /^(COURSENAME|COURSE\s*NAME|STATEMENT\s*OF\s*MARKS|FACULTY\s+ENG|RESULTS\s+ON)/i.test(nameRaw) ||
        (!repairCourseCode(codeRaw).valid && /^(FACULTY|PROGRAMME|REGISTER|STATEMENT|ENGINEERING\s+AND\s+TECHNOLOGY)/i.test(nameRaw));

      if (!isHeaderOrMeta && (codeRaw.length >= 4 || nameRaw.length >= 3 || creditsRaw || gradeRaw)) {
        rawRows.push({
          semNum,
          codeRaw,
          nameRaw,
          creditsRaw,
          gpRaw,
          earnedRaw,
          gradeRaw,
          resultRaw,
          codeConf: avgConf(codeWList),
          nameConf: avgConf(bWords),
          creditsConf: avgConf(byMetric.credits || []),
          gradeConf: avgConf(byMetric.grade || []),
          avgConf: avgConf([...codeWList, ...bWords, ...(byMetric.credits || []), ...(byMetric.gp || []), ...(byMetric.grade || [])]),
          rowBox: slot.row
        });
      }
    });

    if (!metadata.examYear && yearFragments.length > 0) {
      const joinedYear = yearFragments.join(' ');
      const ym = joinedYear.match(/\b(Jan|Feb|Mar|Apr|May|Mav|Jun|Jul|Aug|Sep|Oct|Nov|Noy|Now|Dec)[a-z./\-\s]*(20[1-3][0-9])\b/i);
      if (ym) {
        const mon = ym[1].slice(0, 3).toUpperCase().replace(/^NO[YW]$/, 'NOV').replace(/^MAV$/, 'MAY');
        metadata.examYear = `${mon} ${ym[2]}`;
      } else {
        const yrOnly = joinedYear.match(/\b(20[1-3][0-9])\b/);
        if (yrOnly) metadata.examYear = yrOnly[1];
      }
    }

    const rawText = [
      '=== METADATA ===',
      headerData.text || '',
      '=== CODES ===',
      stripAData.text || '',
      '=== COURSE NAMES ===',
      stripBData.text || '',
      '=== METRICS & GRADES ===',
      stripCData.text || ''
    ].join('\n');

    return {
      rawRows,
      layout: { source: 'grid-segmented-strips', cols: colMap },
      metadata,
      rawText,
      meanConf: avgStripConfidence([stripAData, stripBData, stripCData]),
      passesUsed: ['Grid-Segmented Multi-Strip (PSM 6 Isolated Columns)']
    };
  }

  function avgStripConfidence(dataList) {
    const vals = dataList.map(d => d && d.confidence).filter(c => typeof c === 'number' && c > 0);
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
  }

  /**
   * End-to-end OCR orchestration:
   * - Prefers Grid-Segmented Multi-Strip OCR when table borders are clearly detected.
   * - Falls back cleanly to Full-Page Multi-Pass (PSM 6 + PSM 11 Sparse / Sauvola Binary) + Anchor Clustering.
   * - Follows with targeted cell-level whitelisted re-OCR for any remaining ambiguous cells.
   */
  async function runMarksheetOcr(pipelineResult, targetSemOverride = null, onProgress = null) {
    const report = (msg, pct) => {
      if (typeof onProgress === 'function') onProgress(msg, pct);
    };

    report('Starting high-accuracy OCR engine...', 62);
    const worker = await ensureWorker(onProgress);

    let bestExtraction = null;
    let passUsed = [];
    let metadata = {};
    let rawText = '';
    let meanConf = 0;

    // Strategy A: Grid-Segmented Isolated Strips (eliminates wrapped-row baseline chopping!)
    if (pipelineResult.grid && pipelineResult.grid.rows.length >= 3 && pipelineResult.grid.cols.length >= 6) {
      const segRes = await runGridSegmentedOcr(worker, pipelineResult, report);
      if (segRes && segRes.rawRows.length > 0) {
        bestExtraction = { rawRows: segRes.rawRows, layout: segRes.layout };
        metadata = segRes.metadata;
        rawText = segRes.rawText;
        meanConf = segRes.meanConf;
        passUsed = segRes.passesUsed;
      }
    }

    // Strategy B: Full-page Multi-Pass Fallback if Grid Segmentation couldn't trigger
    if (!bestExtraction) {
      report('Pass 1/2: Reading full table layout (PSM 6)...', 68);
      const pass1Data = await recognizeWithParams(worker, pipelineResult.preprocessedCanvas, { psm: '6' });
      bestExtraction = extractCandidateRows(pass1Data, pipelineResult.grid);
      let bestData = pass1Data;
      passUsed = ['PSM 6 (Full-Page Soft)'];

      const expectedMinRows = Math.max(0, (pipelineResult.grid.rows.length || 0) - 2);
      const pass1MeanConf = pass1Data.confidence || 0;

      const needsPass2 =
        bestExtraction.rawRows.length < 3 ||
        (expectedMinRows >= 3 && bestExtraction.rawRows.length < expectedMinRows) ||
        pass1MeanConf < 78;

      if (needsPass2) {
        report('Pass 2/2: Cross-checking dense cells (PSM 11 + Sauvola)...', 82);
        const pass2Canvas = pass1MeanConf < 70 ? pipelineResult.binaryCanvas : pipelineResult.preprocessedCanvas;
        const pass2Data = await recognizeWithParams(worker, pass2Canvas, { psm: '11' });
        const pass2Extraction = extractCandidateRows(pass2Data, pipelineResult.grid);
        passUsed.push(pass1MeanConf < 70 ? 'PSM 11 (Sauvola Binary)' : 'PSM 11 (Sparse Text)');

        if (pass2Extraction.rawRows.length > bestExtraction.rawRows.length) {
          bestExtraction = pass2Extraction;
          bestData = pass2Data;
        } else if (pass2Extraction.rawRows.length === bestExtraction.rawRows.length && pass2Extraction.rawRows.length > 0) {
          for (let i = 0; i < bestExtraction.rawRows.length; i++) {
            const r1 = bestExtraction.rawRows[i];
            const r2 = pass2Extraction.rawRows[i];
            if (!repairCourseCode(r1.codeRaw).valid && repairCourseCode(r2.codeRaw).valid) {
              r1.codeRaw = r2.codeRaw;
              r1.codeConf = r2.codeConf;
            }
            if (!r1.gradeRaw && r2.gradeRaw) r1.gradeRaw = r2.gradeRaw;
            if (!r1.creditsRaw && r2.creditsRaw) r1.creditsRaw = r2.creditsRaw;
            if (!r1.gpRaw && r2.gpRaw) r1.gpRaw = r2.gpRaw;
            if (!r1.earnedRaw && r2.earnedRaw) r1.earnedRaw = r2.earnedRaw;
          }
        }
      }

      metadata = extractMetadata(pass1Data.text || bestData.text, pass1Data.words || bestData.words);
      rawText = pass1Data.text || bestData.text || '';
      meanConf = bestData.confidence || 0;
    }

    // Pass 3: Targeted single-cell crop whitelist re-OCR for any remaining ambiguous cells
    if (bestExtraction.layout.cols && bestExtraction.rawRows.length > 0) {
      report('Verifying uncertain grades & codes with cell-level whitelist...', 92);
      await recoverUncertainCells(worker, pipelineResult.preprocessedCanvas, bestExtraction.rawRows, bestExtraction.layout.cols);
    }

    report('Parsing metadata & applying mathematical verification...', 96);

    const semVotes = {};
    bestExtraction.rawRows.forEach(r => {
      if (r.semNum) semVotes[r.semNum] = (semVotes[r.semNum] || 0) + 1;
    });
    let detectedSemester = null;
    let bestVoteCount = 0;
    Object.keys(semVotes).forEach(k => {
      if (semVotes[k] > bestVoteCount) {
        bestVoteCount = semVotes[k];
        detectedSemester = parseInt(k, 10);
      }
    });
    if (!detectedSemester && bestExtraction.rawRows.length > 0) {
      const codeSemVotes = {};
      bestExtraction.rawRows.forEach(r => {
        const repaired = repairCourseCode(r.codeRaw).code;
        const m = repaired.match(/([1-8])[0-9]{2}[A-Z]?$/);
        if (m) {
          codeSemVotes[m[1]] = (codeSemVotes[m[1]] || 0) + 1;
        }
      });
      let bestCV = 0;
      Object.keys(codeSemVotes).forEach(k => {
        if (codeSemVotes[k] > bestCV) {
          bestCV = codeSemVotes[k];
          detectedSemester = parseInt(k, 10);
        }
      });
    }

    const effectiveSemester = targetSemOverride || detectedSemester || 1;

    const parsedCourses = bestExtraction.rawRows.map(r =>
      parseAndValidateRow(r, effectiveSemester, Math.round(r.avgConf || meanConf || 0))
    );

    const uncertainCount = parsedCourses.filter(
      c => c.uncertain.code || c.uncertain.credits || c.uncertain.grade
    ).length;

    const validCourseCount = parsedCourses.filter(
      c => /^[0-9]{2}[A-Z]{2,5}[0-9]{3}/.test(c.course_code) || !c.uncertain.grade
    ).length;

    const overallConfidence = parsedCourses.length > 0
      ? Math.round(
          parsedCourses.reduce((s, c) => s + (c.confidence || 0), 0) / parsedCourses.length
        ) / 100
      : Math.round(meanConf) / 100;

    let status = 'ok';
    if (parsedCourses.length === 0 || validCourseCount === 0) {
      status = 'failed';
    } else if (overallConfidence < 0.65 || uncertainCount > Math.ceil(parsedCourses.length / 2)) {
      status = 'partial';
    }

    report('OCR complete!', 100);

    return {
      status,
      trainedDataSource: workerLangMode,
      passesUsed: passUsed,
      layoutDetected: bestExtraction.layout.source,
      overallConfidence,
      semesterNumber: effectiveSemester,
      detectedSemester,
      metadata,
      courses: status === 'failed' ? [] : parsedCourses,
      rawText
    };
  }

  window.AUOcrParser = {
    runMarksheetOcr,
    repairCourseCode,
    repairDecimal,
    repairLetterGrade,
    repairCourseName,
    parseAndValidateRow
  };
})(window);
