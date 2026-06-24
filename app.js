document.addEventListener('DOMContentLoaded', () => {
  
  // 1. Initial State Load
  let currentUser = JSON.parse(localStorage.getItem('au_gpa_student')) || {
    id: "student-1",
    name: "Sreeman",
    roll: "181203001",
    deptId: "dept-cse",
    student_type: "Regular",
    semesters: []
  };

  // 2. Mock CollegeDB to support standalone operations
  window.CollegeDB = {
    getDepartments: () => [
      { id: 'dept-cse', name: 'Computer Science & Engineering' },
      { id: 'dept-ece', name: 'Electronics & Communication Engineering' },
      { id: 'dept-eee', name: 'Electrical & Electronics Engineering' },
      { id: 'dept-mech', name: 'Mechanical Engineering' },
      { id: 'dept-civil', name: 'Civil Engineering' },
      { id: 'dept-chem', name: 'Chemical Engineering' },
      { id: 'dept-it', name: 'Information Technology' }
    ],
    addOrUpdateStudent: (user) => {
      localStorage.setItem('au_gpa_student', JSON.stringify(user));
    }
  };

  // 3. Theme Toggle Manager
  function setupTheme() {
    const toggleBtn = document.getElementById('theme-toggle');
    const body = document.body;

    // Load theme setting
    const savedTheme = localStorage.getItem('au_theme') || 'light';
    body.setAttribute('data-theme', savedTheme);
    document.documentElement.setAttribute('data-theme', savedTheme);
    updateThemeIcon(savedTheme);

    toggleBtn.onclick = () => {
      const currentTheme = body.getAttribute('data-theme');
      const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
      body.setAttribute('data-theme', newTheme);
      document.documentElement.setAttribute('data-theme', newTheme);
      localStorage.setItem('au_theme', newTheme);
      updateThemeIcon(newTheme);
      // Re-render charts to match theme grid lines
      if (currentUser.semesters && currentUser.semesters.length > 0) {
        updateGPACalculatorDashboard();
      }
    };
  }

  function updateThemeIcon(theme) {
    const icon = document.getElementById('theme-toggle').querySelector('i');
    if (theme === 'dark') {
      icon.className = 'fa-solid fa-sun';
    } else {
      icon.className = 'fa-solid fa-moon';
    }
  }

  // 4. Calculator State
  let gpaListenersInitialized = false;
  let gpaActiveSemNum = 1;
  let gpaOcrPending = null;

  const AU_GRADE_POINTS = {
    'S': 10.0, 'A': 9.0, 'B': 8.0, 'C': 7.0, 'D': 6.0, 'E': 5.0,
    'RA': 0.0, 'W': 0.0, 'AB': 0.0
  };

  const MOCK_GPS_CLEAN = [
    {
      semester_number: 1,
      exam_month_year: "NOV/DEC 2023",
      gpa: 8.63,
      total_credits: 15.5,
      total_points: 133.7,
      ocr_confidence: 0.98,
      courses: [
        { course_code: "18BSMC101", course_name: "Calculus and Linear Algebra", credit_hours: 4.0, grade_point: 8.0, credits_earned: 32.0, letter_grade: "B", result_status: "PASS", is_supplementary: false },
        { course_code: "18BSMC102", course_name: "Engineering Physics", credit_hours: 4.0, grade_point: 9.0, credits_earned: 36.0, letter_grade: "A", result_status: "PASS", is_supplementary: false },
        { course_code: "18ESMC103", course_name: "Basic Electronics Engineering", credit_hours: 3.0, grade_point: 9.0, credits_earned: 27.0, letter_grade: "A", result_status: "PASS", is_supplementary: false },
        { course_code: "18HSMC104", course_name: "English for Communication", credit_hours: 2.0, grade_point: 10.0, credits_earned: 20.0, letter_grade: "S", result_status: "PASS", is_supplementary: false },
        { course_code: "18BSPL107", course_name: "Physics Laboratory", credit_hours: 1.5, grade_point: 10.0, credits_earned: 15.0, letter_grade: "S", result_status: "PASS", is_supplementary: false },
        { course_code: "18ESPL108", course_name: "Workshop Practice", credit_hours: 1.0, grade_point: 9.0, credits_earned: 9.0, letter_grade: "A", result_status: "PASS", is_supplementary: false }
      ]
    },
    {
      semester_number: 2,
      exam_month_year: "MAY/JUNE 2024",
      gpa: 8.23,
      total_credits: 17.5,
      total_points: 144.0,
      ocr_confidence: 0.96,
      courses: [
        { course_code: "18BSMC201", course_name: "Ordinary Differential Equations", credit_hours: 4.0, grade_point: 7.0, credits_earned: 28.0, letter_grade: "C", result_status: "PASS", is_supplementary: false },
        { course_code: "18BSMC202", course_name: "Engineering Chemistry", credit_hours: 4.0, grade_point: 8.0, credits_earned: 32.0, letter_grade: "B", result_status: "PASS", is_supplementary: false },
        { course_code: "18BSPC203", course_name: "Basic Electrical Engineering", credit_hours: 3.0, grade_point: 9.0, credits_earned: 27.0, letter_grade: "A", result_status: "PASS", is_supplementary: false },
        { course_code: "18ESPC204", course_name: "Programming for Problem Solving", credit_hours: 3.0, grade_point: 9.0, credits_earned: 27.0, letter_grade: "A", result_status: "PASS", is_supplementary: false },
        { course_code: "18ESPL207", course_name: "Chemistry Laboratory", credit_hours: 1.5, grade_point: 9.0, credits_earned: 13.5, letter_grade: "A", result_status: "PASS", is_supplementary: false },
        { course_code: "18ESPL208", course_name: "Programming Lab", credit_hours: 2.0, grade_point: 10.0, credits_earned: 20.0, letter_grade: "S", result_status: "PASS", is_supplementary: false }
      ]
    },
    {
      semester_number: 3,
      exam_month_year: "NOV/DEC 2024",
      gpa: 8.84,
      total_credits: 19.0,
      total_points: 168.0,
      ocr_confidence: 0.97,
      courses: [
        { course_code: "18BSMC301", course_name: "Fourier Series and Transforms", credit_hours: 4.0, grade_point: 8.0, credits_earned: 32.0, letter_grade: "B", result_status: "PASS", is_supplementary: false },
        { course_code: "18CSPC302", course_name: "Data Structures", credit_hours: 4.0, grade_point: 9.0, credits_earned: 36.0, letter_grade: "A", result_status: "PASS", is_supplementary: false },
        { course_code: "18CSPC303", course_name: "Discrete Mathematics", credit_hours: 4.0, grade_point: 9.0, credits_earned: 36.0, letter_grade: "A", result_status: "PASS", is_supplementary: false },
        { course_code: "18CSPC304", course_name: "Digital Electronics", credit_hours: 3.0, grade_point: 8.0, credits_earned: 24.0, letter_grade: "B", result_status: "PASS", is_supplementary: false },
        { course_code: "18CPES307", course_name: "Data Structures Lab", credit_hours: 1.5, grade_point: 10.0, credits_earned: 15.0, letter_grade: "S", result_status: "PASS", is_supplementary: false },
        { course_code: "18CPES308", course_name: "Digital Electronics Lab", credit_hours: 1.5, grade_point: 10.0, credits_earned: 15.0, letter_grade: "S", result_status: "PASS", is_supplementary: false },
        { course_code: "18HSMC309", course_name: "Professional Ethics", credit_hours: 1.0, grade_point: 10.0, credits_earned: 10.0, letter_grade: "S", result_status: "PASS", is_supplementary: false }
      ]
    },
    {
      semester_number: 4,
      exam_month_year: "MAY/JUNE 2025",
      gpa: 8.52,
      total_credits: 21.0,
      total_points: 179.0,
      ocr_confidence: 0.95,
      courses: [
        { course_code: "18BSMC401", course_name: "Probability and Statistics", credit_hours: 4.0, grade_point: 8.0, credits_earned: 32.0, letter_grade: "B", result_status: "PASS", is_supplementary: false },
        { course_code: "18CSPC402", course_name: "Design & Analysis of Algorithms", credit_hours: 4.0, grade_point: 9.0, credits_earned: 36.0, letter_grade: "A", result_status: "PASS", is_supplementary: false },
        { course_code: "18CSPC403", course_name: "Operating Systems", credit_hours: 4.0, grade_point: 8.0, credits_earned: 32.0, letter_grade: "B", result_status: "PASS", is_supplementary: false },
        { course_code: "18CSPC404", course_name: "Computer Organization", credit_hours: 3.0, grade_point: 7.0, credits_earned: 21.0, letter_grade: "C", result_status: "PASS", is_supplementary: false },
        { course_code: "18CSPE405", course_name: "Software Engineering", credit_hours: 3.0, grade_point: 10.0, credits_earned: 30.0, letter_grade: "S", result_status: "PASS", is_supplementary: false },
        { course_code: "18CPES407", course_name: "Operating Systems Lab", credit_hours: 1.5, grade_point: 9.0, credits_earned: 13.5, letter_grade: "A", result_status: "PASS", is_supplementary: false },
        { course_code: "18CPES408", course_name: "Algorithms Lab", credit_hours: 1.5, grade_point: 10.0, credits_earned: 15.0, letter_grade: "S", result_status: "PASS", is_supplementary: false }
      ]
    }
  ];

  const MOCK_GPS_ARREARS = [
    {
      semester_number: 1,
      exam_month_year: "NOV/DEC 2023",
      gpa: 8.63,
      total_credits: 15.5,
      total_points: 133.7,
      ocr_confidence: 0.98,
      courses: [
        { course_code: "18BSMC101", course_name: "Calculus and Linear Algebra", credit_hours: 4.0, grade_point: 8.0, credits_earned: 32.0, letter_grade: "B", result_status: "PASS", is_supplementary: false },
        { course_code: "18BSMC102", course_name: "Engineering Physics", credit_hours: 4.0, grade_point: 9.0, credits_earned: 36.0, letter_grade: "A", result_status: "PASS", is_supplementary: false },
        { course_code: "18ESMC103", course_name: "Basic Electronics Engineering", credit_hours: 3.0, grade_point: 9.0, credits_earned: 27.0, letter_grade: "A", result_status: "PASS", is_supplementary: false },
        { course_code: "18HSMC104", course_name: "English for Communication", credit_hours: 2.0, grade_point: 10.0, credits_earned: 20.0, letter_grade: "S", result_status: "PASS", is_supplementary: false },
        { course_code: "18BSPL107", course_name: "Physics Laboratory", credit_hours: 1.5, grade_point: 10.0, credits_earned: 15.0, letter_grade: "S", result_status: "PASS", is_supplementary: false }
      ]
    },
    {
      semester_number: 2,
      exam_month_year: "MAY/JUNE 2024",
      gpa: 5.75,
      total_credits: 16.5,
      total_points: 95.0,
      ocr_confidence: 0.94,
      courses: [
        { course_code: "18BSMC201", course_name: "Ordinary Differential Equations", credit_hours: 4.0, grade_point: 7.0, credits_earned: 28.0, letter_grade: "C", result_status: "PASS", is_supplementary: false },
        { course_code: "18BSMC202", course_name: "Engineering Chemistry", credit_hours: 4.0, grade_point: 8.0, credits_earned: 32.0, letter_grade: "B", result_status: "PASS", is_supplementary: false },
        { course_code: "18BSPC203", course_name: "Basic Electrical Engineering", credit_hours: 3.0, grade_point: 0.0, credits_earned: 0.0, letter_grade: "RA", result_status: "FAIL", is_supplementary: false },
        { course_code: "18ESPC204", course_name: "Programming for Problem Solving", credit_hours: 3.0, grade_point: 7.0, credits_earned: 21.0, letter_grade: "C", result_status: "PASS", is_supplementary: false },
        { course_code: "18ESPL207", course_name: "Chemistry Laboratory", credit_hours: 1.5, grade_point: 9.0, credits_earned: 13.5, letter_grade: "A", result_status: "PASS", is_supplementary: false },
        { course_code: "18ESPL208", course_name: "Programming Lab", credit_hours: 1.0, grade_point: 10.0, credits_earned: 10.0, letter_grade: "S", result_status: "PASS", is_supplementary: false }
      ]
    },
    {
      semester_number: 3,
      exam_month_year: "NOV/DEC 2024",
      gpa: 8.41,
      total_credits: 18.5,
      total_points: 155.5,
      ocr_confidence: 0.97,
      courses: [
        { course_code: "18BSMC301", course_name: "Fourier Series and Transforms", credit_hours: 4.0, grade_point: 7.0, credits_earned: 28.0, letter_grade: "C", result_status: "PASS", is_supplementary: false },
        { course_code: "18CSPC302", course_name: "Data Structures", credit_hours: 4.0, grade_point: 9.0, credits_earned: 36.0, letter_grade: "A", result_status: "PASS", is_supplementary: false },
        { course_code: "18CSPC303", course_name: "Discrete Mathematics", credit_hours: 4.0, grade_point: 8.0, credits_earned: 32.0, letter_grade: "B", result_status: "PASS", is_supplementary: false },
        { course_code: "18CSPC304", course_name: "Digital Electronics", credit_hours: 3.0, grade_point: 9.0, credits_earned: 27.0, letter_grade: "A", result_status: "PASS", is_supplementary: false },
        { course_code: "18CPES307", course_name: "Data Structures Lab", credit_hours: 1.5, grade_point: 10.0, credits_earned: 15.0, letter_grade: "S", result_status: "PASS", is_supplementary: false },
        { course_code: "18BSPC203", course_name: "Basic Electrical Engineering", credit_hours: 3.0, grade_point: 6.0, credits_earned: 18.0, letter_grade: "D", result_status: "PASS", is_supplementary: true }
      ]
    }
  ];

  // Helper functions for GPA Math
  function computeGPA(courses) {
    const regular = courses.filter(c => !c.is_supplementary);
    if (regular.length === 0) return { gpa: 0, totalCredits: 0, totalPoints: 0 };
    let cSum = 0, pSum = 0;
    regular.forEach(c => {
      cSum += Number(c.credit_hours);
      pSum += Number(c.credit_hours) * Number(c.grade_point);
    });
    return {
      gpa: cSum > 0 ? Math.round((pSum / cSum) * 100) / 100 : 0,
      totalCredits: Math.round(cSum * 10) / 10,
      totalPoints: Math.round(pSum * 100) / 100
    };
  }

  function computeOGPA(semesters) {
    if (!semesters || semesters.length === 0) return { ogpa: 0, credits: 0, points: 0 };
    let cSum = 0, pSum = 0;
    semesters.forEach(sem => {
      sem.courses.forEach(c => {
        cSum += Number(c.credit_hours);
        pSum += Number(c.credit_hours) * Number(c.grade_point);
      });
    });
    return {
      ogpa: cSum > 0 ? Math.round((pSum / cSum) * 100) / 100 : 0,
      credits: Math.round(cSum * 10) / 10,
      points: Math.round(pSum * 100) / 100
    };
  }

  function computeHonoursEligibility(type, semesters) {
    const start = type === 'Regular' ? 1 : 3;
    const targets = semesters.filter(s => s.semester_number >= start && s.semester_number <= 8);
    if (targets.length === 0) {
      return { eligible: false, reason: "No academic semester records have been uploaded yet." };
    }

    let hasFail = false;
    let hasSupp = false;
    let fails = [];

    targets.forEach(s => {
      s.courses.forEach(c => {
        if (["RA", "AB", "W"].includes(c.letter_grade.toUpperCase())) {
          hasFail = true;
          fails.push(`${c.course_code} (Grade ${c.letter_grade} in Sem ${s.semester_number})`);
        }
        if (c.is_supplementary) {
          hasSupp = true;
        }
      });
    });

    if (hasFail) {
      return { eligible: false, reason: `Not Eligible: Failures found: ${fails.join(', ')}. Degree must be completed with zero arrears.` };
    }
    if (hasSupp) {
      return { eligible: false, reason: "Not Eligible: Supplementary subjects detected, indicating cleared arrears in academic history." };
    }
    return { eligible: true, reason: `Eligible: Meets all University regulations. No arrears or supplementary papers in semesters ${start} to 8.` };
  }

  function renderStudentGPACalculator() {
    if (!currentUser.semesters) currentUser.semesters = [];
    if (!currentUser.student_type) currentUser.student_type = 'Regular';

    // Populate profile inputs
    document.getElementById('gpa-student-name-input').value = currentUser.name;
    document.getElementById('gpa-student-roll-input').value = currentUser.roll;
    document.getElementById('gpa-profile-dept-select').value = currentUser.deptId;
    document.getElementById('gpa-student-type').value = currentUser.student_type;

    // Populate profile card
    updateProfileCardDetails();

    // Trigger one-time event binding
    if (!gpaListenersInitialized) {
      setupCalculatorEventListeners();
      gpaListenersInitialized = true;
    }

    // Refresh KPI values, tabs, lists, and charts
    updateGPACalculatorDashboard();
  }

  function updateProfileCardDetails() {
    const name = currentUser.name || "Guest Student";
    document.getElementById('gpa-profile-avatar').innerText = name.split(' ').map(n=>n[0]).join('').substring(0,2).toUpperCase();
    document.getElementById('gpa-profile-name').innerText = name;
    
    const studentDept = window.CollegeDB.getDepartments().find(d => d.id === currentUser.deptId);
    const deptName = studentDept ? studentDept.name : 'Engineering & Technology';
    document.getElementById('gpa-profile-details').innerText = `Roll No: ${currentUser.roll} • Department of ${deptName}`;
  }

  function updateGPACalculatorDashboard() {
    const semesters = currentUser.semesters;
    const type = currentUser.student_type;
    
    // Sort semesters
    semesters.sort((a,b) => a.semester_number - b.semester_number);

    // active sem record
    let activeSem = semesters.find(s => s.semester_number === gpaActiveSemNum);
    if (!activeSem && semesters.length > 0) {
      activeSem = semesters[0];
      gpaActiveSemNum = activeSem.semester_number;
    }

    // Compute metrics
    const semGPARes = activeSem ? computeGPA(activeSem.courses) : { gpa: 0, totalCredits: 0, totalPoints: 0 };
    const ogpaRes = computeOGPA(semesters);
    const percentage = ogpaRes.ogpa > 0 ? Math.max(0, Math.round((ogpaRes.ogpa - 0.25) * 10 * 10) / 10) : 0;
    const honours = computeHonoursEligibility(type, semesters);

    // Update KPI Card Texts
    document.getElementById('gpa-sem-kpi-title').innerText = activeSem ? `Semester ${activeSem.semester_number} GPA` : 'Semester GPA';
    document.getElementById('gpa-sem-val').innerText = semGPARes.gpa.toFixed(2);
    document.getElementById('gpa-sem-sub').innerText = activeSem 
      ? `Credits: ${semGPARes.totalCredits.toFixed(1)} | Points: ${semGPARes.totalPoints.toFixed(1)}` 
      : 'No courses uploaded';

    document.getElementById('gpa-ogpa-val').innerText = ogpaRes.ogpa.toFixed(2);
    document.getElementById('gpa-ogpa-sub').innerText = `${semesters.length} Semesters | Total Credits: ${ogpaRes.credits.toFixed(1)}`;

    document.getElementById('gpa-pct-val').innerText = `${percentage.toFixed(1)}%`;

    // Render step-by-step expansions
    document.getElementById('gpa-sem-math-step').innerHTML = `
      GPA = &Sigma;(Credits &times; Grade Point) &divide; &Sigma;Credits <br>
      GPA = ${semGPARes.totalPoints.toFixed(1)} &divide; ${semGPARes.totalCredits.toFixed(1)} = <strong>${semGPARes.gpa.toFixed(2)}</strong>
    `;
    document.getElementById('gpa-ogpa-math-step').innerHTML = `
      OGPA = &Sigma;(Credits &times; GP of all sem) &divide; &Sigma;(Credits of all sem) <br>
      OGPA = ${ogpaRes.points.toFixed(1)} &divide; ${ogpaRes.credits.toFixed(1)} = <strong>${ogpaRes.ogpa.toFixed(2)}</strong>
    `;
    document.getElementById('gpa-pct-math-step').innerHTML = `
      Percentage = (OGPA - 0.25) &times; 10 <br>
      Percentage = (${ogpaRes.ogpa.toFixed(2)} - 0.25) &times; 10 = <strong>${percentage.toFixed(1)}%</strong>
    `;

    // Update Honours tracker Card styling
    const honoursCard = document.getElementById('gpa-honours-status-card');
    const honoursIcon = document.getElementById('gpa-honours-icon');
    const honoursTitle = document.getElementById('gpa-honours-title');
    const honoursDesc = document.getElementById('gpa-honours-desc');

    if (semesters.length === 0) {
      honoursCard.style.borderColor = 'var(--border-color)';
      honoursIcon.innerHTML = '<i class="fa-solid fa-shield-halved text-muted"></i>';
      honoursTitle.innerText = 'Honours & Distinction Status';
      honoursTitle.style.color = 'var(--text-main)';
      honoursDesc.innerText = 'Academic records are empty. Scan result marksheets to analyze honours standing.';
    } else if (honours.eligible) {
      honoursCard.style.borderColor = 'var(--success)';
      honoursIcon.innerHTML = '<i class="fa-solid fa-shield-check" style="color:var(--success);"></i>';
      honoursTitle.innerText = 'Qualified for Honours Degree';
      honoursTitle.style.color = 'var(--success)';
      honoursDesc.innerText = honours.reason;
    } else {
      honoursCard.style.borderColor = 'var(--danger)';
      honoursIcon.innerHTML = '<i class="fa-solid fa-shield-xmark" style="color:var(--danger);"></i>';
      honoursTitle.innerText = 'Disqualified for Honours Degree';
      honoursTitle.style.color = 'var(--danger)';
      honoursDesc.innerText = honours.reason;
    }

    // Exporter visibility
    const exporterCard = document.getElementById('gpa-exporter-card');
    const printCertBtn = document.getElementById('gpa-print-cert-btn');
    if (semesters.length > 0) {
      exporterCard.style.display = 'block';
      printCertBtn.disabled = !honours.eligible;
    } else {
      exporterCard.style.display = 'none';
    }

    // Render Semester navigator Tabs
    const tabHeaders = document.getElementById('gpa-sem-tabs');
    tabHeaders.innerHTML = '';
    
    if (semesters.length > 0) {
      document.getElementById('gpa-record-card').style.display = 'block';
      document.getElementById('gpa-graphs-card').style.display = 'grid';

      semesters.forEach(sem => {
        const btn = document.createElement('button');
        btn.className = `sem-tab-btn ${sem.semester_number === gpaActiveSemNum ? 'active' : ''}`;
        btn.innerText = `Semester ${sem.semester_number}`;
        btn.onclick = () => {
          gpaActiveSemNum = sem.semester_number;
          updateGPACalculatorDashboard();
        };
        tabHeaders.appendChild(btn);
      });

      // Render table contents for active sem
      renderActiveSemesterTable(activeSem);

      // Render Charts
      const labels = semesters.map(s => `Sem ${s.semester_number}`);
      const gpas = semesters.map(s => s.gpa);
      const credits = semesters.map(s => s.total_credits);
      
      let sumPts = 0, sumCrd = 0;
      const ogpas = semesters.map(s => {
        sumPts += s.total_points;
        sumCrd += s.total_credits;
        return parseFloat((sumPts / sumCrd).toFixed(2));
      });

      window.CollegeCharts.renderGPALines('gpaTrendLineChart', labels, gpas, ogpas);
      window.CollegeCharts.renderCreditBars('gpaCreditsBarChart', labels, credits);

      // Populate print elements
      populateCertificatePrint(honours.eligible, ogpaRes.ogpa, percentage, ogpaRes.credits);
      populateTranscriptPrint();
    } else {
      document.getElementById('gpa-record-card').style.display = 'none';
      document.getElementById('gpa-graphs-card').style.display = 'none';
    }
  }

  function renderActiveSemesterTable(sem) {
    if (!sem) return;

    document.getElementById('gpa-table-title').innerText = `Semester ${sem.semester_number} Grade Transcript`;
    const regTbody = document.getElementById('gpa-regular-table').querySelector('tbody');
    const suppTbody = document.getElementById('gpa-supp-table').querySelector('tbody');
    
    regTbody.innerHTML = '';
    suppTbody.innerHTML = '';

    const regular = sem.courses.filter(c => !c.is_supplementary);
    const supplementary = sem.courses.filter(c => c.is_supplementary);

    const hasSupplementary = supplementary.length > 0;
    document.getElementById('gpa-table-supplementary-warning').style.display = hasSupplementary ? 'block' : 'none';
    document.getElementById('gpa-supp-wrapper').style.display = hasSupplementary ? 'block' : 'none';

    function appendRow(tbodyEl, course) {
      const tr = document.createElement('tr');
      const badgeClass = ["RA", "AB", "W"].includes(course.letter_grade.toUpperCase()) ? 'badge-absent' : 'badge-present';
      const status = ["RA", "AB", "W"].includes(course.letter_grade.toUpperCase()) ? 'FAIL' : 'PASS';
      
      tr.innerHTML = `
        <td><code>${course.course_code}</code></td>
        <td><strong>${course.course_name}</strong></td>
        <td style="text-align: center;">${course.credit_hours.toFixed(1)}</td>
        <td style="text-align: center; font-weight:800; color:var(--primary);">${course.letter_grade}</td>
        <td style="text-align: center; color:var(--text-muted);">${course.grade_point.toFixed(1)}</td>
        <td style="text-align: center; font-weight:800;">${course.credits_earned.toFixed(1)}</td>
        <td style="text-align: center;"><span class="badge ${badgeClass}">${status}</span></td>
      `;
      tbodyEl.appendChild(tr);
    }

    regular.forEach(c => appendRow(regTbody, c));
    supplementary.forEach(c => appendRow(suppTbody, c));
  }

  function setupCalculatorEventListeners() {
    // 1. Math Step Toggles
    const toggles = [
      { btnId: 'gpa-sem-math-btn', stepId: 'gpa-sem-math-step' },
      { btnId: 'gpa-ogpa-math-btn', stepId: 'gpa-ogpa-math-step' },
      { btnId: 'gpa-pct-math-btn', stepId: 'gpa-pct-math-step' }
    ];
    toggles.forEach(t => {
      document.getElementById(t.btnId).onclick = (e) => {
        e.preventDefault();
        const step = document.getElementById(t.stepId);
        step.classList.toggle('hidden');
        const icon = document.getElementById(t.btnId).querySelector('i');
        if (step.classList.contains('hidden')) {
          icon.className = 'fa-solid fa-chevron-down';
        } else {
          icon.className = 'fa-solid fa-chevron-up';
        }
      };
    });

    // 2. Profile Sync Inputs
    document.getElementById('gpa-student-name-input').oninput = (e) => {
      currentUser.name = e.target.value;
      window.CollegeDB.addOrUpdateStudent(currentUser);
      updateProfileCardDetails();
      if (currentUser.semesters.length > 0) {
        updateGPACalculatorDashboard();
      }
    };

    document.getElementById('gpa-student-roll-input').oninput = (e) => {
      currentUser.roll = e.target.value;
      window.CollegeDB.addOrUpdateStudent(currentUser);
      updateProfileCardDetails();
      if (currentUser.semesters.length > 0) {
        updateGPACalculatorDashboard();
      }
    };

    document.getElementById('gpa-profile-dept-select').onchange = (e) => {
      currentUser.deptId = e.target.value;
      window.CollegeDB.addOrUpdateStudent(currentUser);
      updateProfileCardDetails();
      if (currentUser.semesters.length > 0) {
        updateGPACalculatorDashboard();
      }
    };

    document.getElementById('gpa-student-type').onchange = (e) => {
      currentUser.student_type = e.target.value;
      window.CollegeDB.addOrUpdateStudent(currentUser);
      updateGPACalculatorDashboard();
    };

    // 3. Clear button
    document.getElementById('gpa-clear-btn').onclick = (e) => {
      e.preventDefault();
      if (confirm("Are you sure you want to wipe all scanned marksheet records for this student profile?")) {
        currentUser.semesters = [];
        window.CollegeDB.addOrUpdateStudent(currentUser);
        updateGPACalculatorDashboard();
      }
    };

    // 4. Mock Clean Loader
    document.getElementById('gpa-load-clean-btn').onclick = (e) => {
      e.preventDefault();
      currentUser.semesters = JSON.parse(JSON.stringify(MOCK_GPS_CLEAN));
      window.CollegeDB.addOrUpdateStudent(currentUser);
      updateGPACalculatorDashboard();
    };

    // 5. Mock Arrears Loader
    document.getElementById('gpa-load-arrear-btn').onclick = (e) => {
      e.preventDefault();
      currentUser.semesters = JSON.parse(JSON.stringify(MOCK_GPS_ARREARS));
      window.CollegeDB.addOrUpdateStudent(currentUser);
      updateGPACalculatorDashboard();
    };

    // 6. Exporter Buttons
    document.getElementById('gpa-print-summary-btn').onclick = () => window.print();
    document.getElementById('gpa-print-cert-btn').onclick = () => window.print();

    // 7. OCR scanner dropzone binding
    const dropzone = document.getElementById('gpa-ocr-dropzone');
    const fileInput = document.getElementById('gpa-ocr-file-input');

    dropzone.onclick = () => fileInput.click();
    fileInput.onchange = (e) => {
      if (e.target.files && e.target.files[0]) {
        handleOcrFileScan(e.target.files[0]);
      }
    };

    dropzone.ondragover = (e) => { e.preventDefault(); dropzone.classList.add('active'); };
    dropzone.ondragleave = () => dropzone.classList.remove('active');
    dropzone.ondrop = (e) => {
      e.preventDefault();
      dropzone.classList.remove('active');
      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
        handleOcrFileScan(e.dataTransfer.files[0]);
      }
    };

    // 8. Correction Panel Controls
    document.getElementById('gpa-correct-add-row').onclick = () => {
      const tbody = document.getElementById('gpa-correction-table').querySelector('tbody');
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><input type="text" class="form-control correct-code" placeholder="e.g. 18CS301" style="padding:4px; font-size:0.72rem; text-transform:uppercase;"></td>
        <td><input type="text" class="form-control correct-name" placeholder="Subject Name" style="padding:4px; font-size:0.72rem;"></td>
        <td><input type="number" step="0.5" class="form-control correct-hours" value="3.0" style="padding:4px; text-align:center; font-size:0.72rem; font-weight:700;"></td>
        <td>
          <select class="form-control correct-grade" style="padding:4px; font-size:0.72rem; font-weight:700;">
            <option value="S">S</option><option value="A" selected>A</option><option value="B">B</option>
            <option value="C">C</option><option value="D">D</option><option value="E">E</option>
            <option value="RA">RA</option><option value="AB">AB</option><option value="W">W</option>
          </select>
        </td>
        <td class="correct-pts-display" style="text-align:center; font-size:0.72rem; font-weight:700; color:var(--text-muted);">9.0</td>
        <td style="text-align:center;"><input type="checkbox" class="correct-supp" style="width:14px; height:14px;"></td>
        <td style="text-align:center;"><button class="btn btn-secondary btn-sm delete-correct-row-btn" style="color:var(--danger); padding:4px 8px;"><i class="fa-solid fa-trash"></i></button></td>
      `;

      const selectGrade = tr.querySelector('.correct-grade');
      const hoursInput = tr.querySelector('.correct-hours');
      const ptsDisplay = tr.querySelector('.correct-pts-display');
      
      const updateRowPoints = () => {
        const grade = selectGrade.value;
        const gp = AU_GRADE_POINTS[grade] ?? 0.0;
        ptsDisplay.innerText = gp.toFixed(1);
        runAIValidationLayerCheck();
      };
      
      selectGrade.onchange = updateRowPoints;
      hoursInput.onchange = runAIValidationLayerCheck;
      tr.querySelector('.delete-correct-row-btn').onclick = () => { tr.remove(); runAIValidationLayerCheck(); };

      tbody.appendChild(tr);
      runAIValidationLayerCheck();
    };

    document.getElementById('gpa-correct-cancel').onclick = () => {
      document.getElementById('gpa-correction-card').style.display = 'none';
      gpaOcrPending = null;
    };

    document.getElementById('gpa-correct-confirm').onclick = () => {
      const rows = document.querySelectorAll('#gpa-correction-table tbody tr');
      const courses = [];
      
      rows.forEach(r => {
        const code = r.querySelector('.correct-code').value.trim();
        const name = r.querySelector('.correct-name').value.trim() || 'Subject Name';
        const hours = parseFloat(r.querySelector('.correct-hours').value) || 0;
        const grade = r.querySelector('.correct-grade').value;
        const isSupp = r.querySelector('.correct-supp').checked;
        const gp = AU_GRADE_POINTS[grade] ?? 0.0;

        if (code) {
          courses.push({
            course_code: code,
            course_name: name,
            credit_hours: hours,
            grade_point: gp,
            credits_earned: hours * gp,
            letter_grade: grade,
            result_status: ["RA", "AB", "W"].includes(grade) ? "FAIL" : "PASS",
            is_supplementary: isSupp
          });
        }
      });

      if (courses.length === 0) {
        alert("Please add at least one valid subject row!");
        return;
      }

      const { gpa, totalCredits, totalPoints } = computeGPA(courses);
      const semNum = Number(gpaOcrPending.semesterNumber);
      const newSemester = {
        semester_number: semNum,
        exam_month_year: document.getElementById('gpa-correct-period').value.trim() || 'NOV/DEC 2025',
        gpa,
        total_credits: totalCredits,
        total_points: totalPoints,
        ocr_confidence: gpaOcrPending.ocrConfidence,
        courses
      };

      const filtered = currentUser.semesters.filter(s => s.semester_number !== semNum);
      currentUser.semesters = [...filtered, newSemester];

      window.CollegeDB.addOrUpdateStudent(currentUser);
      gpaActiveSemNum = semNum;
      
      document.getElementById('gpa-correction-card').style.display = 'none';
      gpaOcrPending = null;
      updateGPACalculatorDashboard();
    };

    document.getElementById('gpa-edit-active-sem-btn').onclick = () => {
      const activeSem = currentUser.semesters.find(s => s.semester_number === gpaActiveSemNum);
      if (!activeSem) return;

      loadVerificationGrid({
        studentName: currentUser.name,
        registerNumber: currentUser.roll,
        semesterNumber: activeSem.semester_number,
        examMonthYear: activeSem.exam_month_year,
        courses: activeSem.courses,
        ocrConfidence: activeSem.ocr_confidence
      });
    };
  }

  async function handleOcrFileScan(file) {
    const spinner = document.getElementById('gpa-ocr-loading');
    const stepLabel = document.getElementById('gpa-ocr-loading-step');
    const dropzone = document.getElementById('gpa-ocr-dropzone');
    const targetSem = Number(document.getElementById('gpa-scan-target-sem').value);

    dropzone.style.display = 'none';
    spinner.classList.remove('hidden');

    stepLabel.innerText = "Initializing OCR Engine...";
    
    let extractedText = "";
    let ocrConfidence = 0.95;
    
    try {
      // Perform client-side OCR using Tesseract.js
      const result = await Tesseract.recognize(
        file,
        'eng',
        {
          logger: m => {
            if (m.status === 'recognizing') {
              stepLabel.innerText = `Reading sheet: ${Math.round(m.progress * 100)}%`;
            } else {
              stepLabel.innerText = `${m.status.charAt(0).toUpperCase() + m.status.slice(1)}...`;
            }
          }
        }
      );
      
      extractedText = result.data.text;
      ocrConfidence = result.data.confidence / 100;
      console.log("Extracted OCR Text:\n", extractedText);
    } catch (err) {
      console.error("Tesseract OCR Failed, falling back to simulator:", err);
      await new Promise(r => setTimeout(r, 1000));
    }

    spinner.classList.add('hidden');
    dropzone.style.display = 'block';

    let courses = [];
    if (extractedText) {
      courses = parseExtractedText(extractedText);
    }

    let data;
    if (courses.length > 0) {
      // Successfully extracted real subjects!
      data = {
        studentName: currentUser.name,
        registerNumber: currentUser.roll,
        semesterNumber: targetSem || 1,
        examMonthYear: "NOV/DEC 2025",
        ocrConfidence: ocrConfidence,
        courses: courses
      };
    } else {
      // No valid subject rows found, notify student and show template
      alert("AI OCR: Could not clearly identify Annamalai University subject rows in this image. Loading template for Semester " + targetSem + ". You can manually verify and correct the subjects below.");
      
      const fName = file.name.toLowerCase();
      if (fName.includes("arrear") || fName.includes("fail") || fName.includes("2") || targetSem === 2) {
        data = {
          studentName: currentUser.name,
          registerNumber: currentUser.roll,
          semesterNumber: targetSem || 2,
          examMonthYear: "MAY/JUNE 2024",
          ocrConfidence: 0.94,
          courses: [
            { course_code: "18BSMC201", course_name: "Ordinary Differential Equations", credit_hours: 4.0, grade_point: 7.0, credits_earned: 28.0, letter_grade: "C", result_status: "PASS", is_supplementary: false },
            { course_code: "18BSMC202", course_name: "Engineering Chemistry", credit_hours: 4.0, grade_point: 8.0, credits_earned: 32.0, letter_grade: "B", result_status: "PASS", is_supplementary: false },
            { course_code: "18BSPC203", course_name: "Basic Electrical Engineering", credit_hours: 3.0, grade_point: 0.0, credits_earned: 0.0, letter_grade: "RA", result_status: "FAIL", is_supplementary: false },
            { course_code: "18ESPC204", course_name: "Programming for Problem Solving", credit_hours: 3.0, grade_point: 9.0, credits_earned: 27.0, letter_grade: "A", result_status: "PASS", is_supplementary: false },
            { course_code: "18ESPL207", course_name: "Chemistry Laboratory", credit_hours: 1.5, grade_point: 9.0, credits_earned: 13.5, letter_grade: "A", result_status: "PASS", is_supplementary: false }
          ]
        };
      } else if (fName.includes("supp") || fName.includes("clear") || fName.includes("5") || targetSem === 5) {
        data = {
          studentName: currentUser.name,
          registerNumber: currentUser.roll,
          semesterNumber: targetSem || 5,
          examMonthYear: "NOV/DEC 2025",
          ocrConfidence: 0.96,
          courses: [
            { course_code: "18CSPC501", course_name: "Database Management Systems", credit_hours: 4.0, grade_point: 9.0, credits_earned: 36.0, letter_grade: "A", result_status: "PASS", is_supplementary: false },
            { course_code: "18CSPC502", course_name: "Computer Networks", credit_hours: 4.0, grade_point: 8.0, credits_earned: 32.0, letter_grade: "B", result_status: "PASS", is_supplementary: false },
            { course_code: "18CSPC503", course_name: "Formal Languages and Automata", credit_hours: 4.0, grade_point: 7.0, credits_earned: 28.0, letter_grade: "C", result_status: "PASS", is_supplementary: false },
            { course_code: "18BSPC203", course_name: "Basic Electrical Engineering", credit_hours: 3.0, grade_point: 6.0, credits_earned: 18.0, letter_grade: "D", result_status: "PASS", is_supplementary: true }
          ]
        };
      } else {
        data = {
          studentName: currentUser.name,
          registerNumber: currentUser.roll,
          semesterNumber: targetSem || 1,
          examMonthYear: "NOV/DEC 2023",
          ocrConfidence: 0.98,
          courses: [
            { course_code: "18BSMC101", course_name: "Calculus and Linear Algebra", credit_hours: 4.0, grade_point: 8.0, credits_earned: 32.0, letter_grade: "B", result_status: "PASS", is_supplementary: false },
            { course_code: "18BSMC102", course_name: "Engineering Physics", credit_hours: 4.0, grade_point: 9.0, credits_earned: 36.0, letter_grade: "A", result_status: "PASS", is_supplementary: false },
            { course_code: "18ESMC103", course_name: "Basic Electronics Engineering", credit_hours: 3.0, grade_point: 9.0, credits_earned: 27.0, letter_grade: "A", result_status: "PASS", is_supplementary: false },
            { course_code: "18HSMC104", course_name: "English for Communication", credit_hours: 2.0, grade_point: 10.0, credits_earned: 20.0, letter_grade: "S", result_status: "PASS", is_supplementary: false },
            { course_code: "18BSPL107", course_name: "Physics Laboratory", credit_hours: 1.5, grade_point: 10.0, credits_earned: 15.0, letter_grade: "S", result_status: "PASS", is_supplementary: false }
          ]
        };
      }
    }

    loadVerificationGrid(data);
  }

  function parseExtractedText(text) {
    const lines = text.split('\n');
    const courses = [];
    const grades = ['S', 'A', 'B', 'C', 'D', 'E', 'RA', 'AB', 'W'];
    
    lines.forEach(line => {
      line = line.trim();
      if (!line) return;
      
      // Annamalai Course codes match: 2 digits + 3-4 letters + 3 digits (e.g. 18BSMC101)
      const codeMatch = line.match(/\b([0-9]{2}[A-Z]{3,4}[0-9]{3})\b/);
      if (!codeMatch) return;
      
      const code = codeMatch[1];
      const partsAfterCode = line.split(code)[1];
      if (!partsAfterCode) return;
      
      const tokens = partsAfterCode.trim().split(/\s+/);
      if (tokens.length < 3) return;
      
      let gradeIdx = -1;
      let grade = 'RA';
      
      // Look from right-to-left for the letter grade token
      for (let i = tokens.length - 1; i >= 0; i--) {
        const tok = tokens[i].toUpperCase();
        if (grades.includes(tok)) {
          gradeIdx = i;
          grade = tok;
          break;
        }
      }
      
      if (gradeIdx === -1) return;
      
      let credits = 3.0;
      if (gradeIdx > 0) {
        const crdVal = parseFloat(tokens[gradeIdx - 1]);
        if (!isNaN(crdVal)) {
          credits = crdVal;
        }
      }
      
      const nameTokens = tokens.slice(0, gradeIdx > 0 ? gradeIdx - 1 : gradeIdx);
      let name = nameTokens.join(' ').replace(/[^a-zA-Z0-9\s-]/g, '').trim();
      if (!name) name = "Extracted Course " + code;
      
      const gp = AU_GRADE_POINTS[grade] ?? 0.0;
      
      courses.push({
        course_code: code,
        course_name: name,
        credit_hours: credits,
        grade_point: gp,
        credits_earned: credits * gp,
        letter_grade: grade,
        result_status: ["RA", "AB", "W"].includes(grade) ? "FAIL" : "PASS",
        is_supplementary: false
      });
    });
    
    return courses;
  }
  }

  function loadVerificationGrid(payload) {
    gpaOcrPending = payload;
    
    const card = document.getElementById('gpa-correction-card');
    card.style.display = 'block';
    card.scrollIntoView({ behavior: 'smooth' });

    document.getElementById('gpa-correct-period').value = payload.examMonthYear || 'NOV/DEC 2025';
    document.getElementById('gpa-confidence-badge').innerText = `OCR Match: ${Math.round(payload.ocrConfidence * 100)}%`;

    const tbody = document.getElementById('gpa-correction-table').querySelector('tbody');
    tbody.innerHTML = '';

    payload.courses.forEach(c => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><input type="text" class="form-control correct-code" value="${c.course_code}" style="padding:4px; font-size:0.72rem; text-transform:uppercase; font-weight:700;"></td>
        <td><input type="text" class="form-control correct-name" value="${c.course_name}" style="padding:4px; font-size:0.72rem;"></td>
        <td><input type="number" step="0.5" class="form-control correct-hours" value="${c.credit_hours}" style="padding:4px; text-align:center; font-size:0.72rem; font-weight:700;"></td>
        <td>
          <select class="form-control correct-grade" style="padding:4px; font-size:0.72rem; font-weight:700;">
            ${Object.keys(AU_GRADE_POINTS).map(g => `<option value="${g}" ${g === c.letter_grade.toUpperCase() ? 'selected' : ''}>${g}</option>`).join('')}
          </select>
        </td>
        <td class="correct-pts-display" style="text-align:center; font-size:0.72rem; font-weight:700; color:var(--text-muted);">${c.grade_point.toFixed(1)}</td>
        <td style="text-align:center;"><input type="checkbox" class="correct-supp" ${c.is_supplementary ? 'checked' : ''} style="width:14px; height:14px;"></td>
        <td style="text-align:center;"><button class="btn btn-secondary btn-sm delete-correct-row-btn" style="color:var(--danger); padding:4px 8px;"><i class="fa-solid fa-trash"></i></button></td>
      `;

      const selectGrade = tr.querySelector('.correct-grade');
      const hoursInput = tr.querySelector('.correct-hours');
      const ptsDisplay = tr.querySelector('.correct-pts-display');
      
      const updateRowPoints = () => {
        const grade = selectGrade.value;
        const gp = AU_GRADE_POINTS[grade] ?? 0.0;
        ptsDisplay.innerText = gp.toFixed(1);
        runAIValidationLayerCheck();
      };
      
      selectGrade.onchange = updateRowPoints;
      hoursInput.onchange = runAIValidationLayerCheck;
      tr.querySelector('.delete-correct-row-btn').onclick = () => { tr.remove(); runAIValidationLayerCheck(); };

      tbody.appendChild(tr);
    });

    runAIValidationLayerCheck();
  }

  function runAIValidationLayerCheck() {
    const alertBox = document.getElementById('gpa-ai-alert-box');
    const alertList = document.getElementById('gpa-ai-alert-list');
    alertList.innerHTML = '';

    const issues = [];
    const rows = document.querySelectorAll('#gpa-correction-table tbody tr');

    rows.forEach((r, idx) => {
      const code = r.querySelector('.correct-code').value.trim() || `Row ${idx+1}`;
      const hours = parseFloat(r.querySelector('.correct-hours').value) || 0.0;
      const grade = r.querySelector('.correct-grade').value;
      const gp = AU_GRADE_POINTS[grade] ?? 0.0;

      if (gpaOcrPending) {
        const match = code.match(/([1-8])[0-9]{2}$/);
        const checkCheckbox = r.querySelector('.correct-supp');
        if (match) {
          const codeSem = parseInt(match[1]);
          if (codeSem < Number(gpaOcrPending.semesterNumber) && !checkCheckbox.checked) {
            issues.push(`Course <strong>${code}</strong>: Code matches Semester ${codeSem}. We recommend checking the <strong>"Arrear/Supplementary"</strong> box.`);
          }
        }
      }
    });

    if (gpaOcrPending && gpaOcrPending.ocrConfidence < 0.90) {
      issues.push(`AI OCR Confidence: Core match rating is low (${Math.round(gpaOcrPending.ocrConfidence * 100)}%). Please verify spelling and credit hours.`);
    }

    if (issues.length > 0) {
      alertBox.classList.remove('hidden');
      issues.forEach(i => {
        const li = document.createElement('li');
        li.innerHTML = i;
        alertList.appendChild(li);
      });
    } else {
      alertBox.classList.add('hidden');
    }
  }

  function populateCertificatePrint(eligible, ogpa, percentage, credits) {
    const cert = document.getElementById('gpa-printable-cert');
    if (!eligible) {
      cert.innerHTML = '';
      return;
    }

    const studentDept = window.CollegeDB.getDepartments().find(d => d.id === currentUser.deptId);
    const branch = studentDept ? studentDept.name : 'Engineering & Technology';

    cert.innerHTML = `
      <div style="text-align: center; border-bottom: 2px solid #800020; padding-bottom: 15px; margin-bottom: 20px;">
        <h1 style="font-size: 1.8rem; font-weight: 800; color: #800020; margin: 0; text-transform: uppercase;">Annamalai University</h1>
        <p style="font-size: 0.75rem; font-weight: 700; color: #475569; letter-spacing: 0.1em; margin: 2px 0 0; text-transform: uppercase;">Faculty of Engineering and Technology</p>
      </div>

      <div style="text-align: center; margin: 30px 0;">
        <h2 style="font-size: 1.25rem; font-weight: 700; color: #1e293b; text-decoration: underline; text-decoration-color: rgba(128,0,32,0.3); text-underline-offset: 6px; text-transform: uppercase;">Honours Qualification Certificate</h2>
      </div>

      <div style="font-size: 0.88rem; line-height: 2.2; color: #334155; text-align: center; margin: 30px auto; max-width: 600px;">
        <p>This is to certify that student <strong style="color:#000; text-transform:uppercase;">${currentUser.name}</strong>, 
        bearing Register Number <strong style="color:#000; font-family:monospace;">${currentUser.roll}</strong>, has completed the prescribed engineering program in 
        <strong style="color:#000;">${branch}</strong> under the Faculty of Engineering and Technology.</p>
        
        <p>Having cleared all course credits in the <strong style="color:#000;">FIRST APPEARANCE</strong> with zero arrear standing, 
        the candidate is declared qualified for the degree of Bachelor of Engineering with</p>
        
        <p style="font-size: 1.15rem; font-weight: 800; color: #800020; margin-top: 15px; text-transform: uppercase; letter-spacing: 0.05em;">
          ★ Honours / First Class with Distinction ★
        </p>
      </div>

      <div style="margin: 30px auto; max-width: 400px; border: 1px solid #cbd5e1; border-radius: 6px; padding: 12px 18px; background-color: #f8fafc; font-size: 0.75rem;">
        <h4 style="font-weight: 700; text-transform: uppercase; color: #475569; margin: 0 0 8px; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; text-align: center;">Transcript Evaluation Registry</h4>
        <div style="display:grid; grid-template-columns: 1fr 1fr; row-gap: 4px; font-weight:600;">
          <span style="color:#64748b;">Overall OGPA:</span>
          <span style="text-align:right; font-family:monospace; color:#000;">${ogpa.toFixed(2)} / 10.00</span>
          
          <span style="color:#64748b;">Percentage Score:</span>
          <span style="text-align:right; font-family:monospace; color:#000;">${percentage.toFixed(1)}%</span>
          
          <span style="color:#64748b;">Total Completed Credits:</span>
          <span style="text-align:right; font-family:monospace; color:#000;">${credits.toFixed(1)}</span>
        </div>
      </div>

      <div style="display: flex; justify-content: space-between; align-items: flex-end; margin-top: 80px; font-size: 0.7rem; font-weight: 700;">
        <div style="text-align: center;">
          <div style="width: 130px; border-top: 1px solid #000; margin-bottom: 4px;"></div>
          <span style="color:#64748b; text-transform:uppercase;">Prepared By</span>
        </div>
        <div style="text-align: center;">
          <div style="width: 70px; height: 70px; border-radius: 50%; border: 1px dashed #cbd5e1; display:flex; align-items:center; justify-content:center; color:#cbd5e1; font-size:0.6rem; margin:0 auto 6px;">Seal</div>
        </div>
        <div style="text-align: center;">
          <div style="width: 130px; border-top: 1px solid #000; margin-bottom: 4px;"></div>
          <span style="color:#64748b; text-transform:uppercase;">Dean / FET Controller</span>
        </div>
      </div>
    `;
  }

  function populateTranscriptPrint() {
    const summary = document.getElementById('gpa-printable-summary');
    const semesters = currentUser.semesters;
    const type = currentUser.student_type;
    const studentDept = window.CollegeDB.getDepartments().find(d => d.id === currentUser.deptId);
    const branch = studentDept ? studentDept.name : 'Engineering & Technology';

    let tableContent = '';
    
    semesters.forEach(s => {
      let rowsHtml = '';
      s.courses.forEach(c => {
        rowsHtml += `
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="padding: 4px 6px; font-family: monospace;">${c.course_code}</td>
            <td style="padding: 4px 6px;">${c.course_name}</td>
            <td style="padding: 4px 6px; text-align:center;">${c.credit_hours.toFixed(1)}</td>
            <td style="padding: 4px 6px; text-align:center; font-weight:700;">${c.letter_grade}</td>
            <td style="padding: 4px 6px; text-align:center;">${c.credits_earned.toFixed(1)}</td>
          </tr>
        `;
      });

      tableContent += `
        <div style="margin-bottom: 24px; page-break-inside: avoid;">
          <h4 style="font-size:0.85rem; font-weight:750; color:#800020; border-bottom: 1.5px solid #800020; padding-bottom:4px; margin-bottom:8px;">Semester ${s.semester_number} Results (GPA: ${s.gpa.toFixed(2)})</h4>
          <table style="width:100%; border-collapse: collapse; font-size:0.75rem; text-align:left;">
            <thead>
              <tr style="background-color:#f1f5f9; font-weight:700; color:#475569;">
                <th style="padding:4px 6px; width:100px;">Subject Code</th>
                <th style="padding:4px 6px;">Subject Name</th>
                <th style="padding:4px 6px; width:60px; text-align:center;">Credits</th>
                <th style="padding:4px 6px; width:60px; text-align:center;">Grade</th>
                <th style="padding:4px 6px; width:60px; text-align:center;">Earned</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      `;
    });

    const ogpaRes = computeOGPA(semesters);
    const percentage = ogpaRes.ogpa > 0 ? Math.max(0, Math.round((ogpaRes.ogpa - 0.25) * 10 * 10) / 10) : 0;
    const honours = computeHonoursEligibility(type, semesters);

    summary.innerHTML = `
      <div style="text-align: center; border-bottom: 2px solid #800020; padding-bottom: 12px; margin-bottom: 20px;">
        <h2 style="font-size: 1.6rem; font-weight: 800; color: #800020; margin: 0; text-transform: uppercase;">Annamalai University</h2>
        <p style="font-size: 0.72rem; font-weight: 700; color: #475569; letter-spacing: 0.08em; margin: 1px 0 0; text-transform: uppercase;">FET Cumulative Academic Transcript Summary</p>
      </div>

      <div style="display:flex; justify-content:space-between; margin-bottom: 20px; font-size:0.75rem; border-bottom: 1px solid #cbd5e1; padding-bottom:12px;">
        <div>
          <p style="margin-bottom: 4px;"><strong>Student Name:</strong> ${currentUser.name.toUpperCase()}</p>
          <p><strong>Register Number:</strong> ${currentUser.roll}</p>
        </div>
        <div>
          <p style="margin-bottom: 4px;"><strong>Branch Course:</strong> ${branch}</p>
          <p><strong>Admission Type:</strong> ${type} Entry</p>
        </div>
      </div>

      <div>${tableContent}</div>

      <div style="margin-top: 30px; border: 2px solid #800020; border-radius: 6px; padding: 14px 20px; background-color: #f8fafc; font-size:0.78rem;">
        <h3 style="font-weight:800; text-transform:uppercase; color:#800020; margin:0 0 10px; border-bottom:1.5px solid #cbd5e1; padding-bottom:4px; font-size:0.85rem;">Overall Academic Credentials Summary</h3>
        <div style="display:grid; grid-template-columns: 1fr 1fr; row-gap: 6px; font-weight:700;">
          <span style="color:#64748b;">Cumulative OGPA (CGPA):</span>
          <span style="text-align:right; font-family:monospace; color:#000;">${ogpaRes.ogpa.toFixed(2)} / 10.00</span>
          
          <span style="color:#64748b;">Equivalent Percentage Score:</span>
          <span style="text-align:right; font-family:monospace; color:#000;">${percentage.toFixed(1)}%</span>
          
          <span style="color:#64748b;">Total Credits Earned:</span>
          <span style="text-align:right; font-family:monospace; color:#000;">${ogpaRes.credits.toFixed(1)}</span>
          
          <span style="color:#64748b;">Degree Honours Qualification:</span>
          <span style="text-align:right; color:${honours.eligible ? '#10b981' : '#ef4444'};">${honours.eligible ? 'QUALIFIED' : 'NOT QUALIFIED'}</span>
        </div>
      </div>

      <div style="display: flex; justify-content: space-between; align-items: flex-end; margin-top: 60px; font-size: 0.68rem; font-weight: 700; page-break-inside:avoid;">
        <div style="text-align: center;">
          <div style="width: 120px; border-top: 1px solid #000; margin-bottom: 4px;"></div>
          <span style="color:#64748b; text-transform:uppercase;">Controller Staff</span>
        </div>
        <div style="text-align: center;">
          <div style="width: 120px; border-top: 1px solid #000; margin-bottom: 4px;"></div>
          <span style="color:#64748b; text-transform:uppercase;">Faculty Registrar</span>
        </div>
      </div>
    `;
  }

  // --- START APP ---
  function init() {
    setupTheme();
    renderStudentGPACalculator();
  }
  
  init();
});
