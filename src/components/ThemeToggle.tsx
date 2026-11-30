import { Laptop, Moon, Sun } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { useTheme, type ThemePreference } from '../context/ThemeContext.tsx';

interface ThemeToggleProps {
  compact?: boolean;
  showLabels?: boolean;
}

const THEME_OPTIONS: Array<{ value: ThemePreference; label: string; icon: typeof Sun }> = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Laptop },
];

export function ThemeToggle({ compact = false, showLabels = false }: ThemeToggleProps) {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const CurrentIcon = theme === 'system' ? Laptop : resolvedTheme === 'dark' ? Moon : Sun;

  if (compact) {
    return (
      <div className="relative inline-block" ref={containerRef}>
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          aria-expanded={isOpen}
          aria-haspopup="listbox"
          aria-label={`Theme setting: currently ${theme} mode`}
          className="min-h-[40px] min-w-[40px] p-2 rounded-lg bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] text-[#242822] dark:text-[#F1F3EF] hover:border-[#547D68] dark:hover:border-[#8EB79A] transition-colors flex items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23483C] dark:focus-visible:outline-[#A8C9B1]"
        >
          <CurrentIcon className="w-4 h-4 text-[#547D68] dark:text-[#8EB79A]" aria-hidden="true" />
        </button>

        {isOpen && (
          <div
            role="listbox"
            aria-label="Select color theme"
            className="absolute right-0 mt-1.5 w-36 py-1 bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl shadow-lg z-50 overflow-hidden"
          >
            {THEME_OPTIONS.map(({ value, label, icon: Icon }) => {
              const isSelected = theme === value;
              return (
                <button
                  key={value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    setTheme(value);
                    setIsOpen(false);
                  }}
                  className={`w-full min-h-[36px] px-3 py-1.5 flex items-center gap-2.5 text-xs text-left transition-colors ${
                    isSelected
                      ? 'bg-[#E5EEE7] dark:bg-[#26312A] text-[#23483C] dark:text-[#A8C9B1] font-medium'
                      : 'text-[#242822] dark:text-[#F1F3EF] hover:bg-[#FAF8F3] dark:hover:bg-[#26312A]/60'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                  {isSelected && (
                    <span className="ml-auto text-[10px] text-[#547D68] dark:text-[#8EB79A] font-semibold">
                      ✓
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      role="group"
      aria-label="Theme mode switcher"
      className="inline-flex items-center p-1 bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl shadow-xs"
    >
      {THEME_OPTIONS.map(({ value, label, icon: Icon }) => {
        const isSelected = theme === value;
        return (
          <button
            key={value}
            type="button"
            onClick={() => setTheme(value)}
            aria-pressed={isSelected}
            aria-label={`Switch to ${label} theme`}
            className={`min-h-[34px] px-2.5 py-1 rounded-lg flex items-center gap-1.5 text-xs font-medium transition-all focus-visible:outline-2 focus-visible:outline-[#23483C] dark:focus-visible:outline-[#A8C9B1] ${
              isSelected
                ? 'bg-[#23483C] dark:bg-[#A8C9B1] text-white dark:text-[#141916] shadow-xs'
                : 'text-[#777970] dark:text-[#B0B9B1] hover:text-[#242822] dark:hover:text-[#F1F3EF]'
            }`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            {showLabels && <span>{label}</span>}
          </button>
        );
      })}
    </div>
  );
}
