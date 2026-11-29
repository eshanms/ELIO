interface LoadingStateProps {
  count?: number;
  label?: string;
}

export function LoadingState({ count = 3, label = 'Loading knowledge feed' }: LoadingStateProps) {
  return (
    <div role="status" aria-label={label} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl p-5 space-y-3 animate-pulse"
        >
          <div className="h-3 w-28 bg-[#E5EEE7] dark:bg-[#26312A] rounded" />
          <div className="h-5 w-4/5 bg-[#FAF8F3] dark:bg-[#141916] rounded" />
          <div className="h-4 w-full bg-[#FAF8F3] dark:bg-[#141916] rounded" />
          <div className="h-4 w-2/3 bg-[#FAF8F3] dark:bg-[#141916] rounded" />
        </div>
      ))}
      <span className="sr-only">{label}</span>
    </div>
  );
}
