import React from 'react';
import { User, Award, School, Layers } from 'lucide-react';
import { Student } from '../utils/calculations';

interface StudentProfileCardProps {
  student: Student;
  onStudentTypeChange: (type: 'Regular' | 'Lateral Entry') => void;
}

export const StudentProfileCard: React.FC<StudentProfileCardProps> = ({
  student,
  onStudentTypeChange
}) => {
  const getInitials = (name: string) => {
    if (!name) return "AU";
    return name
      .split(' ')
      .filter(n => n.length > 0)
      .map(n => n[0])
      .join('')
      .substring(0, 2)
      .toUpperCase();
  };

  return (
    <div className="glass-panel p-6 rounded-2xl border border-slate-200/50 dark:border-white/5 shadow-xl relative overflow-hidden transition-all duration-300">
      
      {/* Decorative Brand Accent Lines */}
      <div className="absolute top-0 left-0 w-2.5 h-full bg-gradient-to-b from-brand-maroon to-brand-gold" />

      <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4">
        
        {/* Student Avatar */}
        <div className="w-16 h-16 rounded-2xl bg-brand-maroon/10 dark:bg-brand-gold/10 border border-brand-maroon/20 dark:border-brand-gold/20 flex items-center justify-center text-brand-maroon dark:text-brand-gold font-bold text-xl tracking-wider shadow-inner flex-shrink-0">
          {getInitials(student.name)}
        </div>

        {/* Profile Details */}
        <div className="flex-grow text-center sm:text-left">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 uppercase tracking-tight">
              {student.name || "Student Name"}
            </h2>
            
            {/* Student Type Selector */}
            <div className="no-print flex items-center justify-center sm:justify-end gap-1.5 mt-1 sm:mt-0">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                Admission:
              </label>
              <div className="inline-flex rounded-lg p-0.5 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-white/5">
                <button
                  onClick={() => onStudentTypeChange('Regular')}
                  className={`px-2.5 py-1 text-[10px] font-bold rounded-md transition duration-200 ${
                    student.student_type === 'Regular'
                      ? 'bg-brand-maroon text-white dark:bg-brand-gold dark:text-slate-950 shadow-sm'
                      : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                  }`}
                >
                  Regular
                </button>
                <button
                  onClick={() => onStudentTypeChange('Lateral Entry')}
                  className={`px-2.5 py-1 text-[10px] font-bold rounded-md transition duration-200 ${
                    student.student_type === 'Lateral Entry'
                      ? 'bg-brand-maroon text-white dark:bg-brand-gold dark:text-slate-950 shadow-sm'
                      : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                  }`}
                >
                  Lateral
                </button>
              </div>
            </div>
          </div>

          {/* Info Rows */}
          <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2 text-xs font-semibold">
            <div className="flex items-center justify-center sm:justify-start gap-2 text-slate-600 dark:text-slate-400">
              <Layers size={14} className="text-slate-400 flex-shrink-0" />
              <span>Reg No: <span className="font-mono text-slate-800 dark:text-slate-200">{student.register_number || "XXXXXXXXX"}</span></span>
            </div>
            
            <div className="flex items-center justify-center sm:justify-start gap-2 text-slate-600 dark:text-slate-400">
              <Award size={14} className="text-slate-400 flex-shrink-0" />
              <span className="truncate">Branch: <span className="text-slate-800 dark:text-slate-200">{student.programme || "B.E. Engineering"}</span></span>
            </div>

            <div className="flex items-center justify-center sm:justify-start gap-2 text-slate-600 dark:text-slate-400 md:col-span-2">
              <School size={14} className="text-slate-400 flex-shrink-0" />
              <span>Faculty: <span className="text-slate-800 dark:text-slate-200">{student.faculty || "Faculty of Engineering & Technology"}</span></span>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
};
