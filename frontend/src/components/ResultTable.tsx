import React from 'react';
import { Edit3, Trash2, ShieldAlert, Sparkles, HelpCircle, GraduationCap } from 'lucide-react';
import { Course, Semester } from '../utils/calculations';

interface ResultTableProps {
  semester: Semester;
  onEdit: () => void;
  onDelete: () => void;
}

export const ResultTable: React.FC<ResultTableProps> = ({ semester, onEdit, onDelete }) => {
  const regularCourses = semester.courses.filter(c => !c.is_supplementary);
  const supplementaryCourses = semester.courses.filter(c => c.is_supplementary);

  const renderTableRows = (coursesList: Course[]) => {
    return coursesList.map((course, idx) => (
      <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/10 transition duration-150">
        <td className="p-3 text-xs font-mono font-bold text-slate-700 dark:text-slate-300">
          {course.course_code}
        </td>
        <td className="p-3 text-xs font-semibold text-slate-800 dark:text-slate-200">
          {course.course_name}
        </td>
        <td className="p-3 text-xs font-bold text-center text-slate-600 dark:text-slate-400">
          {course.credit_hours.toFixed(1)}
        </td>
        <td className="p-3 text-xs font-extrabold text-center text-brand-maroon dark:text-brand-gold">
          {course.letter_grade}
        </td>
        <td className="p-3 text-xs font-bold text-center text-slate-600 dark:text-slate-400">
          {course.grade_point.toFixed(1)}
        </td>
        <td className="p-3 text-xs font-extrabold text-center text-slate-800 dark:text-slate-200">
          {course.credits_earned.toFixed(1)}
        </td>
        <td className="p-3 text-center">
          <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${
            course.result_status === 'PASS'
              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
              : 'bg-red-500/10 text-red-600 dark:text-red-400'
          }`}>
            {course.result_status}
          </span>
        </td>
      </tr>
    ));
  };

  return (
    <div className="glass-panel p-6 rounded-2xl border border-slate-200/50 dark:border-white/5 shadow-xl transition-all duration-300">
      
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-5 border-b border-slate-200/60 dark:border-white/5 pb-4">
        <div>
          <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <GraduationCap className="text-brand-maroon dark:text-brand-gold" size={20} />
            Semester {semester.semester_number} Results
          </h2>
          {semester.exam_month_year && (
            <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
              Examination Period: {semester.exam_month_year}
            </p>
          )}
        </div>

        <div className="no-print flex items-center gap-2.5">
          <button
            onClick={onEdit}
            className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-brand-maroon/10 hover:bg-brand-maroon/20 text-brand-maroon dark:text-brand-gold dark:bg-brand-gold/10 dark:hover:bg-brand-gold/20 border border-brand-maroon/20 dark:border-brand-gold/20 hover:scale-102 transition duration-200 flex items-center gap-1.5"
          >
            <Edit3 size={13} />
            Edit Marks
          </button>
          <button
            onClick={onDelete}
            className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-red-500/10 hover:bg-red-500/20 text-red-600 dark:text-red-400 border border-red-500/20 hover:scale-102 transition duration-200 flex items-center gap-1.5"
          >
            <Trash2 size={13} />
            Delete
          </button>
        </div>
      </div>

      {/* Regular Subjects Section */}
      <div className="mb-6">
        <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-1.5">
          Regular Subjects ({regularCourses.length})
        </h3>
        
        <div className="overflow-x-auto border border-slate-200 dark:border-white/5 rounded-xl">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-100/70 dark:bg-slate-900/60 text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-slate-200 dark:border-white/5">
                <th className="p-3 w-28">Code</th>
                <th className="p-3">Course Name</th>
                <th className="p-3 w-20 text-center">Credit Hours</th>
                <th className="p-3 w-20 text-center">Grade</th>
                <th className="p-3 w-20 text-center">Grade Point</th>
                <th className="p-3 w-20 text-center">Credits</th>
                <th className="p-3 w-20 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/50 dark:divide-white/5">
              {renderTableRows(regularCourses)}
            </tbody>
          </table>
        </div>
      </div>

      {/* Supplementary Subjects Section */}
      {supplementaryCourses.length > 0 && (
        <div className="mb-4">
          <div className="p-3 mb-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 dark:bg-amber-500/5 dark:border-amber-500/10 flex items-start gap-2.5 animate-pulse">
            <ShieldAlert className="text-amber-500 flex-shrink-0 mt-0.5" size={16} />
            <div>
              <p className="text-xs font-bold text-amber-700 dark:text-amber-400">
                Supplementary Subject Found
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-normal mt-0.5">
                Student is **Not Eligible for Honours** because history contains arrears cleared in subsequent attempts.
              </p>
            </div>
          </div>

          <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-1.5">
            Supplementary Subjects ({supplementaryCourses.length})
          </h3>
          
          <div className="overflow-x-auto border border-slate-200 dark:border-white/5 rounded-xl">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-100/70 dark:bg-slate-900/60 text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-slate-200 dark:border-white/5">
                  <th className="p-3 w-28">Code</th>
                  <th className="p-3">Course Name</th>
                  <th className="p-3 w-20 text-center">Credit Hours</th>
                  <th className="p-3 w-20 text-center">Grade</th>
                  <th className="p-3 w-20 text-center">Grade Point</th>
                  <th className="p-3 w-20 text-center">Credits</th>
                  <th className="p-3 w-20 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/50 dark:divide-white/5">
                {renderTableRows(supplementaryCourses)}
              </tbody>
            </table>
          </div>
        </div>
      )}

    </div>
  );
};
