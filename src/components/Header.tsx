import React, { useState } from 'react';
import { Award, Menu, X } from 'lucide-react';
import type { AppView } from '../types';

interface HeaderProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  isInstructorSignedIn: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  activeView,
  onNavigate,
  isInstructorSignedIn,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const go = (view: AppView) => {
    onNavigate(view);
    setMobileMenuOpen(false);
  };

  return (
    <header className="no-print sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-[#E0E5DF]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text brand wordmark */}
        <button
          type="button"
          onClick={() => go('participate')}
          className="flex items-center gap-2.5 text-[#18221F] hover:text-[#0F4C45] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F4C45] rounded-md"
        >
          <Award className="w-5 h-5 text-[#0F4C45] shrink-0" aria-hidden="true" />
          <span className="font-bold text-base sm:text-lg tracking-tight">
            منصة التحضير والتقييم والشهادات
          </span>
        </button>

        {/* Zone 2: Clean single-line text nav links */}
        <nav
          aria-label="التنقل الرئيسي"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#52605B]"
        >
          <button
            type="button"
            onClick={() => go('participate')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
              activeView === 'participate'
                ? 'text-[#0F4C45] border-[#0F4C45]'
                : 'border-transparent hover:text-[#18221F]'
            }`}
          >
            بوابة المشارك
          </button>
          <button
            type="button"
            onClick={() => go('verify')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
              activeView === 'verify'
                ? 'text-[#0F4C45] border-[#0F4C45]'
                : 'border-transparent hover:text-[#18221F]'
            }`}
          >
            التحقق من شهادة
          </button>
          <button
            type="button"
            onClick={() => go('dashboard')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
              activeView === 'dashboard'
                ? 'text-[#0F4C45] border-[#0F4C45]'
                : 'border-transparent hover:text-[#18221F]'
            }`}
          >
            لوحة المحاضر
          </button>
        </nav>

        {/* Zone 3: 1 Primary Action + Mobile Menu Trigger */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => go('dashboard')}
            className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-xs sm:text-sm font-medium rounded-lg bg-[#0F4C45] text-white hover:bg-[#0B3B35] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F4C45] focus-visible:ring-offset-2"
          >
            {isInstructorSignedIn ? 'إدارة المنصة' : 'دخول المحاضر'}
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden p-2 rounded-lg text-[#18221F] hover:bg-[#EFF2EE] transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center"
            aria-label={mobileMenuOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Responsive mobile drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="قائمة الجوال"
          className="md:hidden border-t border-[#E0E5DF] bg-white px-4 py-3 flex flex-col gap-1"
        >
          <button
            type="button"
            onClick={() => go('participate')}
            className={`text-right px-3 py-3 rounded-lg text-sm font-medium transition-colors ${
              activeView === 'participate'
                ? 'bg-[#EFF2EE] text-[#0F4C45]'
                : 'text-[#18221F] hover:bg-[#F7F8F6]'
            }`}
          >
            بوابة المشارك
          </button>
          <button
            type="button"
            onClick={() => go('verify')}
            className={`text-right px-3 py-3 rounded-lg text-sm font-medium transition-colors ${
              activeView === 'verify'
                ? 'bg-[#EFF2EE] text-[#0F4C45]'
                : 'text-[#18221F] hover:bg-[#F7F8F6]'
            }`}
          >
            التحقق من شهادة
          </button>
          <button
            type="button"
            onClick={() => go('dashboard')}
            className={`text-right px-3 py-3 rounded-lg text-sm font-medium transition-colors ${
              activeView === 'dashboard'
                ? 'bg-[#EFF2EE] text-[#0F4C45]'
                : 'text-[#18221F] hover:bg-[#F7F8F6]'
            }`}
          >
            {isInstructorSignedIn ? 'لوحة المحاضر' : 'دخول المحاضر'}
          </button>
        </nav>
      )}
    </header>
  );
};
