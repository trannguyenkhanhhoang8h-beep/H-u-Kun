import React from 'react';

interface HeaderProps {
  onReset: () => void;
  onScrollToSection: (sectionId: string) => void;
}

export const Header: React.FC<HeaderProps> = ({ onReset, onScrollToSection }) => {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand wordmark */}
        <a
          href="#workspace"
          onClick={(e) => {
            e.preventDefault();
            onScrollToSection('workspace');
          }}
          className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          PharmCheck
        </a>

        {/* Zone 2: Concise single-line navigation links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          <button
            type="button"
            onClick={() => onScrollToSection('workspace')}
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Tra cứu đơn thuốc
          </button>
          <button
            type="button"
            onClick={() => onScrollToSection('cases-section')}
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Ca lâm sàng mẫu
          </button>
          <button
            type="button"
            onClick={() => onScrollToSection('cyp-reference')}
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Cơ chế CYP450
          </button>
          <button
            type="button"
            onClick={() => onScrollToSection('database-sources')}
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Cơ sở dữ liệu
          </button>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onReset}
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md border border-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Làm mới đơn
          </button>
        </div>
      </div>
    </header>
  );
};
