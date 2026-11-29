import { Bookmark, Compass, Headphones, Home, Newspaper } from 'lucide-react';
import { NavLink } from 'react-router-dom';

const MOBILE_NAV = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/explore', label: 'Explore', icon: Compass, end: false },
  { to: '/news', label: 'News', icon: Newspaper, end: false },
  { to: '/listen', label: 'Listen', icon: Headphones, end: false },
  { to: '/library', label: 'My Library', icon: Bookmark, end: false },
];

export function MobileBottomNavigation() {
  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#1D2520]/95 backdrop-blur-md border-t border-[#E5E3DA] dark:border-[#344239] pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-lg transition-colors duration-150"
    >
      <div className="grid grid-cols-5 items-center max-w-lg mx-auto px-2 py-1">
        {MOBILE_NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `min-h-[56px] min-w-[44px] py-1.5 px-1 flex flex-col items-center justify-center gap-0.5 rounded-xl transition-all whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23483C] dark:focus-visible:outline-[#A8C9B1] ${
                isActive
                  ? 'text-[#23483C] dark:text-[#A8C9B1] font-semibold'
                  : 'text-[#777970] dark:text-[#B0B9B1] hover:text-[#242822] dark:hover:text-[#F1F3EF]'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <div
                  className={`w-9 h-7 rounded-lg flex items-center justify-center transition-colors ${
                    isActive
                      ? 'bg-[#E5EEE7] dark:bg-[#26312A]'
                      : 'hover:bg-[#FAF8F3] dark:hover:bg-[#26312A]/50'
                  }`}
                >
                  <Icon
                    className={`w-5 h-5 shrink-0 ${
                      isActive
                        ? 'text-[#23483C] dark:text-[#A8C9B1]'
                        : 'text-[#777970] dark:text-[#B0B9B1]'
                    }`}
                    strokeWidth={isActive ? 2.25 : 1.75}
                    aria-hidden="true"
                  />
                </div>
                <span className="text-[10px] sm:text-[11px] leading-tight tracking-tight">
                  {label}
                </span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
