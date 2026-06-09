import React, { useState, useEffect, useRef } from 'react';
import { Star, X, Plus, Calendar, Tag, Layers, CheckCircle } from 'lucide-react';
import { useAppStore } from '../../stores';
import { cn } from '../../lib/utils';

interface MetadataPanelProps {
    tags: string[];
    status: string;
    confidence: number;
    linkedSubject: string | null;
    reviewDate: string | null;
    onChange: (updated: {
        tags: string[];
        status: string;
        confidence: number;
        linkedSubject: string | null;
        reviewDate: string | null;
    }) => void;
}

export function MetadataPanel({
    tags = [],
    status = 'draft',
    confidence = 1,
    linkedSubject = null,
    reviewDate = null,
    onChange,
}: MetadataPanelProps) {
    const subjects = useAppStore((s) => s.subjects);
    const fetchSubjects = useAppStore((s) => s.fetchSubjects);
    const allTags = useAppStore((s) => s.allTags);
    const loadAllTags = useAppStore((s) => s.loadAllTags);

    const [newTag, setNewTag] = useState('');
    const [showSuggestions, setShowSuggestions] = useState(false);
    const suggestionsRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (subjects.length === 0) {
            fetchSubjects();
        }
        loadAllTags();
    }, []);

    // Close suggestions dropdown when clicking outside
    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (suggestionsRef.current && !suggestionsRef.current.contains(event.target as Node)) {
                setShowSuggestions(false);
            }
        }
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleAddTag = (tagStr: string) => {
        const cleaned = tagStr.trim().toLowerCase();
        if (cleaned && !tags.includes(cleaned)) {
            const updatedTags = [...tags, cleaned];
            onChange({ tags: updatedTags, status, confidence, linkedSubject, reviewDate });
        }
        setNewTag('');
        setShowSuggestions(false);
    };

    const handleRemoveTag = (tagToRemove: string) => {
        const updatedTags = tags.filter((t) => t !== tagToRemove);
        onChange({ tags: updatedTags, status, confidence, linkedSubject, reviewDate });
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            handleAddTag(newTag);
        }
    };

    const filteredSuggestions = allTags.filter(
        (t) => t.toLowerCase().includes(newTag.toLowerCase()) && !tags.includes(t)
    );

    return (
        <div className="glass-surface border border-glass-border rounded-xl p-4 mb-4 flex flex-col gap-4 text-pearl">
            {/* Top row: Status, Confidence, Subject, Review Date */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                {/* Status Toggle Group */}
                <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-ash/60 flex items-center gap-1.5">
                        <CheckCircle size={12} /> Status
                    </label>
                    <div className="flex items-center bg-zinc-900/60 p-1 rounded-lg border border-glass-border">
                        {(['draft', 'review', 'mastered'] as const).map((s) => (
                            <button
                                key={s}
                                type="button"
                                onClick={() => onChange({ tags, status: s, confidence, linkedSubject, reviewDate })}
                                className={cn(
                                    "flex-1 text-xs py-1 px-2 rounded font-medium capitalize transition-all interactive",
                                    status === s
                                        ? s === 'draft'
                                            ? 'bg-zinc-700/80 text-pearl font-semibold'
                                            : s === 'review'
                                            ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30 font-semibold'
                                            : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-semibold'
                                        : 'text-ash/60 hover:text-pearl'
                                )}
                            >
                                {s}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Confidence Stars */}
                <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-ash/60 flex items-center gap-1.5">
                        <Star size={12} /> Confidence
                    </label>
                    <div className="flex items-center gap-1 h-9">
                        {[1, 2, 3, 4, 5].map((star) => (
                            <button
                                key={star}
                                type="button"
                                onClick={() => onChange({ tags, status, confidence: star, linkedSubject, reviewDate })}
                                className="text-ash hover:text-gold transition-colors interactive"
                            >
                                <Star
                                    size={18}
                                    className={cn(
                                        star <= confidence
                                            ? "fill-amber-400 text-amber-400 shadow-glow"
                                            : "text-ash/30"
                                    )}
                                />
                            </button>
                        ))}
                    </div>
                </div>

                {/* Linked Subject */}
                <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-ash/60 flex items-center gap-1.5">
                        <Layers size={12} /> Linked Subject
                    </label>
                    <select
                        value={linkedSubject || ''}
                        onChange={(e) => {
                            const val = e.target.value;
                            onChange({ tags, status, confidence, linkedSubject: val || null, reviewDate });
                        }}
                        className="bg-zinc-900/60 border border-glass-border rounded-lg text-sm px-3 py-1.5 text-pearl focus:outline-none focus:border-indigo-500 h-9 transition-colors scrollbar-thin"
                    >
                        <option value="">None</option>
                        {subjects.map((sub) => (
                            <option key={sub.id} value={sub.id}>
                                {sub.name}
                            </option>
                        ))}
                    </select>
                </div>

                {/* Review Date */}
                <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-ash/60 flex items-center gap-1.5">
                        <Calendar size={12} /> Next Review
                    </label>
                    <input
                        type="date"
                        value={reviewDate || ''}
                        onChange={(e) => {
                            const val = e.target.value;
                            onChange({ tags, status, confidence, linkedSubject, reviewDate: val || null });
                        }}
                        className="bg-zinc-900/60 border border-glass-border rounded-lg text-sm px-3 py-1.5 text-pearl focus:outline-none focus:border-indigo-500 h-9 transition-colors"
                    />
                </div>
            </div>

            {/* Bottom Row: Tag Chip Editor */}
            <div className="flex flex-col gap-1.5 border-t border-glass-border/30 pt-3">
                <label className="text-xs font-semibold text-ash/60 flex items-center gap-1.5">
                    <Tag size={12} /> Tags
                </label>
                <div className="flex flex-wrap gap-2 items-center">
                    {/* Tags List */}
                    {tags.map((tag) => (
                        <span
                            key={tag}
                            className="flex items-center gap-1 text-xs py-0.5 px-2 bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 rounded-md font-medium"
                        >
                            {tag}
                            <button
                                type="button"
                                onClick={() => handleRemoveTag(tag)}
                                className="text-indigo-400/60 hover:text-indigo-300"
                            >
                                <X size={12} />
                            </button>
                        </span>
                    ))}

                    {/* Tag Input + Autocomplete Suggestions */}
                    <div className="relative" ref={suggestionsRef}>
                        <div className="flex items-center bg-zinc-900/60 border border-glass-border rounded-md px-2 py-0.5 max-w-[180px]">
                            <input
                                type="text"
                                value={newTag}
                                onChange={(e) => {
                                    setNewTag(e.target.value);
                                    setShowSuggestions(true);
                                }}
                                onFocus={() => setShowSuggestions(true)}
                                onKeyDown={handleKeyDown}
                                placeholder="Add tag..."
                                className="bg-transparent border-none text-xs text-pearl focus:outline-none placeholder-ash/30 w-full"
                            />
                            <button
                                type="button"
                                onClick={() => handleAddTag(newTag)}
                                className="text-ash/40 hover:text-pearl transition-colors"
                            >
                                <Plus size={14} />
                            </button>
                        </div>

                        {/* Suggestions Dropdown */}
                        {showSuggestions && newTag.trim() && filteredSuggestions.length > 0 && (
                            <div className="absolute top-full left-0 mt-1 w-48 bg-zinc-950 border border-glass-border rounded-lg shadow-2xl z-50 overflow-hidden backdrop-blur-md">
                                <div className="max-h-32 overflow-y-auto scrollbar-thin">
                                    {filteredSuggestions.map((sug) => (
                                        <button
                                            key={sug}
                                            type="button"
                                            onClick={() => handleAddTag(sug)}
                                            className="w-full text-left text-xs py-2 px-3 hover:bg-white/5 text-pearl transition-colors"
                                        >
                                            {sug}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
