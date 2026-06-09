import { useEffect, useState } from 'react';
import { Link2, ChevronDown, ChevronRight, MessageSquare } from 'lucide-react';
import { useAppStore } from '../../stores';
import { Note } from '../../features/system/system.types';

interface BacklinksPanelProps {
    noteId: string;
}

export function BacklinksPanel({ noteId }: BacklinksPanelProps) {
    const [isOpen, setIsOpen] = useState(false);
    const backlinks = useAppStore((s) => s.backlinks);
    const loadBacklinks = useAppStore((s) => s.loadBacklinks);
    const notes = useAppStore((s) => s.notes);
    const setActiveNote = useAppStore((s) => s.setActiveNote);
    const setActiveView = useAppStore((s) => s.setActiveView);
    const currentNote = notes.find((n) => n.id === noteId);

    useEffect(() => {
        if (noteId) {
            loadBacklinks(noteId);
        }
    }, [noteId]);

    if (backlinks.length === 0) {
        return (
            <div className="flex items-center gap-1.5 text-xs text-ash/40">
                <Link2 size={12} />
                <span>0 backlinks</span>
            </div>
        );
    }

    const getSnippet = (content: string, targetTitle: string) => {
        if (!content) return '';
        const lines = content.split('\n');
        // Escape special regex chars in title
        const escapedTitle = targetTitle.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
        const regex = new RegExp(`\\[\\[${escapedTitle}(?:\\|.*?)?\\]\\]`, 'i');
        
        for (const line of lines) {
            if (regex.test(line)) {
                // Return trimmed line, truncate if extremely long
                const trimmed = line.trim();
                return trimmed.length > 100 ? trimmed.substring(0, 97) + '...' : trimmed;
            }
        }
        return '';
    };

    const handleBacklinkClick = (note: Note) => {
        setActiveNote(note);
        // Switch view depending on note type
        if (note.noteType === 'daily') {
            setActiveView('daily-notes');
        } else if (note.noteType === 'subject' && note.parentId) {
            setActiveView('academic');
            // Select the subject in store
            useAppStore.getState().setSelectedSubjectId(note.parentId);
        } else {
            // Default standalone
            // If standalone, we can remain in current view if parent supports standalone, or show in standalone page
            // For now, setting active note is enough for the active editor.
        }
    };

    return (
        <div className="flex flex-col gap-2 text-pearl">
            <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                className="flex items-center gap-1.5 text-xs text-indigo-400 hover:text-indigo-300 font-semibold interactive self-start"
            >
                {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                <Link2 size={12} />
                <span>{backlinks.length} backlink{backlinks.length > 1 ? 's' : ''} to this note</span>
            </button>

            {isOpen && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2">
                    {backlinks.map((link) => {
                        const snippet = currentNote ? getSnippet(link.content, currentNote.title) : '';
                        return (
                            <button
                                key={link.id}
                                type="button"
                                onClick={() => handleBacklinkClick(link)}
                                className="flex flex-col text-left p-3 rounded-lg border border-glass-border/30 bg-zinc-950/20 hover:bg-indigo-500/5 transition-all text-xs group interactive"
                            >
                                <div className="flex items-center justify-between font-bold text-pearl group-hover:text-indigo-300 mb-1">
                                    <span>{link.title}</span>
                                    <span className="text-[9px] px-1 bg-white/5 rounded text-ash/60 capitalize font-normal">
                                        {link.noteType}
                                    </span>
                                </div>
                                {snippet && (
                                    <div className="flex items-start gap-1.5 text-[10px] text-ash/50 italic leading-relaxed mt-1 font-mono">
                                        <MessageSquare size={10} className="mt-0.5 flex-shrink-0" />
                                        <span>{snippet}</span>
                                    </div>
                                )}
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
