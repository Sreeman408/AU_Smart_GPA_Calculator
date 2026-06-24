import React from 'react';
import { ResponsiveContainer, LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts';
import { TrendingUp, Award, CheckCircle } from 'lucide-react';
import { Student } from '../utils/calculations';

interface TrendChartsProps {
  student: Student;
}

export const TrendCharts: React.FC<TrendChartsProps> = ({ student }) => {
  // Sort semesters numerically to ensure correct chronological rendering
  const sortedSemesters = [...student.semesters].sort((a, b) => a.semester_number - b.semester_number);

  // Map data for charts
  let cumulativePoints = 0;
  let cumulativeCredits = 0;

  const chartData = sortedSemesters.map(sem => {
    cumulativeCredits += sem.total_credits;
    cumulativePoints += sem.total_points;
    const ogpa = cumulativeCredits > 0 ? cumulativePoints / cumulativeCredits : 0;
    
    return {
      name: `Sem ${sem.semester_number}`,
      GPA: sem.gpa,
      OGPA: parseFloat(ogpa.toFixed(2)),
      Credits: sem.total_credits
    };
  });

  // Calculate graduation progress
  // B.E. Degree at Annamalai University typically requires ~165 credits total
  const TOTAL_REQUIRED_CREDITS = student.student_type === 'Regular' ? 165 : 125;
  const completedCredits = cumulativeCredits;
  const graduationProgress = Math.min(100, Math.round((completedCredits / TOTAL_REQUIRED_CREDITS) * 100));

  if (sortedSemesters.length === 0) {
    return (
      <div className="glass-panel p-6 rounded-2xl border border-slate-200/50 dark:border-white/5 shadow-xl text-center">
        <p className="text-sm font-semibold text-slate-500 dark:text-slate-400 py-6">
          Scanned results will be plotted here automatically to display GPA trends.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
      
      {/* 1. GPA & OGPA Growth Trend (Line Chart) */}
      <div className="lg:col-span-2 glass-panel p-5 rounded-2xl border border-slate-200/50 dark:border-white/5 shadow-xl">
        <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-4 flex items-center gap-1.5">
          <TrendingUp size={15} className="text-brand-gold" />
          Academic Performance Trends (GPA vs OGPA)
        </h3>
        
        <div className="h-64 w-full text-xs font-medium">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 5, right: 5, left: -20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#88888820" />
              <XAxis dataKey="name" stroke="#888888" />
              <YAxis domain={[4, 10]} stroke="#888888" />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'rgba(15, 23, 42, 0.95)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  borderRadius: '10px',
                  color: '#fff'
                }}
              />
              <Legend verticalAlign="top" height={36} />
              <Line
                type="monotone"
                dataKey="GPA"
                stroke="#800020" // Maroon
                activeDot={{ r: 6 }}
                strokeWidth={2.5}
                name="Semester GPA"
              />
              <Line
                type="monotone"
                dataKey="OGPA"
                stroke="#D4AF37" // Gold
                strokeWidth={2.5}
                name="Cumulative OGPA"
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 2. Credit Completion Tracker & Progress (Bar Chart) */}
      <div className="glass-panel p-5 rounded-2xl border border-slate-200/50 dark:border-white/5 shadow-xl flex flex-col justify-between">
        <div>
          <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-4 flex items-center gap-1.5">
            <Award size={15} className="text-teal-500" />
            Credit Completion Tracker
          </h3>

          <div className="h-44 w-full text-xs font-medium mb-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 5, right: 5, left: -20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#88888820" />
                <XAxis dataKey="name" stroke="#888888" />
                <YAxis stroke="#888888" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'rgba(15, 23, 42, 0.95)',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    borderRadius: '10px',
                    color: '#fff'
                  }}
                />
                <Bar
                  dataKey="Credits"
                  fill="rgba(20, 184, 166, 0.85)" // Teal
                  radius={[4, 4, 0, 0]}
                  name="Earned Credits"
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Graduation Progress Indicator */}
        <div className="border-t border-slate-200/50 dark:border-white/5 pt-4">
          <div className="flex justify-between items-center mb-1.5">
            <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Graduation Progress
            </span>
            <span className="text-xs font-extrabold text-teal-600 dark:text-teal-400">
              {graduationProgress}% Completed
            </span>
          </div>
          
          {/* Progress bar */}
          <div className="w-full bg-slate-200 dark:bg-slate-800 h-2.5 rounded-full overflow-hidden mb-1 shadow-inner">
            <div
              className="bg-gradient-to-r from-teal-500 to-emerald-400 h-full rounded-full transition-all duration-500 shadow-md"
              style={{ width: `${graduationProgress}%` }}
            />
          </div>

          <div className="flex justify-between text-[9px] text-slate-400 font-bold">
            <span>{completedCredits.toFixed(1)} Credits Earned</span>
            <span>Target: {TOTAL_REQUIRED_CREDITS} Credits</span>
          </div>
        </div>

      </div>

    </div>
  );
};
