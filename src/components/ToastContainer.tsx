import { CheckCircle2, Info, AlertCircle, X } from 'lucide-react';
import { useElio } from '../context/ElioContext.tsx';

export function ToastContainer() {
  const { toasts, dismissToast } = useElio();

  if (toasts.length === 0) {
    return null;
  }

  return (
    <div
      aria-live="polite"
      className="fixed bottom-20 lg:bottom-6 right-4 left-4 sm:left-auto z-50 flex flex-col gap-2 sm:w-80 pointer-events-none"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className="pointer-events-auto bg-[#23483C] dark:bg-[#26312A] border border-transparent dark:border-[#344239] text-white dark:text-[#F1F3EF] rounded-xl px-4 py-3 shadow-lg flex items-center justify-between gap-3 text-sm"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {toast.tone === 'success' && (
              <CheckCircle2 className="w-4 h-4 text-[#E9B965] shrink-0" aria-hidden="true" />
            )}
            {toast.tone === 'error' && (
              <AlertCircle className="w-4 h-4 text-[#E9B965] shrink-0" aria-hidden="true" />
            )}
            {toast.tone === 'info' && (
              <Info className="w-4 h-4 text-[#E5EEE7] shrink-0" aria-hidden="true" />
            )}
            <span className="truncate">{toast.message}</span>
          </div>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label="Dismiss notification"
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-white/80 hover:text-white hover:bg-white/10 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
