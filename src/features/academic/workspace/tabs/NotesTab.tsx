import { useEffect, useState } from 'react';
import { BookOpen, Plus, Trash2, Edit3, X, Save, FileText } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { useAppStore } from '../../../../stores';
import { tauriApi } from '../../../../services/tauriApi';
import { SubjectNote } from '../workspace.types';
import { cn } from '../../../../lib/utils';
import { invoke } from '@tauri-apps/api/core';
import { EmptyState } from '../../../../components/ui/EmptyState';
import { Skeleton } from '../../../../components/ui/Skeleton';
import { toast } from 'sonner';
import { TemplatePickerModal } from '../../../../components/shared/TemplatePickerModal';

export function NotesTab() {
    const selectedSubjectId = useAppStore(s => s.selectedSubjectId);
    const [notes, setNotes] = useState<SubjectNote[]>([]);
    const [activeNote, setActiveNote] = useState<SubjectNote | null>(null);
    const [isEditing, setIsEditing] = useState(false);

    const [editTitle, setEditTitle] = useState('');
    const [editContent, setEditContent] = useState('');
    const [isLoading, setIsLoading] = useState(true);

    const loadNotes = async () => {
        if (!selectedSubjectId) return;
        setIsLoading(true);
        try {
            const data = await tauriApi.workspace.getNotes(selectedSubjectId);
            setNotes(data.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()));
        } catch (e) {
            console.error('Failed to load notes', e);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        loadNotes();
    }, [selectedSubjectId]);

    const [isPickerOpen, setIsPickerOpen] = useState(false);

    const handleCreateNew = () => {
        setIsPickerOpen(true);
    };

    const handleSelectTemplate = (content: string) => {
        setActiveNote(null);
        setEditTitle('New Note');
        setEditContent(content || '# Title\n\nWrite your markdown here...');
        setIsEditing(true);
    };

    const handleEdit = (note: SubjectNote) => {
        setActiveNote(note);
        setEditTitle(note.title);
        setEditContent(note.content);
        setIsEditing(true);
    };

    const handleSave = async () => {
        if (!selectedSubjectId) return;
        try {
            if (activeNote) {
                // Update existing note
                await tauriApi.workspace.updateNote(activeNote.id, editTitle, editContent);
            } else {
                // Create new note = +1 activity point
                await tauriApi.workspace.createNote(selectedSubjectId, editTitle, editContent);
                invoke('log_study_activity', {
                    subjectId: selectedSubjectId,
                    activityType: 'note',
                    points: 1,
                }).catch(console.error);
            }
            await loadNotes();
            setIsEditing(false);
            setActiveNote(null);
            toast.success('Note saved successfully');
        } catch (e) {
            console.error('Failed to save note', e);
            toast.error('Failed to save note');
        }
    };

    const handleDelete = async (e: React.MouseEvent, id: string) => {
        e.stopPropagation();
        try {
            await tauriApi.workspace.deleteNote(id);
            if (activeNote?.id === id) {
                setIsEditing(false);
                setActiveNote(null);
            }
            await loadNotes();
            toast.success('Note deleted');
        } catch (err) {
            console.error('Delete failed', err);
            toast.error('Failed to delete note');
        }
    };

    return (
        <div className="flex h-full gap-6 animate-fade-in pb-8">
            {/* LEFT PANE: Notes List */}
            <div className="w-1/3 flex flex-col glass-surface rounded-xl border border-glass-border overflow-hidden">
                <div className="p-4 border-b border-glass-border flex items-center justify-between bg-black/20">
                    <h3 className="font-display font-medium text-pearl flex items-center gap-2">
                        <BookOpen size={18} className="text-emerald-400" />
                        Notes
                    </h3>
                    <button
                        onClick={handleCreateNew}
                        className="p-1.5 hover:bg-white/10 rounded-lg text-ash hover:text-pearl transition-colors"
                        title="New Note"
                    >
                        <Plus size={18} />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto p-3 space-y-2 scrollbar-thin scrollbar-thumb-glass-border">
                    {isLoading ? (
                        <div className="space-y-3">
                            {[1, 2, 3].map(idx => (
                                <Skeleton key={idx} className="h-16 w-full rounded-lg" />
                            ))}
                        </div>
                    ) : notes.length === 0 ? (
                        <div className="py-8">
                            <EmptyState
                                icon={<BookOpen />}
                                title="No notes"
                                subtitle="Create your first note."
                                actionLabel="Create Note"
                                onAction={handleCreateNew}
                            />
                        </div>
                    ) : (
                        notes.map(n => (
                            <div
                                key={n.id}
                                onClick={() => {
                                    setActiveNote(n);
                                    setIsEditing(false);
                                }}
                                className={cn(
                                    "p-3 rounded-lg border transition-all cursor-pointer group flex items-start gap-3",
                                    activeNote?.id === n.id && !isEditing
                                        ? "bg-emerald-400/10 border-emerald-400/30 shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)]"
                                        : "bg-midnight/30 border-glass-border hover:bg-white/5 hover:border-white/10"
                                )}
                            >
                                <FileText size={16} className={cn(
                                    "mt-0.5 flex-shrink-0",
                                    activeNote?.id === n.id ? "text-emerald-400" : "text-ash/50"
                                )} />
                                <div className="flex-1 min-w-0">
                                    <h4 className={cn(
                                        "font-medium text-sm truncate mb-0.5 transition-colors",
                                        activeNote?.id === n.id ? "text-emerald-400" : "text-pearl"
                                    )}>{n.title}</h4>
                                    <p className="text-xs text-ash/60 line-clamp-1">{n.content.replace(/<[^>]*>?/gm, '')}</p>
                                    <span className="text-[10px] text-ash/40 mt-1.5 block">
                                        {new Date(n.updatedAt).toLocaleDateString()}
                                    </span>
                                </div>
                                <button
                                    onClick={(e) => handleDelete(e, n.id)}
                                    className="p-1 text-ash/30 hover:text-flame opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0"
                                    title="Delete Note"
                                >
                                    <Trash2 size={14} />
                                </button>
                            </div>
                        ))
                    )}
                </div>
            </div>

            {/* RIGHT PANE: Editor / Viewer */}
            <div className="flex-1 glass-surface rounded-xl border border-glass-border flex flex-col overflow-hidden bg-black/10">
                {!isEditing && !activeNote ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
                        <EmptyState
                            icon={<BookOpen />}
                            title="Subject Notes"
                            subtitle="Select a note from the list or create a new one to start writing in Markdown."
                            actionLabel="Create Note"
                            onAction={handleCreateNew}
                        />
                    </div>
                ) : isEditing ? (
                    <div className="flex-1 flex flex-col">
                        <div className="border-b border-glass-border p-4 bg-midnight/30 flex items-center justify-between">
                            <input
                                type="text"
                                value={editTitle}
                                onChange={(e) => setEditTitle(e.target.value)}
                                placeholder="Note Title..."
                                className="bg-transparent text-xl font-display font-bold text-pearl focus:outline-none flex-1 placeholder:text-ash/50"
                            />
                            <div className="flex gap-2">
                                <button
                                    onClick={() => {
                                        setIsEditing(false);
                                        if (!activeNote) setEditTitle('');
                                    }}
                                    className="p-2 text-ash hover:text-pearl hover:bg-white/5 rounded-lg transition-colors"
                                    title="Cancel"
                                >
                                    <X size={18} />
                                </button>
                                <button
                                    onClick={handleSave}
                                    className="flex items-center gap-2 px-4 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-deep rounded-lg text-sm font-semibold transition-colors shadow-glow-emerald interactive"
                                >
                                    <Save size={16} /> Save
                                </button>
                            </div>
                        </div>
                        <div className="flex-1 relative">
                            <textarea
                                value={editContent}
                                onChange={(e) => setEditContent(e.target.value)}
                                className="absolute inset-0 w-full h-full resize-none bg-transparent text-pearl p-6 focus:outline-none font-mono text-sm leading-relaxed scrollbar-thin"
                                placeholder="Write Markdown here..."
                            />
                        </div>
                    </div>
                ) : activeNote ? (
                    <div className="flex-1 flex flex-col">
                        <div className="border-b border-glass-border p-6 bg-midnight/30 flex items-center justify-between flex-shrink-0">
                            <div>
                                <h2 className="text-2xl font-display font-bold text-pearl mb-1">{activeNote.title}</h2>
                                <p className="text-xs text-ash/60">Last edited on {new Date(activeNote.updatedAt).toLocaleString()}</p>
                            </div>
                            <button
                                onClick={() => handleEdit(activeNote)}
                                className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 text-pearl rounded-lg text-sm transition-colors border border-glass-border interactive"
                            >
                                <Edit3 size={16} /> Edit
                            </button>
                        </div>
                        <div className="flex-1 overflow-y-auto p-8 prose prose-invert max-w-none prose-headings:font-display prose-headings:text-pearl prose-a:text-gold prose-a:no-underline hover:prose-a:underline prose-code:text-emerald-300 prose-code:bg-emerald-900/30 prose-code:px-1 prose-code:py-0.5 prose-code:rounded prose-pre:bg-deep prose-pre:border prose-pre:border-glass-border">
                            <ReactMarkdown>{activeNote.content}</ReactMarkdown>
                        </div>
                    </div>
                ) : null}
            </div>
            
            <TemplatePickerModal
                isOpen={isPickerOpen}
                onClose={() => setIsPickerOpen(false)}
                onSelect={handleSelectTemplate}
                category="note"
            />
        </div>
    );
}
