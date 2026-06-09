import { useState, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import { Edit3, Eye, FileText, Sparkles } from 'lucide-react';
import { useAppStore } from '../../stores';
import { tauriApi } from '../../services/tauriApi';
import { parseFrontmatter, stringifyFrontmatter } from '../../utils/frontmatter';
import { MetadataPanel } from './MetadataPanel';
import { BacklinksPanel } from './BacklinksPanel';
import { cn } from '../../lib/utils';

interface MarkdownEditorProps {
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    noteId?: string;
    className?: string;
}

export function MarkdownEditor({
    value = '',
    onChange,
    placeholder = 'Write markdown here...',
    noteId,
    className,
}: MarkdownEditorProps) {
    const [mode, setMode] = useState<'edit' | 'preview'>('edit');
    const [bodyContent, setBodyContent] = useState('');
    const [metadata, setMetadata] = useState<{
        tags: string[];
        status: string;
        confidence: number;
        linkedSubject: string | null;
        reviewDate: string | null;
    }>({
        tags: [],
        status: 'draft',
        confidence: 1,
        linkedSubject: null,
        reviewDate: null,
    });

    const [hasFrontmatter, setHasFrontmatter] = useState(false);
    
    const [showWikiSuggestions, setShowWikiSuggestions] = useState(false);
    const [wikiSuggestions, setWikiSuggestions] = useState<any[]>([]);
    const [triggerIndex, setTriggerIndex] = useState(-1);
    
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const suggestionsRef = useRef<HTMLDivElement>(null);

    const notes = useAppStore((s) => s.notes);
    const loadNotes = useAppStore((s) => s.loadNotes);

    // Initial parse on load/value change
    useEffect(() => {
        const { data, content } = parseFrontmatter(value);
        setBodyContent(content);
        
        // Only set frontmatter active if it exists, or if a noteId is provided
        const exists = value.trim().startsWith('---') || !!noteId;
        setHasFrontmatter(exists);

        if (exists) {
            setMetadata({
                tags: data.tags || [],
                status: data.status || 'draft',
                confidence: data.confidence || 1,
                linkedSubject: data.linkedSubject || null,
                reviewDate: data.reviewDate || null,
            });
        }
    }, [noteId]);

    // Keep bodyContent synced with external value changes when not focused
    useEffect(() => {
        const { content } = parseFrontmatter(value);
        if (textareaRef.current !== document.activeElement) {
            setBodyContent(content);
        }
    }, [value]);

    useEffect(() => {
        loadNotes();
    }, []);

    // Autocomplete list click-outside listener
    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (suggestionsRef.current && !suggestionsRef.current.contains(event.target as Node)) {
                setShowWikiSuggestions(false);
            }
        }
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Combine metadata and body to fire onChange
    const handleUpdate = (
        updatedBody: string,
        updatedMeta: typeof metadata,
        metaActive: boolean
    ) => {
        setBodyContent(updatedBody);
        setMetadata(updatedMeta);
        
        let newValue = updatedBody;
        if (metaActive) {
            newValue = stringifyFrontmatter(updatedBody, updatedMeta);
        }
        onChange(newValue);

        // If noteId is set, sync metadata with database immediately
        if (noteId && metaActive) {
            tauriApi.note.saveMetadata(
                noteId,
                JSON.stringify(updatedMeta.tags),
                updatedMeta.status,
                updatedMeta.confidence,
                updatedMeta.linkedSubject || undefined,
                updatedMeta.reviewDate || undefined
            ).catch((err) => console.error('Failed to save note metadata in DB:', err));
        }
    };

    // Auto-complete wiki links
    const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
        const val = e.target.value;
        const selStart = e.target.selectionStart;
        setBodyContent(val);
        handleUpdate(val, metadata, hasFrontmatter);

        // Detect [[ symbol before cursor
        const textBeforeCursor = val.substring(0, selStart);
        const lastDoubleBracket = textBeforeCursor.lastIndexOf('[[');
        
        if (lastDoubleBracket !== -1 && lastDoubleBracket >= textBeforeCursor.lastIndexOf(']]')) {
            const query = textBeforeCursor.substring(lastDoubleBracket + 2);
            // Verify there is no newline or pipe symbol inside the query
            if (!query.includes('\n') && !query.includes('|')) {
                setTriggerIndex(lastDoubleBracket);
                setShowWikiSuggestions(true);
                
                // Filter note suggestions
                const filtered = notes.filter((n) =>
                    n.title.toLowerCase().includes(query.toLowerCase()) && 
                    n.id !== noteId
                );
                setWikiSuggestions(filtered.slice(0, 5));
                return;
            }
        }
        setShowWikiSuggestions(false);
    };

    const selectWikiSuggestion = (title: string) => {
        if (!textareaRef.current) return;
        const val = bodyContent;
        const selStart = textareaRef.current.selectionStart;
        const before = val.substring(0, triggerIndex);
        const after = val.substring(selStart);
        
        const completedLink = `[[${title}]]`;
        const nextContent = before + completedLink + after;
        
        handleUpdate(nextContent, metadata, hasFrontmatter);
        setShowWikiSuggestions(false);

        // Re-focus and set cursor position after completed link
        setTimeout(() => {
            if (textareaRef.current) {
                textareaRef.current.focus();
                const newPos = triggerIndex + completedLink.length;
                textareaRef.current.setSelectionRange(newPos, newPos);
            }
        }, 50);
    };

    return (
        <div className={cn("flex flex-col h-full bg-transparent", className)}>
            {/* Toolbar row */}
            <div className="flex items-center justify-between p-3 border border-glass-border/40 bg-zinc-900/40 backdrop-blur rounded-t-xl select-none flex-shrink-0">
                <div className="flex items-center gap-1">
                    <button
                        type="button"
                        onClick={() => setMode('edit')}
                        className={cn(
                            "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all interactive",
                            mode === 'edit'
                                ? "bg-white/10 text-pearl shadow-inner"
                                : "text-ash/60 hover:text-pearl hover:bg-white/5"
                        )}
                    >
                        <Edit3 size={14} /> Write
                    </button>
                    <button
                        type="button"
                        onClick={() => setMode('preview')}
                        className={cn(
                            "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all interactive",
                            mode === 'preview'
                                ? "bg-white/10 text-pearl shadow-inner"
                                : "text-ash/60 hover:text-pearl hover:bg-white/5"
                        )}
                    >
                        <Eye size={14} /> Preview
                    </button>
                </div>

                <div className="flex items-center gap-2">
                    {/* Frontmatter Toggle Button */}
                    <button
                        type="button"
                        onClick={() => {
                            const nextState = !hasFrontmatter;
                            setHasFrontmatter(nextState);
                            handleUpdate(bodyContent, metadata, nextState);
                        }}
                        className={cn(
                            "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all interactive",
                            hasFrontmatter
                                ? "bg-indigo-500/10 border-indigo-500/30 text-indigo-300"
                                : "border-glass-border text-ash/60 hover:text-pearl hover:bg-white/5"
                        )}
                    >
                        <Sparkles size={12} /> Properties
                    </button>
                </div>
            </div>

            {/* Editor Body */}
            <div className="flex-1 flex flex-col min-h-0 border-x border-b border-glass-border/40 bg-midnight/10 rounded-b-xl overflow-hidden relative">
                {/* Properties panel at top inside scrollable container or fixed top */}
                {hasFrontmatter && (
                    <div className="p-3 border-b border-glass-border/30 bg-zinc-950/20 flex-shrink-0">
                        <MetadataPanel
                            tags={metadata.tags}
                            status={metadata.status}
                            confidence={metadata.confidence}
                            linkedSubject={metadata.linkedSubject}
                            reviewDate={metadata.reviewDate}
                            onChange={(updated) => handleUpdate(bodyContent, updated, hasFrontmatter)}
                        />
                    </div>
                )}

                {/* Main writing/preview panel */}
                <div className="flex-1 relative overflow-y-auto scrollbar-thin flex flex-col">
                    {mode === 'edit' ? (
                        <div className="flex-1 relative flex flex-col p-4">
                            <textarea
                                ref={textareaRef}
                                value={bodyContent}
                                onChange={handleTextareaChange}
                                placeholder={placeholder}
                                className="flex-1 w-full min-h-[300px] resize-none bg-transparent text-pearl focus:outline-none font-mono text-sm leading-relaxed p-2"
                            />
                            
                            {/* Wiki Link Suggestions Dropdown */}
                            {showWikiSuggestions && wikiSuggestions.length > 0 && (
                                <div
                                    ref={suggestionsRef}
                                    className="absolute bottom-4 left-6 w-64 bg-zinc-950 border border-glass-border rounded-xl shadow-2xl z-50 overflow-hidden backdrop-blur-md"
                                >
                                    <div className="p-2 border-b border-glass-border/40 bg-white/5 flex items-center gap-1.5">
                                        <FileText size={12} className="text-indigo-400" />
                                        <span className="text-[10px] font-semibold text-ash/60 uppercase tracking-wider">Link existing note</span>
                                    </div>
                                    <div className="max-h-40 overflow-y-auto scrollbar-thin">
                                        {wikiSuggestions.map((note) => (
                                            <button
                                                key={note.id}
                                                type="button"
                                                onClick={() => selectWikiSuggestion(note.title)}
                                                className="w-full text-left py-2 px-3 hover:bg-indigo-500/20 text-pearl text-xs font-medium transition-colors border-b border-glass-border/20 last:border-0"
                                            >
                                                {note.title}
                                                {note.noteType && (
                                                    <span className="ml-2 text-[9px] px-1 bg-white/5 rounded text-ash/60 capitalize">
                                                        {note.noteType}
                                                    </span>
                                                )}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="flex-1 p-6 prose prose-invert max-w-none prose-headings:font-display prose-headings:text-pearl prose-a:text-gold prose-a:no-underline hover:prose-a:underline prose-code:text-emerald-300 prose-code:bg-emerald-900/30 prose-code:px-1 prose-code:py-0.5 prose-code:rounded prose-pre:bg-deep prose-pre:border prose-pre:border-glass-border leading-relaxed">
                            {bodyContent ? (
                                <ReactMarkdown>{bodyContent}</ReactMarkdown>
                            ) : (
                                <span className="text-ash/40 italic">Nothing to preview.</span>
                            )}
                        </div>
                    )}
                </div>

                {/* Backlinks panel at the bottom of the editor */}
                {noteId && (
                    <div className="border-t border-glass-border/30 bg-zinc-950/20 p-4">
                        <BacklinksPanel noteId={noteId} />
                    </div>
                )}
            </div>
        </div>
    );
}
