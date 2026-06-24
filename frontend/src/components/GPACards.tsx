import React, { useState } from 'react';
import { Award, BookOpen, Percent, ShieldCheck, ShieldAlert, Sparkles, HelpCircle, ChevronDown, ChevronUp } from 'lucide-react';
import { Student, Semester, calculateGPA, calculateOGPA, calculatePercentage, checkHonoursEligibility } from '../utils/calculations';

interface GPACardsProps {
  student: Student;
  activeSemesterNum: number;
}

export const GPACards: React.FC<GPACardsProps> = ({ student, activeSemesterNum }) => {
  const [showFormulaSemester, setShowFormulaSemester] = useState(false);
  const [showFormulaOGPA, setShowFormulaOGPA] = useState(false);
  const [showFormulaPercent, setShowFormulaPercent] = useState(false);

  const activeSemester = student.semesters.find(s => s.semester_number === activeSemesterNum);

  // 1. Semester calculations
  const semesterGPAResult = activeSemester 
    ? calculateGPA(activeSemester.courses) 
    : { gpa: 0.0, totalCredits: 0, totalPoints: 0 };

  // 2. Cumulative calculations
  const ogpaResult = calculateOGPA(student.semesters);
  
  // 3. Percentage calculation
  const percentage = calculatePercentage(ogpaResult.ogpa);

  // 4. Honours eligibility check
  const honoursResult = checkHonoursEligibility(student);

  // 5. Failures and Arrears count
  let failCount = 0;
  let supplementaryCount = 0;
  student.semesters.forEach(s => {
    s.courses.forEach(c => {
      if (["RA", "AB", "W"].includes(c.letter_grade.toUpperCase())) {
        failCount++;
      }
      if (c.is_supplementary) {
        supplementaryCount++;
      }
    });
  });

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mb-6">
      
      {/* 1. Semester GPA Card */}
      <div className="glass-panel p-5 rounded-2xl border border-slate-200/50 dark:border-white/5 shadow-xl relative overflow-hidden transition-all duration-300">
        <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-bl from-brand-maroon/5 to-transparent rounded-bl-full pointer-events-none" />
        
        <div className="flex items-center justify-between mb-3">
          <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            Semester {activeSemesterNum} GPA
          </span>
          <BookOpen className="text-brand-maroon dark:text-brand-gold" size={18} />
        </div>
        
        <div className="flex items-baseline gap-2 mb-2">
          <span className="text-3xl font-extrabold text-slate-800 dark:text-slate-100">
            {semesterGPAResult.gpa.toFixed(2)}
          </span>
          <span className="text-[10px] text-slate-400 font-semibold">/ 10.00</span>
        </div>

        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-3 flex items-center gap-3">
          <span>Credits: <strong className="text-slate-700 dark:text-slate-300">{semesterGPAResult.totalCredits.toFixed(1)}</strong></span>
          <span>Points: <strong className="text-slate-700 dark:text-slate-300">{semesterGPAResult.totalPoints.toFixed(1)}</strong></span>
        </div>

        {/* Math Calculation Expansion */}
        <div className="border-t border-slate-200/50 dark:border-white/5 pt-2">
          <button
            onClick={() => setShowFormulaSemester(!showFormulaSemester)}
            className="flex items-center gap-1 text-[10px] font-bold text-brand-maroon dark:text-brand-gold uppercase tracking-wider"
          >
            {showFormulaSemester ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
            Show Formula Step
          </button>
          
          {showFormulaSemester && (
            <div className="mt-2 text-[10px] font-medium text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-900/50 p-2 rounded-lg border border-slate-100 dark:border-white/5 space-y-1 font-mono">
              <div>\(\text{GPA} = \frac{\sum (\text{Credits} \times \text{GP})}{\sum \text{Credits}}\)</div>
              <div>\(\text{GPA} = \frac{{semesterGPAResult.totalPoints.toFixed(1)}}{{semesterGPAResult.totalCredits.toFixed(1)}} = {semesterGPAResult.gpa.toFixed(2)}\)</div>
            </div>
          )}
        </div>
      </div>

      {/* 2. Cumulative OGPA Card */}
      <div className="glass-panel p-5 rounded-2xl border border-slate-200/50 dark:border-white/5 shadow-xl relative overflow-hidden transition-all duration-300">
        <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-bl from-brand-gold/5 to-transparent rounded-bl-full pointer-events-none" />
        
        <div className="flex items-center justify-between mb-3">
          <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            Cumulative OGPA
          </span>
          <Award className="text-brand-gold" size={18} />
        </div>

        <div className="flex items-baseline gap-2 mb-2">
          <span className="text-3xl font-extrabold text-slate-800 dark:text-slate-100">
            {ogpaResult.ogpa.toFixed(2)}
          </span>
          <span className="text-[10px] text-slate-400 font-semibold">/ 10.00</span>
        </div>

        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-3 flex items-center gap-3">
          <span>Total Credits: <strong className="text-slate-700 dark:text-slate-300">{ogpaResult.totalCredits.toFixed(1)}</strong></span>
          <span>Semesters: <strong className="text-slate-700 dark:text-slate-300">{student.semesters.length}</strong></span>
        </div>

        {/* Math Calculation Expansion */}
        <div className="border-t border-slate-200/50 dark:border-white/5 pt-2">
          <button
            onClick={() => setShowFormulaOGPA(!showFormulaOGPA)}
            className="flex items-center gap-1 text-[10px] font-bold text-brand-maroon dark:text-brand-gold uppercase tracking-wider"
          >
            {showFormulaOGPA ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
            Show Formula Step
          </button>
          
          {showFormulaOGPA && (
            <div className="mt-2 text-[10px] font-medium text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-900/50 p-2 rounded-lg border border-slate-100 dark:border-white/5 space-y-1 font-mono">
              <div>\(\text{OGPA} = \frac{\sum_{\text{all sem}} (\text{Credits} \times \text{GP})}{\sum_{\text{all sem}} \text{Credits}}\)</div>
              <div>\(\text{OGPA} = \frac{{ogpaResult.totalPoints.toFixed(1)}}{{ogpaResult.totalCredits.toFixed(1)}} = {ogpaResult.ogpa.toFixed(2)}\)</div>
            </div>
          )}
        </div>
      </div>

      {/* 3. Percentage Card */}
      <div className="glass-panel p-5 rounded-2xl border border-slate-200/50 dark:border-white/5 shadow-xl relative overflow-hidden transition-all duration-300">
        <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-bl from-teal-500/5 to-transparent rounded-bl-full pointer-events-none" />
        
        <div className="flex items-center justify-between mb-3">
          <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            Equivalent Percentage
          </span>
          <Percent className="text-teal-500" size={18} />
        </div>

        <div className="flex items-baseline gap-2 mb-2">
          <span className="text-3xl font-extrabold text-slate-800 dark:text-slate-100">
            {percentage.toFixed(1)}%
          </span>
        </div>

        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-3">
          Annamalai University Regulation formula.
        </div>

        {/* Math Calculation Expansion */}
        <div className="border-t border-slate-200/50 dark:border-white/5 pt-2">
          <button
            onClick={() => setShowFormulaPercent(!showFormulaPercent)}
            className="flex items-center gap-1 text-[10px] font-bold text-brand-maroon dark:text-brand-gold uppercase tracking-wider"
          >
            {showFormulaPercent ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
            Show Formula Step
          </button>
          
          {showFormulaPercent && (
            <div className="mt-2 text-[10px] font-medium text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-900/50 p-2 rounded-lg border border-slate-100 dark:border-white/5 space-y-1 font-mono">
              <div>\(\text{Percent} = (\text{OGPA} - 0.25) \times 10\)</div>
              <div>\(\text{Percent} = ({ogpaResult.ogpa.toFixed(2)} - 0.25) \times 10 = {percentage.toFixed(1)}\%\)</div>
            </div>
          )}
        </div>
      </div>

      {/* 4. Honours Eligibility Card */}
      <div className={`col-span-1 sm:col-span-2 lg:col-span-3 glass-panel p-5 rounded-2xl border shadow-xl relative overflow-hidden transition-all duration-300 ${
        honoursResult.eligible
          ? 'border-emerald-500/20 bg-gradient-to-r from-emerald-500/5 to-transparent'
          : 'border-red-500/20 bg-gradient-to-r from-red-500/5 to-transparent'
      }`}>
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div className="flex items-start gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
              honoursResult.eligible
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                : 'bg-red-500/10 text-red-600 dark:text-red-400'
            }`}>
              {honoursResult.eligible ? <ShieldCheck size={22} /> : <ShieldAlert size={22} />}
            </div>
            
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Honours & Distinction Tracker
                </span>
                <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${
                  honoursResult.eligible
                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                    : 'bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20'
                }`}>
                  {honoursResult.eligible ? '✅ ELIGIBLE' : '❌ NOT ELIGIBLE'}
                </span>
              </div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                {honoursResult.eligible ? 'Qualified for B.E. Honours / Distinction Degree' : 'Disqualified for B.E. Honours Degree'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                {honoursResult.reason}
              </p>
            </div>
          </div>

          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 flex flex-wrap sm:flex-col items-end gap-x-4 gap-y-1">
            <div className="flex items-center gap-1.5">
              <span>Arrear History:</span>
              <span className={`font-bold ${failCount > 0 ? 'text-red-500' : 'text-emerald-500'}`}>
                {failCount > 0 ? `${failCount} Failures` : 'No Arrears'}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span>Supplementary PAPERS:</span>
              <span className={`font-bold ${supplementaryCount > 0 ? 'text-amber-500' : 'text-emerald-500'}`}>
                {supplementaryCount > 0 ? `${supplementaryCount} Detected` : 'None'}
              </span>
            </div>
          </div>
        </div>
      </div>

    </div>
  );
};
