import React from 'react';
import { Printer, Award, FileText, CheckCircle } from 'lucide-react';
import { Student, calculateOGPA, calculatePercentage, checkHonoursEligibility } from '../utils/calculations';

interface ExporterProps {
  student: Student;
}

export const Exporter: React.FC<ExporterProps> = ({ student }) => {
  const ogpaResult = calculateOGPA(student.semesters);
  const percentage = calculatePercentage(ogpaResult.ogpa);
  const honoursResult = checkHonoursEligibility(student);

  const handlePrintSummary = () => {
    window.print();
  };

  return (
    <div className="no-print glass-panel p-6 rounded-2xl border border-slate-200/50 dark:border-white/5 shadow-xl transition-all duration-300 mb-6">
      <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-4 flex items-center gap-1.5">
        <Printer size={15} className="text-brand-maroon dark:text-brand-gold" />
        Report & Certification Exporter
      </h3>
      
      <p className="text-xs text-slate-500 dark:text-slate-400 mb-4 leading-relaxed">
        Export a professional report or download your qualification certificate. The system formats and compiles academic credentials instantly.
      </p>

      <div className="flex flex-wrap items-center gap-3.5">
        <button
          onClick={handlePrintSummary}
          className="px-4 py-2.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 dark:bg-slate-900 dark:hover:bg-slate-800 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:scale-102 transition duration-200 flex items-center gap-2"
        >
          <FileText size={15} />
          Print Mark Summary
        </button>
        
        <button
          onClick={handlePrintSummary}
          disabled={!honoursResult.eligible}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold transition duration-200 flex items-center gap-2 ${
            honoursResult.eligible
              ? 'bg-brand-maroon hover:bg-brand-maroon-light dark:bg-brand-gold dark:hover:bg-brand-gold-light text-white dark:text-slate-950 hover:scale-102 cursor-pointer shadow-md'
              : 'bg-slate-200 dark:bg-slate-900 text-slate-400 dark:text-slate-600 border border-slate-300 dark:border-slate-850 cursor-not-allowed opacity-55'
          }`}
          title={honoursResult.eligible ? "Print Honours Certificate" : "Not eligible for Honours certificate"}
        >
          <Award size={15} />
          Print Honours Certificate
        </button>
      </div>

      {!honoursResult.eligible && (
        <p className="text-[10px] text-red-500 dark:text-red-400 font-semibold mt-2.5">
          * Honours certificate requires first-appearance pass status in all subjects with no arrear history.
        </p>
      )}

      {/* RENDER FOR PRINT LAYOUT ONLY - HIDDEN ON WEB SCREEN */}
      {/* This renders a highly official-looking university certificate layout when printing is triggered */}
      <div className="print-only hidden print:block bg-white text-black p-10 border-[12px] border-double border-brand-maroon/40 rounded-sm font-sans mx-auto max-w-[800px] mt-10 print-card">
        
        {/* Certificate Seal/Logo Header */}
        <div className="text-center mb-8 border-b-2 border-brand-maroon/20 pb-6">
          <h1 className="text-2xl font-extrabold tracking-wide text-brand-maroon uppercase">
            Annamalai University
          </h1>
          <p className="text-xs font-bold text-slate-600 uppercase tracking-widest mt-1">
            Faculty of Engineering and Technology
          </p>
          <p className="text-[9px] text-slate-500 mt-0.5">
            Annamalainagar - 608002, Tamil Nadu, India
          </p>
        </div>

        {/* Certificate Title */}
        <div className="text-center my-10">
          <h2 className="text-xl font-bold tracking-wider text-slate-800 uppercase underline decoration-brand-maroon/50 decoration-2 underline-offset-8">
            Honours Qualification Certificate
          </h2>
        </div>

        {/* Certificate Body text */}
        <div className="text-sm leading-loose text-slate-700 text-center max-w-[650px] mx-auto space-y-6">
          <p>
            This is to certify that candidate <strong className="text-black uppercase text-base">{student.name}</strong>, 
            bearing Register Number <strong className="text-black font-mono">{student.register_number}</strong>, has completed the prescribed course of study in 
            <strong className="text-black"> {student.programme} </strong> under the Faculty of Engineering and Technology.
          </p>
          <p>
            Having passed all semesters of examination in the <strong className="text-black">FIRST APPEARANCE</strong> with no history of arrears or supplementary attempts, 
            the candidate is declared eligible for the degree of Bachelor of Engineering with 
            <strong className="text-brand-maroon text-base block mt-2 uppercase font-extrabold tracking-wide">
              ★ Honours / First Class with Distinction ★
            </strong>
          </p>
          <p className="text-xs italic text-slate-500 mt-2">
            Evaluated Semesters: {student.student_type === 'Regular' ? 'Semester 1 to Semester 8' : 'Semester 3 to Semester 8'}
          </p>
        </div>

        {/* Certificate Metric Summary Table */}
        <div className="my-10 max-w-[450px] mx-auto border border-slate-300 rounded-lg p-4 bg-slate-50/50">
          <h4 className="text-xs font-bold uppercase text-slate-600 border-b pb-1.5 mb-2 text-center">
            Academic Summary
          </h4>
          <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
            <span className="text-slate-500">Overall OGPA:</span>
            <span className="text-right font-mono text-black">{ogpaResult.ogpa.toFixed(2)} / 10.00</span>
            
            <span className="text-slate-500">Percentage Equiv:</span>
            <span className="text-right font-mono text-black">{percentage.toFixed(1)}%</span>
            
            <span className="text-slate-500">Total Credits Earned:</span>
            <span className="text-right font-mono text-black">{ogpaResult.totalCredits.toFixed(1)}</span>
            
            <span className="text-slate-500">Class Status:</span>
            <span className="text-right text-brand-maroon uppercase">First Class with Distinction</span>
          </div>
        </div>

        {/* Certificate Footer Signature Block */}
        <div className="flex justify-between items-end mt-20 pt-8 border-t border-slate-200">
          <div className="text-center">
            <div className="w-32 border-b border-black mx-auto mb-1.5"></div>
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
              Prepared By
            </p>
          </div>
          
          <div className="text-center pb-1">
            <span className="text-xs font-serif text-slate-400 italic block mb-3">Official Seal</span>
            <div className="w-18 h-18 rounded-full border border-dashed border-slate-300 mx-auto flex items-center justify-center text-[9px] font-bold text-slate-300">
              AU FET
            </div>
          </div>

          <div className="text-center">
            <div className="w-32 border-b border-black mx-auto mb-1.5"></div>
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
              Dean / Controller of Exams
            </p>
          </div>
        </div>

      </div>

    </div>
  );
};
