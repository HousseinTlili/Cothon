import { useEffect, lazy, Suspense } from 'react';
import { useAppStore } from './stores';
import { invoke } from '@tauri-apps/api/core';
import { AppShell } from './components/layout/AppShell';
import { ExamsPage } from './features/academic/pages/ExamsPage';
import { MangaVaultPage } from './features/manga/pages/MangaVaultPage';
import { HybridCalendarPage } from './features/calendar/HybridCalendarPage';
import { ProjectsPage } from './features/projects/ProjectsPage';
import { SettingsPage } from './features/settings/SettingsPage';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { GlobalCaptureOverlay } from './features/capture/components/GlobalCaptureOverlay';
import { CaptureInboxPage } from './features/capture/pages/CaptureInboxPage';
import { TodoModule } from './features/todo/pages/TodoModule';
import { AIChatPage } from './features/ai/pages/AIChatPage';
import { MusicPlayerPage } from './features/music/pages/MusicPlayerPage';
import { PdfWorkspace } from './features/academic/workspace/PdfWorkspace';
import { BookVaultPage } from './features/books/pages/BookVaultPage';
import { AnimeVaultPage } from './features/anime/pages/AnimeVaultPage';
import { SeriesVaultPage } from './features/series/pages/SeriesVaultPage';
import { motion, AnimatePresence } from 'framer-motion';
import { moduleTransition } from './lib/animations';
import { TooltipProvider } from './components/ui/tooltip';
import { Loader2 } from 'lucide-react';

const CanvasPage = lazy(() => import('./features/canvas/CanvasPage'));
const KnowledgeGraphPage = lazy(() => import('./features/graph/KnowledgeGraphPage'));
const DailyNotePage = lazy(() => import('./features/daily-notes/DailyNotePage'));

function App() {
  const activeView = useAppStore((state) => state.activeView);
  const theme = useAppStore((state) => state.theme);
  const activePdf = useAppStore((state) => state.activePdf);
  const setActivePdf = useAppStore((state) => state.setActivePdf);

  // Apply root theme class for Tailwind (if needed beyond CSS vars)
  useEffect(() => {
    document.documentElement.className = theme;
  }, [theme]);

  // Clean up PDF workspace when switching pages
  useEffect(() => {
    setActivePdf(null);
  }, [activeView, setActivePdf]);

  // Startup sync - invoke resets
  const loadTodos = useAppStore(state => state.loadTodos);
  useEffect(() => {
    invoke('check_and_reset_todos')
      .then(() => loadTodos())
      .catch(console.error);

    // Ensure today's daily note exists
    const todayStr = new Date().toISOString().split('T')[0];
    invoke('get_or_create_daily_note', { date: todayStr })
      .catch(console.error);
  }, [loadTodos]);

  const renderView = () => {
    if (activePdf) {
      return <PdfWorkspace />;
    }
    switch (activeView) {
      case 'dashboard':
        return <DashboardPage />;
      case 'academic':
        return <ExamsPage />;
      case 'manga':
        return <MangaVaultPage />;
      case 'anime':
        return <AnimeVaultPage />;
      case 'series':
        return <SeriesVaultPage />;
      case 'books':
        return <BookVaultPage />;
      case 'calendar':
        return <HybridCalendarPage />;
      case 'projects':
        return <ProjectsPage />;
      case 'settings':
        return <SettingsPage />;
      case 'inbox':
        return <CaptureInboxPage />;
      case 'todos':
        return <TodoModule />;
      case 'ai-assistant':
        return <AIChatPage />;
      case 'music':
        return <MusicPlayerPage />;
      case 'canvas':
        return (
          <Suspense fallback={<div className="flex-1 flex items-center justify-center text-ash text-xs"><Loader2 className="animate-spin text-indigo-400" size={24} /></div>}>
            <CanvasPage />
          </Suspense>
        );
      case 'graph':
        return (
          <Suspense fallback={<div className="flex-1 flex items-center justify-center text-ash text-xs"><Loader2 className="animate-spin text-indigo-400" size={24} /></div>}>
            <KnowledgeGraphPage />
          </Suspense>
        );
      case 'daily-notes':
        return (
          <Suspense fallback={<div className="flex-1 flex items-center justify-center text-ash text-xs"><Loader2 className="animate-spin text-indigo-400" size={24} /></div>}>
            <DailyNotePage />
          </Suspense>
        );
      default:
        return <DashboardPage />;
    }
  };

  return (
    <TooltipProvider>
      <GlobalCaptureOverlay />
      <AppShell>
        <AnimatePresence mode="wait">
          <motion.div
            key={activeView}
            variants={moduleTransition}
            initial="initial"
            animate="animate"
            exit="exit"
            className="flex-1 h-full w-full overflow-hidden pb-0"
            style={{ willChange: "opacity, transform", contain: "layout" }}
          >
            {renderView()}
          </motion.div>
        </AnimatePresence>
      </AppShell>
    </TooltipProvider>
  );
}

export default App;
