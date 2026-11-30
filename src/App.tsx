import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppLayout } from './components/AppLayout.tsx';
import { ElioProvider } from './context/ElioContext.tsx';
import { ThemeProvider } from './context/ThemeContext.tsx';
import { ExplorePage } from './pages/ExplorePage.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { LandingPage } from './pages/LandingPage.tsx';
import { LibraryPage } from './pages/LibraryPage.tsx';
import { ListenPage } from './pages/ListenPage.tsx';
import { NewsPage } from './pages/NewsPage.tsx';
import { VoicePage } from './pages/VoicePage.tsx';

function getPageTitle(pathname: string): string {
  switch (pathname) {
    case '/voice':
      return 'Voice Mode';
    case '/explore':
      return 'Explore';
    case '/news':
      return 'News';
    case '/listen':
      return 'Listen';
    case '/library':
      return 'My Library';
    case '/landing':
    case '/about':
      return 'About ELIO';
    default:
      return 'Home';
  }
}

function ElioShell() {
  const location = useLocation();
  const isLanding = location.pathname === '/landing' || location.pathname === '/about';
  const isVoice = location.pathname === '/voice';

  if (isLanding || isVoice) {
    return (
      <Routes>
        <Route path="/landing" element={<LandingPage />} />
        <Route path="/about" element={<LandingPage />} />
        <Route path="/voice" element={<VoicePage />} />
      </Routes>
    );
  }

  return (
    <AppLayout pageTitle={getPageTitle(location.pathname)}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/voice" element={<VoicePage />} />
        <Route path="/explore" element={<ExplorePage />} />
        <Route path="/news" element={<NewsPage />} />
        <Route path="/listen" element={<ListenPage />} />
        <Route path="/library" element={<LibraryPage />} />
        <Route path="/landing" element={<LandingPage />} />
        <Route path="/about" element={<LandingPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppLayout>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <ElioProvider>
          <ElioShell />
        </ElioProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}
