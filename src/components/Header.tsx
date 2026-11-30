import { Headphones, Mic } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DemoModeIndicator } from './DemoModeIndicator.tsx';
import { ElioLogo } from './ElioLogo.tsx';
import { ThemeToggle } from './ThemeToggle.tsx';

interface HeaderProps {
  pageTitle?: string;
}

export function Header({ pageTitle }: HeaderProps) {
  return (
    <header className="border-b border-[#E5E3DA] dark:border-[#344239] bg-[#FAF8F3] dark:bg-[#141916] transition-colors duration-150">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 h-14 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            to="/"
            className="lg:hidden inline-flex items-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23483C] dark:focus-visible:outline-[#A8C9B1] rounded-lg"
            aria-label="ELIO Home"
          >
            <ElioLogo />
          </Link>
          {pageTitle && (
            <span className="hidden lg:inline text-sm font-medium text-[#777970] dark:text-[#B0B9B1] truncate">
              {pageTitle}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="lg:hidden">
            <DemoModeIndicator compact />
          </div>

          <Link
            to="/listen"
            aria-label="Open Listen player"
            className="lg:hidden inline-flex min-h-[38px] min-w-[38px] px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] text-xs font-medium text-[#23483C] dark:text-[#A8C9B1] hover:border-[#547D68] dark:hover:border-[#8EB79A] transition-colors items-center justify-center gap-1"
          >
            <Headphones className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Listen</span>
          </Link>

          <Link
            to="/landing"
            className="hidden md:inline-flex text-xs font-medium text-[#777970] dark:text-[#B0B9B1] hover:text-[#23483C] dark:hover:text-[#A8C9B1] transition-colors px-2 py-1"
          >
            About
          </Link>

          <Link
            to="/voice"
            className="inline-flex min-h-[38px] px-3 py-1.5 rounded-lg bg-[#23483C] dark:bg-[#A8C9B1] text-white dark:text-[#141916] text-xs font-semibold hover:bg-[#1B382F] dark:hover:bg-[#8EB79A] transition-colors items-center gap-1.5 whitespace-nowrap"
          >
            <Mic className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Talk to ELIO</span>
          </Link>

          <Link
            to="/explore"
            className="hidden sm:inline-flex min-h-[38px] px-3.5 py-1.5 rounded-lg bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] text-xs font-medium text-[#23483C] dark:text-[#A8C9B1] hover:border-[#547D68] dark:hover:border-[#8EB79A] transition-colors items-center whitespace-nowrap"
          >
            Quick Search
          </Link>

          <ThemeToggle compact />
        </div>
      </div>
    </header>
  );
}
