/**
 * gpa-engine.js
 * Core Annamalai University FET grading rules, mathematical formulas,
 * Honours eligibility checks, JSON validation, and known course spell-assist dictionary.
 */
(function (window) {
  'use strict';

  const AU_GRADE_POINTS = {
    S: 10.0,
    A: 9.0,
    B: 8.0,
    C: 7.0,
    D: 6.0,
    E: 5.0,
    RA: 0.0,
    AB: 0.0,
    W: 0.0
  };

  const VALID_GRADES = Object.keys(AU_GRADE_POINTS);
  const FAIL_GRADES = new Set(['RA', 'AB', 'W']);

  // Official AU Grading Scale & Passing Rules
  const AU_GRADE_SCALE = [
    { grade: 'S', points: 10, range: '90 – 100', status: 'Pass' },
    { grade: 'A', points: 9, range: '80 – 89', status: 'Pass' },
    { grade: 'B', points: 8, range: '70 – 79', status: 'Pass' },
    { grade: 'C', points: 7, range: '60 – 69', status: 'Pass' },
    { grade: 'D', points: 6, range: '55 – 59', status: 'Pass' },
    { grade: 'E', points: 5, range: '50 – 54', status: 'Pass' },
    { grade: 'RA', points: 0, range: '< 50 / < 30 (75) Theory / < 24 (60) Lab / Absent', status: 'Reappear (Excluded from GPA/OGPA)' },
    { grade: 'W', points: 0, range: 'Withdrawn from Exam', status: 'Reappear (Excluded from GPA/OGPA)' }
  ];

  // Inverse mapping from integer Grade Point -> Pass Letter Grade
  const GP_TO_PASS_GRADE = {
    10: 'S',
    9: 'A',
    8: 'B',
    7: 'C',
    6: 'D',
    5: 'E'
  };

  /**
   * Converts total marks (0–100) and optional end-sem exam marks into official AU Grade.
   * Passing rule: >= 50 total AND >= 30/75 (theory) or >= 24/60 (practical) end-semester.
   */
  function marksToGrade(totalMarks, opts = {}) {
    if (opts.withdrawn) return { grade: 'W', points: 0, status: 'WITHDRAWN', reason: 'Withdrawn from examination' };
    if (opts.absent) return { grade: 'RA', points: 0, status: 'FAIL', reason: 'Absent in examination (awarded RA)' };

    const total = Number(totalMarks);
    const kind = opts.kind === 'practical' ? 'practical' : 'theory';
    const minEndSem = kind === 'practical' ? 24 : 30;
    const maxEndSem = kind === 'practical' ? 60 : 75;

    if (opts.endSemMarks !== undefined && opts.endSemMarks !== null && opts.endSemMarks !== '') {
      const endSem = Number(opts.endSemMarks);
      if (isNaN(endSem) || endSem < minEndSem) {
        return {
          grade: 'RA',
          points: 0,
          status: 'FAIL',
          reason: `End-semester marks (${endSem}/${maxEndSem}) below minimum passing requirement (${minEndSem}/${maxEndSem})`
        };
      }
    }

    if (isNaN(total) || total < 50) {
      return { grade: 'RA', points: 0, status: 'FAIL', reason: 'Total marks below 50' };
    }
    if (total >= 90) return { grade: 'S', points: 10, status: 'PASS', reason: '90 – 100 marks' };
    if (total >= 80) return { grade: 'A', points: 9, status: 'PASS', reason: '80 – 89 marks' };
    if (total >= 70) return { grade: 'B', points: 8, status: 'PASS', reason: '70 – 79 marks' };
    if (total >= 60) return { grade: 'C', points: 7, status: 'PASS', reason: '60 – 69 marks' };
    if (total >= 55) return { grade: 'D', points: 6, status: 'PASS', reason: '55 – 59 marks' };
    return { grade: 'E', points: 5, status: 'PASS', reason: '50 – 54 marks' };
  }

  const AU_DEPARTMENTS = [
    { id: 'dept-cse', name: 'Computer Science and Engineering', aliases: ['COMPUTER SCIENCE', 'CSE', 'C.S.E'] },
    { id: 'dept-ece', name: 'Electronics and Communication Engineering', aliases: ['ELECTRONICS AND COMMUNICATION', 'ECE', 'E.C.E'] },
    { id: 'dept-eee', name: 'Electrical and Electronics Engineering', aliases: ['ELECTRICAL AND ELECTRONICS', 'EEE', 'E.E.E'] },
    { id: 'dept-mech', name: 'Mechanical Engineering', aliases: ['MECHANICAL', 'MECH'] },
    { id: 'dept-civil', name: 'Civil Engineering', aliases: ['CIVIL'] },
    { id: 'dept-chem', name: 'Chemical Engineering', aliases: ['CHEMICAL', 'CHEM'] },
    { id: 'dept-it', name: 'Information Technology', aliases: ['INFORMATION TECHNOLOGY', 'I.T'] },
    { id: 'dept-ai', name: 'Computer Science and Engineering (AI & ML / DS)', aliases: ['ARTIFICIAL INTELLIGENCE', 'DATA SCIENCE', 'AI&ML', 'AI & ML'] },
    { id: 'dept-mfg', name: 'Manufacturing Engineering', aliases: ['MANUFACTURING'] },
    { id: 'dept-civ-str', name: 'Civil and Structural Engineering', aliases: ['STRUCTURAL'] }
  ];

  /**
   * Known Annamalai University Regulation 2018/2022 common course titles & nominal credits.
   * Used exclusively to repair OCR typos in course titles and flag unusual credit mismatches;
   * NEVER used to fabricate marksheet rows when OCR fails.
   */
  const AU_KNOWN_COURSES = {
    // Regulation 2022 Sem 1 & 2 (Common FET)
    '22ETBS101': { name: 'MATHEMATICS - I', credits: 4.0 },
    '22ETBS102': { name: 'PHYSICS', credits: 4.0 },
    '22ETBS103': { name: 'CHEMISTRY', credits: 4.0 },
    '22ETES104': { name: 'PROGRAMMING FOR PROBLEM SOLVING', credits: 3.0 },
    '22ETHS105': { name: 'HERITAGE OF TAMILS', credits: 1.0 },
    '22ETHP106': { name: 'COMMUNICATION SKILLS AND LANGUAGE LABORATORY', credits: 1.5 },
    '22ETSP107': { name: 'ENGINEERING WORKSHOP PRACTICES', credits: 1.5 },
    '22ETSP108': { name: 'ELECTRICAL WIRING AND EARTHING PRACTICE LABORATORY', credits: 1.5 },
    '22ETHS201': { name: 'ENGLISH', credits: 4.0 },
    '22ETBS202': { name: 'MATHEMATICS - II', credits: 4.0 },
    '22ETES203': { name: 'BASIC ENGINEERING', credits: 4.0 },
    '22ETHS204': { name: 'TAMILS AND TECHNOLOGY', credits: 1.0 },
    '22ETBP205': { name: 'PHYSICS LABORATORY', credits: 1.5 },
    '22ETBP206': { name: 'CHEMISTRY LABORATORY', credits: 1.5 },
    '22ETSP207': { name: 'COMPUTER PROGRAMMING LABORATORY', credits: 1.5 },
    '22ETSP208': { name: 'ENGINEERING GRAPHICS', credits: 3.0 },

    // Regulation 2022 CSE Sem 3 & 4
    '22CSBS301': { name: 'MATHEMATICS - III', credits: 4.0 },
    '22ETES302': { name: 'ENVIRONMENTAL STUDIES', credits: 3.0 },
    '22CSES303': { name: 'ANALOG ELECTRONIC CIRCUITS', credits: 3.0 },
    '22CSES304': { name: 'DIGITAL ELECTRONICS', credits: 2.0 },
    '22CSPC305': { name: 'DATA STRUCTURES AND ALGORITHMS', credits: 4.0 },
    '22CSPC306': { name: 'OBJECT ORIENTED PROGRAMMING', credits: 4.0 },
    '22CSSP307': { name: 'DIGITAL ELECTRONICS LAB', credits: 1.5 },
    '22CSCP308': { name: 'DATA STRUCTURES AND ALGORITHMS LAB', credits: 1.5 },
    '22CSCP309': { name: 'OBJECT ORIENTED PROGRAMMING LAB', credits: 1.5 },
    '22CSBS401': { name: 'DISCRETE MATHEMATICS', credits: 3.0 },
    '22CSES402': { name: 'COMPUTER ORGANIZATION AND ARCHITECTURE', credits: 3.0 },
    '22CSPC403': { name: 'OPERATING SYSTEMS', credits: 3.0 },
    '22CSPC404': { name: 'DATABASE MANAGEMENT SYSTEMS', credits: 3.0 },
    '22CSPC405': { name: 'PYTHON PROGRAMMING', credits: 3.0 },
    '22CSPC406': { name: 'DESIGN AND ANALYSIS OF ALGORITHMS', credits: 3.0 },
    '22ETHS407': { name: 'UNIVERSAL HUMAN VALUES', credits: 3.0 },
    '22CSCP408': { name: 'OPERATING SYSTEMS LAB', credits: 1.5 },
    '22CSCP409': { name: 'DATABASE MANAGEMENT SYSTEMS LAB', credits: 1.5 },
    '22CSCP410': { name: 'PYTHON PROGRAMMING LAB', credits: 1.5 },

    // Regulation 2018 common CSE references
    '18BSMC101': { name: 'CALCULUS AND LINEAR ALGEBRA', credits: 4.0 },
    '18BSMC102': { name: 'ENGINEERING PHYSICS', credits: 4.0 },
    '18ESMC103': { name: 'BASIC ELECTRONICS ENGINEERING', credits: 3.0 },
    '18HSMC104': { name: 'ENGLISH FOR COMMUNICATION', credits: 2.0 },
    '18BSPL107': { name: 'PHYSICS LABORATORY', credits: 1.5 },
    '18ESPL108': { name: 'WORKSHOP PRACTICE', credits: 1.0 },
    '18BSMC201': { name: 'ORDINARY DIFFERENTIAL EQUATIONS', credits: 4.0 },
    '18BSMC202': { name: 'ENGINEERING CHEMISTRY', credits: 4.0 },
    '18BSPC203': { name: 'BASIC ELECTRICAL ENGINEERING', credits: 3.0 },
    '18ESPC204': { name: 'PROGRAMMING FOR PROBLEM SOLVING', credits: 3.0 },
    '18ESPL207': { name: 'CHEMISTRY LABORATORY', credits: 1.5 },
    '18ESPL208': { name: 'PROGRAMMING LAB', credits: 2.0 }
  };

  function getGradePoint(grade) {
    const key = String(grade || '').toUpperCase().trim();
    return Object.prototype.hasOwnProperty.call(AU_GRADE_POINTS, key) ? AU_GRADE_POINTS[key] : 0.0;
  }

  function isFailGrade(grade) {
    return FAIL_GRADES.has(String(grade || '').toUpperCase().trim());
  }

  function normalizeCourse(rawCourse) {
    const grade = VALID_GRADES.includes(String(rawCourse.letter_grade || '').toUpperCase().trim())
      ? String(rawCourse.letter_grade).toUpperCase().trim()
      : 'RA';
    const creditHours = Math.max(0, Math.round((Number(rawCourse.credit_hours) || 0) * 10) / 10);
    const gp = getGradePoint(grade);
    const earned = Math.round(creditHours * gp * 100) / 100;

    return {
      course_code: String(rawCourse.course_code || '').toUpperCase().trim(),
      course_name: String(rawCourse.course_name || 'Untitled Course').trim(),
      credit_hours: creditHours,
      grade_point: gp,
      credits_earned: earned,
      letter_grade: grade,
      result_status: isFailGrade(grade) ? 'FAIL' : 'PASS',
      is_supplementary: Boolean(rawCourse.is_supplementary)
    };
  }

  /**
   * Computes GPA for a single semester per official Annamalai University regulations:
   * - Formula: sum(Ci * Gi) / sum(Ci)
   * - Courses with grade RA / W (or AB) are NOT considered in GPA calculation (excluded from numerator & denominator).
   */
  function computeGPA(courses, includeSupplementary = false) {
    const list = (courses || []).filter(c => includeSupplementary || !c.is_supplementary);
    if (list.length === 0) {
      return { gpa: 0, totalCredits: 0, passedCredits: 0, registeredCredits: 0, excludedCredits: 0, excludedCount: 0, totalPoints: 0 };
    }

    let cSum = 0;
    let regSum = 0;
    let excludedCredits = 0;
    let excludedCount = 0;
    let pSum = 0;

    list.forEach(c => {
      const ch = Number(c.credit_hours) || 0;
      const gp = getGradePoint(c.letter_grade);
      regSum += ch;
      if (isFailGrade(c.letter_grade)) {
        excludedCredits += ch;
        excludedCount += 1;
      } else {
        cSum += ch;
        pSum += ch * gp;
      }
    });

    return {
      gpa: cSum > 0 ? Math.round((pSum / cSum) * 100) / 100 : 0,
      totalCredits: Math.round(cSum * 10) / 10,
      passedCredits: Math.round(cSum * 10) / 10,
      registeredCredits: Math.round(regSum * 10) / 10,
      excludedCredits: Math.round(excludedCredits * 10) / 10,
      excludedCount,
      totalPoints: Math.round(pSum * 100) / 100
    };
  }

  /**
   * Computes cumulative OGPA/CGPA across applicable semesters (Sem I-VIII Regular, Sem III-VIII Lateral).
   * - Deduplicates repeated course codes (if an RA/W paper is passed later, the passing grade counts).
   * - Remaining courses with grade RA / W (or AB) are excluded from OGPA/CGPA calculation per AU regulation.
   */
  function computeOGPA(semesters, studentType = 'Regular') {
    const minSem = studentType === 'Lateral' ? 3 : 1;
    const applicable = [...(semesters || [])]
      .filter(s => s.semester_number >= minSem && s.semester_number <= 8)
      .sort((a, b) => a.semester_number - b.semester_number);

    if (applicable.length === 0) {
      return { ogpa: 0, credits: 0, passedCredits: 0, registeredCredits: 0, excludedCredits: 0, excludedCount: 0, points: 0, semesterCount: 0 };
    }

    const latestByCourse = new Map();
    let anonymousCounter = 0;

    applicable.forEach(sem => {
      (sem.courses || []).forEach(c => {
        const key = (c.course_code || '').trim().toUpperCase() || `ANON_${sem.semester_number}_${anonymousCounter++}`;
        const prev = latestByCourse.get(key);
        if (!prev || isFailGrade(prev.letter_grade) || !isFailGrade(c.letter_grade)) {
          latestByCourse.set(key, c);
        }
      });
    });

    let cSum = 0;
    let regSum = 0;
    let excludedCredits = 0;
    let excludedCount = 0;
    let pSum = 0;

    latestByCourse.forEach(c => {
      const ch = Number(c.credit_hours) || 0;
      const gp = getGradePoint(c.letter_grade);
      regSum += ch;
      if (isFailGrade(c.letter_grade)) {
        excludedCredits += ch;
        excludedCount += 1;
      } else {
        cSum += ch;
        pSum += ch * gp;
      }
    });

    return {
      ogpa: cSum > 0 ? Math.round((pSum / cSum) * 100) / 100 : 0,
      credits: Math.round(cSum * 10) / 10,
      passedCredits: Math.round(cSum * 10) / 10,
      registeredCredits: Math.round(regSum * 10) / 10,
      excludedCredits: Math.round(excludedCredits * 10) / 10,
      excludedCount,
      points: Math.round(pSum * 100) / 100,
      semesterCount: applicable.length
    };
  }

  /**
   * Annamalai University Percentage Conversion Formula:
   * Percentage = (OGPA - 0.25) * 10
   */
  function computePercentage(ogpa) {
    if (!ogpa || ogpa <= 0) return 0;
    return Math.max(0, Math.round((ogpa - 0.25) * 10 * 10) / 10);
  }

  /**
   * Evaluates B.E. Honours Eligibility per Annamalai University regulations:
   * - Regular Entry: Semesters 1 to 8, all passed in first appearance (zero RA/AB/W, zero supplementary).
   * - Lateral Entry: Semesters 3 to 8, all passed in first appearance (zero RA/AB/W, zero supplementary).
   */
  function computeHonoursEligibility(studentType, semesters) {
    const startSem = studentType === 'Lateral' ? 3 : 1;
    const targets = (semesters || []).filter(s => s.semester_number >= startSem && s.semester_number <= 8);

    if (targets.length === 0) {
      return {
        eligible: false,
        state: 'empty',
        reason: `No semester records available in the ${studentType} evaluation range (Semesters ${startSem}–8).`
      };
    }

    const fails = [];
    const supps = [];

    targets.forEach(sem => {
      (sem.courses || []).forEach(c => {
        const grade = String(c.letter_grade || '').toUpperCase();
        if (FAIL_GRADES.has(grade)) {
          fails.push(`${c.course_code || c.course_name} (${grade}, Sem ${sem.semester_number})`);
        }
        if (c.is_supplementary) {
          supps.push(`${c.course_code || c.course_name} (Sem ${sem.semester_number})`);
        }
      });
    });

    if (fails.length > 0) {
      return {
        eligible: false,
        state: 'fail',
        reason: `Not Eligible: Uncleared/failed attempts detected (${fails.join(', ')}). All courses in Sem ${startSem}–8 must be passed on first attempt.`
      };
    }

    if (supps.length > 0) {
      return {
        eligible: false,
        state: 'supplementary',
        reason: `Not Eligible: Supplementary / arrear-cleared attempt(s) found (${supps.join(', ')}). First-appearance clearance required.`
      };
    }

    const partialNote = targets.length < (9 - startSem)
      ? ` (${targets.length}/${9 - startSem} qualifying semesters recorded so far).`
      : ` across all ${9 - startSem} qualifying semesters.`;

    return {
      eligible: true,
      state: 'eligible',
      reason: `Eligible: Zero arrears and zero supplementary attempts in Semesters ${startSem}–8${partialNote}`
    };
  }

  function matchDepartmentFromText(text) {
    const upper = String(text || '').toUpperCase();
    for (const dept of AU_DEPARTMENTS) {
      if (dept.aliases.some(alias => upper.includes(alias))) {
        return dept.id;
      }
    }
    return null;
  }

  function buildSemesterRecord(semesterNumber, examMonthYear, rawCourses, ocrConfidence = 1.0) {
    const courses = (rawCourses || []).map(normalizeCourse);
    const stats = computeGPA(courses);
    return {
      semester_number: Number(semesterNumber),
      exam_month_year: String(examMonthYear || '').trim() || 'Not specified',
      gpa: stats.gpa,
      total_credits: stats.totalCredits,
      total_points: stats.totalPoints,
      ocr_confidence: ocrConfidence,
      courses
    };
  }

  function createSampleData() {
    return [
      buildSemesterRecord(1, 'Nov 2024', [
        { course_code: '22ETBS101', course_name: 'MATHEMATICS - I', credit_hours: 4.0, letter_grade: 'A' },
        { course_code: '22ETBS102', course_name: 'PHYSICS', credit_hours: 4.0, letter_grade: 'B' },
        { course_code: '22ETBS103', course_name: 'CHEMISTRY', credit_hours: 4.0, letter_grade: 'D' },
        { course_code: '22ETES104', course_name: 'PROGRAMMING FOR PROBLEM SOLVING', credit_hours: 3.0, letter_grade: 'C' },
        { course_code: '22ETHS105', course_name: 'HERITAGE OF TAMILS', credit_hours: 1.0, letter_grade: 'B' },
        { course_code: '22ETHP106', course_name: 'COMMUNICATION SKILLS AND LANGUAGE LABORATORY', credit_hours: 1.5, letter_grade: 'A' },
        { course_code: '22ETSP107', course_name: 'ENGINEERING WORKSHOP PRACTICES', credit_hours: 1.5, letter_grade: 'S' },
        { course_code: '22ETSP108', course_name: 'ELECTRICAL WIRING AND EARTHING PRACTICE LABORATORY', credit_hours: 1.5, letter_grade: 'A' }
      ], 1.0),
      buildSemesterRecord(2, 'May 2025', [
        { course_code: '22ETHS201', course_name: 'ENGLISH', credit_hours: 4.0, letter_grade: 'B' },
        { course_code: '22ETBS202', course_name: 'MATHEMATICS - II', credit_hours: 4.0, letter_grade: 'B' },
        { course_code: '22ETES203', course_name: 'BASIC ENGINEERING', credit_hours: 4.0, letter_grade: 'C' },
        { course_code: '22ETHS204', course_name: 'TAMILS AND TECHNOLOGY', credit_hours: 1.0, letter_grade: 'B' },
        { course_code: '22ETBP205', course_name: 'PHYSICS LABORATORY', credit_hours: 1.5, letter_grade: 'A' },
        { course_code: '22ETBP206', course_name: 'CHEMISTRY LABORATORY', credit_hours: 1.5, letter_grade: 'B' },
        { course_code: '22ETSP207', course_name: 'COMPUTER PROGRAMMING LABORATORY', credit_hours: 1.5, letter_grade: 'A' },
        { course_code: '22ETSP208', course_name: 'ENGINEERING GRAPHICS', credit_hours: 3.0, letter_grade: 'D' }
      ], 1.0)
    ];
  }

  function validateImportedPayload(parsed) {
    if (!parsed || typeof parsed !== 'object') {
      throw new Error('JSON must be an object.');
    }
    if (!Array.isArray(parsed.semesters)) {
      throw new Error('JSON missing "semesters" array.');
    }

    const semesters = parsed.semesters.map(sem => {
      const semNum = Number(sem.semester_number);
      if (!Number.isInteger(semNum) || semNum < 1 || semNum > 8) {
        throw new Error(`Invalid semester_number: ${sem.semester_number}`);
      }
      if (!Array.isArray(sem.courses)) {
        throw new Error(`Semester ${semNum} missing courses array.`);
      }
      return buildSemesterRecord(semNum, sem.exam_month_year, sem.courses, Number(sem.ocr_confidence) || 1.0);
    });

    return {
      name: String(parsed.name || 'Student').trim(),
      roll: String(parsed.roll || '').trim(),
      deptId: AU_DEPARTMENTS.some(d => d.id === parsed.deptId) ? parsed.deptId : 'dept-cse',
      student_type: parsed.student_type === 'Lateral' ? 'Lateral' : 'Regular',
      semesters
    };
  }

  window.AUEngine = {
    AU_GRADE_POINTS,
    AU_GRADE_SCALE,
    VALID_GRADES,
    FAIL_GRADES,
    GP_TO_PASS_GRADE,
    AU_DEPARTMENTS,
    AU_KNOWN_COURSES,
    getGradePoint,
    isFailGrade,
    marksToGrade,
    normalizeCourse,
    computeGPA,
    computeOGPA,
    computePercentage,
    computeHonoursEligibility,
    matchDepartmentFromText,
    buildSemesterRecord,
    createSampleData,
    validateImportedPayload
  };
})(window);
