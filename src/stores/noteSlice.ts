import { StateCreator } from 'zustand';
import { tauriApi } from '../services/tauriApi';
import { Note, NoteInput, NoteMetadata, GraphData } from '../features/system/system.types';

export interface NoteSlice {
    notes: Note[];
    activeNote: Note | null;
    noteSearchResults: Note[];
    isLoadingNotes: boolean;
    graphData: GraphData | null;
    backlinks: Note[];
    noteMetadata: NoteMetadata | null;
    allTags: string[];
    tagFilter: string[];
    
    loadNotes: (noteType?: string, parentId?: string) => Promise<void>;
    createNote: (input: NoteInput) => Promise<Note>;
    updateNote: (id: string, title: string, content: string) => Promise<void>;
    deleteNote: (id: string) => Promise<void>;
    searchNotes: (query: string) => Promise<void>;
    setActiveNote: (note: Note | null) => void;
    loadGraphData: () => Promise<void>;
    loadBacklinks: (noteId: string) => Promise<void>;
    syncNoteLinks: (noteId: string, content: string) => Promise<void>;
    loadNoteMetadata: (noteId: string) => Promise<void>;
    saveNoteMetadata: (noteId: string, tags: string[], status: string, confidence: number, linkedSubject?: string, reviewDate?: string) => Promise<void>;
    loadAllTags: () => Promise<void>;
    setTagFilter: (tags: string[]) => void;
}

export const createNoteSlice: StateCreator<NoteSlice, [], [], NoteSlice> = (set, get) => ({
    notes: [],
    activeNote: null,
    noteSearchResults: [],
    isLoadingNotes: false,
    graphData: null,
    backlinks: [],
    noteMetadata: null,
    allTags: [],
    tagFilter: [],

    loadNotes: async (noteType, parentId) => {
        set({ isLoadingNotes: true });
        try {
            const list = await tauriApi.note.getAll(noteType, parentId);
            set({ notes: list });
        } catch (e) {
            console.error('Failed to load notes:', e);
        } finally {
            set({ isLoadingNotes: false });
        }
    },

    createNote: async (input) => {
        try {
            const note = await tauriApi.note.create(input);
            set((s) => ({ notes: [note, ...s.notes], activeNote: note }));
            return note;
        } catch (e) {
            console.error('Failed to create note:', e);
            throw e;
        }
    },

    updateNote: async (id, title, content) => {
        try {
            const updated = await tauriApi.note.update(id, title, content);
            set((s) => ({
                notes: s.notes.map((n) => (n.id === id ? updated : n)),
                activeNote: s.activeNote?.id === id ? updated : s.activeNote,
            }));
            // Automatically sync links when a note is updated
            await tauriApi.note.syncLinks(id, content);
        } catch (e) {
            console.error('Failed to update note:', e);
        }
    },

    deleteNote: async (id) => {
        try {
            await tauriApi.note.delete(id);
            set((s) => ({
                notes: s.notes.filter((n) => n.id !== id),
                activeNote: s.activeNote?.id === id ? null : s.activeNote,
            }));
        } catch (e) {
            console.error('Failed to delete note:', e);
        }
    },

    searchNotes: async (query) => {
        if (!query.trim()) {
            set({ noteSearchResults: [] });
            return;
        }
        try {
            const results = await tauriApi.note.search(query);
            set({ noteSearchResults: results });
        } catch (e) {
            console.error('Failed to search notes:', e);
        }
    },

    setActiveNote: (note) => set({ activeNote: note }),

    loadGraphData: async () => {
        try {
            const data = await tauriApi.note.getGraphData();
            set({ graphData: data });
        } catch (e) {
            console.error('Failed to load graph data:', e);
        }
    },

    loadBacklinks: async (noteId) => {
        try {
            const links = await tauriApi.note.getBacklinks(noteId);
            set({ backlinks: links });
        } catch (e) {
            console.error('Failed to load backlinks:', e);
        }
    },

    syncNoteLinks: async (noteId, content) => {
        try {
            await tauriApi.note.syncLinks(noteId, content);
        } catch (e) {
            console.error('Failed to sync note links:', e);
        }
    },

    loadNoteMetadata: async (noteId) => {
        try {
            const metadata = await tauriApi.note.getMetadata(noteId);
            set({ noteMetadata: metadata });
        } catch (e) {
            console.error('Failed to load note metadata:', e);
        }
    },

    saveNoteMetadata: async (noteId, tags, status, confidence, linkedSubject, reviewDate) => {
        try {
            const tagsString = JSON.stringify(tags);
            await tauriApi.note.saveMetadata(noteId, tagsString, status, confidence, linkedSubject, reviewDate);
            // Refresh current metadata in state
            const metadata = await tauriApi.note.getMetadata(noteId);
            set({ noteMetadata: metadata });
            // Refresh tags catalog
            get().loadAllTags();
        } catch (e) {
            console.error('Failed to save note metadata:', e);
        }
    },

    loadAllTags: async () => {
        try {
            const tags = await tauriApi.note.getAllTags();
            set({ allTags: tags });
        } catch (e) {
            console.error('Failed to load all tags:', e);
        }
    },

    setTagFilter: (tags) => set({ tagFilter: tags }),
});
