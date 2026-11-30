import { Bookmark, Compass, Home, Mic, Newspaper, Sparkles, Volume2 } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useElio } from '../context/ElioContext.tsx';

export function MobileBottomNavigation() {
  const { voiceStatus, isPlayingAudio } = useElio();

  const isListening = voiceStatus === 'listening' || voiceStatus === 'user_speaking';
  const isProcessing = voiceStatus === 'processing';
  const isSpeaking = voiceStatus === 'speaking' || isPlayingAudio;
  const isVoiceReactive = isListening || isProcessing || isSpeaking;

  const sideTabsLeft = [
    { to: '/', label: 'Home', icon: Home, end: true },
    { to: '/explore', label: 'Explore', icon: Compass, end: false },
  ];

  const sideTabsRight = [
    { to: '/news', label: 'News', icon: Newspaper, end: false },
    { to: '/library', label: 'Library', icon: Bookmark, end: false },
  ];

  const renderTab = ({
    to,
    label,
    icon: Icon,
    end,
  }: {
    to: string;
    label: string;
    icon: typeof Home;
    end: boolean;
  }) => (
    <NavLink
      key={to}
      to={to}
      end={end}
      className={({ isActive }) =>
        `min-h-[56px] min-w-[44px] py-1.5 px-1 flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23483C] dark:focus-visible:outline-[#A8C9B1] ${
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
          <span className="text-[10px] sm:text-[11px] leading-tight tracking-tight">{label}</span>
        </>
      )}
    </NavLink>
  );

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#1D2520]/95 backdrop-blur-md border-t border-[#E5E3DA] dark:border-[#344239] pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-lg transition-colors duration-150"
    >
      <div className="grid grid-cols-5 items-end max-w-lg mx-auto px-2 pt-1">
        {sideTabsLeft.map(renderTab)}

        {/* Central Floating Voice Button */}
        <div className="flex flex-col items-center justify-end pb-1">
          <NavLink
            to="/voice"
            aria-label="Talk to ELIO Voice Mode"
            className="group relative -mt-5 flex flex-col items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#23483C] dark:focus-visible:outline-[#A8C9B1] rounded-full"
          >
            {({ isActive }) => (
              <>
                {isVoiceReactive && (
                  <span
                    aria-hidden="true"
                    className={`absolute -top-0.5 w-14 h-14 rounded-full border-2 ${
                      isListening
                        ? 'border-[#E9B965]/70 animate-ping'
                        : isSpeaking
                          ? 'border-[#547D68]/70 dark:border-[#8EB79A]/70 animate-pulse'
                          : 'border-[#E9B965]/50 animate-pulse'
                    }`}
                  />
                )}
                <span
                  className={`relative w-14 h-14 rounded-full flex items-center justify-center shadow-lg border-2 transition-transform duration-200 group-active:scale-95 ${
                    isActive
                      ? 'bg-[#1B382F] dark:bg-[#8EB79A] text-white dark:text-[#141916] border-[#E9B965]'
                      : isListening
                        ? 'bg-[#23483C] dark:bg-[#A8C9B1] text-white dark:text-[#141916] border-[#E9B965]'
                        : 'bg-[#23483C] dark:bg-[#A8C9B1] text-white dark:text-[#141916] border-[#FAF8F3] dark:border-[#141916]'
                  }`}
                >
                  {isProcessing ? (
                    <Sparkles className="w-6 h-6 animate-spin" aria-hidden="true" />
                  ) : isSpeaking ? (
                    <Volume2 className="w-6 h-6" aria-hidden="true" />
                  ) : (
                    <Mic className="w-6 h-6" aria-hidden="true" />
                  )}
                </span>
                <span
                  className={`mt-0.5 text-[10px] font-semibold tracking-tight ${
                    isActive
                      ? 'text-[#23483C] dark:text-[#A8C9B1]'
                      : 'text-[#242822] dark:text-[#F1F3EF]'
                  }`}
                >
                  {isListening
                    ? 'Listening'
                    : isSpeaking
                      ? 'Speaking'
                      : isProcessing
                        ? 'Thinking'
                        : 'Voice'}
                </span>
              </>
            )}
          </NavLink>
        </div>

        {sideTabsRight.map(renderTab)}
      </div>
    </nav>
  );
}
