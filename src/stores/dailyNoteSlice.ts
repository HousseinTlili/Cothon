import { StateCreator } from 'zustand';
import { addDays, format, parseISO } from 'date-fns';
import { tauriApi } from '../services/tauriApi';
import { Note, DailyNoteHeader } from '../features/system/system.types';

export interface DailyNoteSlice {
    currentDailyNote: Note | null;
    dailyNoteDate: string;
    headerData: DailyNoteHeader | null;
    isLoadingDailyNote: boolean;
    
    loadDailyNote: (date: string) => Promise<void>;
    saveDailyNote: (content: string) => Promise<void>;
    navigateDay: (offset: -1 | 0 | 1) => void;
}

export const createDailyNoteSlice: StateCreator<DailyNoteSlice, [], [], DailyNoteSlice> = (set, get) => ({
    currentDailyNote: null,
    dailyNoteDate: format(new Date(), 'yyyy-MM-dd'),
    headerData: null,
    isLoadingDailyNote: false,

    loadDailyNote: async (date) => {
        set({ isLoadingDailyNote: true, dailyNoteDate: date });
        try {
            const note = await tauriApi.dailyNote.getOrCreate(date);
            const header = await tauriApi.dailyNote.getHeaderData(date);
            set({ currentDailyNote: note, headerData: header });
        } catch (e) {
            console.error('Failed to load daily note:', e);
        } finally {
            set({ isLoadingDailyNote: false });
        }
    },

    saveDailyNote: async (content) => {
        const current = get().currentDailyNote;
        if (!current) return;
        try {
            const updated = await tauriApi.note.update(current.id, current.title, content);
            set({ currentDailyNote: updated });
        } catch (e) {
            console.error('Failed to save daily note:', e);
        }
    },

    navigateDay: (offset) => {
        if (offset === 0) {
            const todayStr = format(new Date(), 'yyyy-MM-dd');
            get().loadDailyNote(todayStr);
            return;
        }
        try {
            const currentDate = parseISO(get().dailyNoteDate);
            const newDate = addDays(currentDate, offset);
            const newDateStr = format(newDate, 'yyyy-MM-dd');
            get().loadDailyNote(newDateStr);
        } catch (e) {
            console.error('Failed to navigate days:', e);
        }
    },
});
