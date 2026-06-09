import { invoke } from '@tauri-apps/api/core';
import {
    Subject, SubjectInput,
    Exam, ExamInput,
    TimetableSlot, TimetableSlotInput,
} from '../features/academic/academic.types';
import { Manga, MangaInput } from '../features/manga/manga.types';
import {
    Note, NoteInput, NoteMetadata,
    Canvas, CanvasInput,
    Template, TemplateInput,
    DailyNoteHeader, GraphData
} from '../features/system/system.types';

export const tauriApi = {
    academic: {
        getSubjects: () => invoke<Subject[]>('get_subjects'),
        addSubject: (input: SubjectInput) => invoke<Subject>('add_subject', { input }),
        updateSubject: (id: string, input: SubjectInput) => invoke<Subject>('update_subject', { id, input }),
        deleteSubject: (id: string) => invoke<void>('delete_subject', { id }),

        getExams: () => invoke<Exam[]>('get_exams'),
        addExam: (input: ExamInput) => invoke<Exam>('add_exam', { input }),
        deleteExam: (id: string) => invoke<void>('delete_exam', { id }),
    },
    timetable: {
        getSlots: () => invoke<TimetableSlot[]>('get_timetable_slots'),
        addSlot: (input: TimetableSlotInput) => invoke<TimetableSlot>('add_timetable_slot', { input }),
        deleteSlot: (id: string) => invoke<void>('delete_timetable_slot', { id }),
    },
    manga: {
        getAll: () => invoke<Manga[]>('get_manga_list'),
        add: (input: MangaInput) => invoke<Manga>('add_manga', { input }),
        updateProgress: (id: string, chapter: number, volume: number) =>
            invoke<Manga>('update_manga_progress', { id, chapter, volume }),
        updateStatus: (id: string, status: string) =>
            invoke<Manga>('update_manga_status', { id, status }),
        remove: (id: string) => invoke<void>('delete_manga', { id }),
    },
    workspace: {
        getFiles: (subjectId: string) => invoke<any[]>('get_subject_files', { subjectId }),
        addFile: (subjectId: string, fileName: string, sourcePath: string, category: string) =>
            invoke<any>('add_subject_file', { subjectId, fileName, sourcePath, category }),
        deleteFile: (id: string) => invoke<void>('delete_subject_file', { id }),

        getNotes: (subjectId: string) => invoke<any[]>('get_subject_notes', { subjectId }),
        getNote: (id: string) => invoke<any>('get_subject_note', { id }),
        createNote: (subjectId: string, title: string, content: string) =>
            invoke<any>('create_subject_note', { subjectId, title, content }),
        updateNote: (id: string, title: string, content: string) =>
            invoke<any>('update_subject_note', { id, title, content }),
        deleteNote: (id: string) => invoke<void>('delete_subject_note', { id }),

        getRevisions: (subjectId: string) => invoke<any[]>('get_subject_revisions', { subjectId }),
        generatePlan: (subjectId: string, examDate: string, difficulty: number) =>
            invoke<any[]>('generate_smart_study_plan', { subjectId, examDate, difficulty }),
        discardPlan: (subjectId: string) => invoke<void>('discard_study_plan', { subjectId }),
    },
    focus: {
        startSession: (subjectId: string, duration: number) =>
            invoke<string>('start_focus_session', { subjectId, duration }),
        finishSession: (id: string, status: 'completed' | 'cancelled') =>
            invoke<void>('finish_focus_session', { id, status }),
        getHistory: () => invoke<any[]>('get_focus_history'),
    },
    capture: {
        createItem: (text: string, itemType: string) => invoke<any>('create_capture_item', { text, itemType }),
        getItems: () => invoke<any[]>('get_capture_items'),
        deleteItem: (id: string) => invoke<void>('delete_capture_item', { id }),
        markTriaged: (id: string) => invoke<void>('mark_triaged', { id }),
    },
    note: {
        getAll: (noteType?: string, parentId?: string) => invoke<Note[]>('get_notes', { noteType, parentId }),
        get: (id: string) => invoke<Note>('get_note', { id }),
        create: (input: NoteInput) => invoke<Note>('create_note', { input }),
        update: (id: string, title: string, content: string) => invoke<Note>('update_note', { id, title, content }),
        delete: (id: string) => invoke<void>('delete_note', { id }),
        search: (query: string) => invoke<Note[]>('search_notes', { query }),
        syncLinks: (noteId: string, content: string) => invoke<void>('sync_note_links', { noteId, content }),
        getBacklinks: (noteId: string) => invoke<Note[]>('get_backlinks', { noteId }),
        getForwardLinks: (noteId: string) => invoke<Note[]>('get_forward_links', { noteId }),
        getGraphData: () => invoke<GraphData>('get_graph_data'),
        resolveWikiLink: (title: string) => invoke<Note | null>('resolve_wiki_link', { title }),
        saveMetadata: (noteId: string, tags: string, status: string, confidence: number, linkedSubject?: string, reviewDate?: string) =>
            invoke<void>('save_note_metadata', { noteId, tags, status, confidence, linkedSubject, reviewDate }),
        getMetadata: (noteId: string) => invoke<NoteMetadata | null>('get_note_metadata', { noteId }),
        searchByTag: (tag: string) => invoke<Note[]>('search_notes_by_tag', { tag }),
        searchByStatus: (status: string) => invoke<Note[]>('search_notes_by_status', { status }),
        getAllTags: () => invoke<string[]>('get_all_tags'),
    },
    dailyNote: {
        getOrCreate: (date: string) => invoke<Note>('get_or_create_daily_note', { date }),
        getRange: (startDate: string, endDate: string) => invoke<Note[]>('get_daily_notes_range', { startDate, endDate }),
        getHeaderData: (date: string) => invoke<DailyNoteHeader>('get_daily_note_header_data', { date }),
    },
    canvas: {
        getAll: (parentType?: string, parentId?: string) => invoke<Canvas[]>('get_canvases', { parentType, parentId }),
        get: (id: string) => invoke<Canvas>('get_canvas', { id }),
        create: (input: CanvasInput) => invoke<Canvas>('create_canvas', { input }),
        update: (id: string, name: string, canvasData: string) => invoke<void>('update_canvas', { id, name, canvasData }),
        delete: (id: string) => invoke<void>('delete_canvas', { id }),
    },
    template: {
        getAll: (category?: string) => invoke<Template[]>('get_templates', { category }),
        get: (id: string) => invoke<Template>('get_template', { id }),
        create: (input: TemplateInput) => invoke<Template>('create_template', { input }),
        update: (id: string, name: string, category: string, markdownBody: string) =>
            invoke<void>('update_template', { id, name, category, markdownBody }),
        delete: (id: string) => invoke<void>('delete_template', { id }),
    }
};
