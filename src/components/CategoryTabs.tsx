interface CategoryTabsProps<T extends string> {
  options: readonly T[];
  active: T;
  onChange: (value: T) => void;
  ariaLabel: string;
}

export function CategoryTabs<T extends string>({
  options,
  active,
  onChange,
  ariaLabel,
}: CategoryTabsProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide pb-1"
    >
      {options.map((option) => {
        const isActive = option === active;
        return (
          <button
            key={option}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(option)}
            className={`min-h-[44px] px-3.5 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23483C] dark:focus-visible:outline-[#A8C9B1] ${
              isActive
                ? 'bg-[#23483C] text-white dark:bg-[#A8C9B1] dark:text-[#141916]'
                : 'bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] text-[#777970] dark:text-[#B0B9B1] hover:text-[#242822] dark:hover:text-[#F1F3EF] hover:border-[#547D68]/50 dark:hover:border-[#8EB79A]/50'
            }`}
          >
            {option}
          </button>
        );
      })}
    </div>
  );
}
