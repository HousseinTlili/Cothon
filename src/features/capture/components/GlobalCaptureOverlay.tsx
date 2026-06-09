import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Inbox, CheckSquare, Calendar, StickyNote, BookOpen, Send } from 'lucide-react';
import { useAppStore } from '../../../stores';
import { CaptureType } from '../capture.types';
import { invoke } from '@tauri-apps/api/core';
import { toast } from 'sonner';

const TYPES: { type: CaptureType; icon: any; label: string; color: string }[] = [
    { type: 'inbox', icon: Inbox, label: 'Inbox', color: 'text-ash' },
    { type: 'task', icon: CheckSquare, label: 'Task', color: 'text-emerald-400' },
    { type: 'event', icon: Calendar, label: 'Event', color: 'text-blue-400' },
    { type: 'note', icon: StickyNote, label: 'Note', color: 'text-flame' },
    { type: 'revision', icon: BookOpen, label: 'Revision', color: 'text-amber-400' },
];

export function GlobalCaptureOverlay() {
    const isCaptureOpen = useAppStore(s => s.isCaptureOpen);
    const closeCapture = useAppStore(s => s.closeCapture);
    const openCapture = useAppStore(s => s.openCapture);
    const addCaptureItem = useAppStore(s => s.addCaptureItem);

    const [text, setText] = useState('');
    const [selectedType, setSelectedType] = useState<CaptureType>('inbox');
    const inputRef = useRef<HTMLInputElement>(null);

    const [triageLoading, setTriageLoading] = useState(false);
    const [triageSuggestion, setTriageSuggestion] = useState<{
        category: string;
        project: string | null;
        subject: string | null;
        reason: string;
    } | null>(null);

    // Debounce triage analysis with local Ollama model
    useEffect(() => {
        if (!text.trim() || !isCaptureOpen) {
            setTriageSuggestion(null);
            setTriageLoading(false);
            return;
        }

        const timer = setTimeout(async () => {
            setTriageLoading(true);
            try {
                const suggestion = await invoke<any>('triage_capture_text', { text });
                setTriageSuggestion(suggestion);
            } catch (err) {
                console.error('Triage suggestion failed:', err);
            } finally {
                setTriageLoading(false);
            }
        }, 800);

        return () => clearTimeout(timer);
    }, [text, isCaptureOpen]);

    const applyTriage = () => {
        if (!triageSuggestion) return;
        
        // Map category back to CaptureType: task | event | note | revision | inbox
        const catMap: Record<string, CaptureType> = {
            task: 'task',
            manga: 'inbox',
            academic: 'revision',
            general: 'inbox',
        };
        const targetType = catMap[triageSuggestion.category] ?? 'inbox';
        setSelectedType(targetType);

        let updatedText = text;
        if (triageSuggestion.project && !text.includes(triageSuggestion.project)) {
            updatedText = `[Project: ${triageSuggestion.project}] ${updatedText}`;
        } else if (triageSuggestion.subject && !text.includes(triageSuggestion.subject)) {
            updatedText = `[Subject: ${triageSuggestion.subject}] ${updatedText}`;
        }
        setText(updatedText);
        toast.success(`Applied AI suggestion: ${triageSuggestion.category}`);
        setTriageSuggestion(null); // Clear suggestion after application
    };

    // Global hotkey listener
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.ctrlKey && e.code === 'Space') {
                e.preventDefault();
                if (isCaptureOpen) {
                    closeCapture();
                } else {
                    openCapture();
                    setText('');
                    setSelectedType('inbox');
                    setTriageSuggestion(null);
                }
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isCaptureOpen, closeCapture, openCapture]);

    // Handle Input exact focus and shortcuts
    useEffect(() => {
        if (isCaptureOpen) {
            setTimeout(() => inputRef.current?.focus(), 50);
        }
    }, [isCaptureOpen]);

    const handleInputKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Escape') {
            closeCapture();
        } else if (e.key === 'Tab') {
            e.preventDefault();
            const currentIndex = TYPES.findIndex(t => t.type === selectedType);
            const nextIndex = (currentIndex + 1) % TYPES.length;
            setSelectedType(TYPES[nextIndex].type);
        } else if (e.key === 'Enter' && text.trim() && !e.shiftKey) {
            e.preventDefault();
            handleSubmit();
        }
    };

    const handleSubmit = async () => {
        if (!text.trim()) return;
        await addCaptureItem(text, selectedType);
        closeCapture();
        setText('');
        setSelectedType('inbox');
        setTriageSuggestion(null);
    };

    return (
        <AnimatePresence>
            {isCaptureOpen && (
                <div className="fixed inset-0 z-[9999] flex items-center justify-center pointer-events-none p-4">
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="absolute inset-0 bg-black/60 backdrop-blur-sm pointer-events-auto"
                        onClick={closeCapture}
                    />

                    {/* Modal */}
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: -20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: -20 }}
                        transition={{ type: "spring", stiffness: 400, damping: 30 }}
                        className="relative w-full max-w-2xl bg-abyss/90 backdrop-blur-xl border border-glass-border rounded-2xl shadow-2xl p-6 pointer-events-auto flex flex-col gap-4"
                        onClick={e => e.stopPropagation()}
                    >
                        <div className="flex items-center gap-3">
                            <input
                                ref={inputRef}
                                type="text"
                                value={text}
                                onChange={e => setText(e.target.value)}
                                onKeyDown={handleInputKeyDown}
                                placeholder="I need to..."
                                className="flex-1 bg-transparent text-pearl text-2xl placeholder:text-ash/50 outline-none"
                            />

                            <motion.button
                                whileHover={{ scale: 1.05 }}
                                whileTap={{ scale: 0.95 }}
                                onClick={handleSubmit}
                                disabled={!text.trim()}
                                className="p-3 bg-flame hover:bg-flame-hover disabled:bg-glass-panel disabled:text-ash/50 text-abyss rounded-xl transition-colors shadow-lg shadow-flame/20"
                            >
                                <Send size={24} />
                            </motion.button>
                        </div>

                        {/* AI Triage Suggestion */}
                        {(triageLoading || triageSuggestion) && (
                            <div className="px-1 text-xs flex items-center gap-2 mt-1">
                                {triageLoading ? (
                                    <span className="text-ash/60 flex items-center gap-1.5 animate-pulse py-1">
                                        <span className="w-1.5 h-1.5 rounded-full bg-amber animate-ping" />
                                        🤖 Triage parsing intent...
                                    </span>
                                ) : (
                                    triageSuggestion && (
                                        <button
                                            onClick={applyTriage}
                                            className="text-left bg-indigo-500/10 hover:bg-indigo-500/15 border border-indigo-500/20 rounded-xl p-2.5 text-indigo-300 w-full transition-colors flex items-start gap-2.5 group cursor-pointer"
                                        >
                                            <span className="text-sm">💡</span>
                                            <div className="flex-1 min-w-0">
                                                <div className="font-semibold text-pearl flex items-center gap-2 flex-wrap">
                                                    AI Suggestion: <span className="text-amber uppercase tracking-wider">{triageSuggestion.category}</span>
                                                    {triageSuggestion.project && <span className="bg-indigo-500/20 text-indigo-400 px-1.5 py-0.25 rounded text-[10px]">Project: {triageSuggestion.project}</span>}
                                                    {triageSuggestion.subject && <span className="bg-amber/20 text-amber px-1.5 py-0.25 rounded text-[10px]">Subject: {triageSuggestion.subject}</span>}
                                                    <span className="text-[9px] text-ash/40 group-hover:text-amber transition-colors ml-auto">Click to Auto-Triage & Format</span>
                                                </div>
                                                <div className="text-[11px] text-ash/70 mt-1 leading-normal">{triageSuggestion.reason}</div>
                                            </div>
                                        </button>
                                    )
                                )}
                            </div>
                        )}

                        <div className="flex items-center gap-2 mt-2">
                            {TYPES.map(config => {
                                const isSelected = selectedType === config.type;
                                const Icon = config.icon;
                                return (
                                    <button
                                        key={config.type}
                                        onClick={() => setSelectedType(config.type)}
                                        className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${isSelected
                                                ? 'bg-glass-surface border border-glass-border text-pearl'
                                                : 'bg-transparent border border-transparent text-ash/70 hover:text-ash hover:bg-white/5'
                                            }`}
                                    >
                                        <Icon size={16} className={isSelected ? config.color : ''} />
                                        {config.label}
                                    </button>
                                );
                            })}

                            <div className="ml-auto text-xs text-ash/40 font-mono hidden sm:flex items-center gap-3">
                                <span><kbd className="bg-white/10 px-1 py-0.5 rounded border border-white/10">tab</kbd> to cycle</span>
                                <span><kbd className="bg-white/10 px-1 py-0.5 rounded border border-white/10">enter</kbd> to save</span>
                                <span><kbd className="bg-white/10 px-1 py-0.5 rounded border border-white/10">esc</kbd> to close</span>
                            </div>
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
}
