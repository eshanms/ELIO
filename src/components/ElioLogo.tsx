interface ElioLogoProps {
  compact?: boolean;
}

export function ElioLogo({ compact = false }: ElioLogoProps) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none whitespace-nowrap shrink-0">
      <svg
        width="28"
        height="28"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="32" height="32" rx="8" className="fill-[#E5EEE7] dark:fill-[#26312A]" />
        <path
          d="M16 7.5V10.5M9.5 10.5L11.6 12.6M22.5 10.5L20.4 12.6"
          stroke="#547D68"
          strokeWidth="1.75"
          strokeLinecap="round"
          className="stroke-[#547D68] dark:stroke-[#8EB79A]"
        />
        <path
          d="M11 19.5C11 16.7386 13.2386 14.5 16 14.5C18.7614 14.5 21 16.7386 21 19.5"
          fill="#E9B965"
        />
        <path
          d="M6.5 20.5H25.5"
          stroke="#23483C"
          strokeWidth="1.8"
          strokeLinecap="round"
          className="stroke-[#23483C] dark:stroke-[#A8C9B1]"
        />
        <path
          d="M9.5 24H22.5"
          stroke="#547D68"
          strokeWidth="1.5"
          strokeLinecap="round"
          className="stroke-[#547D68] dark:stroke-[#8EB79A]"
        />
      </svg>
      {!compact && (
        <span className="font-serif text-xl font-semibold tracking-tight text-[#23483C] dark:text-[#A8C9B1]">
          ELIO
        </span>
      )}
    </span>
  );
}
