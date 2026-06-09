import { useState, useEffect } from 'react';
import { useAppStore } from '../../stores';
import { X, FileText, Sparkles } from 'lucide-react';
import { cn } from '../../lib/utils';

interface TemplatePickerModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSelect: (content: string) => void;
    category?: string;
}

export function TemplatePickerModal({
    isOpen,
    onClose,
    onSelect,
    category
}: TemplatePickerModalProps) {
    const { templates, loadTemplates, instantiateTemplate, subjects, projects } = useAppStore();
    const [selectedTab, setSelectedTab] = useState<string>('all');
    const [selectedTemplate, setSelectedTemplate] = useState<any | null>(null);
    const [variables, setVariables] = useState<Record<string, string>>({});

    useEffect(() => {
        if (isOpen) {
            loadTemplates(category);
            setSelectedTemplate(null);
            setVariables({});
        }
    }, [isOpen, category, loadTemplates]);

    // Categories tab definition
    const categories = [
        { id: 'all', label: 'All Templates' },
        { id: 'note', label: 'Notes' },
        { id: 'project', label: 'Projects' },
        { id: 'exam', label: 'Exams' },
        { id: 'weekly-review', label: 'Weekly Reviews' },
        { id: 'manga-notes', label: 'Manga' },
        { id: 'anime-notes', label: 'Anime' },
        { id: 'series-notes', label: 'Series' }
    ];

    const filteredTemplates = templates.filter(t => {
        if (selectedTab === 'all') return true;
        return t.category === selectedTab;
    });

    const handleSelectTemplate = (template: any) => {
        // Extract variables from body (e.g. {{date}}, {{subject}})
        const matches = Array.from(template.markdownBody.matchAll(/\{\{(.*?)\}\}/g), (m: any) => m[1]);
        const uniqueTokens = Array.from(new Set(matches));

        const initialVars: Record<string, string> = {};
        uniqueTokens.forEach(token => {
            if (token === 'date') {
                initialVars[token] = new Date().toISOString().split('T')[0];
            } else if (token === 'subject') {
                initialVars[token] = subjects[0]?.name || '';
            } else if (token === 'project') {
                initialVars[token] = projects[0]?.name || '';
            } else {
                initialVars[token] = '';
            }
        });

        setSelectedTemplate(template);
        setVariables(initialVars);
    };

    const handleVariableChange = (key: string, val: string) => {
        setVariables(prev => ({ ...prev, [key]: val }));
    };

    const handleUseTemplate = () => {
        if (!selectedTemplate) return;
        const filledContent = instantiateTemplate(selectedTemplate, variables);
        onSelect(filledContent);
        onClose();
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <div className="glass-surface border border-glass-border/40 w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden animate-in fade-in duration-200 flex flex-col max-h-[85vh] text-left">
                {/* Header */}
                <div className="flex justify-between items-center border-b border-glass-border/20 px-6 py-4 flex-shrink-0">
                    <h3 className="font-display font-semibold text-lg text-pearl flex items-center gap-2">
                        <Sparkles size={18} className="text-amber animate-pulse" />
                        Choose a Template
                    </h3>
                    <button
                        onClick={onClose}
                        className="text-ash hover:text-pearl transition-colors interactive"
                    >
                        <X size={16} />
                    </button>
                </div>

                {!selectedTemplate ? (
                    <>
                        {/* Categories Bar */}
                        {!category && (
                            <div className="flex border-b border-glass-border/10 overflow-x-auto scrollbar-hide px-6 py-2 gap-2 flex-shrink-0">
                                {categories.map(tab => (
                                    <button
                                        key={tab.id}
                                        onClick={() => setSelectedTab(tab.id)}
                                        className={cn(
                                            "px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all interactive",
                                            selectedTab === tab.id
                                                ? "bg-amber/10 border border-amber/30 text-amber"
                                                : "text-ash hover:text-pearl bg-white/5 border border-transparent"
                                        )}
                                    >
                                        {tab.label}
                                    </button>
                                ))}
                            </div>
                        )}

                        {/* Templates List */}
                        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-2 gap-4 scrollbar-thin">
                            {/* Blank Note Card */}
                            <div
                                onClick={() => {
                                    onSelect('');
                                    onClose();
                                }}
                                className="glass-surface border border-dashed border-glass-border/60 hover:border-indigo-500/40 rounded-xl p-4 cursor-pointer hover:bg-white/5 transition-all flex flex-col justify-between h-36"
                            >
                                <div>
                                    <h4 className="font-bold text-pearl text-sm flex items-center gap-1.5">
                                        <FileText size={15} className="text-ash/60" />
                                        Blank Note
                                    </h4>
                                    <p className="text-xs text-ash/60 mt-1.5">Start with a completely blank canvas.</p>
                                </div>
                                <span className="text-[10px] text-ash/40 font-mono mt-auto">Empty File</span>
                            </div>

                            {/* Shipped Templates */}
                            {filteredTemplates.map((t) => (
                                <div
                                    key={t.id}
                                    onClick={() => handleSelectTemplate(t)}
                                    className="glass-surface border border-glass-border/30 hover:border-indigo-500/30 rounded-xl p-4 cursor-pointer hover:bg-indigo-500/5 transition-all flex flex-col justify-between h-36 relative group"
                                >
                                    <div>
                                        <div className="flex justify-between items-start">
                                            <h4 className="font-bold text-pearl text-sm truncate max-w-[80%] group-hover:text-indigo-300 transition-colors">
                                                {t.name}
                                            </h4>
                                            <span className="text-[9px] uppercase tracking-wider font-extrabold px-1.5 py-0.5 rounded bg-white/5 text-ash/80 border border-glass-border/30">
                                                {t.category}
                                            </span>
                                        </div>
                                        <p className="text-xs text-ash/70 mt-2 line-clamp-3 font-mono text-[10px] leading-relaxed">
                                            {t.markdownBody.substring(0, 120)}...
                                        </p>
                                    </div>
                                    <span className="text-[9px] text-ash/40 font-mono mt-auto">
                                        {t.isDefault ? 'Standard Default' : 'Custom User'}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </>
                ) : (
                    /* Variables Fill Form */
                    <div className="flex-1 flex flex-col overflow-hidden">
                        <div className="p-6 overflow-y-auto space-y-4 flex-1">
                            <div className="bg-white/5 border border-glass-border/20 rounded-xl p-4 space-y-1">
                                <h4 className="text-sm font-bold text-pearl">{selectedTemplate.name}</h4>
                                <p className="text-xs text-ash/60">Fill in the placeholder variables to populate the note.</p>
                            </div>

                            <div className="space-y-4">
                                {Object.keys(variables).map(key => (
                                    <div key={key} className="space-y-1.5">
                                        <label className="text-xs font-semibold text-pearl capitalize ml-1">
                                            {key}
                                        </label>
                                        {key === 'subject' && subjects.length > 0 ? (
                                            <select
                                                value={variables[key]}
                                                onChange={(e) => handleVariableChange(key, e.target.value)}
                                                className="input-cothon w-full appearance-none"
                                            >
                                                {subjects.map(s => (
                                                    <option key={s.id} value={s.name}>{s.name}</option>
                                                ))}
                                            </select>
                                        ) : key === 'project' && projects.length > 0 ? (
                                            <select
                                                value={variables[key]}
                                                onChange={(e) => handleVariableChange(key, e.target.value)}
                                                className="input-cothon w-full appearance-none"
                                            >
                                                {projects.map(p => (
                                                    <option key={p.id} value={p.name}>{p.name}</option>
                                                ))}
                                            </select>
                                        ) : (
                                            <input
                                                type={key === 'date' ? 'date' : 'text'}
                                                value={variables[key]}
                                                onChange={(e) => handleVariableChange(key, e.target.value)}
                                                className="input-cothon w-full"
                                                placeholder={`Enter ${key}...`}
                                            />
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="flex justify-between items-center border-t border-glass-border/20 px-6 py-4 flex-shrink-0">
                            <button
                                onClick={() => setSelectedTemplate(null)}
                                className="px-4 py-2 text-xs font-semibold bg-white/5 border border-glass-border hover:bg-white/10 rounded-xl text-pearl transition-colors interactive"
                            >
                                Back
                            </button>
                            <button
                                onClick={handleUseTemplate}
                                className="px-4 py-2 text-xs font-bold bg-amber hover:bg-gold text-obsidian rounded-xl transition-colors interactive"
                            >
                                Use Filled Template
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
