import { Bookmark, Compass, Headphones, Home, Info, Mic, Newspaper } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useElio } from '../context/ElioContext.tsx';
import { DemoModeIndicator } from './DemoModeIndicator.tsx';
import { ElioLogo } from './ElioLogo.tsx';
import { ThemeToggle } from './ThemeToggle.tsx';

const NAV_ITEMS = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/voice', label: 'Talk to ELIO', icon: Mic, end: false },
  { to: '/explore', label: 'Explore', icon: Compass, end: false },
  { to: '/news', label: 'News', icon: Newspaper, end: false },
  { to: '/listen', label: 'Listen', icon: Headphones, end: false },
  { to: '/library', label: 'My Library', icon: Bookmark, end: false },
  { to: '/landing', label: 'Discover ELIO', icon: Info, end: false },
];

export function DesktopSidebar() {
  const { savedIds, collections } = useElio();

  return (
    <aside
      aria-label="Primary navigation"
      className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-[#FAF8F3] dark:bg-[#141916] border-r border-[#E5E3DA] dark:border-[#344239] px-4 py-6 justify-between transition-colors duration-150"
    >
      <div className="space-y-8">
        <div className="px-2">
          <NavLink
            to="/"
            className="inline-flex items-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#23483C] dark:focus-visible:outline-[#A8C9B1] rounded-lg"
            aria-label="ELIO Home"
          >
            <ElioLogo />
          </NavLink>
          <p className="mt-2 text-xs text-[#777970] dark:text-[#B0B9B1] leading-relaxed">
            Explore anything. Understand everything.
          </p>
        </div>

        <nav className="space-y-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `min-h-[44px] px-3 py-2.5 rounded-xl flex items-center justify-between text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23483C] dark:focus-visible:outline-[#A8C9B1] ${
                  isActive
                    ? 'bg-[#23483C] text-white dark:bg-[#A8C9B1] dark:text-[#141916] font-semibold'
                    : 'text-[#242822] dark:text-[#F1F3EF] hover:bg-[#E5EEE7]/70 dark:hover:bg-[#26312A] hover:text-[#23483C] dark:hover:text-[#A8C9B1]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span className="inline-flex items-center gap-3">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive
                          ? 'text-[#E9B965] dark:text-[#141916]'
                          : 'text-[#547D68] dark:text-[#8EB79A]'
                      }`}
                      aria-hidden="true"
                    />
                    <span>{label}</span>
                  </span>
                  {to === '/library' && (
                    <span
                      className={`text-xs font-mono tabular-nums ${
                        isActive
                          ? 'text-white/80 dark:text-[#141916]/80'
                          : 'text-[#777970] dark:text-[#B0B9B1]'
                      }`}
                    >
                      {savedIds.length}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="pt-4 border-t border-[#E5E3DA] dark:border-[#344239] px-2 space-y-2">
          <p className="text-xs font-semibold text-[#777970] dark:text-[#B0B9B1]">Collections</p>
          <ul className="space-y-1">
            {collections.slice(0, 3).map((col) => (
              <li key={col.id}>
                <NavLink
                  to="/library?tab=Collections"
                  className="min-h-[36px] py-1.5 flex items-center justify-between text-xs text-[#242822] dark:text-[#F1F3EF] hover:text-[#23483C] dark:hover:text-[#A8C9B1] transition-colors"
                >
                  <span className="truncate pr-2">{col.name}</span>
                  <span className="font-mono tabular-nums text-[#777970] dark:text-[#B0B9B1] shrink-0">
                    {col.itemIds.length}
                  </span>
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="pt-4 border-t border-[#E5E3DA] dark:border-[#344239] space-y-3">
        <div className="flex items-center justify-between px-2">
          <span className="text-xs text-[#777970] dark:text-[#B0B9B1]">Theme</span>
          <ThemeToggle />
        </div>
        <DemoModeIndicator />
      </div>
    </aside>
  );
}
