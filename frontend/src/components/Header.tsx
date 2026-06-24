import React from 'react';
import { GraduationCap, Database, RefreshCw, Layers } from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';

interface HeaderProps {
  onLoadMockClean: () => void;
  onLoadMockArrears: () => void;
  onClear: () => void;
  hasData: boolean;
}

export const Header: React.FC<HeaderProps> = ({ onLoadMockClean, onLoadMockArrears, onClear, hasData }) => {
  return (
    <header className="no-print border-b border-slate-200/60 dark:border-white/5 bg-white/40 dark:bg-slate-950/40 backdrop-blur-md sticky top-0 z-50 transition-colors duration-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-brand-maroon to-brand-maroon-light dark:from-brand-maroon-dark dark:to-brand-maroon flex items-center justify-center text-white shadow-md border border-brand-gold/30">
            <GraduationCap size={22} className="text-brand-gold" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-bold tracking-tight bg-gradient-to-r from-brand-maroon to-brand-maroon-light dark:from-white dark:to-brand-gold bg-clip-text text-transparent">
              AU Smart GPA & OGPA
            </h1>
            <p className="text-[10px] sm:text-xs text-slate-500 dark:text-slate-400 font-medium">
              Annamalai University • Engineering Faculty
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Quick Mock Load Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2 mr-1 sm:mr-2">
            <button
              onClick={onLoadMockClean}
              className="px-2 sm:px-3 py-1.5 rounded-lg text-[10px] sm:text-xs font-semibold bg-brand-maroon/10 hover:bg-brand-maroon/20 text-brand-maroon dark:text-brand-gold dark:bg-brand-gold/10 dark:hover:bg-brand-gold/20 transition duration-200 flex items-center gap-1"
              title="Load standard 4-semester transcript with no arrears"
            >
              <Database size={12} />
              <span className="hidden xs:inline">Clean History</span>
            </button>
            <button
              onClick={onLoadMockArrears}
              className="px-2 sm:px-3 py-1.5 rounded-lg text-[10px] sm:text-xs font-semibold bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-400 transition duration-200 flex items-center gap-1"
              title="Load 3-semester transcript containing an arrear and supplementary paper"
            >
              <Layers size={12} />
              <span className="hidden xs:inline">Arrear History</span>
            </button>
            {hasData && (
              <button
                onClick={onClear}
                className="px-2 py-1.5 rounded-lg text-[10px] sm:text-xs font-semibold bg-red-500/10 hover:bg-red-500/20 text-red-600 dark:text-red-400 transition duration-200 flex items-center gap-1"
              >
                <RefreshCw size={12} />
                <span className="hidden xs:inline">Clear</span>
              </button>
            )}
          </div>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
};
