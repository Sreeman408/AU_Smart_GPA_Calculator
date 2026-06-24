import React, { useState, useEffect } from 'react';
import { Header } from './components/Header';
import { Dashboard } from './components/Dashboard';
import { Student, Semester } from './utils/calculations';
import { MOCK_REGULAR_STUDENT_CLEAN, MOCK_REGULAR_STUDENT_WITH_ARREARS } from './utils/mockData';

const LOCAL_STORAGE_KEY = 'au-student-academic-record';

export const App: React.FC = () => {
  const [student, setStudent] = useState<Student>(() => {
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error("Failed to parse local storage student data:", e);
      }
    }
    return {
      name: '',
      register_number: '',
      programme: 'B.E. Computer Science and Engineering',
      faculty: 'Faculty of Engineering & Technology',
      student_type: 'Regular',
      semesters: []
    };
  });

  // Sync to local storage on state update
  useEffect(() => {
    if (student.register_number || student.name || student.semesters.length > 0) {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(student));
    }
  }, [student]);

  // Attempt to sync student profile and semesters to FastAPI backend
  const syncToBackend = async (updatedStudent: Student) => {
    if (!updatedStudent.register_number) return;
    
    try {
      // 1. Create or Update Student Profile
      const studentRes = await fetch("http://localhost:8000/api/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: updatedStudent.name,
          register_number: updatedStudent.register_number,
          programme: updatedStudent.programme,
          faculty: updatedStudent.faculty,
          student_type: updatedStudent.student_type
        })
      });

      if (!studentRes.ok) throw new Error("Failed to sync student metadata.");

      // 2. Sync all semesters sequentially
      for (const sem of updatedStudent.semesters) {
        await fetch(`http://localhost:8000/api/students/${updatedStudent.register_number}/semesters`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            semester_number: sem.semester_number,
            exam_month_year: sem.exam_month_year,
            gpa: sem.gpa,
            total_credits: sem.total_credits,
            total_points: sem.total_points,
            ocr_confidence: sem.ocr_confidence,
            courses: sem.courses.map(c => ({
              course_code: c.course_code,
              course_name: c.course_name,
              credit_hours: c.credit_hours,
              grade_point: c.grade_point,
              credits_earned: c.credits_earned,
              letter_grade: c.letter_grade,
              result_status: c.result_status,
              is_supplementary: c.is_supplementary
            }))
          })
        });
      }
      console.log("Successfully synced all academic records to FastAPI PostgreSQL backend.");
    } catch (e) {
      console.warn("FastAPI backend is offline or unreachable. Operating in local sandbox mode.", e);
    }
  };

  const handleUpdateStudent = (updatedStudent: Student) => {
    setStudent(updatedStudent);
    syncToBackend(updatedStudent);
  };

  const handleLoadMockClean = () => {
    const data = { ...MOCK_REGULAR_STUDENT_CLEAN };
    setStudent(data);
    syncToBackend(data);
  };

  const handleLoadMockArrears = () => {
    const data = { ...MOCK_REGULAR_STUDENT_WITH_ARREARS };
    setStudent(data);
    syncToBackend(data);
  };

  const handleClearData = () => {
    // Delete in backend if active
    if (student.register_number) {
      fetch(`http://localhost:8000/api/students/${student.register_number}`, {
        method: "DELETE"
      }).catch(e => console.log("Backend offline, skipping server delete."));
    }

    localStorage.removeItem(LOCAL_STORAGE_KEY);
    setStudent({
      name: '',
      register_number: '',
      programme: 'B.E. Computer Science and Engineering',
      faculty: 'Faculty of Engineering & Technology',
      student_type: 'Regular',
      semesters: []
    });
  };

  const hasData = student.semesters.length > 0 || !!student.name || !!student.register_number;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 transition-colors duration-300">
      
      {/* Dynamic Brand Accent Ribbon */}
      <div className="no-print h-1.5 w-full bg-gradient-to-r from-brand-maroon via-brand-gold to-brand-maroon-light" />
      
      <Header
        onLoadMockClean={handleLoadMockClean}
        onLoadMockArrears={handleLoadMockArrears}
        onClear={handleClearData}
        hasData={hasData}
      />

      <main>
        <Dashboard
          student={student}
          onUpdateStudent={handleUpdateStudent}
          onClearData={handleClearData}
        />
      </main>
      
      {/* Footer Branding */}
      <footer className="no-print border-t border-slate-200/50 dark:border-white/5 py-6 mt-16 bg-white/20 dark:bg-slate-950/20 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 text-center">
          <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">
            AU Smart GPA & OGPA Calculator • Developed for FET Engineering Students
          </p>
          <p className="text-[9px] text-slate-400 dark:text-slate-600 mt-1">
            Calculations are based on the standard choice-based credit system regulations of Annamalai University.
          </p>
        </div>
      </footer>

    </div>
  );
};
