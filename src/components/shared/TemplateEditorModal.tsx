import { useState, useEffect, useRef } from 'react';
import { useAppStore } from '../../stores';
import { X, Sparkles, Lock, Eye, Edit3 } from 'lucide-react';
import { toast } from 'sonner';
import ReactMarkdown from 'react-markdown';

interface TemplateEditorModalProps {
    isOpen: boolean;
    onClose: () => void;
    templateToEdit?: any | null; // Null if creating a new template
    onSaveSuccess?: () => void;
}

export function TemplateEditorModal({
    isOpen,
    onClose,
    templateToEdit,
    onSaveSuccess
}: TemplateEditorModalProps) {
    const { createTemplate, updateTemplate } = useAppStore();
    const [name, setName] = useState('');
    const [category, setCategory] = useState('note');
    const [body, setBody] = useState('');
    const [isPreview, setIsPreview] = useState(false);
    
    const textareaRef = useRef<HTMLTextAreaElement>(null);

    useEffect(() => {
        if (isOpen) {
            if (templateToEdit) {
                setName(templateToEdit.name);
                setCategory(templateToEdit.category);
                setBody(templateToEdit.markdownBody);
            } else {
                setName('');
                setCategory('note');
                setBody('');
            }
            setIsPreview(false);
        }
    }, [isOpen, templateToEdit]);

    const isReadOnly = templateToEdit?.isDefault;

    const handleInsertToken = (token: string) => {
        if (isReadOnly) return;
        if (!textareaRef.current) {
            setBody(prev => prev + `{{${token}}}`);
            return;
        }

        const ref = textareaRef.current;
        const start = ref.selectionStart;
        const end = ref.selectionEnd;
        const text = ref.value;
        const before = text.substring(0, start);
        const after = text.substring(end, text.length);
        const newVal = before + `{{${token}}}` + after;
        
        setBody(newVal);

        // Put cursor right after the token
        setTimeout(() => {
            ref.focus();
            ref.selectionStart = ref.selectionEnd = start + token.length + 4;
        }, 0);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (isReadOnly) return;
        if (!name.trim() || !body.trim()) return;

        try {
            if (templateToEdit) {
                await updateTemplate(templateToEdit.id, name.trim(), category, body.trim());
                toast.success('Template updated successfully');
            } else {
                await createTemplate({
                    name: name.trim(),
                    category,
                    markdownBody: body.trim()
                });
                toast.success('Template created successfully');
            }
            if (onSaveSuccess) onSaveSuccess();
            onClose();
        } catch (err) {
            toast.error('Failed to save template');
        }
    };

    const categories = [
        { value: 'note', label: 'General Note' },
        { value: 'project', label: 'Project Kickoff/Bug' },
        { value: 'exam', label: 'Exam prep checklist' },
        { value: 'weekly-review', label: 'Weekly Reviews' },
        { value: 'manga-notes', label: 'Manga drop logs' },
        { value: 'anime-notes', label: 'Anime episode notes' },
        { value: 'series-notes', label: 'Series review' }
    ];

    const tokens = ['date', 'subject', 'project', 'title', 'chapter', 'episode', 'season'];

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <div className="glass-surface border border-glass-border/40 w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden animate-in fade-in duration-200 flex flex-col max-h-[85vh] text-left">
                {/* Header */}
                <div className="flex justify-between items-center border-b border-glass-border/20 px-6 py-4 flex-shrink-0">
                    <h3 className="font-display font-semibold text-lg text-pearl flex items-center gap-2">
                        {isReadOnly ? <Lock size={16} className="text-ash/60" /> : <Sparkles size={18} className="text-indigo-400" />}
                        {templateToEdit ? (isReadOnly ? 'View Template' : 'Edit Template') : 'Create Template'}
                    </h3>
                    <button
                        onClick={onClose}
                        className="text-ash hover:text-pearl transition-colors interactive"
                    >
                        <X size={16} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="flex-1 flex flex-col overflow-hidden">
                    <div className="p-6 overflow-y-auto space-y-4 flex-1 scrollbar-thin">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-ash/80 ml-1">Template Name</label>
                                <input
                                    type="text"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    placeholder="e.g. Daily Standup Log"
                                    className="input-cothon w-full"
                                    disabled={isReadOnly}
                                    required
                                />
                            </div>

                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-ash/80 ml-1">Category</label>
                                <select
                                    value={category}
                                    onChange={(e) => setCategory(e.target.value)}
                                    className="input-cothon w-full appearance-none"
                                    disabled={isReadOnly}
                                    required
                                >
                                    {categories.map((c) => (
                                        <option key={c.value} value={c.value}>
                                            {c.label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {/* Tokens Helper Panel */}
                        {!isReadOnly && (
                            <div className="space-y-1.5 bg-white/5 border border-glass-border/10 rounded-xl p-3">
                                <span className="text-[10px] uppercase font-bold tracking-wider text-indigo-300 block mb-1">
                                    Click placeholders to insert at cursor
                                </span>
                                <div className="flex flex-wrap gap-1.5">
                                    {tokens.map(token => (
                                        <button
                                            key={token}
                                            type="button"
                                            onClick={() => handleInsertToken(token)}
                                            className="px-2 py-1 rounded bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/20 hover:border-indigo-500/30 text-[10px] font-mono text-indigo-300 font-bold transition-all interactive"
                                        >
                                            {`{{${token}}}`}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Body Textarea with View/Edit toggle */}
                        <div className="space-y-2 flex-1 flex flex-col min-h-[300px]">
                            <div className="flex justify-between items-center">
                                <label className="text-xs font-semibold text-ash/80 ml-1">Markdown Content</label>
                                <button
                                    type="button"
                                    onClick={() => setIsPreview(!isPreview)}
                                    className="flex items-center gap-1 px-2.5 py-1 text-xs rounded bg-white/5 text-ash hover:text-pearl transition-all border border-glass-border/30 interactive"
                                >
                                    {isPreview ? <><Edit3 size={12} /> Edit</> : <><Eye size={12} /> Live Preview</>}
                                </button>
                            </div>

                            <div className="flex-1 min-h-[250px] relative rounded-xl border border-glass-border/40 overflow-hidden bg-[#121214]">
                                {isPreview ? (
                                    <div className="p-4 overflow-y-auto h-full max-h-[350px] text-pearl prose prose-invert max-w-none scrollbar-thin">
                                        <ReactMarkdown>{body || '*No content written yet.*'}</ReactMarkdown>
                                    </div>
                                ) : (
                                    <textarea
                                        ref={textareaRef}
                                        value={body}
                                        onChange={(e) => setBody(e.target.value)}
                                        placeholder="Write note template in markdown..."
                                        className="w-full h-full min-h-[250px] p-4 bg-transparent border-none text-sm font-mono text-pearl focus:ring-0 focus:outline-none resize-none scrollbar-thin"
                                        disabled={isReadOnly}
                                        required
                                    />
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="flex justify-end gap-2 border-t border-glass-border/20 px-6 py-4 flex-shrink-0">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-4 py-2 text-xs font-semibold bg-white/5 border border-glass-border hover:bg-white/10 rounded-xl text-pearl transition-colors interactive"
                        >
                            {isReadOnly ? 'Close' : 'Cancel'}
                        </button>
                        {!isReadOnly && (
                            <button
                                type="submit"
                                className="px-4 py-2 text-xs font-bold bg-indigo-500 hover:bg-indigo-600 rounded-xl text-white transition-colors interactive"
                            >
                                Save Template
                            </button>
                        )}
                    </div>
                </form>
            </div>
        </div>
    );
}
