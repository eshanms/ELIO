import { Compass } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  return (
    <div className="bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl p-8 text-center max-w-lg mx-auto">
      <div className="w-11 h-11 rounded-xl bg-[#E5EEE7] dark:bg-[#26312A] text-[#23483C] dark:text-[#A8C9B1] flex items-center justify-center mx-auto">
        <Compass className="w-5 h-5" aria-hidden="true" />
      </div>
      <h3 className="mt-4 font-serif text-lg font-semibold text-[#242822] dark:text-[#F1F3EF]">{title}</h3>
      <p className="mt-2 text-sm text-[#777970] dark:text-[#B0B9B1] leading-relaxed">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 min-h-[44px] px-5 py-2.5 rounded-lg bg-[#23483C] dark:bg-[#A8C9B1] text-white dark:text-[#141916] text-sm font-medium hover:bg-[#1B382F] dark:hover:bg-[#8EB79A] transition-colors whitespace-nowrap"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
