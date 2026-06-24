import React, { useState, useEffect } from 'react';
import { Trash2, Plus, Check, X, AlertTriangle, ShieldCheck, HelpCircle } from 'lucide-react';
import { Course, GRADE_POINTS, calculateGPA } from '../utils/calculations';

interface ManualCorrectionProps {
  initialData: {
    studentName?: string;
    registerNumber?: string;
    programme?: string;
    faculty?: string;
    semesterNumber?: number;
    examMonthYear?: string;
    courses: Course[];
    ocrConfidence: number;
    verificationRequired: boolean;
  };
  onSave: (data: {
    studentName: string;
    registerNumber: string;
    programme: string;
    faculty: string;
    semesterNumber: number;
    examMonthYear: string;
    courses: Course[];
    ocrConfidence: number;
  }) => void;
  onCancel: () => void;
}

export const ManualCorrection: React.FC<ManualCorrectionProps> = ({
  initialData,
  onSave,
  onCancel
}) => {
  const [studentName, setStudentName] = useState(initialData.studentName || '');
  const [registerNumber, setRegisterNumber] = useState(initialData.registerNumber || '');
  const [programme, setProgramme] = useState(initialData.programme || 'B.E. Computer Science and Engineering');
  const [faculty, setFaculty] = useState(initialData.faculty || 'Faculty of Engineering & Technology');
  const [semesterNumber, setSemesterNumber] = useState(initialData.semesterNumber || 1);
  const [examMonthYear, setExamMonthYear] = useState(initialData.examMonthYear || 'NOV/DEC 2025');
  const [courses, setCourses] = useState<Course[]>([]);
  const [validationIssues, setValidationIssues] = useState<string[]>([]);

  useEffect(() => {
    // Clone courses from props
    setCourses([...initialData.courses]);
  }, [initialData]);

  // AI Validation Layer: run checkers to detect OCR mistakes
  useEffect(() => {
    const issues: string[] = [];
    courses.forEach((c, idx) => {
      // 1. Verify credits formula: Credits = Credit Hours × Grade Point
      const expectedCredits = c.credit_hours * c.grade_point;
      if (Math.abs(c.credits_earned - expectedCredits) > 0.01) {
        issues.push(`Course ${c.course_code || `Row ${idx+1}`}: OCR Credits (${c.credits_earned}) doesn't match Hours × Points (${expectedCredits}). Recalculated.`);
      }

      // 2. Cross-check grade and grade point
      const expectedGP = GRADE_POINTS[c.letter_grade.toUpperCase()] ?? 0.0;
      if (c.grade_point !== expectedGP) {
        issues.push(`Course ${c.course_code || `Row ${idx+1}`}: Grade '${c.letter_grade}' point (${c.grade_point}) doesn't match regulation point (${expectedGP}). Corrected.`);
      }
    });

    if (initialData.ocrConfidence < 0.90) {
      issues.push(`OCR System: Confidence score is low (${Math.round(initialData.ocrConfidence * 100)}%). Please double-check all grades.`);
    }

    setValidationIssues(issues);
  }, [courses, initialData.ocrConfidence]);

  const handleCourseChange = (index: number, field: keyof Course, value: any) => {
    const updated = [...courses];
    const item = { ...updated[index] };

    if (field === 'letter_grade') {
      const grade = (value as string).toUpperCase();
      item.letter_grade = grade;
      item.grade_point = GRADE_POINTS[grade] ?? 0.0;
      item.credits_earned = item.credit_hours * item.grade_point;
      item.result_status = ["RA", "AB", "W"].includes(grade) ? "FAIL" : "PASS";
    } else if (field === 'credit_hours') {
      const hours = parseFloat(value) || 0.0;
      item.credit_hours = hours;
      item.credits_earned = hours * item.grade_point;
    } else if (field === 'grade_point') {
      const gp = parseFloat(value) || 0.0;
      item.grade_point = gp;
      item.credits_earned = item.credit_hours * gp;
    } else {
      (item as any)[field] = value;
    }

    updated[index] = item;
    setCourses(updated);
  };

  const handleAddCourse = () => {
    const newCourse: Course = {
      course_code: '',
      course_name: '',
      credit_hours: 3.0,
      grade_point: 9.0,
      credits_earned: 27.0,
      letter_grade: 'A',
      result_status: 'PASS',
      is_supplementary: false
    };
    setCourses([...courses, newCourse]);
  };

  const handleDeleteCourse = (index: number) => {
    setCourses(courses.filter((_, i) => i !== index));
  };

  const handleConfirm = () => {
    if (!studentName || !registerNumber) {
      alert("Student Name and Register Number are required!");
      return;
    }
    
    // Auto recalculate points before submitting
    const cleanedCourses = courses.map(c => {
      const gp = GRADE_POINTS[c.letter_grade.toUpperCase()] ?? 0.0;
      const hours = c.credit_hours;
      return {
        ...c,
        grade_point: gp,
        credits_earned: hours * gp,
        result_status: ["RA", "AB", "W"].includes(c.letter_grade.toUpperCase()) ? "FAIL" : "PASS"
      };
    });

    onSave({
      studentName,
      registerNumber,
      programme,
      faculty,
      semesterNumber: Number(semesterNumber),
      examMonthYear,
      courses: cleanedCourses,
      ocrConfidence: initialData.ocrConfidence
    });
  };

  // Preview GPA instantly during correction
  const currentGPA = calculateGPA(courses).gpa;

  return (
    <div className="glass-panel p-6 rounded-2xl border border-slate-200/50 dark:border-white/5 shadow-2xl relative">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-200/60 dark:border-white/5 pb-4 mb-6">
        <div>
          <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <AlertTriangle className="text-brand-gold animate-bounce" size={22} />
            AI Verification Layer
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Verify the extracted results. Make manual edits to resolve OCR mistakes.
          </p>
        </div>

        {/* OCR Confidence Score */}
        <div className="flex items-center gap-2">
          <div className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 text-xs font-bold ${
            initialData.ocrConfidence >= 0.90
              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
              : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20'
          }`}>
            {initialData.ocrConfidence >= 0.90 ? <ShieldCheck size={16} /> : <AlertTriangle size={16} />}
            OCR Confidence: {Math.round(initialData.ocrConfidence * 100)}%
          </div>
        </div>
      </div>

      {/* OCR Validation Alerts */}
      {validationIssues.length > 0 && (
        <div className="p-4 mb-6 rounded-xl bg-amber-500/10 border border-amber-500/20 dark:bg-amber-500/5 dark:border-amber-500/10">
          <h3 className="text-xs font-bold text-amber-700 dark:text-amber-400 flex items-center gap-1.5 mb-2">
            <AlertTriangle size={15} />
            Detected OCR Discrepancies & Recommendations
          </h3>
          <ul className="text-[11px] text-slate-600 dark:text-slate-300 list-disc list-inside space-y-1">
            {validationIssues.map((issue, idx) => (
              <li key={idx} className="leading-relaxed">{issue}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Student Metadata Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 mb-6">
        <div>
          <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
            Student Name
          </label>
          <input
            type="text"
            value={studentName}
            onChange={(e) => setStudentName(e.target.value)}
            className="w-full text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-lg px-3 py-2 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-brand-gold font-medium"
          />
        </div>
        <div>
          <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
            Register Number
          </label>
          <input
            type="text"
            value={registerNumber}
            onChange={(e) => setRegisterNumber(e.target.value)}
            className="w-full text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-lg px-3 py-2 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-brand-gold font-mono font-medium"
          />
        </div>
        <div>
          <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
            Semester Number
          </label>
          <select
            value={semesterNumber}
            onChange={(e) => setSemesterNumber(Number(e.target.value))}
            className="w-full text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-lg px-3 py-2 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-brand-gold font-medium cursor-pointer"
          >
            {[1, 2, 3, 4, 5, 6, 7, 8].map(num => (
              <option key={num} value={num}>Semester {num}</option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
            Programme / Degree
          </label>
          <input
            type="text"
            value={programme}
            onChange={(e) => setProgramme(e.target.value)}
            className="w-full text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-lg px-3 py-2 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-brand-gold font-medium"
          />
        </div>
        <div>
          <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
            Exam Month & Year
          </label>
          <input
            type="text"
            value={examMonthYear}
            onChange={(e) => setExamMonthYear(e.target.value)}
            className="w-full text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-lg px-3 py-2 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-brand-gold font-medium"
            placeholder="e.g. NOV/DEC 2025"
          />
        </div>
      </div>

      {/* Course Listing Table */}
      <div className="overflow-x-auto border border-slate-200 dark:border-white/5 rounded-xl mb-6 bg-white/30 dark:bg-slate-900/10">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-100/80 dark:bg-slate-900/80 text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-slate-200 dark:border-white/5">
              <th className="p-3 w-28">Subject Code</th>
              <th className="p-3">Subject Name</th>
              <th className="p-3 w-20 text-center">Credits</th>
              <th className="p-3 w-24 text-center">Grade</th>
              <th className="p-3 w-20 text-center">Points</th>
              <th className="p-3 w-20 text-center">Arrear?</th>
              <th className="p-3 w-16 text-center">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/50 dark:divide-white/5">
            {courses.map((course, index) => (
              <tr key={index} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/20 transition duration-150">
                <td className="p-2">
                  <input
                    type="text"
                    value={course.course_code}
                    onChange={(e) => handleCourseChange(index, 'course_code', e.target.value)}
                    className="w-full text-xs bg-transparent border border-slate-200/80 dark:border-white/10 rounded px-2 py-1 text-slate-800 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-950 focus:outline-none font-semibold uppercase"
                    placeholder="e.g., 18CSPC501"
                  />
                </td>
                <td className="p-2">
                  <input
                    type="text"
                    value={course.course_name}
                    onChange={(e) => handleCourseChange(index, 'course_name', e.target.value)}
                    className="w-full text-xs bg-transparent border border-slate-200/80 dark:border-white/10 rounded px-2 py-1 text-slate-800 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-950 focus:outline-none"
                    placeholder="Subject Name"
                  />
                </td>
                <td className="p-2">
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={course.credit_hours}
                    onChange={(e) => handleCourseChange(index, 'credit_hours', e.target.value)}
                    className="w-full text-xs bg-transparent border border-slate-200/80 dark:border-white/10 rounded px-1.5 py-1 text-center text-slate-800 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-950 focus:outline-none font-bold"
                  />
                </td>
                <td className="p-2 text-center">
                  <select
                    value={course.letter_grade.toUpperCase()}
                    onChange={(e) => handleCourseChange(index, 'letter_grade', e.target.value)}
                    className="text-xs bg-transparent border border-slate-200/80 dark:border-white/10 rounded px-1 py-1 text-center font-bold text-slate-800 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-950 focus:outline-none cursor-pointer"
                  >
                    {Object.keys(GRADE_POINTS).map(g => (
                      <option key={g} value={g} className="bg-white dark:bg-slate-950 font-bold">{g}</option>
                    ))}
                  </select>
                </td>
                <td className="p-2 text-center text-xs font-bold text-slate-600 dark:text-slate-400">
                  {course.grade_point.toFixed(1)}
                </td>
                <td className="p-2 text-center">
                  <input
                    type="checkbox"
                    checked={course.is_supplementary}
                    onChange={(e) => handleCourseChange(index, 'is_supplementary', e.target.checked)}
                    className="w-4 h-4 text-brand-maroon focus:ring-brand-gold rounded border-slate-300 dark:border-white/10 dark:bg-slate-900 cursor-pointer"
                    title="Check if this subject was an arrear from a previous semester cleared now"
                  />
                </td>
                <td className="p-2 text-center">
                  <button
                    onClick={() => handleDeleteCourse(index)}
                    className="p-1.5 text-red-500 hover:text-white hover:bg-red-500/90 rounded transition duration-200"
                    title="Delete subject"
                  >
                    <Trash2 size={14} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Actions & Live GPA display */}
      <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={handleAddCourse}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-800 hover:scale-102 transition duration-200 flex items-center gap-1.5"
          >
            <Plus size={14} />
            Add Subject
          </button>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Live Semester GPA: <span className="font-bold text-brand-maroon dark:text-brand-gold text-sm ml-1">{currentGPA.toFixed(2)}</span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
          <button
            onClick={onCancel}
            className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-white/10 bg-transparent text-slate-700 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-950 transition duration-200 flex items-center gap-1"
          >
            <X size={14} />
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-brand-maroon hover:bg-brand-maroon-light dark:bg-brand-gold dark:hover:bg-brand-gold-light text-white dark:text-slate-950 transition duration-200 flex items-center gap-1 shadow-md hover:scale-102"
          >
            <Check size={14} />
            Confirm & Save Result
          </button>
        </div>
      </div>

    </div>
  );
};
