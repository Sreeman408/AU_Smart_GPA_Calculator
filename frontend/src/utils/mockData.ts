import { Student, Semester } from './calculations';

export const MOCK_REGULAR_STUDENT_CLEAN: Student = {
  name: "RAMANATHAN S",
  register_number: "180401023",
  programme: "B.E. Computer Science and Engineering",
  faculty: "Faculty of Engineering & Technology",
  student_type: "Regular",
  semesters: [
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
  ]
};

export const MOCK_REGULAR_STUDENT_WITH_ARREARS: Student = {
  name: "RAMESH KUMAR A",
  register_number: "180401024",
  programme: "B.E. Computer Science and Engineering",
  faculty: "Faculty of Engineering & Technology",
  student_type: "Regular",
  semesters: [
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
      gpa: 5.75, // Lower GPA due to RA
      total_credits: 16.5,
      total_points: 95.0,
      ocr_confidence: 0.94,
      courses: [
        { course_code: "18BSMC201", course_name: "Ordinary Differential Equations", credit_hours: 4.0, grade_point: 7.0, credits_earned: 28.0, letter_grade: "C", result_status: "PASS", is_supplementary: false },
        { course_code: "18BSMC202", course_name: "Engineering Chemistry", credit_hours: 4.0, grade_point: 8.0, credits_earned: 32.0, letter_grade: "B", result_status: "PASS", is_supplementary: false },
        { course_code: "18BSPC203", course_name: "Basic Electrical Engineering", credit_hours: 3.0, grade_point: 0.0, credits_earned: 0.0, letter_grade: "RA", result_status: "FAIL", is_supplementary: false }, // RA Arrear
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
        # Cleared Basic Electrical Engineering here (Supplementary)
        { course_code: "18BSPC203", course_name: "Basic Electrical Engineering", credit_hours: 3.0, grade_point: 6.0, credits_earned: 18.0, letter_grade: "D", result_status: "PASS", is_supplementary: true }
      ]
    }
  ]
};
