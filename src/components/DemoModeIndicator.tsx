import { Info, X } from 'lucide-react';
import { useState } from 'react';
import { useElio } from '../context/ElioContext.tsx';

interface DemoModeIndicatorProps {
  compact?: boolean;
}

export function DemoModeIndicator({ compact = false }: DemoModeIndicatorProps) {
  const { health } = useElio();
  const [open, setOpen] = useState(false);

  const isLiveAi = health?.ai.mode === 'live';

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center gap-1.5 min-h-[40px] px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#547D68] dark:text-[#8EB79A] hover:text-[#23483C] dark:hover:text-[#A8C9B1] hover:bg-[#E5EEE7]/70 dark:hover:bg-[#26312A] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23483C] dark:focus-visible:outline-[#A8C9B1]"
        aria-expanded={open}
        aria-label={isLiveAi ? 'About ELIO Live AI Status' : 'About ELIO Demo Mode'}
      >
        <Info className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>
          {compact
            ? isLiveAi
              ? 'Live AI'
              : 'Demo Mode'
            : isLiveAi
              ? `Live AI · ${health?.ai.model ?? 'Gemini'}`
              : 'Demo Mode · No API keys needed'}
        </span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="ELIO Platform Status"
          className="fixed inset-x-4 top-16 sm:inset-x-auto sm:right-6 sm:top-16 z-50 sm:w-80 bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl shadow-lg p-4 text-left"
        >
          <div className="flex items-start justify-between gap-3">
            <h3 className="font-serif text-base font-semibold text-[#23483C] dark:text-[#A8C9B1]">
              {isLiveAi ? 'Live AI & Open Knowledge' : 'Transparent Demo Mode'}
            </h3>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#777970] dark:text-[#B0B9B1] hover:text-[#242822] dark:hover:text-[#F1F3EF] hover:bg-[#FAF8F3] dark:hover:bg-[#26312A]"
              aria-label="Close platform status info"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[#777970] dark:text-[#B0B9B1]">
            {health?.ai.statusMessage ??
              'Live RSS feeds, Wikipedia, academic research, books, and Internet Archive work out of the box alongside local SQLite persistence and browser speech playback.'}
          </p>
          <dl className="mt-3 pt-3 border-t border-[#E5E3DA] dark:border-[#344239] space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <dt className="text-[#777970] dark:text-[#B0B9B1]">Database</dt>
              <dd className="font-medium text-[#242822] dark:text-[#F1F3EF]">
                {health?.database.status === 'connected' ? 'SQLite connected' : 'Local preview'}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-[#777970] dark:text-[#B0B9B1]">AI Provider</dt>
              <dd className="font-medium text-[#242822] dark:text-[#F1F3EF]">
                {isLiveAi
                  ? `Live Gemini (${health?.ai.model ?? 'Flash'})`
                  : 'Demo AI Mode'}
              </dd>
            </div>
          </dl>
        </div>
      )}
    </div>
  );
}
