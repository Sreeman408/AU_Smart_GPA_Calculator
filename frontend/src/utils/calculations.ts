export interface Course {
  id?: number;
  course_code: string;
  course_name: string;
  credit_hours: number;
  grade_point: number;
  credits_earned: number; // credit_hours * grade_point
  letter_grade: string;
  result_status: string; // PASS / FAIL
  is_supplementary: boolean;
}

export interface Semester {
  id?: number;
  semester_number: number;
  exam_month_year?: string;
  gpa: number;
  total_credits: number;
  total_points: number;
  ocr_confidence: number;
  courses: Course[];
}

export interface Student {
  name: string;
  register_number: string;
  programme?: string;
  faculty?: string;
  student_type: 'Regular' | 'Lateral Entry';
  semesters: Semester[];
}

export const GRADE_POINTS: Record<string, number> = {
  "S": 10.0,
  "A": 9.0,
  "B": 8.0,
  "C": 7.0,
  "D": 6.0,
  "E": 5.0,
  "RA": 0.0,
  "W": 0.0,
  "AB": 0.0
};

export const PASS_GRADES = ["S", "A", "B", "C", "D", "E"];
export const FAIL_GRADES = ["RA", "AB", "W"];

/**
 * Calculates GPA for a single semester.
 * GPA = Σ(Credit Hours × Grade Point) / Σ(Credit Hours)
 */
export function calculateGPA(courses: Course[]): {
  gpa: number;
  totalCredits: number;
  totalPoints: number;
} {
  let totalCredits = 0;
  let totalPoints = 0;

  // Filter out supplementary subjects for the current semester GPA calculation
  // (Supplementary subjects are arrears from previous semesters and do not count toward the current semester's GPA)
  const regularCourses = courses.filter(c => !c.is_supplementary);

  if (regularCourses.length === 0) {
    return { gpa: 0.0, totalCredits: 0, totalPoints: 0 };
  }

  regularCourses.forEach(course => {
    totalCredits += course.credit_hours;
    totalPoints += course.credit_hours * course.grade_point;
  });

  const gpa = totalCredits > 0 ? totalPoints / totalCredits : 0.0;
  
  return {
    gpa: Math.round(gpa * 100) / 100,
    totalCredits: Math.round(totalCredits * 10) / 10,
    totalPoints: Math.round(totalPoints * 100) / 100
  };
}

/**
 * Calculates OGPA (CGPA) across all active semesters.
 * OGPA = Σ(Credit Hours × Grade Point of all semesters) / Σ(Credit Hours of all semesters)
 * Includes supplementary courses in the semesters they belong to, but we calculate
 * overall sum of credits of all courses in all semesters.
 */
export function calculateOGPA(semesters: Semester[]): {
  ogpa: number;
  totalCredits: number;
  totalPoints: number;
} {
  let totalCredits = 0;
  let totalPoints = 0;

  if (!semesters || semesters.length === 0) {
    return { ogpa: 0.0, totalCredits: 0, totalPoints: 0 };
  }

  semesters.forEach(sem => {
    sem.courses.forEach(course => {
      totalCredits += course.credit_hours;
      totalPoints += course.credit_hours * course.grade_point;
    });
  });

  const ogpa = totalCredits > 0 ? totalPoints / totalCredits : 0.0;

  return {
    ogpa: Math.round(ogpa * 100) / 100,
    totalCredits: Math.round(totalCredits * 10) / 10,
    totalPoints: Math.round(totalPoints * 100) / 100
  };
}

/**
 * Converts OGPA/CGPA to percentage:
 * Percentage = (OGPA - 0.25) * 10
 */
export function calculatePercentage(ogpa: number): number {
  if (ogpa <= 0) return 0.0;
  const percentage = (ogpa - 0.25) * 10;
  return Math.max(0.0, Math.round(percentage * 10) / 10);
}

/**
 * Validates Honours Eligibility for the student:
 * - Regular Student: Semesters 1 to 8
 * - Lateral Entry Student: Semesters 3 to 8
 * - Conditions: No RA, AB, W grades. No arrears / supplementary attempts in academic history.
 */
export function checkHonoursEligibility(student: Student): {
  eligible: boolean;
  reason: string;
} {
  const startSem = student.student_type === 'Regular' ? 1 : 3;
  const relevantSemesters = student.semesters.filter(
    s => s.semester_number >= startSem && s.semester_number <= 8
  );

  if (relevantSemesters.length === 0) {
    return {
      eligible: false,
      reason: "No academic semester records have been uploaded yet."
    };
  }

  let hasFailGrade = false;
  let hasSupplementary = false;
  let failDetails: string[] = [];

  relevantSemesters.forEach(sem => {
    sem.courses.forEach(course => {
      // 1. Check for fail grades
      if (FAIL_GRADES.includes(course.letter_grade.toUpperCase())) {
        hasFailGrade = true;
        failDetails.push(`${course.course_code} (Grade ${course.letter_grade} in Sem ${sem.semester_number})`);
      }
      // 2. Check for supplementary tag (indicates an arrear cleared in subsequent attempt)
      if (course.is_supplementary) {
        hasSupplementary = true;
      }
    });
  });

  if (hasFailGrade) {
    return {
      eligible: false,
      reason: `Not Eligible: Student has fail grade(s) in history: ${failDetails.join(', ')}. Degree must be completed in the first appearance with no arrears.`
    };
  }

  if (hasSupplementary) {
    return {
      eligible: false,
      reason: "Not Eligible: Supplementary subjects detected. Academic history contains cleared arrears, which violates the first-appearance honours regulation."
    };
  }

  // Check if student has uploaded all semesters and has maintained good standing
  // Annamalai Honours requires passing all courses in first attempt.
  // If the student has uploaded semesters and passed all, they are eligible.
  return {
    eligible: true,
    reason: `Eligible: Meets all University Honours regulations. No arrears, fail grades (RA/AB/W), or supplementary papers detected in evaluated semesters (Sem ${startSem} to 8).`
  };
}
