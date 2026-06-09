import { StateCreator } from 'zustand';
import {
    Subject, SubjectInput,
    Exam, ExamInput,
    TimetableSlot, TimetableSlotInput,
} from '../features/academic/academic.types';
import { SubjectFile } from '../features/academic/workspace/workspace.types';
import { tauriApi } from '../services/tauriApi';

export interface AcademicSlice {
    // State
    subjects: Subject[];
    exams: Exam[];
    timetableSlots: TimetableSlot[];
    isLoadingAcademic: boolean;
    selectedSubjectId: string | null;
    activePdf: SubjectFile | null;

    // Subject actions
    setSelectedSubjectId: (id: string | null) => void;
    setActivePdf: (file: SubjectFile | null) => void;
    fetchSubjects: () => Promise<void>;
    addSubject: (input: SubjectInput) => Promise<void>;
    updateSubject: (id: string, input: SubjectInput) => Promise<void>;
    deleteSubject: (id: string) => Promise<void>;

    // Exam actions
    fetchExams: () => Promise<void>;
    addExam: (input: ExamInput) => Promise<void>;
    deleteExam: (id: string) => Promise<void>;

    // Timetable actions
    fetchTimetableSlots: () => Promise<void>;
    addTimetableSlot: (input: TimetableSlotInput) => Promise<void>;
    deleteTimetableSlot: (id: string) => Promise<void>;
}

export const createAcademicSlice: StateCreator<AcademicSlice, [], [], AcademicSlice> = (set) => ({
    subjects: [],
    exams: [],
    timetableSlots: [],
    isLoadingAcademic: false,
    selectedSubjectId: null,
    activePdf: null,

    // ── Subjects ──────────────────────────────────────────────────────────────
    setSelectedSubjectId: (id) => set({ selectedSubjectId: id }),
    setActivePdf: (file) => set({ activePdf: file }),

    fetchSubjects: async () => {
        set({ isLoadingAcademic: true });
        try {
            const subjects = await tauriApi.academic.getSubjects();
            set({ subjects });
        } catch (e) {
            console.error('fetchSubjects', e);
        } finally {
            set({ isLoadingAcademic: false });
        }
    },

    addSubject: async (input) => {
        const newSubject = await tauriApi.academic.addSubject(input);
        set((s) => ({ subjects: [...s.subjects, newSubject] }));
    },

    updateSubject: async (id, input) => {
        const updated = await tauriApi.academic.updateSubject(id, input);
        set((s) => ({ subjects: s.subjects.map((x) => (x.id === id ? updated : x)) }));
    },

    deleteSubject: async (id) => {
        await tauriApi.academic.deleteSubject(id);
        set((s) => ({ subjects: s.subjects.filter((x) => x.id !== id) }));
    },

    // ── Exams ──────────────────────────────────────────────────────────────────
    fetchExams: async () => {
        set({ isLoadingAcademic: true });
        try {
            const exams = await tauriApi.academic.getExams();
            set({ exams });
        } catch (e) {
            console.error('fetchExams', e);
        } finally {
            set({ isLoadingAcademic: false });
        }
    },

    addExam: async (input) => {
        try {
            const newExam = await tauriApi.academic.addExam(input);
            set((s) => ({ exams: [...s.exams, newExam] }));
        } catch (e) {
            console.error('addExam error:', e);
            throw e; // propagate so forms can show the error
        }
    },

    deleteExam: async (id) => {
        await tauriApi.academic.deleteExam(id);
        set((s) => ({ exams: s.exams.filter((x) => x.id !== id) }));
    },

    // ── Timetable ─────────────────────────────────────────────────────────────
    fetchTimetableSlots: async () => {
        try {
            const slots = await tauriApi.timetable.getSlots();
            set({ timetableSlots: slots });
        } catch (e) {
            console.error('fetchTimetableSlots', e);
        }
    },

    addTimetableSlot: async (input) => {
        const slot = await tauriApi.timetable.addSlot(input);
        set((s) => ({ timetableSlots: [...s.timetableSlots, slot] }));
    },

    deleteTimetableSlot: async (id) => {
        await tauriApi.timetable.deleteSlot(id);
        set((s) => ({ timetableSlots: s.timetableSlots.filter((x) => x.id !== id) }));
    },
});
