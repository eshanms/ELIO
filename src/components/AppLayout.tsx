import React from 'react';
import { AiAssistantModal } from './AiAssistantModal.tsx';
import { DesktopSidebar } from './DesktopSidebar.tsx';
import { DetailReaderModal } from './DetailReaderModal.tsx';
import { Header } from './Header.tsx';
import { MobileBottomNavigation } from './MobileBottomNavigation.tsx';
import { ToastContainer } from './ToastContainer.tsx';

interface AppLayoutProps {
  pageTitle?: string;
  children: React.ReactNode;
}

export function AppLayout({ pageTitle, children }: AppLayoutProps) {
  return (
    <div className="min-h-screen bg-[#FAF8F3] dark:bg-[#141916] text-[#242822] dark:text-[#F1F3EF] flex overflow-x-hidden transition-colors duration-150">
      <DesktopSidebar />

      <div className="flex-1 min-w-0 flex flex-col">
        <Header pageTitle={pageTitle} />

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-8 pb-28 lg:pb-12">
          {children}
        </main>

        <footer className="hidden lg:block border-t border-[#E5E3DA] dark:border-[#344239] py-5 px-10 text-xs text-[#777970] dark:text-[#B0B9B1]">
          <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
            <span>ELIO · Explore anything. Understand everything.</span>
            <span>Phase 2.8 · Multi-Source Discovery · Real Browser Speech · Voice-First Learning</span>
          </div>
        </footer>
      </div>

      <MobileBottomNavigation />
      <DetailReaderModal />
      <AiAssistantModal />
      <ToastContainer />
    </div>
  );
}
