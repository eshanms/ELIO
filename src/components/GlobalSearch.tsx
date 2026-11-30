import { ArrowRight, Search, X } from 'lucide-react';
import { useRef, type FormEvent } from 'react';
import { VoiceInputButton } from './VoiceInputButton.tsx';

interface GlobalSearchProps {
  value: string;
  onChange: (next: string) => void;
  onSubmit?: (query: string) => void;
  placeholder?: string;
  submitLabel?: string;
  prominent?: boolean;
  ariaLabel?: string;
}

export function GlobalSearch({
  value,
  onChange,
  onSubmit,
  placeholder = 'Explore any topic, ask a question, or discover something new...',
  submitLabel = 'Explore',
  prominent = false,
  ariaLabel = 'Explore topics and knowledge resources',
}: GlobalSearchProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit?.(value.trim());
  };

  const focusInput = () => {
    inputRef.current?.focus();
  };

  return (
    <form
      onSubmit={handleSubmit}
      role="search"
      className={`flex items-center gap-2 bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl transition-colors focus-within:border-[#547D68] dark:focus-within:border-[#8EB79A] focus-within:ring-2 focus-within:ring-[#E5EEE7] dark:focus-within:ring-[#26312A] ${
        prominent ? 'p-2 sm:p-2.5 shadow-xs' : 'p-1.5'
      }`}
    >
      <Search
        className={`shrink-0 text-[#777970] dark:text-[#B0B9B1] ${prominent ? 'w-5 h-5 ml-2' : 'w-4 h-4 ml-2'}`}
        aria-hidden="true"
      />
      <input
        ref={inputRef}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className={`w-full min-w-0 bg-transparent text-[#242822] dark:text-[#F1F3EF] placeholder:text-[#777970] dark:placeholder:text-[#B0B9B1] focus:outline-none min-h-[44px] ${
          prominent ? 'text-base' : 'text-sm'
        }`}
      />
      {value.length > 0 && (
        <button
          type="button"
          onClick={() => {
            onChange('');
            focusInput();
          }}
          aria-label="Clear search query"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#777970] dark:text-[#B0B9B1] hover:text-[#242822] dark:hover:text-[#F1F3EF] hover:bg-[#FAF8F3] dark:hover:bg-[#26312A] transition-colors shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      )}
      <VoiceInputButton
        onFocusInput={focusInput}
        onTranscript={(transcript) => onChange(transcript)}
        inputLabel="search input"
      />
      {onSubmit && (
        <button
          type="submit"
          className="min-h-[44px] px-4 py-2 rounded-lg bg-[#23483C] dark:bg-[#A8C9B1] text-white dark:text-[#141916] text-sm font-medium hover:bg-[#1B382F] dark:hover:bg-[#8EB79A] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23483C] dark:focus-visible:outline-[#A8C9B1]"
        >
          <span className="hidden sm:inline">{submitLabel}</span>
          <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
        </button>
      )}
    </form>
  );
}
