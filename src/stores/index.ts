import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { createUISlice, UISlice } from './uiSlice';
import { createAcademicSlice, AcademicSlice } from './academicSlice';
import { createProjectSlice, ProjectSlice } from './projectSlice';
import { createDashboardSlice, DashboardSlice } from './dashboardSlice';
import { createFocusSlice, FocusSlice } from './focusSlice';
import { createCaptureSlice, CaptureSlice } from './captureSlice';
import { createCommandSlice, CommandStore } from './commandSlice';
import { createTodoSlice, TodoSlice } from './todoSlice';
import { createMusicSlice, MusicSlice } from './musicSlice';
import { createBookSlice, BookSlice } from './bookSlice';
import { createNoteSlice, NoteSlice } from './noteSlice';
import { createCanvasSlice, CanvasSlice } from './canvasSlice';
import { createTemplateSlice, TemplateSlice } from './templateSlice';
import { createDailyNoteSlice, DailyNoteSlice } from './dailyNoteSlice';
import { createAiSlice, AiSlice } from './aiSlice';

export type AppStore = UISlice &
    AcademicSlice &
    ProjectSlice &
    DashboardSlice &
    FocusSlice &
    CaptureSlice &
    CommandStore &
    TodoSlice &
    MusicSlice &
    BookSlice &
    NoteSlice &
    CanvasSlice &
    TemplateSlice &
    DailyNoteSlice &
    AiSlice;

export const useAppStore = create<AppStore>()(
    persist(
        (...args) => ({
            ...createUISlice(...args),
            ...createAcademicSlice(...args),
            ...createProjectSlice(...args),
            ...createDashboardSlice(...args),
            ...createFocusSlice(...args),
            ...createCaptureSlice(...args),
            ...createCommandSlice(...args),
            ...createTodoSlice(...args),
            ...createMusicSlice(...args),
            ...createBookSlice(...args),
            ...createNoteSlice(...args),
            ...createCanvasSlice(...args),
            ...createTemplateSlice(...args),
            ...createDailyNoteSlice(...args),
            ...createAiSlice(...args),
        }),
        {
            name: 'cothon-ui-state',
            partialize: (state) => ({
                sidebarCollapsed: state.sidebarCollapsed,
                activeView: state.activeView,
                theme: state.theme,
                // Persist focus state so timer survives app reloads
                focusSessionId: state.focusSessionId,
                focusSubjectId: state.focusSubjectId,
                focusStatus: state.focusStatus,
                focusDuration: state.focusDuration,
                focusTimeRemaining: state.focusTimeRemaining,
                focusPomodoroCount: state.focusPomodoroCount,
                // Persist music preferences
                volume: state.volume,
                isMuted: state.isMuted,
                isShuffle: state.isShuffle,
                repeatMode: state.repeatMode,
                visibleSpaces: state.visibleSpaces,
                // Persist project timer state
                activeTimerProjectId: state.activeTimerProjectId,
                activeTimerStart: state.activeTimerStart,
                activeSessionId: state.activeSessionId,
                // Persist AI Assistant states
                aiCurrentConvId: state.aiCurrentConvId,
                aiHistoryOpen: state.aiHistoryOpen,
                aiInput: state.aiInput,
            }),
        }
    )
);

