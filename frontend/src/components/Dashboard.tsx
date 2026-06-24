import React, { useState } from 'react';
import { Sparkles, Layers, BookOpen, AlertCircle, HelpCircle } from 'lucide-react';
import { Student, Semester, Course, calculateGPA } from '../utils/calculations';
import { StudentProfileCard } from './StudentProfileCard';
import { GPACards } from './GPACards';
import { ResultTable } from './ResultTable';
import { TrendCharts } from './TrendCharts';
import { Exporter } from './Exporter';
import { ImageUpload } from './ImageUpload';
import { ManualCorrection } from './ManualCorrection';

interface DashboardProps {
  student: Student;
  onUpdateStudent: (student: Student) => void;
  onClearData: () => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  student,
  onUpdateStudent,
  onClearData
}) => {
  const [activeSemNum, setActiveSemNum] = useState<number>(1);
  const [ocrPendingData, setOcrPendingData] = useState<any | null>(null);

  // Handle student type modification (Regular vs Lateral Entry)
  const handleStudentTypeChange = (type: 'Regular' | 'Lateral Entry') => {
    onUpdateStudent({
      ...student,
      student_type: type
    });
  };

  // Handle OCR extraction outcome
  const handleExtractSuccess = (extracted: any) => {
    // If name or reg number were extracted, update profile fields if empty
    setOcrPendingData({
      studentName: extracted.studentName || student.name,
      registerNumber: extracted.registerNumber || student.register_number,
      programme: extracted.programme || student.programme,
      faculty: extracted.faculty || student.faculty,
      semesterNumber: extracted.semesterNumber || 1,
      examMonthYear: extracted.examMonthYear || 'NOV/DEC 2025',
      courses: extracted.courses || [],
      ocrConfidence: extracted.ocrConfidence || 1.0,
      verificationRequired: extracted.verificationRequired || false
    });
  };

  // Handle saving verified semester data from ManualCorrection grid
  const handleSaveVerifiedSemester = (verified: any) => {
    // Compute semester GPA, credits, and points
    const { gpa, totalCredits, totalPoints } = calculateGPA(verified.courses);

    const newSemester: Semester = {
      semester_number: verified.semesterNumber,
      exam_month_year: verified.examMonthYear,
      gpa,
      total_credits: totalCredits,
      total_points: totalPoints,
      ocr_confidence: verified.ocrConfidence,
      courses: verified.courses
    };

    // Merge semester into student record (overwriting if it matches current number)
    const filteredSemesters = student.semesters.filter(
      s => s.semester_number !== verified.semesterNumber
    );

    const updatedStudent: Student = {
      name: verified.studentName,
      register_number: verified.registerNumber,
      programme: verified.programme,
      faculty: verified.faculty,
      student_type: student.student_type,
      semesters: [...filteredSemesters, newSemester]
    };

    onUpdateStudent(updatedStudent);
    setActiveSemNum(verified.semesterNumber);
    setOcrPendingData(null); // Clear pending correction state
  };

  const handleDeleteSemester = (semNum: number) => {
    const updatedSemesters = student.semesters.filter(s => s.semester_number !== semNum);
    onUpdateStudent({
      ...student,
      semesters: updatedSemesters
    });
    
    // Adjust active tab if active semester is deleted
    if (activeSemNum === semNum && updatedSemesters.length > 0) {
      setActiveSemNum(updatedSemesters[0].semester_number);
    }
  };

  const handleEditSemester = (semNum: number) => {
    const sem = student.semesters.find(s => s.semester_number === semNum);
    if (!sem) return;

    setOcrPendingData({
      studentName: student.name,
      registerNumber: student.register_number,
      programme: student.programme,
      faculty: student.faculty,
      semesterNumber: sem.semester_number,
      examMonthYear: sem.exam_month_year,
      courses: sem.courses,
      ocrConfidence: sem.ocr_confidence,
      verificationRequired: false
    });
  };

  // Determine active semesters to display tabs
  const uploadedSemesters = student.semesters.map(s => s.semester_number).sort((a, b) => a - b);
  const activeSemester = student.semesters.find(s => s.semester_number === activeSemNum);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      
      {/* 1. OCR Correction View (Overlay Mode or Full Row Alert) */}
      {ocrPendingData ? (
        <div className="mb-8">
          <ManualCorrection
            initialData={ocrPendingData}
            onSave={handleSaveVerifiedSemester}
            onCancel={() => setOcrPendingData(null)}
          />
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        
        {/* Left Side: Profiles, Scanning Dropzone, and Exporter */}
        <div className="no-print space-y-6 lg:col-span-1">
          
          <StudentProfileCard
            student={student}
            onStudentTypeChange={handleStudentTypeChange}
          />

          <ImageUpload onExtractSuccess={handleExtractSuccess} />

          {student.semesters.length > 0 && <Exporter student={student} />}
          
        </div>

        {/* Right Side: GPA Metrics, Graphs, and Semester lists */}
        <div className="lg:col-span-2 space-y-6">
          
          {student.semesters.length === 0 ? (
            
            /* Clean Onboarding Screen if database is empty */
            <div className="glass-panel p-8 rounded-2xl border border-slate-200/50 dark:border-white/5 shadow-xl text-center py-16 relative overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-tr from-brand-maroon/5 via-transparent to-brand-gold/5 pointer-events-none" />
              
              <div className="w-16 h-16 rounded-2xl bg-brand-maroon/5 dark:bg-brand-gold/5 border border-brand-maroon/10 dark:border-brand-gold/10 flex items-center justify-center text-brand-maroon dark:text-brand-gold mx-auto mb-5 shadow-sm">
                <Sparkles size={28} className="animate-pulse" />
              </div>
              
              <h2 className="text-xl font-bold tracking-tight text-slate-800 dark:text-slate-100">
                Welcome to AU Smart GPA Calculator
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 max-w-md mx-auto leading-relaxed">
                Scan your Annamalai University marksheet result pages, or load sample histories from the top bar to inspect Honours tracking, GPA trend charts, and print summaries.
              </p>

              {/* Step indicator */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-8 max-w-lg mx-auto text-left font-semibold text-xs text-slate-600 dark:text-slate-400">
                <div className="p-3 bg-white/50 dark:bg-slate-900/30 border border-slate-200/60 dark:border-white/5 rounded-xl flex gap-2">
                  <span className="w-5 h-5 rounded-full bg-brand-maroon/10 text-brand-maroon dark:bg-brand-gold/10 dark:text-brand-gold flex items-center justify-center font-bold text-[10px]">1</span>
                  <div>
                    <h4 className="font-bold text-slate-800 dark:text-slate-200">Upload Image</h4>
                    <p className="text-[9px] text-slate-400 font-normal mt-0.5">Drag-and-drop your marksheet result page.</p>
                  </div>
                </div>
                <div className="p-3 bg-white/50 dark:bg-slate-900/30 border border-slate-200/60 dark:border-white/5 rounded-xl flex gap-2">
                  <span className="w-5 h-5 rounded-full bg-brand-maroon/10 text-brand-maroon dark:bg-brand-gold/10 dark:text-brand-gold flex items-center justify-center font-bold text-[10px]">2</span>
                  <div>
                    <h4 className="font-bold text-slate-800 dark:text-slate-200">AI OCR Scan</h4>
                    <p className="text-[9px] text-slate-400 font-normal mt-0.5">Validate extracted grades and click confirm.</p>
                  </div>
                </div>
                <div className="p-3 bg-white/50 dark:bg-slate-900/30 border border-slate-200/60 dark:border-white/5 rounded-xl flex gap-2">
                  <span className="w-5 h-5 rounded-full bg-brand-maroon/10 text-brand-maroon dark:bg-brand-gold/10 dark:text-brand-gold flex items-center justify-center font-bold text-[10px]">3</span>
                  <div>
                    <h4 className="font-bold text-slate-800 dark:text-slate-200">View Progress</h4>
                    <p className="text-[9px] text-slate-400 font-normal mt-0.5">Analyze cumulative OGPA, trends, and export report.</p>
                  </div>
                </div>
              </div>
            </div>
            
          ) : (
            
            /* Loaded Dashboard view */
            <>
              {/* Semester GPA and Cumulative OGPA Cards */}
              <GPACards student={student} activeSemesterNum={activeSemNum} />

              {/* Semester Tabs Selector */}
              <div className="no-print flex items-center gap-1.5 overflow-x-auto pb-1">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mr-2 flex items-center gap-1">
                  <Layers size={13} />
                  Semesters:
                </span>
                {uploadedSemesters.map(num => (
                  <button
                    key={num}
                    onClick={() => setActiveSemNum(num)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition duration-200 ${
                      activeSemNum === num
                        ? 'bg-brand-maroon text-white dark:bg-brand-gold dark:text-slate-950 shadow-sm font-bold'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-850 border border-slate-200/50 dark:border-white/5'
                    }`}
                  >
                    Semester {num}
                  </button>
                ))}
              </div>

              {/* Table list for active semester */}
              {activeSemester ? (
                <ResultTable
                  semester={activeSemester}
                  onEdit={() => handleEditSemester(activeSemNum)}
                  onDelete={() => handleDeleteSemester(activeSemNum)}
                />
              ) : (
                <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-700 dark:text-amber-400 flex items-center gap-2">
                  <AlertCircle size={16} />
                  Please select one of the scanned semesters above.
                </div>
              )}

              {/* Advanced Graphs: trend line, completion tracker */}
              <TrendCharts student={student} />
            </>
          )}
          
        </div>
      </div>
      
    </div>
  );
};
