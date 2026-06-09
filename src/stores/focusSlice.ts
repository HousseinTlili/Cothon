import { StateCreator } from 'zustand';
import { FocusStatus } from '../features/focus/focus.types';

export interface FocusSlice {
    focusSessionId: string | null;
    focusSubjectId: string | null;
    focusStatus: FocusStatus;
    focusDuration: number; // original duration in minutes
    focusTimeRemaining: number; // in seconds
    focusPomodoroCount: number; // track number of sessions for long break logic

    setFocusState: (updates: Partial<Pick<FocusSlice, 'focusSessionId' | 'focusSubjectId' | 'focusStatus' | 'focusDuration' | 'focusTimeRemaining' | 'focusPomodoroCount'>>) => void;
    resetFocus: () => void;
}

export const createFocusSlice: StateCreator<FocusSlice> = (set) => ({
    focusSessionId: null,
    focusSubjectId: null,
    focusStatus: 'idle',
    focusDuration: 25,
    focusTimeRemaining: 25 * 60,
    focusPomodoroCount: 0,

    setFocusState: (updates) => set((state) => ({ ...state, ...updates })),

    resetFocus: () => set({
        focusSessionId: null,
        focusSubjectId: null,
        focusStatus: 'idle',
        focusDuration: 25,
        focusTimeRemaining: 25 * 60,
    })
});
